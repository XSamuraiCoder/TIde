// The small windows extensions ask with: pick from a list, type a value, confirm, and a notice with
// buttons (tide.ui in extensions.ts). They're drawn in TIde's style, in the update dialog's frame,
// one at a time, and each resolves with what was chosen, or undefined when closed with Escape.

export interface PickItem {
  label: string;
  /** A second, quieter line. */
  detail?: string;
  /** What pick() resolves with: the item itself if not set. */
  value?: unknown;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...kids: (Node | string)[]): HTMLElementTagNameMap[K] {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids);
  return node;
}

/** Shows a dialog and resolves when `finish` is called; Escape finishes with undefined. */
function modal<T>(build: (finish: (value: T | undefined) => void) => { dialog: HTMLDialogElement; focus: HTMLElement }): Promise<T | undefined> {
  return new Promise(resolve => {
    let done = false;
    const finish = (value: T | undefined) => {
      if (done) return;
      done = true;
      dialog.close();
      dialog.remove();
      resolve(value);
    };
    const { dialog, focus } = build(finish);
    dialog.addEventListener("cancel", e => { e.preventDefault(); finish(undefined); });
    document.body.append(dialog);
    dialog.showModal();
    focus.focus();
  });
}

/** A list to choose from, with a filter box. Resolves with the item's value (or the string chosen). */
export function pick(items: (string | PickItem)[], opts: { title?: string; placeholder?: string; selected?: unknown } = {}): Promise<unknown> {
  // With a finger there is no double click: one tap chooses, and the keyboard doesn't jump up over the list.
  const touch = window.matchMedia("(pointer: coarse)").matches;
  const all: PickItem[] = items.map(i => (typeof i === "string" ? { label: i, value: i } : { ...i, label: String(i.label) }));
  return modal<unknown>(finish => {
    const filter = el("input", { type: "search", placeholder: opts.placeholder ?? "Type to filter", className: "ext-pick-filter" });
    const list = el("div", { className: "chooser-list", role: "listbox", tabIndex: -1, ariaLabel: opts.title ?? "Choose" });
    const ok = el("button", { type: "button", className: "primary" }, "OK");
    const cancel = el("button", { type: "button" }, "Cancel");
    let shown: PickItem[] = [];
    let at = 0;
    const valueOf = (i: PickItem) => ("value" in i && i.value !== undefined ? i.value : i);
    const select = (n: number) => {
      at = Math.max(0, Math.min(shown.length - 1, n));
      [...list.children].forEach((row, i) => row.setAttribute("aria-selected", String(i === at)));
      list.children[at]?.scrollIntoView({ block: "nearest" });
      ok.disabled = !shown.length;
    };
    const render = () => {
      const q = filter.value.trim().toLowerCase();
      shown = all.filter(i => !q || i.label.toLowerCase().includes(q) || i.detail?.toLowerCase().includes(q));
      list.replaceChildren(...(shown.length
        ? shown.map((item, i) => {
            const row = el("div", { className: "chooser-item", role: "option" }, el("strong", {}, item.label), ...(item.detail ? [el("span", {}, item.detail)] : []));
            row.addEventListener("click", () => (touch ? finish(valueOf(item)) : select(i)));
            row.addEventListener("dblclick", () => finish(valueOf(item)));
            return row;
          })
        : [el("p", { className: "chooser-empty" }, "Nothing matches.")]));
      select(Math.max(0, shown.findIndex(i => opts.selected !== undefined && valueOf(i) === opts.selected)));
    };
    filter.addEventListener("input", render);
    filter.addEventListener("keydown", e => {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); select(at + (e.key === "ArrowDown" ? 1 : -1)); }
      else if (e.key === "Enter" && shown[at]) { e.preventDefault(); finish(valueOf(shown[at])); }
    });
    ok.addEventListener("click", () => shown[at] && finish(valueOf(shown[at])));
    cancel.addEventListener("click", () => finish(undefined));
    filter.hidden = touch && all.length <= 12;
    ok.hidden = touch;
    render();
    const dialog = el("dialog", { className: "update-dialog chooser ext-dialog" },
      ...(opts.title ? [el("h2", {}, opts.title)] : []), filter, list,
      el("div", { className: "actions" }, el("span", { className: "spacer" }), cancel, ok));
    return { dialog, focus: touch ? list : filter };
  });
}

/** Asks for a line of text. `validate` returns why a value won't do, or nothing when it will. */
export function input(opts: { title?: string; prompt?: string; value?: string; placeholder?: string; validate?: (value: string) => string | void | undefined | null }): Promise<string | undefined> {
  return modal<string>(finish => {
    const field = el("input", { type: "text", value: opts.value ?? "", placeholder: opts.placeholder ?? "", className: "ext-input" });
    const problem = el("p", { className: "hint ext-problem" });
    const ok = el("button", { type: "button", className: "primary" }, "OK");
    const cancel = el("button", { type: "button" }, "Cancel");
    const check = () => {
      let why: string | void | undefined | null;
      try { why = opts.validate?.(field.value); } catch (err) { why = err instanceof Error ? err.message : String(err); }
      problem.textContent = why ?? "";
      ok.disabled = !!why;
      return !why;
    };
    field.addEventListener("input", check);
    field.addEventListener("keydown", e => { if (e.key === "Enter" && check()) { e.preventDefault(); finish(field.value); } });
    ok.addEventListener("click", () => check() && finish(field.value));
    cancel.addEventListener("click", () => finish(undefined));
    check();
    const dialog = el("dialog", { className: "update-dialog ext-dialog" },
      ...(opts.title ? [el("h2", {}, opts.title)] : []),
      ...(opts.prompt ? [el("p", {}, opts.prompt)] : []),
      field, problem,
      el("div", { className: "actions" }, cancel, ok));
    queueMicrotask(() => field.select());
    return { dialog, focus: field };
  });
}

