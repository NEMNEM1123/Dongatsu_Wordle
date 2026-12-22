import type { GameStatus } from "../shared/api.ts";
import { GAME_TITLE, getMaxAttempts, type Mode, MODE_NAMES } from "../shared/constants.ts";

const SQUARES: Record<string, string> = { G: "🟩", Y: "🟨", X: "⬜" };

export interface ShareData {
  mode: Mode;
  number?: number;
  length: number;
  status: GameStatus;
  results: string[];
  url: string;
}

/** 정답과 추측 단어는 넣지 않는다. */
export function shareText({ mode, number, length, status, results, url }: ShareData): string {
  const label = mode === "endless" ? `${MODE_NAMES[mode]} ${length}칸` : `${MODE_NAMES[mode]} #${number}`;
  const score = `${status === "won" ? results.length : "X"}/${getMaxAttempts(length)}`;
  return [
    GAME_TITLE,
    `${label} ${score}`,
    ...results.map((result) => [...result].map((mark) => SQUARES[mark]).join("")),
    url,
  ].join("\n");
}
