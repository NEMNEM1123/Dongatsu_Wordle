import { TIERS } from "../../shared/rank.ts";
import type { Screen } from "../app.ts";
import { createBoard } from "../board.ts";
import { h } from "../dom.ts";

function example(jamo: string, result: string, text: string) {
  const board = createBoard(jamo.length, 1);
  board.fill(0, { jamo, result });
  return h("div", { class: "example" }, board.element, h("p", {}, text));
}

export function helpScreen({ main }: Screen) {
  const section = (title: string, ...children: Node[]) => h("section", { class: "card" }, h("h2", {}, title), ...children);
  const p = (text: string) => h("p", {}, text);
  main.append(
    h("h1", {}, "게임 방법"),
    section(
      "목표",
      p("한글 단어를 자모로 풀어서 맞혀요. 기회는 칸 수와 같아요."),
      p("예: 사과 → ㅅ ㅏ ㄱ ㅗ ㅏ (5칸)"),
      p("ㅐ는 ㅏㅣ, ㅘ는 ㅗㅏ, ㄲ은 ㄱㄱ, ㄺ은 ㄹㄱ처럼 나눠 써요."),
      p("사전에 없는 단어, 덜 채운 입력, 이미 낸 단어는 기회가 줄지 않아요."),
    ),
    section(
      "색 보기",
      p("정답이 ‘사과’일 때 ‘가방’을 내면"),
      example("ㄱㅏㅂㅏㅇ", "YGXYX", "ㅏ(둘째)는 자리까지 맞고, ㄱ과 ㅏ(넷째)는 다른 자리에 있고, ㅂ과 ㅇ은 없어요."),
      p("같은 자모는 정답에 든 개수만큼만 색이 붙어요."),
    ),
    section(
      "모드",
      p("오늘의 단어(5칸)와 오늘의 챌린지(6칸)는 하루 한 판이고, 한국 시간 0시에 바뀌어요."),
      p("매일의 단어는 5~8칸 중에서 골라 몇 판이든 할 수 있어요. 진행 중에 새 판을 시작하면 그 판은 실패가 돼요."),
    ),
    section(
      "티어와 LP",
      p("단어를 맞히면 LP(Letter Point)를 받아요. 적은 시도로, 빨리 맞힐수록 많이 받아요."),
      p("기본 LP는 오늘의 챌린지 100, 오늘의 단어 70, 매일의 단어 30이고, 시도와 시간 보너스가 각각 절반까지 붙어요. 시간 보너스는 10분이 지나면 없어요."),
      p(`${TIERS.map((tier) => tier.name).join(" → ")} 순서이고, 티어마다 IV → III → II → I 네 단계예요. LP는 줄지 않아요.`),
    ),
    section(
      "키보드",
      p("두벌식 자리 그대로 눌러요. 한/영 상태는 상관없어요. Enter는 입력, Backspace는 지움이에요."),
    ),
    section(
      "단어 자료",
      h("p", {},
        "국립국어원 ",
        h("a", { href: "https://krdict.korean.go.kr", target: "_blank", rel: "noreferrer" }, "한국어기초사전"),
        "의 표제어를 골라 가공했어요. ",
        h("a", { href: "https://creativecommons.org/licenses/by-sa/2.0/kr/", target: "_blank", rel: "noreferrer" }, "CC BY-SA 2.0 KR"),
      ),
    ),
  );
}
