import type { Mode } from "./constants.ts";

export type GameStatus = "playing" | "won" | "lost";

export interface GuessRow {
  jamo: string;
  result: string;
}

export interface GameView {
  id: number;
  length: number;
  maxAttempts: number;
  status: GameStatus;
  attempts: number;
  guesses: GuessRow[];
  /** 판이 끝난 뒤에만 채운다. */
  answer: string | null;
  elapsedMs: number | null;
}

export interface GuessResponse {
  result: string;
  attempts: number;
  maxAttempts: number;
  status: GameStatus;
  answer: string | null;
  elapsedMs: number | null;
}

export interface PuzzleResponse {
  date: string;
  number: number;
  length: number;
  maxAttempts: number;
  nextInMs: number;
  game: GameView | null;
}

export interface EndlessResponse {
  game: GameView | null;
  lastLength: number | null;
}

export interface ModeStats {
  played: number;
  wins: number;
  rate: number;
  /** 시도 횟수별 정답 판 수 */
  distribution: Record<string, number>;
}

export interface MeResponse {
  nickname: string;
  stats: Record<Mode, ModeStats>;
}

export type LeaderboardSort = "attempts" | "time" | "wins" | "rate";

export interface LeaderboardRow {
  rank: number;
  nickname: string;
  me: boolean;
  attempts?: number;
  elapsedMs?: number;
  wins?: number;
  rate?: number;
  played?: number;
}

export interface LeaderboardResponse {
  mode: Mode;
  sort: LeaderboardSort;
  rows: LeaderboardRow[];
  mine: LeaderboardRow | null;
}
