import { describe, expect, it } from "vitest";
import { cleanHeadword, extractNouns } from "../scripts/dictionary.ts";

describe("사전 가공", () => {
  it("표제어의 기호를 빼고, 띄어 쓰는 말은 버린다", () => {
    expect(cleanHeadword("돈-가스")).toBe("돈가스");
    expect(cleanHeadword("사과01")).toBe("사과");
    expect(cleanHeadword("사회^생활")).toBe("사회생활");
    expect(cleanHeadword("사회 생활")).toBeNull();
    expect(cleanHeadword("-ㄴ다")).toBeNull();
  });

  it("명사 단어만 고르고 등급을 읽는다", () => {
    const entry = (word: string, partOfSpeech: string, lexicalUnit = "단어", level = "초급") => ({
      Lemma: { feat: { att: "writtenForm", val: word } },
      feat: [
        { att: "partOfSpeech", val: partOfSpeech },
        { att: "lexicalUnit", val: lexicalUnit },
        { att: "vocabularyLevel", val: level },
      ],
    });
    const json = {
      LexicalResource: {
        Lexicon: {
          LexicalEntry: [entry("사과", "명사"), entry("의자", "명사", "단어", "고급"), entry("가다", "동사"), entry("하늘", "명사", "속담")],
        },
      },
    };
    expect(extractNouns(json)).toEqual([{ word: "사과", level: "초급" }, { word: "의자", level: "고급" }]);
  });

  it("다른 형식이면 알려준다", () => {
    expect(() => extractNouns({ items: [] })).toThrow();
  });
});
