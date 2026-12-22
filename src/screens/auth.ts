import { GAME_TITLE } from "../../shared/constants.ts";
import { api } from "../api.ts";
import { go, type Screen, showError } from "../app.ts";
import { h } from "../dom.ts";

export function authScreen({ main }: Screen) {
  let register = false;
  const nickname = h("input", { name: "nickname", autocomplete: "username", required: true, minlength: 2, maxlength: 10 });
  const pin = h("input", {
    name: "pin", type: "password", inputmode: "numeric", pattern: "\\d{4,6}", required: true, maxlength: 6,
    autocomplete: "current-password",
  });
  const warning = h("p", { class: "notice", hidden: true }, "다른 곳에서 쓰는 비밀번호는 쓰지 마세요");
  const submit = h("button", { type: "submit", class: "btn primary" }, "로그인");
  const toggle = h("button", { type: "button", class: "btn ghost" }, "처음이에요 (가입하기)");

  toggle.addEventListener("click", () => {
    register = !register;
    warning.hidden = !register;
    submit.textContent = register ? "가입하기" : "로그인";
    toggle.textContent = register ? "이미 계정이 있어요 (로그인)" : "처음이에요 (가입하기)";
    pin.autocomplete = register ? "new-password" : "current-password";
  });

  const form = h(
    "form",
    {
      class: "card",
      onsubmit: async (event: Event) => {
        event.preventDefault();
        submit.disabled = true;
        try {
          await api(register ? "/auth/register" : "/auth/login", { nickname: nickname.value, pin: pin.value });
          go("#/");
        } catch (error) {
          showError(error);
          submit.disabled = false;
        }
      },
    },
    h("label", {}, "닉네임 (2~10자)", nickname),
    h("label", {}, "PIN (숫자 4~6자리)", pin),
    warning,
    submit,
    toggle,
  );
  main.append(
    h("div", { class: "hero large" },
      h("img", { src: "/favicon.svg", alt: "" }),
      h("h1", {}, GAME_TITLE),
      h("p", {}, "자모를 맞혀 오늘의 단어를 찾아보세요")),
    form,
  );
}
