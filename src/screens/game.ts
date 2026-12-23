import type { EndlessResponse, GameView, GuessResponse, PuzzleResponse } from "../../shared/api.ts";
import { type Mode, MODE_NAMES, type PuzzleMode } from "../../shared/constants.ts";
import { rankOf } from "../../shared/rank.ts";
import { api, RequestError } from "../api.ts";
import { go, type Screen, showError } from "../app.ts";
import { createBoard, describeRow, paintKeys } from "../board.ts";
import { announce, button, formatDuration, h, openDialog, toast } from "../dom.ts";
import { jamoForKey, KEY_ROWS, typeJamo } from "../input.ts";
import { lpPanel } from "../lp.ts";
import { shareText } from "../share.ts";
import { lengthPicker } from "./lengths.ts";

interface Play {
  mode: Mode;
  game: GameView;
  /** 하루 한 판 모드만 */
  puzzle?: { date: string; number: number; nextAt: number };
}

async function share(play: Play) {
  const { mode, game, puzzle } = play;
  const text = shareText({
    mode,
    number: puzzle?.number,
    length: game.length,
    status: game.status,
    results: game.guesses.map((guess) => guess.result),
    url: location.origin,
  });
  try {
    if (navigator.share && matchMedia("(pointer: coarse)").matches) await navigator.share({ text });
    else {
      await navigator.clipboard.writeText(text);
      toast("결과를 복사했어요");
    }
  } catch (error) {
    if ((error as Error).name !== "AbortError") toast("공유하지 못했어요");
  }
}

/** justWon이면 경험치 막대가 차오른다. 다시 열 때는 지금 상태만 보여준다. */
function showResult(screen: Screen, play: Play, justWon = false) {
  const { game, puzzle, mode } = play;
  const countdown = h("p", { class: "countdown" });
  if (mode === "endless") localStorage.setItem("endlessLength", String(game.length));
  const nextWord = async () => {
    try {
      await api("/endless/start", { length: game.length });
      go("#/endless");
    } catch (error) {
      showError(error);
    }
  };
  const dialog = openDialog(
    game.status === "won" ? "맞혔어요!" : "아쉬워요",
    h("p", { class: "answer" }, game.answer ?? ""),
    h(
      "dl",
      { class: "summary" },
      h("div", {}, h("dt", {}, "시도"), h("dd", {}, `${game.attempts}/${game.maxAttempts}`)),
      h("div", {}, h("dt", {}, "걸린 시간"), h("dd", {}, formatDuration(game.elapsedMs ?? 0))),
    ),
    game.lp && lpPanel(game.lp.total, game.lp.gained, justWon),
    puzzle ? countdown : button("다음 단어", () => void nextWord(), { class: "btn primary" }),
    button("공유", () => void share(play), { class: puzzle ? "btn primary" : "btn" }),
    h("a", { class: "btn", href: "#/rank/" + mode }, "순위 보기"),
  );

  if (puzzle) {
    const tick = () => {
      const left = puzzle.nextAt - performance.now();
      countdown.textContent = left > 0 ? `다음 문제까지 ${formatDuration(left)}` : "새 문제가 나왔어요";
      if (left > 0) return;
      clearInterval(timer);
      dialog.close();
      go(`#/${mode}`);
    };
    const timer = setInterval(tick, 1000);
    tick();
    dialog.addEventListener("close", () => clearInterval(timer));
    screen.onLeave(() => clearInterval(timer));
  }
}

/** 손을 뗄 때가 아니라 누르는 순간 입력한다. 키보드와 화면 낭독기는 click으로 들어온다. */
function pressKey(label: string, act: () => void, props: Record<string, string>) {
  let pressed = false;
  return h(
    "button",
    {
      type: "button",
      ...props,
      onpointerdown: (event: Event) => {
        if ((event as PointerEvent).button !== 0) return;
        pressed = true;
        act();
      },
      onclick: (event: Event) => {
        if (!pressed || (event as MouseEvent).detail === 0) act();
        pressed = false;
      },
    },
    label,
  );
}

