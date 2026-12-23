import { GAME_TITLE } from "../shared/constants.ts";
import { api, RequestError } from "./api.ts";
import { button, h, icon, openDialog, toast } from "./dom.ts";
import { themeButton } from "./theme.ts";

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

const ICONS = {
  rank: "M8 4h8v6a4 4 0 0 1-8 0V4zM8 6H4v1a4 4 0 0 0 4 4M16 6h4v1a4 4 0 0 1-4 4M12 14v4M8 20h8",
  stats: "M5 20v-7M12 20V5M19 20v-10",
  help: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17h.01",
  settings: "M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4",
};

export function header(loggedIn: boolean, home: boolean) {
  return h(
    "header",
    {},
    home || !loggedIn
      ? h("a", { class: "title", href: "#/" }, GAME_TITLE)
      : h("a", { class: "back", href: "#/" }, "← 처음으로"),
    h(
      "nav",
      {},
      themeButton(),
      ...(loggedIn
        ? [
            h("a", { href: "#/rank" }, icon(ICONS.rank), "순위"),
            h("a", { href: "#/stats" }, icon(ICONS.stats), "통계"),
            h("a", { href: "#/help" }, icon(ICONS.help), "방법"),
            h("button", { type: "button", onclick: openSettings }, icon(ICONS.settings), "설정"),
          ]
        : []),
    ),
  );
}
