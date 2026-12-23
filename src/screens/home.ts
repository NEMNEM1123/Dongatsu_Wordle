import type { EndlessResponse, MeResponse, PuzzleResponse } from "../../shared/api.ts";
import { MODE_NAMES, PUZZLE_LENGTH, PUZZLE_MODES, type PuzzleMode } from "../../shared/constants.ts";
import { rankOf } from "../../shared/rank.ts";
import { api, RequestError } from "../api.ts";
import type { Screen } from "../app.ts";
import { h } from "../dom.ts";
import { emblem } from "../emblem.ts";
import { lengthPicker } from "./lengths.ts";

/** 카드에 보여줄 상태 문구와 버튼 문구 */
async function puzzleState(mode: PuzzleMode): Promise<{ text: string; action?: string }> {
  try {
    const { game } = await api<PuzzleResponse>(`/puzzle/${mode}`);
    if (!game) return { text: "아직 안 했어요", action: "시작하기" };
    if (game.status === "playing") return { text: "진행 중", action: "이어하기" };
    const text = game.status === "won" ? `완료 · ${game.attempts}번 만에 성공` : "완료 · 실패";
    return { text, action: "결과 보기" };
  } catch (error) {
    if (error instanceof RequestError && error.code === "NO_PUZZLE") return { text: "문제 준비 중" };
    throw error;
  }
}

/** 내 티어와 다음 단계까지 남은 LP. 누르면 통계로 간다. */
function profile({ nickname, lp }: MeResponse) {
  const rank = rankOf(lp);
  const ratio = rank.need === null ? 1 : rank.into / rank.need;
  return h(
    "a",
    { class: `profile tier-${rank.id}`, href: "#/stats" },
    emblem(rank),
    h("div", { class: "profile-body" },
      h("span", { class: "profile-name" }, nickname),
      h("strong", {}, rank.label),
      h("div", { class: "lp-bar", "aria-hidden": "true" }, h("div", { class: "lp-fill", style: `width:${ratio * 100}%` })),
      h("span", { class: "profile-lp" },
        rank.need === null ? `누적 ${lp} LP` : `다음 단계까지 ${rank.need - rank.into} LP · 누적 ${lp} LP`)),
  );
}

export async function homeScreen(screen: Screen) {
  const [me, daily, challenge, endless] = await Promise.all([
    api<MeResponse>("/me"),
    puzzleState("daily"),
    puzzleState("challenge"),
    api<EndlessResponse>("/endless"),
  ]);
  if (!screen.alive()) return;

  const states = { daily, challenge };
  const badge = (text: string) => h("span", { class: "badge", "aria-hidden": "true" }, text);
  const heading = (mark: string, title: string, sub: string) =>
    h("div", { class: "card-head" }, badge(mark),
      h("div", {}, h("strong", {}, title), h("span", { class: "sub" }, sub)));

  screen.main.classList.add("home");
  screen.main.append(
    profile(me),
    ...PUZZLE_MODES.map((mode) => {
      const { text, action } = states[mode];
      const length = PUZZLE_LENGTH[mode];
      return h(
        "a",
        { class: `card mode mode-${mode}`, href: `#/${mode}` },
        heading(String(length), MODE_NAMES[mode], `${length}칸 · 1번의 기회`),
        h("span", { class: action === "결과 보기" ? "state done" : "state" }, text),
        action && h("span", { class: action === "결과 보기" ? "btn" : "btn primary" }, action),
      );
    }),
    h(
      "section",
      { class: "card mode-endless" },
      heading("∞", MODE_NAMES.endless, "칸 수를 골라 몇 판이든"),
      lengthPicker(screen, endless),
    ),
  );
}
