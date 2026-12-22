import type { LeaderboardResponse, LeaderboardRow, LeaderboardSort } from "../../shared/api.ts";
import { LENGTHS, MIN_GAMES_FOR_RATE, type Mode, MODE_NAMES } from "../../shared/constants.ts";
import { api } from "../api.ts";
import { type Screen, showError } from "../app.ts";
import { button, formatDuration, h, percent } from "../dom.ts";

const SORTS: Record<Mode, [LeaderboardSort, string][]> = {
  daily: [["attempts", "시도 횟수"], ["time", "걸린 시간"]],
  challenge: [["attempts", "시도 횟수"], ["time", "걸린 시간"]],
  endless: [["wins", "정답 횟수"], ["rate", "정답률"]],
};

function table(mode: Mode, rows: LeaderboardRow[]) {
  const columns: [string, (row: LeaderboardRow) => string][] = [
    ["순위", (r) => String(r.rank)],
    ["닉네임", (r) => r.nickname],
    ...(mode === "endless"
      ? [
          ["정답", (r: LeaderboardRow) => String(r.wins)],
          ["정답률", (r: LeaderboardRow) => percent(r.rate!)],
          ["끝낸 판", (r: LeaderboardRow) => String(r.played)],
        ] as [string, (row: LeaderboardRow) => string][]
      : [
          ["시도", (r: LeaderboardRow) => String(r.attempts)],
          ["시간", (r: LeaderboardRow) => formatDuration(r.elapsedMs!)],
        ] as [string, (row: LeaderboardRow) => string][]),
  ];
  return h(
    "table",
    {},
    h("thead", {}, h("tr", {}, ...columns.map(([title]) => h("th", { scope: "col" }, title)))),
    h("tbody", {}, ...rows.map((row) =>
      h("tr", { class: row.me ? "me" : undefined }, ...columns.map(([, value]) => h("td", {}, value(row)))),
    )),
  );
}

export function rankScreen(screen: Screen, initial: Mode) {
  let mode = initial;
  let sort = SORTS[mode][0]![0];
  let request = 0;
  const saved = Number(localStorage.getItem("endlessLength"));
  let length: number = (LENGTHS as readonly number[]).includes(saved) ? saved : LENGTHS[0];
  const lengths = h("div", { class: "chips", role: "group", "aria-label": "칸 수" });
  const tabs = h("div", { class: "chips", role: "group", "aria-label": "모드" });
  const sorts = h("div", { class: "chips", role: "group", "aria-label": "정렬" });
  const body = h("div", { class: "board-list" });

  async function load() {
    tabs.replaceChildren(...(Object.keys(SORTS) as Mode[]).map((value) =>
      button(MODE_NAMES[value], () => {
        mode = value;
        sort = SORTS[value][0]![0];
        void load();
      }, { class: "chip", "aria-pressed": String(value === mode) }),
    ));
    sorts.replaceChildren(...SORTS[mode].map(([value, label]) =>
      button(label, () => {
        sort = value;
        void load();
      }, { class: "chip", "aria-pressed": String(value === sort) }),
    ));

    lengths.hidden = mode !== "endless";
    lengths.replaceChildren(...LENGTHS.map((value) =>
      button(`${value}칸`, () => {
        length = value;
        void load();
      }, { class: "chip", "aria-pressed": String(value === length) }),
    ));

    const id = ++request;
    try {
      const data = await api<LeaderboardResponse>(`/leaderboard?mode=${mode}&sort=${sort}${mode === "endless" ? `&length=${length}` : ""}`);
      if (!screen.alive() || id !== request) return;
      const outside = data.mine && !data.rows.some((row) => row.me) ? data.mine : null;
      body.replaceChildren(
        data.rows.length ? table(mode, data.rows) : h("p", {}, "아직 기록이 없어요"),
        ...(outside ? [h("h2", {}, "내 순위"), table(mode, [outside])] : []),
        ...(sort === "rate" ? [h("p", { class: "notice" }, `${length}칸을 ${MIN_GAMES_FOR_RATE}판 이상 끝낸 사람만 올라가요`)] : []),
      );
    } catch (error) {
      showError(error);
    }
  }

  screen.main.append(h("h1", {}, "순위"), tabs, lengths, sorts, body);
  void load();
}
