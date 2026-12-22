import type { GameStatus, GameView, GuessResponse, GuessRow } from "../shared/api.ts";
import { getMaxAttempts } from "../shared/constants.ts";
import { isJamoString } from "../shared/jamo.ts";
import { judge } from "../shared/judge.ts";
import { ApiError } from "./errors.ts";

export interface GameRow {
  id: number;
  user_id: number;
  mode: string;
  puzzle_date: string | null;
  answer_word: string;
  answer_jamo: string;
  length: number;
  status: GameStatus;
  attempts: number;
  started_at: number;
  finished_at: number | null;
}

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
  };
}

export async function submitGuess(db: D1Database, game: GameRow, input: unknown, now: number): Promise<GuessResponse> {
  if (game.status !== "playing") throw new ApiError("GAME_OVER");
  if (typeof input !== "string") throw new ApiError("INVALID_REQUEST");
  const jamo = input.normalize("NFC");
  if (jamo.length < game.length) throw new ApiError("INCOMPLETE");
  if (jamo.length > game.length || !isJamoString(jamo)) throw new ApiError("INVALID_REQUEST");

  if (jamo !== game.answer_jamo) {
    const known = await db.prepare("SELECT 1 FROM words WHERE jamo = ?").bind(jamo).first();
    if (!known) throw new ApiError("NOT_IN_DICTIONARY");
  }
  const used = await db.prepare("SELECT 1 FROM guesses WHERE game_id = ? AND jamo = ?").bind(game.id, jamo).first();
  if (used) throw new ApiError("DUPLICATE_GUESS");

  const result = judge(game.answer_jamo, jamo);
  const attempts = game.attempts + 1;
  const maxAttempts = getMaxAttempts(game.length);
  const status: GameStatus = jamo === game.answer_jamo ? "won" : attempts >= maxAttempts ? "lost" : "playing";
  const finishedAt = status === "playing" ? null : now;

  // 두 문장 모두 읽었던 시도 횟수를 조건으로 걸어, 동시에 제출돼도 한 번만 반영한다.
  const [, updated] = await db.batch([
    db.prepare(
      `INSERT INTO guesses (game_id, turn, jamo, result, created_at)
       SELECT id, ?, ?, ?, ? FROM games WHERE id = ? AND status = 'playing' AND attempts = ?`,
    ).bind(attempts, jamo, result, now, game.id, game.attempts),
    db.prepare("UPDATE games SET attempts = ?, status = ?, finished_at = ? WHERE id = ? AND status = 'playing' AND attempts = ?")
      .bind(attempts, status, finishedAt, game.id, game.attempts),
  ]);
  if (updated!.meta.changes === 0) throw new ApiError("CONFLICT");

  return { result, attempts, maxAttempts, status, ...reveal({ ...game, status, finished_at: finishedAt }) };
}
