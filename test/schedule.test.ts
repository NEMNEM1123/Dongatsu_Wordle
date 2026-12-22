import { describe, expect, it } from "vitest";
import { buildWords, parseWordFile, planSchedule } from "../scripts/schedule.ts";

const answers = buildWords(
  ["사과", "의자", "하늘", "신발", "연필", "안경"],
  ["사과", "의자", "하늘", "신발", "연필", "안경"],
);

describe("단어 목록", () => {
  it("주석을 빼고 읽는다", () => {
    expect(parseWordFile("# 설명\n사과 의자\r\n\n하늘\n")).toEqual(["사과", "의자", "하늘"]);
  });

  it("5~8칸 한글만 남긴다", () => {
    expect(buildWords(["사과", "닭", "abc", "아이스크림"], []).map((row) => row.word)).toEqual(["사과"]);
  });

  it("정답이 입력 가능 목록에 없으면 실패하고, 오류에 단어를 남기지 않는다", () => {
    expect(() => buildWords(["의자"], ["사과"])).toThrow(/^[^사]*$/);
  });
});

describe("출제 일정", () => {
  it("오늘까지의 일정은 덮어쓰지 않는다", () => {
    const existing = [
      { mode: "daily" as const, date: "2026-12-20", jamo: "ㅅㅏㄱㅗㅏ" },
      { mode: "daily" as const, date: "2026-12-22", jamo: "ㅇㅡㅣㅈㅏ" },
    ];
    const plan = planSchedule(existing, answers, "2026-12-22", 2);
    const daily = plan.filter((p) => p.mode === "daily");
    expect(daily.map((p) => [p.date, p.number])).toEqual([["2026-12-23", 4]]);
    expect(daily[0]!.word).toBe("하늘");
    expect(plan.filter((p) => p.mode === "challenge").map((p) => p.date)).toEqual(["2026-12-22", "2026-12-23"]);
  });

  it("5칸은 오늘의 단어, 6칸은 챌린지에 넣는다", () => {
    for (const puzzle of planSchedule([], answers, "2026-12-22", 3)) {
      expect(puzzle.length).toBe(puzzle.mode === "daily" ? 5 : 6);
    }
  });
});
