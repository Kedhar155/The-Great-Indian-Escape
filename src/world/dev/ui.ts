import type { View, Command } from "../../shared/types";
import { weekend } from "../../shared/config";
import "./ui.css";
export function mountUI(root: HTMLElement, send: (c: Command) => void) {
  let current: View | null = null,
    paused = false,
    last = "",
    message = "",
    expiry = 0,
    run = "",
    id = 0;
  root.classList.add("fixture");
  function command(key: string) {
    if (!current && key === "Enter")
      send({
        type: "start",
        config: {
          ...weekend,
          demo: new URLSearchParams(location.search).has("demo"),
        },
      });
    else if (key === "resume") send({ type: "resume" });
    else if (key === "new" || key === "retry") send({ type: key });
    else if (!paused && current?.phase === "choice" && /^[123]$/.test(key)) {
      const c = current.choices[+key - 1];
      if (c) send({ type: "choice", id: c.id });
    }
  }
  function key(e: KeyboardEvent) {
    if (
      e.repeat ||
      (e.key === "Enter" && e.target instanceof HTMLButtonElement)
    )
      return;
    command(e.key);
  }
  function click(e: Event) {
    if (e.target instanceof HTMLButtonElement) command(e.target.value);
  }
  window.addEventListener("keydown", key);
  root.addEventListener("click", click);
  function render(v: View | null, stop: boolean) {
    current = v;
    paused = stop;
    if (v?.runId !== run) {
      run = v?.runId ?? "";
      id = 0;
      message = "";
    }
    for (const a of v?.alerts ?? [])
      if (a.id > id) {
        id = a.id;
        if (a.text) {
          message = a.text;
          expiry = performance.now() + 2300;
        }
      }
    const tip = performance.now() < expiry ? message : "";
    const sec = Math.ceil(v?.left ?? 0),
      time = Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0");
    const stamp = JSON.stringify([
      run,
      stop,
      sec,
      v?.phase,
      v?.prompt,
      v?.choices,
      v?.items,
      v?.objective,
      v?.cash,
      v?.trust,
      Math.ceil(v?.suspicion ?? 0),
      tip,
      v?.ending,
    ]);
    if (stamp === last) return;
    last = stamp;
    root.replaceChildren();
    function el(
      tag: string,
      s: string,
      cls: string,
      parent: HTMLElement = root,
    ) {
      const n = document.createElement(tag);
      n.textContent = s;
      n.className = cls;
      parent.append(n);
      return n;
    }
    function button(label: string, value: string, parent: HTMLElement) {
      const b = el("button", label, "", parent) as HTMLButtonElement;
      b.value = value;
    }
    const panel = () => el("section", "", "panel");
    if (!v) {
      const n = panel();
      el("small", "SATURDAY   /   5:30 PM", "", n);
      el("h1", "Permission Denied", "", n);
      el("strong", "THE GREAT INDIAN ESCAPE", "", n);
      el("p", "Arjun   •   “Bro, we’re all here. Where are you?”", "", n);
      el(
        "div",
        "Get to the gate by 5:45. Sneak through the hall or wash your lunchbox and ask Amma.",
        "",
        n,
      );
      button("Play   ↵", "Enter", n);
    } else if (stop) {
      const n = panel();
      el("h2", "Paused", "", n);
      button("Resume   Esc", "resume", n);
    } else if (v.phase === "result") {
      const n = panel();
      el("small", "SATURDAY   /   RESULTS", "", n);
      el("h2", v.ending ?? "", "", n);
      el(
        "div",
        time + " left   •   Peak " + v.peak + "%   •   ₹" + v.cash,
        "",
        n,
      );
      el("p", v.tip, "", n);
      button("Retry   R", "retry", n);
      button("New run", "new", n);
    } else {
      const bar = el("div", "", "bar");
      el("b", "◷ " + time, "", bar);
      el("span", v.objective, "goal", bar);
      el("span", "◉ Suspicion " + Math.ceil(v.suspicion) + "%", "", bar);
      el("span", "♥ Trust " + v.trust + "   ₹" + v.cash, "", bar);
      if (v.phase === "choice") {
        const n = panel();
        el("h2", v.prompt, "", n);
        v.choices.forEach((c, i) =>
          button(i + 1 + "   " + c.label, String(i + 1), n),
        );
      } else {
        if (tip) el("div", tip, "notice");
        if (v.prompt) el("div", v.prompt, "prompt");
      }
      el(
        "div",
        v.items.map((i) => i.replace("_", " ")).join("   /   "),
        "items",
      );
    }
    el(
      "footer",
      "WASD / arrows   Move     Shift   Run     C   Crouch     E   Use     Esc   Pause",
      "",
    );
  }
  return {
    render,
    dispose() {
      root.replaceChildren();
      root.classList.remove("fixture");
      window.removeEventListener("keydown", key);
      root.removeEventListener("click", click);
    },
  };
}
