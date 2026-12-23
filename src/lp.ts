import { rankOf } from "../shared/rank.ts";
import { h } from "./dom.ts";
import { emblem } from "./emblem.ts";

const FILL_MS = 1400;

export function tierBadge(total: number) {
  const rank = rankOf(total);
  return h("span", { class: `tier tier-${rank.id}` }, rank.label);
}

/**
 * 티어와 경험치 막대. gained를 주면 "+n LP"를 보여준다.
 * animate면 이번에 받기 전부터 차오르고, 단계를 넘으면 처음부터 다시 찬다.
 */
export function lpPanel(total: number, gained?: number, animate = false) {
  const before = total - (gained ?? 0);
  const mark = h("span", { class: "lp-mark" });
  const badge = h("span", {});
  const count = h("span", { class: "lp-count" });
  const fill = h("div", { class: "lp-fill" });
  const bar = h("div", { class: "lp-bar", role: "progressbar", "aria-label": "다음 단계까지", "aria-valuemin": 0 }, fill);
  const promoted = h("p", { class: "lp-up", hidden: true }, "승급!");

  const draw = (value: number) => {
    const rank = rankOf(value);
    const ratio = rank.need === null ? 1 : rank.into / rank.need;
    if (badge.textContent !== rank.label) mark.replaceChildren(emblem(rank));
    badge.className = `tier tier-${rank.id}`;
    badge.textContent = rank.label;
    count.textContent = rank.need === null ? `${rank.into} LP` : `${rank.into} / ${rank.need} LP`;
    fill.style.width = `${ratio * 100}%`;
    bar.setAttribute("aria-valuemax", String(rank.need ?? rank.into));
    bar.setAttribute("aria-valuenow", String(rank.into));
    promoted.hidden = !gained || rank.label === rankOf(before).label;
  };

  const panel = h(
    "div",
    { class: "lp" },
    h("div", { class: "lp-head" }, mark, badge, gained !== undefined && h("strong", { class: "lp-gain" }, `+${gained} LP`)),
    bar,
    count,
    promoted,
  );

  if (!animate || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    draw(total);
    return panel;
  }
  draw(before);
  let start: number | undefined;
  const step = (now: number) => {
    if (!panel.isConnected) return;
    start ??= now;
    const t = Math.min(1, (now - start) / FILL_MS);
    draw(Math.round(before + (total - before) * (1 - (1 - t) ** 3)));
    if (t < 1) requestAnimationFrame(step);
  };
  // 창이 뜨는 동안 잠깐 기다렸다가 채운다.
  setTimeout(() => requestAnimationFrame(step), 350);
  return panel;
}
