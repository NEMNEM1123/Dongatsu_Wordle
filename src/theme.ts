import { h, icon } from "./dom.ts";

const THEME = "theme";
const SUN = "M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.500 1.500M17.500 17.500 19 19M5 19l1.500-1.500M17.500 6.500 19 5";
const MOON = "M20 14.500A8.500 8.500 0 0 1 9.500 4 8.500 8.500 0 1 0 20 14.500z";

const system = matchMedia("(prefers-color-scheme: dark)");

/** 고른 적이 없으면 기기 설정을 따른다. */
const isDark = () => (localStorage.getItem(THEME) ?? (system.matches ? "dark" : "light")) === "dark";

export function applyTheme() {
  const dark = isDark();
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#0f1424" : "#f4f4f4");
}

system.addEventListener("change", applyTheme);

export function themeButton() {
  const button = h("button", {
    type: "button",
    class: "theme",
    onclick: () => {
      localStorage.setItem(THEME, isDark() ? "light" : "dark");
      applyTheme();
      draw();
    },
  });
  // 누르면 바뀔 모드를 보여준다.
  const draw = () => button.replaceChildren(icon(isDark() ? SUN : MOON), isDark() ? "라이트" : "다크");
  draw();
  return button;
}
