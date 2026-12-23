import type { Rank } from "../shared/rank.ts";

const NS = "http://www.w3.org/2000/svg";

function shape(tag: string, attributes: Record<string, string>) {
  const element = document.createElementNS(NS, tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  return element;
}

/** 티어 문장. 골드부터 날개, 마스터부터 왕관이 붙는다. 색은 style.css의 .tier-* 에서 정한다. */
export function emblem(rank: Rank) {
  const svg = shape("svg", { viewBox: "0 0 64 64", class: `emblem tier-${rank.id}`, "aria-hidden": "true" });
  const add = (d: string, part: string) => svg.append(shape("path", { d, class: part }));

  if (rank.tier >= 3) {
    add("M17 19 2 13l5 12-4 1 7 9-3 2 12 8z", "wing");
    add("M47 19l15-6-5 12 4 1-7 9 3 2-12 8z", "wing");
  }
  add("M32 8 51 17v19c0 10-8 18-19 24-11-6-19-14-19-24V17z", "rim");
  add("M32 13 46 20v16c0 7-5.500 13-14 18z", "dark");
  add("M32 13 18 20v16c0 7 5.500 13 14 18z", "light");
  if (rank.tier >= 6) add("M21 12 19 1l8 6 5-7 5 7 8-6-2 11-11-4z", "crown");

  const text = shape("text", { x: "32", y: "38", "text-anchor": "middle" });
  text.textContent = rank.division;
  svg.append(text);
  return svg;
}
