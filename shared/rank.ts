import { getMaxAttempts, type Mode } from "./constants.ts";

/** 맞힌 판의 기본 LP. 챌린지 > 오늘의 단어 > 매일의 단어. */
export const LP_BASE: Record<Mode, number> = { challenge: 100, daily: 70, endless: 30 };
/** 시도 보너스와 시간 보너스는 각각 기본 LP의 이 비율까지 준다. */
export const LP_BONUS_RATE = 0.5;
/** 시간 보너스는 0초에 최대이고, 이 시간이 지나면 없다. */
export const LP_TIME_LIMIT_MS = 10 * 60 * 1000;

/** 맞힌 판에서 받는 LP. 적은 시도로, 빨리 맞힐수록 많다. */
export function lpFor(mode: Mode, length: number, attempts: number, elapsedMs: number): number {
  const bonus = LP_BASE[mode] * LP_BONUS_RATE;
  const max = getMaxAttempts(length);
  const fewer = (max - attempts) / (max - 1);
  const faster = Math.max(0, LP_TIME_LIMIT_MS - elapsedMs) / LP_TIME_LIMIT_MS;
  return LP_BASE[mode] + Math.round(bonus * fewer) + Math.round(bonus * faster);
}

export const TIERS = [
  { id: "iron", name: "아이언" },
  { id: "bronze", name: "브론즈" },
  { id: "silver", name: "실버" },
  { id: "gold", name: "골드" },
  { id: "platinum", name: "플레티넘" },
  { id: "diamond", name: "다이아" },
  { id: "master", name: "마스터" },
  { id: "grandmaster", name: "그랜드마스터" },
  { id: "challenger", name: "챌린저" },
] as const;

const DIVISIONS = ["IV", "III", "II", "I"] as const;

/** 한 단계를 올라가는 데 필요한 LP. 아이언 100부터 티어마다 100씩 늘어난다. */
const STEP_LP = 100;

export interface Rank {
  id: (typeof TIERS)[number]["id"];
  /** TIERS에서의 순서. 0이 아이언. */
  tier: number;
  division: (typeof DIVISIONS)[number];
  /** 예: "아이언 IV" */
  label: string;
  /** 이번 단계에서 모은 LP */
  into: number;
  /** 다음 단계까지 필요한 LP. 챌린저 I은 더 올라갈 곳이 없어 null. */
  need: number | null;
}

/** 누적 LP가 속한 티어와 단계. */
export function rankOf(total: number): Rank {
  let into = total;
  for (const [tier, { id, name }] of TIERS.entries()) {
    const need = STEP_LP * (tier + 1);
    for (const [step, division] of DIVISIONS.entries()) {
      const top = tier === TIERS.length - 1 && step === DIVISIONS.length - 1;
      const found = { id, tier, division, label: `${name} ${division}`, into };
      if (top) return { ...found, need: null };
      if (into < need) return { ...found, need };
      into -= need;
    }
  }
  throw new Error("unreachable");
}
