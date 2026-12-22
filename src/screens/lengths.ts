import type { EndlessResponse } from "../../shared/api.ts";
import { LENGTHS } from "../../shared/constants.ts";
import { api } from "../api.ts";
import { go, type Screen, showError } from "../app.ts";
import { button, h, openDialog } from "../dom.ts";

const LAST_LENGTH = "endlessLength";

async function start(length: number, forfeit: boolean) {
  try {
    await api("/endless/start", { length, forfeit });
    go("#/endless");
  } catch (error) {
    showError(error);
  }
}

/** 매일의 단어의 칸 수 선택과 시작 버튼 */
export function lengthPicker(_screen: Screen, { game, lastLength }: EndlessResponse) {
  const saved = Number(localStorage.getItem(LAST_LENGTH));
  let selected = (LENGTHS as readonly number[]).includes(saved) ? saved : (lastLength ?? LENGTHS[0]);

  const chips = LENGTHS.map((length) =>
    button(`${length}칸`, () => {
      selected = length;
      localStorage.setItem(LAST_LENGTH, String(length));
      update();
    }, { class: "chip" }),
  );
  const update = () => chips.forEach((chip, i) => chip.setAttribute("aria-pressed", String(LENGTHS[i] === selected)));
  update();

  const confirmForfeit = () => {
    const dialog = openDialog(
      "새 판을 시작할까요?",
      h("p", {}, "진행 중인 판은 실패로 기록돼요."),
      button("포기하고 새로 시작", () => {
        dialog.close();
        void start(selected, true);
      }, { class: "btn primary" }),
    );
  };

  return h(
    "div",
    { class: "picker" },
    h("div", { class: "chips", role: "group", "aria-label": "칸 수" }, ...chips),
    game && h("a", { class: "btn primary", href: "#/endless" }, `이어하기 (${game.length}칸)`),
    game
      ? button("새 판 시작", confirmForfeit, { class: "btn" })
      : button("시작", () => void start(selected, false), { class: "btn primary" }),
  );
}
