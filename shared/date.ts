const KST_OFFSET = 9 * 60 * 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;

/** 주어진 시각의 한국 날짜 (YYYY-MM-DD). */
export function kstDate(now: number): string {
  return new Date(now + KST_OFFSET).toISOString().slice(0, 10);
}

/** 주어진 시각이 속한 한국 날짜의 0시. */
export function kstMidnight(now: number): number {
  return now + msUntilNextKstMidnight(now) - DAY;
}

/** 다음 한국 시간 0시까지 남은 밀리초. */
export function msUntilNextKstMidnight(now: number): number {
  return DAY - ((now + KST_OFFSET) % DAY);
}

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY);
}
