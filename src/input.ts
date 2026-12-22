/** 실제 키보드의 두벌식 자리. 한/영 상태와 관계없이 `event.code`로 읽는다. */
const PLAIN: Record<string, string> = {
  KeyQ: "ㅂ", KeyW: "ㅈ", KeyE: "ㄷ", KeyR: "ㄱ", KeyT: "ㅅ", KeyY: "ㅛ", KeyU: "ㅕ", KeyI: "ㅑ",
  KeyO: "ㅏㅣ", KeyP: "ㅓㅣ",
  KeyA: "ㅁ", KeyS: "ㄴ", KeyD: "ㅇ", KeyF: "ㄹ", KeyG: "ㅎ", KeyH: "ㅗ", KeyJ: "ㅓ", KeyK: "ㅏ", KeyL: "ㅣ",
  KeyZ: "ㅋ", KeyX: "ㅌ", KeyC: "ㅊ", KeyV: "ㅍ", KeyB: "ㅠ", KeyN: "ㅜ", KeyM: "ㅡ",
};

const SHIFTED: Record<string, string> = {
  KeyQ: "ㅂㅂ", KeyW: "ㅈㅈ", KeyE: "ㄷㄷ", KeyR: "ㄱㄱ", KeyT: "ㅅㅅ", KeyO: "ㅑㅣ", KeyP: "ㅕㅣ",
};

export function jamoForKey(code: string, shift: boolean): string | null {
  return (shift ? SHIFTED[code] : undefined) ?? PLAIN[code] ?? null;
}

/** 남은 칸이 부족하면 넣지 않는다. */
export function typeJamo(current: string, jamo: string, length: number): string {
  return current.length + jamo.length <= length ? current + jamo : current;
}

export const KEY_ROWS = [
  ["ㅂ", "ㅈ", "ㄷ", "ㄱ", "ㅅ", "ㅛ", "ㅕ", "ㅑ"],
  ["ㅁ", "ㄴ", "ㅇ", "ㄹ", "ㅎ", "ㅗ", "ㅓ", "ㅏ", "ㅣ"],
  ["입력", "ㅋ", "ㅌ", "ㅊ", "ㅍ", "ㅠ", "ㅜ", "ㅡ", "지움"],
];
