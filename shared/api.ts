import type { Mode } from "./constants.ts";

export type GameStatus = "playing" | "won" | "lost";

export interface GuessRow {
  jamo: string;
  result: string;
}

/** 맞혀서 받은 LP와 지금까지의 합계 */
export interface LpGain {
  gained: number;
  total: number;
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
  /** 맞힌 판만 채운다. */
  lp: LpGain | null;
}

export interface GuessResponse {
  result: string;
  attempts: number;
  maxAttempts: number;
  status: GameStatus;
  answer: string | null;
  elapsedMs: number | null;
  lp: LpGain | null;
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

/** 한국 날짜 하루 동안 끝낸 판의 기록 */
export interface DayRecord {
  date: string;
  played: number;
  wins: number;
  lp: number;
}

export interface MeResponse {
  nickname: string;
  /** 누적 LP */
  lp: number;
  stats: Record<Mode, ModeStats>;
  /** 서버 기준 한국 날짜 */
  today: string;
  /** 최근 HISTORY_DAYS일 가운데 끝낸 판이 있는 날. 날짜순. */
  days: DayRecord[];
}

export type LeaderboardSort = "attempts" | "time" | "wins" | "rate" | "played";

/** 매일의 단어 순위를 세는 기간. today는 한국 시간으로 오늘 끝낸 판. */
export type LeaderboardPeriod = "all" | "today";

export interface LeaderboardRow {
  rank: number;
  nickname: string;
  me: boolean;
  /** 누적 LP. 티어를 정한다. */
  lp: number;
  /** 매일의 단어에서는 맞힌 판 중 최소 시도 횟수. 맞힌 판이 없으면 null. */
  attempts?: number | null;
  /** 매일의 단어에서는 맞힌 판 중 최단 시간. 맞힌 판이 없으면 null. */
  elapsedMs?: number | null;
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
