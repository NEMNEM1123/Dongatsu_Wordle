import type { GameStatus, GameView, GuessResponse, GuessRow, LpGain } from "../shared/api.ts";
import { getMaxAttempts, type Mode } from "../shared/constants.ts";
import { isJamoString } from "../shared/jamo.ts";
import { judge } from "../shared/judge.ts";
import { lpFor } from "../shared/rank.ts";
import { ApiError } from "./errors.ts";

export interface GameRow {
  id: number;
  user_id: number;
  mode: Mode;
  puzzle_date: string | null;
  answer_word: string;
  answer_jamo: string;
  length: number;
  status: GameStatus;
  attempts: number;
  started_at: number;
  finished_at: number | null;
  lp: number;
}

export async function totalLp(db: D1Database, userId: number): Promise<number> {
  const row = await db.prepare("SELECT COALESCE(SUM(lp), 0) AS total FROM games WHERE user_id = ?")
    .bind(userId)
    .first<{ total: number }>();
  return row!.total;
}

const lpGain = async (db: D1Database, userId: number, status: GameStatus, gained: number): Promise<LpGain | null> =>
  status === "won" ? { gained, total: await totalLp(db, userId) } : null;

/** 진행 중인 판의 정답은 여기서 걸러진다. 판 정보를 응답에 담을 때는 항상 이 함수를 거친다. */
const reveal = (game: Pick<GameRow, "status" | "answer_word" | "started_at" | "finished_at">) => ({
  answer: game.status === "playing" ? null : game.answer_word,
  elapsedMs: game.status === "playing" || game.finished_at === null ? null : game.finished_at - game.started_at,
});

export async function toView(db: D1Database, game: GameRow): Promise<GameView> {
  const { results } = await db.prepare("SELECT jamo, result FROM guesses WHERE game_id = ? ORDER BY turn")
    .bind(game.id)
    .all<GuessRow>();
  return {
    id: game.id,
    length: game.length,
    maxAttempts: getMaxAttempts(game.length),
    status: game.status,
    attempts: game.attempts,
    guesses: results,
    ...reveal(game),
    lp: await lpGain(db, game.user_id, game.status, game.lp),
  };
}

export async function submitGuess(db: D1Database, game: GameRow, input: unknown, now: number): Promise<GuessResponse> {
  if (game.status !== "playing") throw new ApiError("GAME_OVER");
  if (typeof input !== "string") throw new ApiError("INVALID_REQUEST");
  const jamo = input.normalize("NFC");
  if (jamo.length < game.length) throw new ApiError("INCOMPLETE");
  if (jamo.length > game.length || !isJamoString(jamo)) throw new ApiError("INVALID_REQUEST");

  // 사전 확인과 중복 확인을 한 번에 물어 DB 왕복을 줄인다.
  const check = (await db.prepare(
    `SELECT EXISTS (SELECT 1 FROM words WHERE jamo = ?1) AS known,
            EXISTS (SELECT 1 FROM guesses WHERE game_id = ?2 AND jamo = ?1) AS used`,
  ).bind(jamo, game.id).first<{ known: number; used: number }>())!;
  if (!check.known && jamo !== game.answer_jamo) throw new ApiError("NOT_IN_DICTIONARY");
  if (check.used) throw new ApiError("DUPLICATE_GUESS");

  const result = judge(game.answer_jamo, jamo);
  const attempts = game.attempts + 1;
  const maxAttempts = getMaxAttempts(game.length);
  const status: GameStatus = jamo === game.answer_jamo ? "won" : attempts >= maxAttempts ? "lost" : "playing";
  const finishedAt = status === "playing" ? null : now;
  const gained = status === "won" ? lpFor(game.mode, game.length, attempts, now - game.started_at) : 0;

  // 두 문장 모두 읽었던 시도 횟수를 조건으로 걸어, 동시에 제출돼도 한 번만 반영한다.
  const [, updated] = await db.batch([
    db.prepare(
      `INSERT INTO guesses (game_id, turn, jamo, result, created_at)
       SELECT id, ?, ?, ?, ? FROM games WHERE id = ? AND status = 'playing' AND attempts = ?`,
    ).bind(attempts, jamo, result, now, game.id, game.attempts),
    db.prepare("UPDATE games SET attempts = ?, status = ?, finished_at = ?, lp = ? WHERE id = ? AND status = 'playing' AND attempts = ?")
      .bind(attempts, status, finishedAt, gained, game.id, game.attempts),
  ]);
  if (updated!.meta.changes === 0) throw new ApiError("CONFLICT");

  return {
    result,
    attempts,
    maxAttempts,
    status,
    ...reveal({ ...game, status, finished_at: finishedAt }),
    lp: await lpGain(db, game.user_id, status, gained),
  };
}
