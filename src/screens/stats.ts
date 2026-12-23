import type { MeResponse, ModeStats } from "../../shared/api.ts";
import { MODE_NAMES, type Mode } from "../../shared/constants.ts";
import { api } from "../api.ts";
import type { Screen } from "../app.ts";
import { h, percent } from "../dom.ts";
import { activityCard, trendCards } from "../history.ts";
import { lpPanel } from "../lp.ts";

function modeCard(mode: Mode, stats: ModeStats) {
  const entries = Object.entries(stats.distribution);
  const max = Math.max(1, ...entries.map(([, count]) => count));
  const figure = (label: string, value: string) => h("div", {}, h("dt", {}, label), h("dd", {}, value));
  return h(
    "section",
    { class: "card" },
    h("strong", {}, MODE_NAMES[mode]),
    h("dl", { class: "summary" }, figure("플레이", String(stats.played)), figure("정답", String(stats.wins)), figure("정답률", percent(stats.rate))),
    entries.length > 0 && h(
      "ul",
      { class: "bars", "aria-label": "시도 횟수 분포" },
      ...entries.map(([attempts, count]) =>
        h("li", {},
          h("span", {}, `${attempts}번`),
          h("span", { class: "bar", style: `--w:${(count / max) * 100}%` }, String(count)),
        ),
      ),
    ),
  );
}

export async function statsScreen(screen: Screen) {
  const me = await api<MeResponse>("/me");
  if (!screen.alive()) return;
  screen.main.append(
    h("h1", {}, `${me.nickname}의 통계`),
    h("section", { class: "card" }, h("strong", {}, "티어"), lpPanel(me.lp), h("p", { class: "notice" }, `누적 ${me.lp} LP`)),
    activityCard(me.days, me.today),
    ...trendCards(me.days, me.today),
    ...(["daily", "challenge", "endless"] as const).map((mode) => modeCard(mode, me.stats[mode])),
  );
  // 달력은 최근 날짜가 보이게 오른쪽 끝에서 시작한다.
  const calendar = screen.main.querySelector(".heat-scroll")!;
  calendar.scrollLeft = calendar.scrollWidth;
}
