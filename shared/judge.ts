export type Mark = "G" | "Y" | "X";

/** 같은 길이의 자모열을 비교해 G/Y/X 문자열을 돌려준다. */
export function judge(answer: string, guess: string): string {
  if (answer.length !== guess.length) throw new Error("length mismatch");
  const result: Mark[] = Array<Mark>(guess.length).fill("X");
  const remaining = new Map<string, number>();

  for (let i = 0; i < answer.length; i++) {
    if (guess[i] === answer[i]) result[i] = "G";
    else remaining.set(answer[i]!, (remaining.get(answer[i]!) ?? 0) + 1);
  }
  for (let i = 0; i < guess.length; i++) {
    if (result[i] === "G") continue;
    const count = remaining.get(guess[i]!) ?? 0;
    if (count > 0) {
      result[i] = "Y";
      remaining.set(guess[i]!, count - 1);
    }
  }
  return result.join("");
}
