// data/raw/krdict/의 한국어기초사전 JSON으로 두 목록을 만든다.
//   data/words.txt   입력 가능 목록: 5~8칸 명사 전체 + data/raw/extra-words.txt
//   data/answers.txt 정답 목록: 사전 명사 중 초급·중급이거나 직접 고른 것 - data/answers-exclude.txt
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { LENGTHS } from "../shared/constants.ts";
import { decompose } from "../shared/jamo.ts";
import { extractNouns } from "./dictionary.ts";
import { parseWordFile } from "./schedule.ts";

const DICTIONARY = "data/raw/krdict";
const EASY = new Set(["초급", "중급"]);

const readWords = (path: string) =>
  existsSync(path) ? parseWordFile(readFileSync(path, "utf8")).map((word) => word.normalize("NFC")) : [];
const fits = (word: string) => (LENGTHS as readonly number[]).includes(decompose(word)?.length ?? 0);

const files = readdirSync(DICTIONARY).filter((name) => name.endsWith(".json"));
if (files.length === 0) throw new Error(`${DICTIONARY}/ 에 사전 JSON 파일이 없습니다`);

const nouns = new Set<string>();
const easy = new Set<string>();
for (const file of files) {
  for (const { word, level } of extractNouns(JSON.parse(readFileSync(join(DICTIONARY, file), "utf8")))) {
    if (!fits(word)) continue;
    nouns.add(word);
    if (EASY.has(level)) easy.add(word);
  }
}
if (nouns.size === 0) throw new Error("명사를 하나도 찾지 못했습니다. 파일 형식을 확인하세요");

const curated = new Set(readWords("data/raw/answers-curated.txt"));
const excluded = new Set(readWords("data/answers-exclude.txt"));
const extra = [...curated, ...readWords("data/raw/extra-words.txt")].filter(fits);

// 목록 앞쪽이 자모열이 같을 때 남는 단어다: 쉬운 말을 먼저 둔다.
const words = new Set([...easy, ...nouns, ...extra]);
const answers = [...nouns].filter((word) => (easy.has(word) || curated.has(word)) && !excluded.has(word)).sort();

writeFileSync("data/words.txt", [...words].join("\n") + "\n", "utf8");
let text = "# 정답 목록. build-words가 다시 만든다. 뺄 단어는 data/answers-exclude.txt에 적는다.\n";
for (const length of LENGTHS) {
  const group = answers.filter((word) => decompose(word)!.length === length);
  text += `\n# ${length}칸\n`;
  for (let i = 0; i < group.length; i += 10) text += group.slice(i, i + 10).join(" ") + "\n";
  console.log(`${length}칸 정답 ${group.length}개`);
}
writeFileSync("data/answers.txt", text, "utf8");
console.log(`사전 명사 ${nouns.size}개 (초급·중급 ${easy.size}개), 입력 가능 ${words.size}개, 정답 ${answers.length}개`);
