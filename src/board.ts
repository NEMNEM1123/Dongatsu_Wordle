import type { GuessRow } from "../shared/api.ts";
import { h } from "./dom.ts";

export const MARK_LABELS: Record<string, string> = { G: "자리까지 맞음", Y: "다른 자리에 있음", X: "없음" };
const CLASSES: Record<string, string> = { G: "correct", Y: "present", X: "absent" };
const RANK: Record<string, number> = { X: 1, Y: 2, G: 3 };
// style.css의 .flip 애니메이션 시간과 FLIP_TIME을 맞춘다.
const FLIP_STEP = 70;
const FLIP_TIME = 250;

export const describeRow = (turn: number, row: GuessRow) =>
  `${turn}번째 추측: ` + [...row.jamo].map((jamo, i) => `${jamo} ${MARK_LABELS[row.result[i]!]}`).join(", ");

const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function createBoard(length: number, attempts: number) {
  const rows = Array.from({ length: attempts }, () =>
    h("div", { class: "row", role: "group" }, ...Array.from({ length }, () => h("div", { class: "tile" }))),
  );
  const element = h("div", { class: "board", style: `--n:${length}` }, ...rows);
  const tiles = (index: number) => [...rows[index]!.children] as HTMLElement[];

  function setText(index: number, text: string) {
    tiles(index).forEach((tile, i) => {
      tile.textContent = text[i] ?? "";
      tile.classList.toggle("filled", i < text.length);
    });
  }

  function paint(tile: HTMLElement, mark: string) {
    tile.classList.add(CLASSES[mark]!);
    tile.setAttribute("aria-label", `${tile.textContent} ${MARK_LABELS[mark]}`);
  }

  return {
    element,
    setText,
    fill(index: number, row: GuessRow) {
      setText(index, row.jamo);
      tiles(index).forEach((tile, i) => paint(tile, row.result[i]!));
      rows[index]!.setAttribute("aria-label", describeRow(index + 1, row));
    },
    /** 왼쪽부터 차례로 뒤집으며 색을 입힌다. */
    async reveal(index: number, row: GuessRow) {
      setText(index, row.jamo);
      rows[index]!.setAttribute("aria-label", describeRow(index + 1, row));
      const still = reducedMotion();
      tiles(index).forEach((tile, i) => {
        const delay = still ? 0 : i * FLIP_STEP;
        if (!still) {
          tile.style.animationDelay = `${delay}ms`;
          tile.classList.add("flip");
        }
        // 뒤집기 중간에 색을 바꾼다.
        setTimeout(() => paint(tile, row.result[i]!), still ? 0 : delay + FLIP_TIME / 2);
      });
      await new Promise((resolve) => setTimeout(resolve, still ? 0 : (length - 1) * FLIP_STEP + FLIP_TIME));
    },
    shake(index: number) {
      const row = rows[index]!;
      row.classList.remove("shake");
      void row.offsetWidth;
      row.classList.add("shake");
    },
  };
}

/** 자모마다 지금까지 받은 가장 좋은 결과 */
export function bestMarks(guesses: GuessRow[]): Map<string, string> {
  const best = new Map<string, string>();
  for (const { jamo, result } of guesses) {
    [...jamo].forEach((key, i) => {
      const mark = result[i]!;
      if ((RANK[mark] ?? 0) > (RANK[best.get(key) ?? ""] ?? 0)) best.set(key, mark);
    });
  }
  return best;
}

export function paintKeys(keyboard: HTMLElement, guesses: GuessRow[]) {
  const marks = bestMarks(guesses);
  for (const key of keyboard.querySelectorAll<HTMLButtonElement>("button[data-jamo]")) {
    const jamo = key.dataset.jamo!;
    const mark = marks.get(jamo);
    key.classList.remove(...Object.values(CLASSES));
    if (mark) key.classList.add(CLASSES[mark]!);
    key.setAttribute("aria-label", mark ? `${jamo} ${MARK_LABELS[mark]}` : jamo);
  }
}
