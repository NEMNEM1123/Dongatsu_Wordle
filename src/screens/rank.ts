import type { LeaderboardPeriod, LeaderboardResponse, LeaderboardRow, LeaderboardSort } from "../../shared/api.ts";
import { LENGTHS, MIN_GAMES_FOR_RATE, type Mode, MODE_NAMES } from "../../shared/constants.ts";
import { api } from "../api.ts";
import { type Screen, showError } from "../app.ts";
import { button, formatDuration, h, percent } from "../dom.ts";
import { tierBadge } from "../lp.ts";

const MODES: Mode[] = ["daily", "challenge", "endless"];
const PERIODS: [LeaderboardPeriod, string][] = [["all", "전체 기간"], ["today", "오늘"]];
const defaultSort = (mode: Mode): LeaderboardSort => (mode === "endless" ? "wins" : "attempts");

type Column = {
  title: string;
  value: (row: LeaderboardRow) => string | Node;
  /** 이 열로 순위를 매길 수 있으면 정렬 값과 방향 */
  sort?: [LeaderboardSort, "ascending" | "descending"];
};

const COMMON: Column[] = [
  { title: "순위", value: (r) => String(r.rank) },
  { title: "닉네임", value: (r) => h("div", { class: "player" }, h("span", {}, r.nickname), tierBadge(r.lp)) },
];
const PUZZLE_COLUMNS: Column[] = [
  ...COMMON,
  { title: "시도", value: (r) => String(r.attempts), sort: ["attempts", "ascending"] },
  { title: "시간", value: (r) => formatDuration(r.elapsedMs!), sort: ["time", "ascending"] },
];
const ENDLESS_COLUMNS: Column[] = [
  ...COMMON,
  { title: "최단 시간", value: (r) => (r.elapsedMs == null ? "-" : formatDuration(r.elapsedMs)), sort: ["time", "ascending"] },
  { title: "최소 시도", value: (r) => String(r.attempts ?? "-"), sort: ["attempts", "ascending"] },
  { title: "정답", value: (r) => String(r.wins), sort: ["wins", "descending"] },
  { title: "도전", value: (r) => String(r.played), sort: ["played", "descending"] },
  { title: "정답률", value: (r) => percent(r.rate!), sort: ["rate", "descending"] },
];

/** onSort를 주면 정렬할 수 있는 열 제목이 버튼이 된다. */
function table(mode: Mode, rows: LeaderboardRow[], sort: LeaderboardSort, onSort?: (value: LeaderboardSort) => void) {
  const columns = mode === "endless" ? ENDLESS_COLUMNS : PUZZLE_COLUMNS;
  const heading = ({ title, sort: by }: Column) => {
    if (!by || !onSort) return h("th", { scope: "col" }, title);
    const [value, direction] = by;
    const selected = value === sort;
    const arrow = selected ? (direction === "ascending" ? "▲" : "▼") : "↕";
    return h(
      "th",
      { scope: "col", "aria-sort": selected ? direction : undefined },
      h(
        "button",
        { type: "button", class: "sort", "data-sort": value, onclick: () => onSort(value) },
        title,
        h("span", { "aria-hidden": "true" }, arrow),
      ),
    );
  };
  return h(
    "table",
    { class: mode === "endless" ? "wide" : undefined },
    h("thead", {}, h("tr", {}, ...columns.map(heading))),
    h("tbody", {}, ...rows.map((row) =>
      h("tr", { class: row.me ? "me" : undefined }, ...columns.map(({ value }) => h("td", {}, value(row)))),
    )),
  );
}

export function rankScreen(screen: Screen, initial: Mode) {
  let mode = initial;
  let sort = defaultSort(mode);
  let period: LeaderboardPeriod = "all";
  let request = 0;
  const saved = Number(localStorage.getItem("endlessLength"));
  let length: number = (LENGTHS as readonly number[]).includes(saved) ? saved : LENGTHS[0];
  const periods = h("div", { class: "chips", role: "group", "aria-label": "기간" });
  const lengths = h("div", { class: "chips", role: "group", "aria-label": "칸 수" });
  const tabs = h("div", { class: "chips", role: "group", "aria-label": "모드" });
  const body = h("div", { class: "board-list" });

  async function load() {
    tabs.replaceChildren(...MODES.map((value) =>
      button(MODE_NAMES[value], () => {
        mode = value;
        sort = defaultSort(value);
        // 이전 모드의 열 제목을 누를 수 없게 비운다.
        body.replaceChildren();
        void load();
      }, { class: "chip", "aria-pressed": String(value === mode) }),
    ));

    periods.hidden = mode !== "endless";
    periods.replaceChildren(...PERIODS.map(([value, title]) =>
      button(title, () => {
        period = value;
        void load();
      }, { class: "chip", "aria-pressed": String(value === period) }),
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
      const data = await api<LeaderboardResponse>(`/leaderboard?mode=${mode}&sort=${sort}${mode === "endless" ? `&length=${length}&period=${period}` : ""}`);
      if (!screen.alive() || id !== request) return;
      const outside = data.mine && !data.rows.some((row) => row.me) ? data.mine : null;
      const focused = (document.activeElement as HTMLElement | null)?.dataset.sort;
      const onSort = (value: LeaderboardSort) => {
        sort = value;
        void load();
      };
      body.replaceChildren(
        // 기록이 없어도 다른 기준으로 바꿀 수 있게 열 제목은 항상 보여준다.
        table(mode, data.rows, sort, onSort),
        ...(data.rows.length ? [] : [h("p", {}, "아직 기록이 없어요")]),
        ...(outside ? [h("h2", {}, "내 순위"), table(mode, [outside], sort)] : []),
        ...(sort === "rate" ? [h("p", { class: "notice" }, `${period === "today" ? "오늘 " : ""}${length}칸을 ${MIN_GAMES_FOR_RATE}판 이상 끝낸 사람만 올라가요`)] : []),
      );
      if (focused) body.querySelector<HTMLElement>(`[data-sort="${focused}"]`)?.focus();
    } catch (error) {
      showError(error);
    }
  }

  screen.main.append(h("h1", {}, "순위"), tabs, periods, lengths, body);
  void load();
}
