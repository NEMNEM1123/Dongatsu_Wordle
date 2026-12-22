import { describe, expect, it } from "vitest";
import { getMaxAttempts, LENGTHS } from "../shared/constants.ts";
import { addDays, daysBetween, kstDate, msUntilNextKstMidnight } from "../shared/date.ts";
import { decompose, isJamoString } from "../shared/jamo.ts";
import { judge } from "../shared/judge.ts";

describe("decompose", () => {
  it.each([
    ["사과", "ㅅㅏㄱㅗㅏ", 5],
    ["의자", "ㅇㅡㅣㅈㅏ", 5],
    ["신공", "ㅅㅣㄴㄱㅗㅇ", 6],
    ["봉황", "ㅂㅗㅇㅎㅗㅏㅇ", 7],
    ["꿀벌", "ㄱㄱㅜㄹㅂㅓㄹ", 7],
    ["돈가스", "ㄷㅗㄴㄱㅏㅅㅡ", 7],
    ["햄버거", "ㅎㅏㅣㅁㅂㅓㄱㅓ", 8],
    ["닭", "ㄷㅏㄹㄱ", 4],
  ])("%s", (word, jamo, length) => {
    expect(decompose(word)).toBe(jamo);
    expect(decompose(word)).toHaveLength(length);
  });

  it("NFD 입력도 같게 푼다", () => {
    expect(decompose("사과".normalize("NFD"))).toBe("ㅅㅏㄱㅗㅏ");
  });

  it("완성형이 아니면 null", () => {
    for (const word of ["", "ㅅㅏ", "abc", "사 과", "사과1"]) expect(decompose(word)).toBeNull();
  });

  it("기본 자모만 허용", () => {
    expect(isJamoString("ㅅㅏㄱㅗㅏ")).toBe(true);
    for (const value of ["", "ㅐ", "ㄲ", "사", "a"]) expect(isJamoString(value)).toBe(false);
  });
});

describe("judge", () => {
  it.each([
    ["사과", "가방", "YGXYX"],
    ["사공", "가방", "YGXXG"],
    ["시작", "가방", "YXXGX"],
    ["사과", "사과", "GGGGG"],
  ])("정답 %s, 입력 %s", (answer, guess, result) => {
    expect(judge(decompose(answer)!, decompose(guess)!)).toBe(result);
  });
});

describe("기회 수", () => {
  it("칸 수와 같다", () => {
    for (const length of LENGTHS) expect(getMaxAttempts(length)).toBe(length);
  });
});

describe("한국 날짜", () => {
  const before = Date.parse("2026-12-22T14:59:59.999Z");
  const after = Date.parse("2026-12-22T15:00:00.000Z");

  it("한국 시간 자정에 날짜가 바뀐다", () => {
    expect(kstDate(before)).toBe("2026-12-22");
    expect(kstDate(after)).toBe("2026-12-23");
  });

  it("자정까지 남은 시간", () => {
    expect(msUntilNextKstMidnight(before)).toBe(1);
    expect(msUntilNextKstMidnight(after)).toBe(24 * 60 * 60 * 1000);
  });

  it("날짜 계산", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(daysBetween("2026-12-31", "2027-01-02")).toBe(2);
  });
});
