import { Hono } from "hono";
import type { EndlessResponse } from "../shared/api.ts";
import { LENGTHS, RECENT_WORD_EXCLUDE, SCHEDULE_EXCLUDE_DAYS } from "../shared/constants.ts";
import { addDays, kstDate } from "../shared/date.ts";
import { requireUser } from "./auth.ts";
import { type AppEnv, readJson } from "./context.ts";
import { ApiError } from "./errors.ts";
import { type GameRow, submitGuess, toView } from "./game.ts";

const findActive = (db: D1Database, userId: number) =>
  db.prepare("SELECT * FROM games WHERE user_id = ? AND mode = 'endless' AND status = 'playing'").bind(userId).first<GameRow>();

async function pickWord(db: D1Database, userId: number, length: number, now: number) {
  const today = kstDate(now);
  const select = (excludeRecent: boolean) => {
    const recent = excludeRecent
      ? `AND jamo NOT IN (SELECT answer_jamo FROM games WHERE user_id = ?4 AND mode = 'endless'
                          ORDER BY started_at DESC, id DESC LIMIT ${RECENT_WORD_EXCLUDE})`
      : "";
    const statement = db.prepare(
      `SELECT word, jamo FROM words
       WHERE is_answer = 1 AND length = ?1
         AND jamo NOT IN (SELECT jamo FROM daily_puzzles WHERE date BETWEEN ?2 AND ?3)
         ${recent}
       ORDER BY RANDOM() LIMIT 1`,
    );
    const values: (string | number)[] = [length, today, addDays(today, SCHEDULE_EXCLUDE_DAYS)];
    if (excludeRecent) values.push(userId);
    return statement.bind(...values).first<{ word: string; jamo: string }>();
  };
  return (await select(true)) ?? (await select(false));
}

export const endless = new Hono<AppEnv>()
  .use(requireUser)
  .get("/", async (c) => {
    const db = c.env.DB;
    const active = await findActive(db, c.var.user.id);
    const last = active ?? await db.prepare(
      "SELECT length FROM games WHERE user_id = ? AND mode = 'endless' ORDER BY started_at DESC, id DESC LIMIT 1",
    ).bind(c.var.user.id).first<{ length: number }>();
    const response: EndlessResponse = {
      game: active ? await toView(db, active) : null,
      lastLength: last?.length ?? null,
    };
    return c.json(response);
  })
  .post("/start", async (c) => {
    const body = await readJson(c);
    const length = body.length;
    if (typeof length !== "number" || !(LENGTHS as readonly number[]).includes(length)) throw new ApiError("INVALID_REQUEST");
    const db = c.env.DB;
    const userId = c.var.user.id;
    const now = c.var.now;

    const active = await findActive(db, userId);
    if (active && body.forfeit !== true) throw new ApiError("GAME_IN_PROGRESS");
    const word = await pickWord(db, userId, length, now);
    if (!word) throw new ApiError("NO_WORDS");

    const insert = db.prepare(
      `INSERT INTO games (user_id, mode, answer_word, answer_jamo, length, started_at)
       VALUES (?, 'endless', ?, ?, ?, ?) ON CONFLICT DO NOTHING RETURNING *`,
    ).bind(userId, word.word, word.jamo, length, now);
    const forfeit = active
      ? [db.prepare("UPDATE games SET status = 'lost', finished_at = ? WHERE id = ? AND status = 'playing'").bind(now, active.id)]
      : [];
    const results = await db.batch<GameRow>([...forfeit, insert]);
    const game = results.at(-1)!.results[0];
    if (!game) throw new ApiError("GAME_IN_PROGRESS");
    return c.json({ game: await toView(db, game), lastLength: length } satisfies EndlessResponse);
  })
  .post("/:id/guess", async (c) => {
    const id = Number(c.req.param("id"));
    const body = await readJson(c);
    const game = Number.isSafeInteger(id)
      ? await c.env.DB.prepare("SELECT * FROM games WHERE id = ? AND user_id = ? AND mode = 'endless'")
          .bind(id, c.var.user.id)
          .first<GameRow>()
      : null;
    if (!game) throw new ApiError("NOT_FOUND");
    return c.json(await submitGuess(c.env.DB, game, body.jamo, c.var.now));
  });
