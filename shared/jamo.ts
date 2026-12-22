export const CONSONANTS = "ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎ";
export const VOWELS = "ㅏㅑㅓㅕㅗㅛㅜㅠㅡㅣ";

const BASIC = new Set(CONSONANTS + VOWELS);

// 유니코드 완성형의 초성, 중성, 종성 순서
const INITIALS = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
const MEDIALS = "ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ";
const FINALS = [
  "", "ㄱ", "ㄲ", "ㄳ", "ㄴ", "ㄵ", "ㄶ", "ㄷ", "ㄹ", "ㄺ", "ㄻ", "ㄼ", "ㄽ", "ㄾ",
  "ㄿ", "ㅀ", "ㅁ", "ㅂ", "ㅄ", "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ",
];

const COMPOUNDS: Record<string, string> = {
  ㅐ: "ㅏㅣ", ㅒ: "ㅑㅣ", ㅔ: "ㅓㅣ", ㅖ: "ㅕㅣ", ㅘ: "ㅗㅏ", ㅙ: "ㅗㅏㅣ",
  ㅚ: "ㅗㅣ", ㅝ: "ㅜㅓ", ㅞ: "ㅜㅓㅣ", ㅟ: "ㅜㅣ", ㅢ: "ㅡㅣ",
  ㄲ: "ㄱㄱ", ㄸ: "ㄷㄷ", ㅃ: "ㅂㅂ", ㅆ: "ㅅㅅ", ㅉ: "ㅈㅈ",
  ㄳ: "ㄱㅅ", ㄵ: "ㄴㅈ", ㄶ: "ㄴㅎ", ㄺ: "ㄹㄱ", ㄻ: "ㄹㅁ", ㄼ: "ㄹㅂ",
  ㄽ: "ㄹㅅ", ㄾ: "ㄹㅌ", ㄿ: "ㄹㅍ", ㅀ: "ㄹㅎ", ㅄ: "ㅂㅅ",
};

const FIRST_SYLLABLE = 0xac00;
const LAST_SYLLABLE = 0xd7a3;

const expand = (jamo: string) => COMPOUNDS[jamo] ?? jamo;

/** 한글 완성형으로만 된 단어를 자모열로 푼다. 다른 글자가 있으면 null. */
export function decompose(word: string): string | null {
  const text = word.normalize("NFC");
  if (text.length === 0) return null;
  let result = "";
  for (const char of text) {
    const code = char.codePointAt(0)!;
    if (code < FIRST_SYLLABLE || code > LAST_SYLLABLE) return null;
    const index = code - FIRST_SYLLABLE;
    result +=
      expand(INITIALS[Math.floor(index / 588)]!) +
      expand(MEDIALS[Math.floor((index % 588) / 28)]!) +
      [...FINALS[index % 28]!].map(expand).join("");
  }
  return result;
}

/** 기본 자모 24개로만 된 문자열인지 확인한다. */
export function isJamoString(value: string): boolean {
  return value.length > 0 && [...value].every((char) => BASIC.has(char));
}
