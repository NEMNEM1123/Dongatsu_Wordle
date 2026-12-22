import { addDays, daysBetween } from "../shared/date.ts";
import { PUZZLE_LENGTH, PUZZLE_MODES, type PuzzleMode } from "../shared/constants.ts";
import { decompose } from "../shared/jamo.ts";

export interface Word {
  word: string;
  jamo: string;
  length: number;
}

export interface Puzzle extends Word {
  mode: PuzzleMode;
  date: string;
  number: number;
}

export interface ExistingPuzzle {
  mode: PuzzleMode;
  date: string;
  jamo: string;
}

/** 공백이나 줄바꿈으로 나눈 단어 목록. #으로 시작하는 줄은 주석. */
export function parseWordFile(text: string): string[] {
  return text
    .split(/\r?\n/)
    .filter((line) => !line.trimStart().startsWith("#"))
    .flatMap((line) => line.split(/\s+/))
    .filter(Boolean);
}

/**
 * 입력 가능 목록과 정답 목록을 words 테이블 행으로 만든다.
 * 자모열이 같으면 정답 단어를, 그다음으로는 목록에서 앞에 있는(더 흔한) 단어를 남긴다.
 */
export function buildWords(inputs: string[], answers: string[]) {
  const inputSet = new Set(inputs.map((word) => word.normalize("NFC")));
  const rows = new Map<string, Word & { isAnswer: boolean }>();
  const toWord = (raw: string): Word | null => {
    const word = raw.normalize("NFC");
    const jamo = decompose(word);
    return jamo && jamo.length >= 5 && jamo.length <= 8 ? { word, jamo, length: jamo.length } : null;
  };

  let invalid = 0;
  let missing = 0;
  for (const raw of answers) {
    const word = toWord(raw);
    if (!word) invalid++;
    else if (!inputSet.has(word.word)) missing++;
    else if (!rows.has(word.jamo)) rows.set(word.jamo, { ...word, isAnswer: true });
  }
  // 오류 문구에 정답 단어를 남기지 않는다.
  if (invalid) throw new Error(`정답 ${invalid}개가 한글 5~8칸이 아닙니다`);
  if (missing) throw new Error(`정답 ${missing}개가 입력 가능 목록에 없습니다`);

  for (const raw of inputs) {
    const word = toWord(raw);
    if (word && !rows.has(word.jamo)) rows.set(word.jamo, { ...word, isAnswer: false });
  }
  return [...rows.values()];
}

function shuffle<T>(items: T[], random: () => number): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}

/**
 * 오늘부터 `days`일치 일정 중 새로 넣을 것을 만든다.
 * 오늘까지의 기존 일정은 건드리지 않는다. 내일 이후는 새로 만든다.
 */
export function planSchedule(
  existing: ExistingPuzzle[],
  answers: Word[],
  today: string,
  days: number,
  random: () => number = Math.random,
): Puzzle[] {
  const kept = existing.filter((puzzle) => puzzle.date <= today);
  const first = kept.reduce((min, puzzle) => (puzzle.date < min ? puzzle.date : min), today);
  const plan: Puzzle[] = [];

  for (const mode of PUZZLE_MODES) {
    const pool = answers.filter((word) => word.length === PUZZLE_LENGTH[mode]);
    if (pool.length === 0) throw new Error(`${PUZZLE_LENGTH[mode]}칸 정답이 없습니다`);
    const used = new Set(kept.filter((puzzle) => puzzle.mode === mode).map((puzzle) => puzzle.jamo));
    let queue = shuffle(pool.filter((word) => !used.has(word.jamo)), random);
    const hasToday = kept.some((puzzle) => puzzle.mode === mode && puzzle.date === today);

    for (let offset = hasToday ? 1 : 0; offset < days; offset++) {
      if (queue.length === 0) queue = shuffle(pool, random);
      const date = addDays(today, offset);
      plan.push({ ...queue.pop()!, mode, date, number: daysBetween(first, date) + 1 });
    }
  }
  return plan;
}
