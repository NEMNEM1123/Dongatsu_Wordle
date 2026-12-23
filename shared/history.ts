import type { DayRecord } from "./api.ts";
import { addDays } from "./date.ts";

/** 달력 색의 단계. 그날 맞힌 문제 수가 0, 1, 2, 3~4, 5개 이상. */
export const heatLevel = (solved: number) => (solved >= 5 ? 4 : solved >= 3 ? 3 : solved);

/** today까지 count일을 날짜순으로. 기록이 없는 날은 0으로 채운다. */
export function fillDays(days: DayRecord[], today: string, count: number): DayRecord[] {
  const found = new Map(days.map((day) => [day.date, day]));
  return Array.from({ length: count }, (_, i) => {
    const date = addDays(today, i - count + 1);
    return found.get(date) ?? { date, played: 0, wins: 0, lp: 0 };
  });
}

/** 일요일이 0. */
export const weekday = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay();