function playScreen(screen: Screen, play: Play) {
  const { mode, game } = play;
  const board = createBoard(game.length, game.maxAttempts);
  let current = "";
  let busy = false;

  game.guesses.forEach((guess, i) => board.fill(i, guess));

  const keyboard = h("div", { class: "keyboard" });
  const resultButton = button("결과 보기", () => showResult(screen, play), { class: "btn primary result-open" });
  const label = mode === "endless" ? `${MODE_NAMES[mode]} ${game.length}칸` : `${MODE_NAMES[mode]} #${play.puzzle!.number}`;

  const edit = (next: string) => {
    if (busy || game.status !== "playing") return;
    current = next;
    board.setText(game.attempts, current);
  };
  const type = (jamo: string) => edit(typeJamo(current, jamo, game.length));
  const erase = () => edit(current.slice(0, -1));

  const reject = (message: string) => {
    board.shake(game.attempts);
    toast(message);
    announce(message);
  };

  async function submit() {
    if (busy || game.status !== "playing") return;
    if (current.length < game.length) return reject("칸을 모두 채워 주세요");
    busy = true;
    const turn = game.attempts;
    const jamo = current;
    try {
      const response = await api<GuessResponse>(
        mode === "endless" ? `/endless/${game.id}/guess` : `/puzzle/${mode}/guess`,
        mode === "endless" ? { jamo } : { date: play.puzzle!.date, jamo },
      );
      if (!screen.alive()) return;
      const row = { jamo, result: response.result };
      // 뒤집히는 동안에도 다음 줄을 칠 수 있게 상태를 먼저 바꾼다.
      const revealed = board.reveal(turn, row);
      Object.assign(game, {
        attempts: response.attempts, status: response.status, answer: response.answer, elapsedMs: response.elapsedMs,
        lp: response.lp,
      });
      game.guesses.push(row);
      current = "";
      busy = false;
      await revealed;
      if (!screen.alive()) return;
      // 그사이 다음 추측이 끝났어도 이번 줄까지의 색만 칠한다.
      paintKeys(keyboard, game.guesses.slice(0, turn + 1));
      announce(
        describeRow(turn + 1, row) +
          (response.answer ? `. 정답은 ${response.answer}` : "") +
          (response.lp ? `. ${response.lp.gained} LP를 받았어요. ${rankOf(response.lp.total).label}` : ""),
      );
      if (response.status !== "playing") {
        finish();
        showResult(screen, play, response.status === "won");
      }
    } catch (error) {
      if (!screen.alive()) return;
      busy = false;
      const code = error instanceof RequestError ? error.code : "";
      if (["PUZZLE_CHANGED", "CONFLICT", "GAME_OVER"].includes(code)) {
        showError(error);
        go(`#/${mode}`);
      } else if (["NOT_IN_DICTIONARY", "DUPLICATE_GUESS", "INCOMPLETE"].includes(code)) {
        reject((error as Error).message);
      } else showError(error);
    }
  }

  for (const keys of KEY_ROWS) {
    keyboard.append(h("div", { class: "key-row" }, ...keys.map((key) => {
      if (key === "입력") return pressKey(key, () => void submit(), { class: "key wide enter" });
      if (key === "지움") return pressKey(key, erase, { class: "key wide" });
      return pressKey(key, () => type(key), { class: "key", "data-jamo": key });
    })));
  }
  paintKeys(keyboard, game.guesses);

  const finish = () => {
    keyboard.hidden = true;
    resultButton.hidden = false;
  };
  resultButton.hidden = true;
  if (game.status !== "playing") {
    finish();
    showResult(screen, play);
  }

  const onKey = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target as HTMLElement;
    if (target.closest("input, textarea, dialog") || document.querySelector("dialog[open]")) return;
    const jamo = jamoForKey(event.code, event.shiftKey);
    if (jamo) type(jamo);
    else if (event.code === "Backspace") erase();
    else if (event.code === "Enter" || event.code === "NumpadEnter") {
      // 메뉴에 초점이 있으면 원래 동작을 둔다.
      if (target.closest("a, button") && !target.closest(".keyboard")) return;
      if (!event.repeat) void submit();
    } else return;
    event.preventDefault();
  };
  addEventListener("keydown", onKey);
  screen.onLeave(() => removeEventListener("keydown", onKey));

  screen.main.classList.add("game");
  screen.main.append(
    h("h1", { class: "mode-label" }, label),
    h("div", { class: "board-area" }, board.element),
    resultButton,
    keyboard,
  );
}

export async function puzzleScreen(screen: Screen, mode: PuzzleMode) {
  const load = (response: PuzzleResponse): Play | null =>
    response.game && {
      mode,
      game: response.game,
      puzzle: { date: response.date, number: response.number, nextAt: performance.now() + response.nextInMs },
    };

  const response = await api<PuzzleResponse>(`/puzzle/${mode}`);
  if (!screen.alive()) return;
  const play = load(response);
  if (play) return playScreen(screen, play);

  const start = button("시작", async () => {
    start.disabled = true;
    try {
      const started = load(await api<PuzzleResponse>(`/puzzle/${mode}/start`, {}))!;
      if (!screen.alive()) return;
      screen.main.replaceChildren();
      playScreen(screen, started);
    } catch (error) {
      showError(error);
      start.disabled = false;
    }
  }, { class: "btn primary" });

  screen.main.append(
    h(
      "section",
      { class: "card" },
      h("strong", {}, `${MODE_NAMES[mode]} #${response.number}`),
      h("p", {}, `${response.length}칸 단어를 ${response.maxAttempts}번 안에 맞혀 보세요.`),
      h("p", { class: "notice" }, "시작을 누른 때부터 시간을 재요. 중간에 나가도 시간은 멈추지 않아요."),
      start,
    ),
  );
}

export async function endlessScreen(screen: Screen) {
  const response = await api<EndlessResponse>("/endless");
  if (!screen.alive()) return;
  if (response.game) return playScreen(screen, { mode: "endless", game: response.game });
  screen.main.append(h("section", { class: "card" }, h("strong", {}, MODE_NAMES.endless), lengthPicker(screen, response)));
}
