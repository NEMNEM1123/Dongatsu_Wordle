import { GAME_TITLE } from "../shared/constants.ts";
import { api, RequestError } from "./api.ts";
import { button, h, openDialog, toast } from "./dom.ts";

/** 화면을 새로 그릴 때마다 바뀐다. 늦게 온 응답과 타이머를 버리는 데 쓴다. */
export interface Screen {
  main: HTMLElement;
  alive: () => boolean;
  onLeave: (cleanup: () => void) => void;
}

export function go(hash: string) {
  if (location.hash === hash) dispatchEvent(new HashChangeEvent("hashchange"));
  else location.hash = hash;
}

export function showError(error: unknown) {
  if (error instanceof RequestError) {
    if (error.code === "UNAUTHORIZED") return go("#/login");
    toast(error.message);
  } else {
    console.error(error);
    toast("문제가 생겼어요");
  }
}

const COLOR_ASSIST = "colorAssist";
export const applySettings = () =>
  document.documentElement.classList.toggle("assist", localStorage.getItem(COLOR_ASSIST) === "1");

function openSettings() {
  const checkbox = h("input", {
    type: "checkbox",
    checked: localStorage.getItem(COLOR_ASSIST) === "1",
    onchange: () => {
      localStorage.setItem(COLOR_ASSIST, checkbox.checked ? "1" : "0");
      applySettings();
    },
  });
  openDialog(
    "설정",
    h("label", { class: "setting" }, checkbox, "색 구분 보조 (파랑·주황과 모양 표시)"),
    button("로그아웃", async () => {
      try {
        await api("/auth/logout", {});
        go("#/login");
      } catch (error) {
        showError(error);
      }
    }, { class: "btn" }),
  );
}

export function header(loggedIn: boolean) {
  return h(
    "header",
    {},
    h("a", { class: "title", href: "#/" }, GAME_TITLE),
    loggedIn && h(
      "nav",
      {},
      h("a", { href: "#/rank" }, "순위"),
      h("a", { href: "#/stats" }, "통계"),
      h("a", { href: "#/help" }, "방법"),
      button("설정", openSettings),
    ),
  );
}
