import { describe, expect, it } from "vitest";
import { jamoForKey, KEY_ROWS, typeJamo } from "../src/input.ts";
import { shareText } from "../src/share.ts";

describe("실제 키보드", () => {
  it("두벌식 자리를 자모로 바꾼다", () => {
    expect(jamoForKey("KeyR", false)).toBe("ㄱ");
    expect(jamoForKey("KeyO", false)).toBe("ㅏㅣ");
    expect(jamoForKey("KeyP", false)).toBe("ㅓㅣ");
    expect(jamoForKey("KeyO", true)).toBe("ㅑㅣ");
    expect(jamoForKey("KeyP", true)).toBe("ㅕㅣ");
    expect(jamoForKey("KeyT", true)).toBe("ㅅㅅ");
    expect(jamoForKey("KeyK", true)).toBe("ㅏ");
    expect(jamoForKey("Digit1", false)).toBeNull();
  });

  it("남은 칸이 부족하면 넣지 않는다", () => {
    expect(typeJamo("ㅅㅏㄱㅗ", "ㅏㅣ", 5)).toBe("ㅅㅏㄱㅗ");
    expect(typeJamo("ㅅㅏㄱ", "ㅏㅣ", 5)).toBe("ㅅㅏㄱㅏㅣ");
  });

  it("화면 자판은 자모 24개", () => {
    expect(KEY_ROWS.flat().filter((key) => key.length === 1)).toHaveLength(24);
  });
});

describe("공유 문구", () => {
  const url = "https://example.com";

  it("성공", () => {
    expect(shareText({ mode: "daily", number: 12, length: 5, status: "won", results: ["YGXYX", "GGXGX", "GGGGG"], url })).toBe(
      "오늘의 돈가스\n오늘의 단어 #12 3/5\n🟨🟩⬜🟨⬜\n🟩🟩⬜🟩⬜\n🟩🟩🟩🟩🟩\nhttps://example.com",
    );
  });

  it("실패와 매일의 단어", () => {
    expect(shareText({ mode: "endless", length: 7, status: "lost", results: [], url })).toContain("매일의 단어 7칸 X/7");
    expect(shareText({ mode: "challenge", number: 3, length: 6, status: "won", results: ["GGGGGG"], url })).toContain("오늘의 챌린지 #3 1/6");
  });
});
