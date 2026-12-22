import { Hono } from "hono";
import type { PuzzleResponse } from "../shared/api.ts";
import { getMaxAttempts, PUZZLE_MODES, type PuzzleMode } from "../shared/constants.ts";
import { kstDate, msUntilNextKstMidnight } from "../shared/date.ts";
import { requireUser } from "./auth.ts";
import { type AppEnv, readJson } from "./context.ts";
import { ApiError } from "./errors.ts";
import { type GameRow, submitGuess, toView } from "./game.ts";

interface PuzzleRow {
  number: number;
  word: string;
  jamo: string;
  length: number;
}

function parseMode(value: string): PuzzleMode {
  if (!(PUZZLE_MODES as readonly string[]).includes(value)) throw new ApiError("NOT_FOUND");
  return value as PuzzleMode;
}

async function findPuzzle(db: D1Database, mode: PuzzleMode, date: string): Promise<PuzzleRow> {
  const puzzle = await db.prepare("SELECT number, word, jamo, length FROM daily_puzzles WHERE mode = ? AND date = ?")
    .bind(mode, date)
    .first<PuzzleRow>();
  if (!puzzle) throw new ApiError("NO_PUZZLE");
  return puzzle;
}

const findGame = (db: D1Database, userId: number, mode: PuzzleMode, date: string) =>
  db.prepare("SELECT * FROM games WHERE user_id = ? AND mode = ? AND puzzle_date = ?").bind(userId, mode, date).first<GameRow>();

async function puzzleResponse(db: D1Database, userId: number, mode: PuzzleMode, now: number): Promise<PuzzleResponse> {
  const date = kstDate(now);
  const puzzle = await findPuzzle(db, mode, date);
  const game = await findGame(db, userId, mode, date);
  const length = game?.length ?? puzzle.length;
  return {
    date,
    number: puzzle.number,
    length,
    maxAttempts: getMaxAttempts(length),
    nextInMs: msUntilNextKstMidnight(now),
    game: game ? await toView(db, game) : null,
  };
}

export const puzzle = new Hono<AppEnv>()
  .use(requireUser)
  .get("/:mode", async (c) =>
    c.json(await puzzleResponse(c.env.DB, c.var.user.id, parseMode(c.req.param("mode")), c.var.now)),
  )
  .post("/:mode/start", async (c) => {
    const mode = parseMode(c.req.param("mode"));
    const date = kstDate(c.var.now);
    const today = await findPuzzle(c.env.DB, mode, date);
    // 이미 시작한 판이 있으면 그대로 두어 처음 시작 시각이 유지된다.
    await c.env.DB.prepare(
      `INSERT INTO games (user_id, mode, puzzle_date, answer_word, answer_jamo, length, started_at)
       VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (user_id, mode, puzzle_date) DO NOTHING`,
    ).bind(c.var.user.id, mode, date, today.word, today.jamo, today.length, c.var.now).run();
    return c.json(await puzzleResponse(c.env.DB, c.var.user.id, mode, c.var.now));
  })
  .post("/:mode/guess", async (c) => {
    const mode = parseMode(c.req.param("mode"));
    const body = await readJson(c);
    const date = kstDate(c.var.now);
    if (typeof body.date !== "string") throw new ApiError("INVALID_REQUEST");
    if (body.date !== date) throw new ApiError("PUZZLE_CHANGED");
    const game = await findGame(c.env.DB, c.var.user.id, mode, date);
    if (!game) throw new ApiError("NOT_STARTED");
    return c.json(await submitGuess(c.env.DB, game, body.jamo, c.var.now));
  });
