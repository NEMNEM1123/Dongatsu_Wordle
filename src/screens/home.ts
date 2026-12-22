import type { EndlessResponse, PuzzleResponse } from "../../shared/api.ts";
import { MODE_NAMES, PUZZLE_MODES, type PuzzleMode } from "../../shared/constants.ts";
import { api, RequestError } from "../api.ts";
import type { Screen } from "../app.ts";
import { h } from "../dom.ts";
import { lengthPicker } from "./lengths.ts";

async function puzzleState(mode: PuzzleMode): Promise<string> {
  try {
    const { game } = await api<PuzzleResponse>(`/puzzle/${mode}`);
    if (!game) return "아직 안 했어요";
    if (game.status === "playing") return "진행 중";
    return game.status === "won" ? `완료 · ${game.attempts}번 만에 성공` : "완료 · 실패";
  } catch (error) {
    if (error instanceof RequestError && error.code === "NO_PUZZLE") return "문제 준비 중";
    throw error;
  }
}

export async function homeScreen(screen: Screen) {
  const [daily, challenge, endless] = await Promise.all([
    puzzleState("daily"),
    puzzleState("challenge"),
    api<EndlessResponse>("/endless"),
  ]);
  if (!screen.alive()) return;

  const states = { daily, challenge };
  const sizes = { daily: "5칸 · 5번", challenge: "6칸 · 6번" };
  screen.main.append(
    ...PUZZLE_MODES.map((mode) =>
      h(
        "a",
        { class: "card mode", href: `#/${mode}` },
        h("strong", {}, MODE_NAMES[mode]),
        h("span", { class: "sub" }, sizes[mode]),
        h("span", { class: "state" }, states[mode]),
      ),
    ),
    h(
      "section",
      { class: "card" },
      h("strong", {}, MODE_NAMES.endless),
      h("span", { class: "sub" }, "칸 수를 골라 몇 판이든"),
      lengthPicker(screen, endless),
    ),
  );
}
