import type { DayRecord } from "../shared/api.ts";
import { HISTORY_DAYS } from "../shared/constants.ts";
import { fillDays, heatLevel, weekday } from "../shared/history.ts";
import { h, percent } from "./dom.ts";

export const TREND_DAYS = 30;

const monthOf = (date: string) => Number(date.slice(5, 7));
const label = (date: string) => `${monthOf(date)}월 ${Number(date.slice(8))}일`;

/** 가리키거나 누른 칸의 값을 글로 보여준다. 휴대폰에는 마우스를 올리는 동작이 없어서다. */
function pointable(element: HTMLElement, text: string, readout: HTMLElement, rest: string) {
  const show = () => (readout.textContent = text);
  element.setAttribute("aria-label", text);
  element.addEventListener("pointerenter", show);
  element.addEventListener("focus", show);
  element.addEventListener("click", show);
  element.addEventListener("pointerleave", () => (readout.textContent = rest));
  return element;
}

export function activityCard(records: DayRecord[], today: string) {
  const days = fillDays(records, today, HISTORY_DAYS);
  const solved = days.reduce((sum, day) => sum + day.wins, 0);
  const active = days.filter((day) => day.wins > 0).length;
  const rest = `최근 1년 ${solved}문제 해결 · ${active}일`;
  const readout = h("p", { class: "readout" }, rest);

  // 한 열이 한 주다. 첫 줄은 달 이름, 그 아래는 일요일부터 토요일.
  const grid = h("div", { class: "heat" });
  const offset = weekday(days[0]!.date);
  let labelled = -3;
  days.forEach((day, i) => {
    const column = Math.floor((offset + i) / 7) + 1;
    // 달 이름은 그 달의 1일이 든 주에 붙인다. 앞 이름과 겹치면 건너뛴다.
    if (day.date.endsWith("-01") && column - labelled >= 3) {
      labelled = column;
      grid.append(h("span", { class: "heat-month", style: `grid-column:${column};grid-row:1` }, `${monthOf(day.date)}월`));
    }
    const cell = h("button", {
      type: "button",
      class: `day level-${heatLevel(day.wins)}`,
      style: `grid-column:${column};grid-row:${weekday(day.date) + 2}`,
      // 365칸을 모두 탭으로 지나가지 않게 기록이 있는 날만 넣는다.
      tabindex: day.played ? 0 : -1,
    });
    grid.append(pointable(cell, `${label(day.date)}: ${day.wins}문제 해결`, readout, rest));
  });

  return h(
    "section",
    { class: "card" },
    h("strong", {}, "풀이 달력"),
    h("div", { class: "heat-scroll" }, grid),
    h("div", { class: "legend", "aria-hidden": "true" }, "적음", ...[0, 1, 2, 3, 4].map((level) => h("i", { class: `level-${level}` })), "많음"),
    readout,
  );
}

function chart(
  title: string,
  days: DayRecord[],
  ticks: string[],
  rest: string,
  column: (day: DayRecord) => [string, HTMLElement | null],
  line: SVGElement,
) {
  const readout = h("p", { class: "readout" }, rest);
  const plot = h("div", { class: "plot" });
  plot.append(line);
  for (const day of days) {
    const [text, mark] = column(day);
    const slot = h("button", { type: "button", class: "column", tabindex: day.played ? 0 : -1 }, mark);
    plot.append(pointable(slot, `${label(day.date)}: ${text}`, readout, rest));
  }
  return h(
    "section",
    { class: "card" },
    h("strong", {}, title),
    h(
      "div",
      { class: "chart" },
      h("div", { class: "y-axis", "aria-hidden": "true" }, ...ticks.map((tick) => h("span", {}, tick))),
      plot,
      h("div", { class: "x-axis" }, h("span", {}, label(days[0]!.date)), h("span", {}, "오늘")),
    ),
    readout,
  );
}

/** 날짜 사이를 잇는 선. 값은 0~1이고, null인 날에서는 끊는다. */
function trendLine(values: (number | null)[]) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", `0 0 ${values.length} 1`);
  svg.setAttribute("preserveAspectRatio", "none");
  svg.setAttribute("aria-hidden", "true");
  let points: string[] = [];
  const flush = () => {
    if (points.length > 1) {
      const line = document.createElementNS(ns, "polyline");
      line.setAttribute("points", points.join(" "));
      svg.append(line);
    }
    points = [];
  };
  values.forEach((value, i) => {
    if (value === null) flush();
    else points.push(`${i + 0.5},${1 - value}`);
  });
  flush();
  return svg;
}

export function trendCards(records: DayRecord[], today: string) {
  const days = fillDays(records, today, TREND_DAYS);
  const sum = (key: "played" | "wins" | "lp") => days.reduce((total, day) => total + day[key], 0);
  const [played, wins, lp] = [sum("played"), sum("wins"), sum("lp")];
  // 세로축 끝은 가장 많이 받은 날을 100 단위로 올린 값이다.
  const top = Math.max(100, Math.ceil(Math.max(...days.map((day) => day.lp)) / 100) * 100);

  const dot = (ratio: number) => h("span", { class: "dot", style: `--h:${ratio * 100}%` });

  return [
    chart(`LP 상승폭 (최근 ${TREND_DAYS}일)`, days, [String(top), String(top / 2), "0"], `합계 +${lp} LP`, (day) => [
      `+${day.lp} LP`,
      day.lp ? dot(day.lp / top) : null,
    ], trendLine(days.map((day) => day.lp / top))),
    chart(
      `정답률 (최근 ${TREND_DAYS}일)`,
      days,
      ["100%", "50%", "0%"],
      played ? `평균 ${percent(wins / played)} (${wins}/${played}판)` : "끝낸 판이 없어요",
      (day) => day.played
        ? [`${percent(day.wins / day.played)} (${day.wins}/${day.played}판)`, dot(day.wins / day.played)]
        : ["끝낸 판 없음", null],
      trendLine(days.map((day) => (day.played ? day.wins / day.played : null))),
    ),
  ];
}
