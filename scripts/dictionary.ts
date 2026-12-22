// 국립국어원 한국어기초사전 JSON(LexicalResource)에서 명사 표제어를 뽑는다.

export interface Noun {
  word: string;
  /** 초급, 중급, 고급, 없음 */
  level: string;
}

type Node = Record<string, unknown>;
const isNode = (value: unknown): value is Node => typeof value === "object" && value !== null && !Array.isArray(value);
const list = (value: unknown): unknown[] => (value === undefined ? [] : Array.isArray(value) ? value : [value]);

/** `feat: {att, val}` 목록을 att → val 로 바꾼다. */
function features(node: unknown): Map<string, string> {
  const result = new Map<string, string>();
  if (!isNode(node)) return result;
  for (const feat of list(node.feat)) {
    if (isNode(feat) && typeof feat.att === "string" && typeof feat.val === "string") result.set(feat.att, feat.val);
  }
  return result;
}

/** 표제어의 붙임표, 띄어쓰기 허용 기호, 동음이의어 번호를 뺀다. 띄어 쓰는 말은 버린다. */
export function cleanHeadword(raw: string): string | null {
  const word = raw.normalize("NFC").replace(/[-^ㆍ]|\d+$/g, "").trim();
  return /^[가-힣]+$/.test(word) ? word : null;
}

export function extractNouns(json: unknown): Noun[] {
  const resource = isNode(json) && isNode(json.LexicalResource) ? json.LexicalResource : null;
  const lexicon = resource && isNode(resource.Lexicon) ? resource.Lexicon : null;
  if (!lexicon || !lexicon.LexicalEntry) throw new Error("한국어기초사전 JSON 형식이 아닙니다");

  const nouns: Noun[] = [];
  for (const entry of list(lexicon.LexicalEntry)) {
    const info = features(entry);
    if (info.get("partOfSpeech") !== "명사" || info.get("lexicalUnit") !== "단어") continue;
    for (const lemma of list((entry as Node).Lemma)) {
      const word = cleanHeadword(features(lemma).get("writtenForm") ?? "");
      if (word) nouns.push({ word, level: info.get("vocabularyLevel") ?? "없음" });
    }
  }
  return nouns;
}
