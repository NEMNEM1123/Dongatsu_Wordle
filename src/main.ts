import "./style.css";
import { RequestError } from "./api.ts";
import type { Mode } from "../shared/constants.ts";
import { applySettings, header, type Screen, showError } from "./app.ts";
import { button, closeDialogs, h } from "./dom.ts";
import { authScreen } from "./screens/auth.ts";
import { endlessScreen, puzzleScreen } from "./screens/game.ts";
import { helpScreen } from "./screens/help.ts";
import { homeScreen } from "./screens/home.ts";
import { rankScreen } from "./screens/rank.ts";
import { statsScreen } from "./screens/stats.ts";
import { applyTheme } from "./theme.ts";

const app = document.getElementById("app")!;
let generation = 0;
let cleanups: (() => void)[] = [];

const routes: Record<string, (screen: Screen, argument: string) => void | Promise<void>> = {
  "": homeScreen,
  login: authScreen,
  daily: (screen) => puzzleScreen(screen, "daily"),
  challenge: (screen) => puzzleScreen(screen, "challenge"),
  endless: endlessScreen,
  rank: (screen, mode) => rankScreen(screen, (["daily", "challenge", "endless"].includes(mode) ? mode : "daily") as Mode),
  stats: statsScreen,
  help: helpScreen,
};

async function render() {
  const id = ++generation;
  cleanups.forEach((cleanup) => cleanup());
  cleanups = [];
  closeDialogs();

  const [name = "", argument = ""] = location.hash.replace(/^#\/?/, "").split("/");
  const main = h("main", {});
  app.replaceChildren(header(name !== "login", !(name in routes) || name === ""), main);
  const screen: Screen = {
    main,
    alive: () => id === generation,
    onLeave: (cleanup) => cleanups.push(cleanup),
  };
  try {
    await (routes[name] ?? homeScreen)(screen, argument);
  } catch (error) {
    if (!screen.alive()) return;
    showError(error);
    // 로그인 화면으로 넘어가는 중이면 오류를 그리지 않는다.
    if (error instanceof RequestError && error.code === "UNAUTHORIZED") return;
    main.append(h("p", {}, (error as Error).message), button("다시 시도", () => void render(), { class: "btn" }));
  }
}

applyTheme();
applySettings();
addEventListener("hashchange", () => void render());
void render();
