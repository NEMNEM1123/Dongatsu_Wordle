type Child = Node | string | null | undefined | false;
type Props = Record<string, string | number | boolean | EventListener | undefined>;

/** 요소를 만든다. 문자열은 항상 글자로만 들어간다. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (value === undefined || value === false) continue;
    if (typeof value === "function") element.addEventListener(name.slice(2), value);
    else element.setAttribute(name, value === true ? "" : String(value));
  }
  element.append(...children.filter((child): child is Node | string => Boolean(child)));
  return element;
}

export const button = (label: string, onclick: () => void, props: Props = {}) =>
  h("button", { type: "button", onclick, ...props }, label);

/** 24×24 선 아이콘. 그림은 화면 낭독기에서 숨긴다. */
export function icon(path: string) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("class", "icon");
  svg.setAttribute("aria-hidden", "true");
  const shape = document.createElementNS("http://www.w3.org/2000/svg", "path");
  shape.setAttribute("d", path);
  svg.append(shape);
  return svg;
}

export function toast(message: string) {
  document.querySelector(".toast")?.remove();
  const element = h("div", { class: "toast", role: "status" }, message);
  // 창이 열려 있으면 창 안에 넣어야 가려지지 않는다.
  (document.querySelector("dialog[open]") ?? document.body).append(element);
  setTimeout(() => element.remove(), 1800);
}

export function announce(message: string) {
  const announcer = document.getElementById("announcer")!;
  announcer.textContent = "";
  setTimeout(() => (announcer.textContent = message), 50);
}

export function openDialog(title: string, ...children: Child[]): HTMLDialogElement {
  const dialog = h("dialog", { class: "dialog", "aria-label": title });
  dialog.append(
    h("h2", {}, title),
    ...children.filter((child): child is Node | string => Boolean(child)),
    button("닫기", () => dialog.close(), { class: "btn ghost" }),
  );
  dialog.addEventListener("close", () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}

export function closeDialogs() {
  for (const dialog of document.querySelectorAll("dialog")) {
    dialog.close();
    dialog.remove();
  }
}

export function formatDuration(ms: number): string {
  const total = Math.floor(ms / 1000);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = String(total % 60).padStart(2, "0");
  return hours ? `${hours}:${String(minutes).padStart(2, "0")}:${seconds}` : `${minutes}:${seconds}`;
}

export const percent = (rate: number) => `${Math.round(rate * 100)}%`;
