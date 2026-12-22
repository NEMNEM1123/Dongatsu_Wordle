// 단어 목록과 날짜별 출제 일정을 D1에 넣는다.
// node scripts/build-schedule.ts --local|--remote [--words 파일] [--answers 파일] [--days 일수]
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { PUZZLE_LENGTH, PUZZLE_MODES } from "../shared/constants.ts";
import { kstDate } from "../shared/date.ts";
import { buildWords, type ExistingPuzzle, parseWordFile, planSchedule } from "./schedule.ts";

const { values } = parseArgs({
  options: {
    local: { type: "boolean" },
    remote: { type: "boolean" },
    words: { type: "string", default: "data/words.txt" },
    answers: { type: "string", default: "data/answers.txt" },
    days: { type: "string" },
  },
});
if (values.local === values.remote) throw new Error("--local 또는 --remote 중 하나를 지정하세요");
const target = values.local ? "--local" : "--remote";

function wrangler(args: string[]): string {
  const run = spawnSync(
    process.execPath,
    ["node_modules/wrangler/bin/wrangler.js", "d1", "execute", "dongatsu-wordle", target, ...args],
    { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  );
  if (run.status !== 0) throw new Error(`wrangler 실행 실패\n${(run.stderr || run.stdout).slice(0, 2000)}`);
  return run.stdout;
}

const readWords = (path: string) => parseWordFile(readFileSync(path, "utf8"));
const rows = buildWords(readWords(values.words), readWords(values.answers));
const answers = rows.filter((row) => row.isAnswer);

const output = wrangler(["--json", "--command", "SELECT mode, date, jamo FROM daily_puzzles"]);
const existing = (JSON.parse(output.slice(output.indexOf("["))) as { results: ExistingPuzzle[] }[])[0]!.results;

// 기본값: 정답을 한 번씩 다 쓸 수 있는 날수
const days = values.days
  ? Number(values.days)
  : Math.min(...PUZZLE_MODES.map((mode) => answers.filter((word) => word.length === PUZZLE_LENGTH[mode]).length));
if (!Number.isInteger(days) || days < 1) throw new Error("--days는 1 이상의 정수여야 합니다");

const today = kstDate(Date.now());
const plan = planSchedule(existing, answers, today, days);

const quote = (text: string) => `'${text.replaceAll("'", "''")}'`;
function inserts(head: string, tuples: string[]): string[] {
  const statements: string[] = [];
  for (let i = 0; i < tuples.length; i += 500) statements.push(`${head} VALUES ${tuples.slice(i, i + 500).join(",")};`);
  return statements;
}
const sql = [
  "DELETE FROM words;",
  ...inserts(
    "INSERT INTO words (jamo, word, length, is_answer)",
    rows.map((row) => `(${quote(row.jamo)},${quote(row.word)},${row.length},${row.isAnswer ? 1 : 0})`),
  ),
  `DELETE FROM daily_puzzles WHERE date > ${quote(today)};`,
  ...inserts(
    "INSERT OR IGNORE INTO daily_puzzles (mode, date, number, word, jamo, length)",
    plan.map((p) => `(${quote(p.mode)},${quote(p.date)},${p.number},${quote(p.word)},${quote(p.jamo)},${p.length})`),
  ),
].join("\n");

mkdirSync("data", { recursive: true });
const file = "data/seed.sql";
writeFileSync(file, sql, "utf8");
try {
  wrangler(["--file", file, "--yes"]);
} finally {
  rmSync(file, { force: true });
}

console.log(`단어 ${rows.length}개(정답 ${answers.length}개), 새 일정 ${plan.length}건, 오늘(${today})부터 ${days}일`);
for (const length of [5, 6, 7, 8]) console.log(`  ${length}칸 정답 ${answers.filter((w) => w.length === length).length}개`);