/** Asks yes or no. Resolves true for the OK button. */
export async function confirmBox(text: string, opts: { title?: string; ok?: string; cancel?: string; danger?: boolean } = {}): Promise<boolean> {
  const answer = await modal<boolean>(finish => {
    const ok = el("button", { type: "button", className: opts.danger ? "primary danger" : "primary" }, opts.ok ?? "OK");
    const cancel = el("button", { type: "button" }, opts.cancel ?? "Cancel");
    ok.addEventListener("click", () => finish(true));
    cancel.addEventListener("click", () => finish(false));
    const dialog = el("dialog", { className: "update-dialog ext-dialog" },
      ...(opts.title ? [el("h2", {}, opts.title)] : []), el("p", {}, text),
      el("div", { className: "actions" }, cancel, ok));
    return { dialog, focus: ok };
  });
  return answer === true;
}

/**
 * A notice at the bottom right, with buttons. Resolves with the button pressed, or undefined when
 * it's closed or times out (after `timeout` ms; never, with buttons and no timeout).
 */
export function notify(text: string, opts: { actions?: string[]; timeout?: number } = {}): Promise<string | undefined> {
  return new Promise(resolve => {
    const actions = (opts.actions ?? []).map(String);
    const close = el("button", { type: "button", title: "Close", ariaLabel: "Close" }, "×");
    const box = el("div", { className: "toast ext-toast", role: "status" },
      el("p", {}, text),
      el("div", { className: "actions" },
        ...actions.map((label, i) => {
          const b = el("button", { type: "button", className: i === actions.length - 1 ? "primary" : "" }, label);
          b.addEventListener("click", () => finish(label));
          return b;
        }),
        close));
    let timer = 0;
    const finish = (value: string | undefined) => {
      window.clearTimeout(timer);
      box.remove();
      stack();
      resolve(value);
    };
    close.addEventListener("click", () => finish(undefined));
    const wait = opts.timeout ?? (actions.length ? 0 : 6000);
    if (wait > 0) timer = window.setTimeout(() => finish(undefined), wait);
    document.body.append(box);
    stack();
  });
}

/** Stacks the notices up from the bottom right, newest at the bottom. */
function stack() {
  let bottom = 34;
  for (const t of [...document.querySelectorAll<HTMLElement>(".ext-toast")].reverse()) {
    t.style.bottom = `${bottom}px`;
    bottom += t.offsetHeight + 8;
  }
}

/** On a phone, a `<select>` opens the system's own picker, which looks different on every phone and can't be
 * styled or read the same way. Open TIde's own list instead and put the choice back in the select. */
export function useHtmlDropdowns(): void {
  const open = async (select: HTMLSelectElement) => {
    if (select.disabled || select.multiple) return;
    const items = [...select.options].filter((o) => !o.hidden).map((o) => ({ label: o.textContent ?? o.value, value: o.value, detail: o.disabled ? "Unavailable" : undefined }));
    const label = select.getAttribute("aria-label") || select.labels?.[0]?.textContent?.trim() || undefined;
    const chosen = await pick(items, { title: label, placeholder: "Type to filter", selected: select.value });
    if (chosen === undefined || chosen === select.value) { select.focus(); return; }
    select.value = String(chosen);
    select.dispatchEvent(new Event("input", { bubbles: true }));
    select.dispatchEvent(new Event("change", { bubbles: true }));
    select.focus();
  };
  const selectAt = (e: Event) => {
    const select = (e.target as Element | null)?.closest?.("select");
    return select instanceof HTMLSelectElement && !select.multiple ? select : null;
  };
  // iOS opens its picker whatever pointerdown does: only cancelling the touch itself stops it. A touch that moved
  // was a scroll that started on the box, not a tap.
  let start: { x: number; y: number } | null = null;
  document.addEventListener("touchstart", (e) => { start = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }, { capture: true, passive: true });
  document.addEventListener("touchend", (e) => {
    const select = selectAt(e);
    const t = e.changedTouches[0];
    if (!select || !start || Math.hypot(t.clientX - start.x, t.clientY - start.y) > 10) return;
    e.preventDefault();
    void open(select);
  }, { capture: true, passive: false });
  // A mouse (a narrow desktop window).
  document.addEventListener("mousedown", (e) => {
    const select = selectAt(e);
    if (select) {
      e.preventDefault();
      void open(select);
    }
  }, true);
  document.addEventListener("keydown", (e) => {
    const select = e.target instanceof HTMLSelectElement ? e.target : null;
    if (select && (e.key === " " || e.key === "Enter" || e.key === "ArrowDown" || e.key === "ArrowUp")) { e.preventDefault(); void open(select); }
  }, true);
}
