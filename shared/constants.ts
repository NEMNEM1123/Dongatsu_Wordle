export const GAME_TITLE = "오늘의 돈가스";

export const LENGTHS = [5, 6, 7, 8] as const;
export const MIN_LENGTH = LENGTHS[0];
export const MAX_LENGTH = LENGTHS[LENGTHS.length - 1]!;

export const PUZZLE_MODES = ["daily", "challenge"] as const;
export type PuzzleMode = (typeof PUZZLE_MODES)[number];
export type Mode = PuzzleMode | "endless";

export const PUZZLE_LENGTH: Record<PuzzleMode, number> = { daily: 5, challenge: 6 };

export const MODE_NAMES: Record<Mode, string> = {
  daily: "오늘의 단어",
  challenge: "오늘의 챌린지",
  endless: "매일의 단어",
};

/** 기회는 단어의 칸 수와 같다. */
export function getMaxAttempts(length: number): number {
  return length;
}

export const MIN_GAMES_FOR_RATE = 10;
export const LEADERBOARD_SIZE = 50;
export const RECENT_WORD_EXCLUDE = 50;
export const SCHEDULE_EXCLUDE_DAYS = 30;

/** 통계 달력에 보여주는 날 수 */
export const HISTORY_DAYS = 365;
