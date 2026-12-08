import { confirmBox } from "./ext-ui";
// The Source Control view: git status of the open folder, staging, commit, push and pull.
// The markup is in index.html; this fills in the file lists and runs the git commands.
import { fs, gitTop, type GitBranch, type GitFile, type GitResult, type GitStatus } from "./store";
import { mod } from "./keys";
import { showMenu, type MenuItem } from "./menu";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const ui = {
  note: $("scm-note"),
  init: $<HTMLButtonElement>("scm-init"),
  repo: $("scm-repo"),
  message: $<HTMLTextAreaElement>("scm-message"),
  commit: $<HTMLButtonElement>("scm-commit"),
  pull: $<HTMLButtonElement>("scm-pull"),
  push: $<HTMLButtonElement>("scm-push"),
  refresh: $<HTMLButtonElement>("scm-refresh"),
  more: $<HTMLButtonElement>("scm-more"),
  lists: $("scm-lists"),
};

const LETTER_NAME: Record<string, string> = {
  M: "Modified", A: "Added", D: "Deleted", R: "Renamed", C: "Copied", U: "Conflict", "?": "Untracked",
};

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...kids: (Node | string)[]): HTMLElementTagNameMap[K] {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids);
  return node;
}

export interface Scm {
  refresh(): Promise<void>;
  /** The branch window: switch to a branch, or make a new one. */
  pickBranch(): Promise<void>;
}

/**
 * `root` is the open folder (or null), `diff` opens a changed file's diff tab (its path as git
 * gives it, and the same path as the OS spells it), `say` writes to the status bar,
 * and `changed` hears every new status so the activity bar and status bar can show it.
 */
export function createScm(opts: {
  root: () => string | null;
  diff: (change: { root: string; gitPath: string; path: string; name: string; staged: boolean; state: string }) => void;
  /** Opens the file itself, to edit it. */
  openFile: (path: string, name: string) => void;
  say: (text: string) => void;
  changed: (status: GitStatus | null) => void;
}): Scm {
  let busy = false;
  /** The last status, for the More menu (what there is to stash, whether there's an upstream). */
  let last: GitStatus | null = null;

  /** A path from git (always "/") as the OS spells it, so it matches the Explorer's paths. */
  const full = (root: string, path: string) => {
    const sep = root.includes("\\") ? "\\" : "/";
    return root.replace(/[\\/]+$/, "") + sep + path.split("/").join(sep);
  };

  /** Runs a git action, reports its result, and refreshes the view. */
  async function run(label: string, action: (root: string) => Promise<GitResult>, success: string) {
    const root = opts.root();
    if (!root || busy) return;
    busy = true;
    opts.say(`${label}…`);
    try {
      const { ok, output } = await action(root);
      const lines = output.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
      const why = lines.find(l => /^(?:error|fatal|hint: Updates were rejected)/i.test(l)) ?? lines[lines.length - 1] ?? "";
      opts.say(ok ? success : `${label} failed: ${why || "git exited with an error"}`);
      if (!ok) console.warn(output);
    } catch (err) {
      opts.say(`${label} failed: ${err}`);
    } finally {
      busy = false;
      await view.refresh();
    }
  }

  function row(root: string, file: GitFile, staged: boolean) {
    const letter = staged ? file.index : file.worktree === "?" ? "U" : file.worktree;
    const state = staged ? file.index : file.worktree;
    const slash = file.path.lastIndexOf("/");
    const name = file.path.slice(slash + 1), dir = slash > 0 ? file.path.slice(0, slash) : "";
    const deleted = state === "D";
    const item = el("li", { tabIndex: 0, title: `${file.path} · ${LETTER_NAME[state] ?? state}${staged ? " (staged)" : ""}`, className: deleted ? "deleted" : "" },
      el("span", { className: "name" }, name),
      el("span", { className: "dir" }, dir),
      el("button", { type: "button", className: "act", title: staged ? "Unstage" : "Stage",
        onclick: (e: Event) => {
          e.stopPropagation();
          void (staged
            ? run("Unstaging", r => fs.git.unstage(r, [file.path]), `Unstaged ${name}`)
            : run("Staging", r => fs.git.stage(r, [file.path]), `Staged ${name}`));
        } }, staged ? "−" : "+"),
      el("span", { className: `letter s-${state === "?" ? "untracked" : state}` }, letter),
    );
    if (!staged)
      item.insertBefore(el("button", { type: "button", className: "act discard", title: "Discard changes",
        onclick: (e: Event) => { e.stopPropagation(); void discard([file]); } }, "↶"), item.querySelector(".act"));
    const path = full(root, file.path);
    const open = () => opts.diff({ root, gitPath: file.path, path, name, staged, state });
    item.onclick = open;
    item.onkeydown = e => { if (e.key === "Enter") open(); };
    item.oncontextmenu = (e: MouseEvent) => {
      e.preventDefault();
      const items: MenuItem[] = [
        { label: "Open changes", run: open },
        { label: "Open file", run: () => opts.openFile(path, name), disabled: deleted },
        "-",
        staged
          ? { label: "Unstage", run: () => void run("Unstaging", r => fs.git.unstage(r, [file.path]), `Unstaged ${name}`) }
          : { label: "Stage", run: () => void run("Staging", r => fs.git.stage(r, [file.path]), `Staged ${name}`) },
        ...(staged ? [] : [{ label: "Discard changes", run: () => void discard([file]) }]),
        "-",
        { label: "Copy path", run: () => void navigator.clipboard.writeText(path).then(() => opts.say(`Copied ${path}`)) },
      ];
      showMenu(e.clientX, e.clientY, items);
    };
    return item;
  }

  /** Throws away changes not staged, after asking: tracked files go back, untracked files are deleted. */
  async function discard(files: GitFile[]) {
    if (!files.length) return;
    const what = files.length === 1 ? files[0].path : `${files.length} files`;
    const untracked = files.filter(f => f.worktree === "?").map(f => f.path);
    const tracked = files.filter(f => f.worktree !== "?").map(f => f.path);
    const deletes = untracked.length
      ? untracked.length === files.length ? " It's untracked, so it will be deleted." : ` ${untracked.length} untracked will be deleted.`
      : "";
    if (!await confirmBox(`Discard the changes to ${what}? This can't be undone.${files.length === 1 ? deletes : deletes.replace("It's", "They're")}`)) return;
    await run("Discarding", r => fs.git.discard(r, tracked, untracked), `Discarded the changes to ${what}`);
  }

  function section(title: string, files: GitFile[], root: string, staged: boolean) {
    if (!files.length) return [];
    const all = el("button", { type: "button", className: "act", title: staged ? "Unstage all" : "Stage all",
      onclick: () => void (staged
        ? run("Unstaging", r => fs.git.unstage(r, files.map(f => f.path)), "Unstaged all changes")
        : run("Staging", r => fs.git.stage(r, files.map(f => f.path)), "Staged all changes")) }, staged ? "−" : "+");
    const discardAll = staged ? [] : [el("button", { type: "button", className: "act discard", title: "Discard all changes",
      onclick: () => void discard(files) }, "↶")];
    return [
      el("h3", { className: "section scm-head" }, el("span", {}, title), el("span", { className: "count" }, String(files.length)), ...discardAll, all),
      el("ul", { className: "scm-files" }, ...files.map(f => row(root, f, staged))),
    ];
  }

  async function commit(amend = false) {
    const message = ui.message.value.trim();
    if (amend) {
      if (!await confirmBox(message ? "Replace the last commit with one that has the staged changes too, and this message?" : "Add the staged changes to the last commit, keeping its message?")) return;
      await run("Amending", r => fs.git.commit(r, message, true), "Amended the last commit");
      const after = await fs.git.status(opts.root() ?? "").catch(() => null);
      if (after && !after.files.some(f => f.index !== " " && f.index !== "?")) ui.message.value = "";
      return;
    }
    if (!message) { opts.say("Type a commit message first."); ui.message.focus(); return; }
    const root = opts.root();
    if (!root) return;
    let status: GitStatus;
    try { status = await fs.git.status(root); } catch (err) { opts.say(`Commit failed: ${err}`); return; }
    const staged = status.files.some(f => f.index !== " " && f.index !== "?");
    if (!staged && !status.files.length) { opts.say("Nothing to commit."); return; }
    // As VS Code offers: with nothing staged, commit every change.
    await run("Committing", async r => {
      if (!staged) {
        const added = await fs.git.stage(r, status.files.map(f => f.path));
        if (!added.ok) return added;
      }
      return fs.git.commit(r, message);
    }, `Committed: ${message.split("\n")[0]}`);
    // Keep the message if the commit failed, so it can be fixed and retried.
    const after = await fs.git.status(root).catch(() => null);
    if (after && !after.files.some(f => f.index !== " " && f.index !== "?")) ui.message.value = "";
  }

  ui.commit.addEventListener("click", () => void commit());
  ui.message.addEventListener("keydown", e => {
    if (mod(e) && e.key === "Enter") { e.preventDefault(); void commit(); }
  });
  ui.pull.addEventListener("click", () => void run("Pulling", r => fs.git.pull(r), "Pulled"));
  const push = () => last?.upstream
    ? run("Pushing", r => fs.git.push(r), "Pushed")
    : run("Publishing", r => fs.git.push(r), `Published ${last?.branch ?? "the branch"}`);
  ui.push.addEventListener("click", () => void push());

  /** Asks for a new branch's name in a small window; resolves with it, or null. */
  function askName(title: string, hint: string): Promise<string | null> {
    return new Promise(resolve => {
      const input = el("input", { type: "text", placeholder: "Branch name", spellcheck: false });
      const ok = el("button", { type: "button", className: "primary" }, "Create");
      const cancel = el("button", { type: "button" }, "Cancel");
      const dialog = el("dialog", { className: "update-dialog scm-dialog" },
        el("h2", {}, title), el("p", { className: "hint" }, hint), input,
        el("div", { className: "actions" }, el("span", { className: "spacer" }), cancel, ok));
      const done = (value: string | null) => { dialog.close(); dialog.remove(); resolve(value); };
      const submit = () => { const name = input.value.trim(); if (name) done(name); else input.focus(); };
      ok.onclick = submit;
      cancel.onclick = () => done(null);
      input.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); submit(); } };
      dialog.addEventListener("cancel", e => { e.preventDefault(); done(null); });
      document.body.append(dialog);
      dialog.showModal();
      input.focus();
    });
  }

  async function newBranch() {
    const name = await askName("New branch", `Made from ${last?.branch || "here"}, and switched to. Your changes come along.`);
    if (name) await run("Creating the branch", r => fs.git.switchBranch(r, name, true), `Switched to a new branch, ${name}`);
  }
  ui.refresh.addEventListener("click", () => void view.refresh());
  ui.more.addEventListener("click", () => {
    const box = ui.more.getBoundingClientRect();
    const changes = !!last?.files.length;
    const unstaged = last?.files.filter(f => f.worktree !== " ") ?? [];
    showMenu(box.left, box.bottom + 2, [
      { label: "Switch branch…", run: () => void view.pickBranch() },
      { label: "New branch…", run: () => void newBranch() },
      "-",
      { label: "Fetch", run: () => void run("Fetching", r => fs.git.fetch(r), "Fetched") },
      { label: "Pull", run: () => void run("Pulling", r => fs.git.pull(r), "Pulled"), disabled: !last?.upstream },
      { label: last?.upstream ? "Push" : "Publish branch", run: () => void push() },
      "-",
      { label: "Amend last commit", run: () => void commit(true) },
      "-",
      { label: "Stash changes", run: () => void run("Stashing", r => fs.git.stash(r, false), "Stashed the changes"), disabled: !changes },
      { label: "Pop stash", run: () => void run("Popping the stash", r => fs.git.stash(r, true), "Brought back the stashed changes") },
      "-",
      { label: "Discard all changes", run: () => void discard(unstaged), disabled: !unstaged.length },
    ]);
  });
  ui.init.addEventListener("click", () => void run("Initializing", r => fs.git.init(r), "Initialized a git repository"));

  /** Git asking to sign in (a username, a password or token, an SSH passphrase): asked in a window. */
  function askSignIn(id: number, prompt: string, answer: (text: string | null) => void) {
    const secret = /password|passphrase|token|pin/i.test(prompt);
    const input = el("input", { type: secret ? "password" : "text", spellcheck: false, autocomplete: "off" });
    const github = /github\.com/i.test(prompt) && /password/i.test(prompt);
    const ok = el("button", { type: "button", className: "primary" }, "OK");
    const cancel = el("button", { type: "button" }, "Cancel");
    const dialog = el("dialog", { className: "update-dialog scm-dialog" },
      el("h2", {}, "Git needs you to sign in"),
      el("p", { className: "hint" }, prompt.replace(/:\s*$/, "")),
      ...(github ? [el("p", { className: "hint" }, "GitHub takes a personal access token here, not your account's password: make one in GitHub → Settings → Developer settings.")] : []),
      input,
      el("div", { className: "actions" }, el("span", { className: "spacer" }), cancel, ok));
    let sent = false;
    const done = (text: string | null) => {
      if (sent) return;
      sent = true;
      dialog.close();
      dialog.remove();
      answer(text);
      if (text === null) opts.say("Sign-in cancelled");
    };
    ok.onclick = () => done(input.value);
    cancel.onclick = () => done(null);
    input.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); done(input.value); } };
    dialog.addEventListener("cancel", e => { e.preventDefault(); done(null); });
    dialog.dataset.askpass = String(id);
    document.body.append(dialog);
    dialog.showModal();
    input.focus();
  }
  if (fs.desktop)
    void Promise.all([import("@tauri-apps/api/event"), import("@tauri-apps/api/core")]).then(([{ listen }, { invoke }]) =>
      listen<{ id: number; prompt: string }>("tide://git-askpass", ({ payload }) =>
        askSignIn(payload.id, payload.prompt, answer => void invoke("git_askpass_answer", { id: payload.id, answer }))),
    ).catch(() => {});

  const view: Scm = {
    async pickBranch() {
      const root = opts.root();
      if (!root || !fs.desktop) return;
      let branches: GitBranch[];
      try { branches = await fs.git.branches(root); } catch (err) { opts.say(`Can't list the branches: ${err}`); return; }
      const input = el("input", { type: "text", placeholder: "Find a branch, or name a new one", spellcheck: false });
      const list = el("div", { className: "chooser-list", role: "listbox" });
      const cancel = el("button", { type: "button" }, "Cancel");
      const dialog = el("dialog", { className: "update-dialog chooser scm-dialog" },
        el("h2", {}, "Switch branch"), input, list, el("div", { className: "actions" }, el("span", { className: "spacer" }), cancel));
      const done = () => { dialog.close(); dialog.remove(); };
      const go = (branch: GitBranch | null, name: string) => {
        done();
        if (branch?.current) return;
        if (!branch) void run("Creating the branch", r => fs.git.switchBranch(r, name, true), `Switched to a new branch, ${name}`);
        else void run("Switching", r => fs.git.switchBranch(r, branch.name, false, branch.remote), `Switched to ${branch.remote ? branch.name.replace(/^[^/]+\//, "") : branch.name}`);
      };
      let shown: (GitBranch | null)[] = [];
      let at = 0;
      const draw = () => {
        const q = input.value.trim();
        const match = branches.filter(b => b.name.toLowerCase().includes(q.toLowerCase()));
        // A name that isn't a branch yet can be made into one.
        shown = [...match, ...(q && !branches.some(b => b.name === q) ? [null] : [])];
        at = Math.min(at, Math.max(0, shown.length - 1));
        list.replaceChildren(...shown.map((b, i) => {
          const item = el("div", { className: "chooser-item", role: "option" },
            el("span", {}, b ? b.name : `Create branch "${q}"`),
            ...(b?.current ? [el("small", {}, " · current")] : b?.remote ? [el("small", {}, " · remote")] : []));
          item.setAttribute("aria-selected", String(i === at));
          item.onclick = () => go(b, q);
          return item;
        }));
        if (!shown.length) list.append(el("p", { className: "hint" }, "No branches match."));
      };
      input.oninput = () => { at = 0; draw(); };
      input.onkeydown = e => {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          at = Math.max(0, Math.min(shown.length - 1, at + (e.key === "ArrowDown" ? 1 : -1)));
          draw();
        } else if (e.key === "Enter" && shown.length) {
          e.preventDefault();
          go(shown[at], input.value.trim());
        }
      };
      cancel.onclick = done;
      dialog.addEventListener("cancel", e => { e.preventDefault(); done(); });
      draw();
      document.body.append(dialog);
      dialog.showModal();
      input.focus();
    },
    async refresh() {
      const root = opts.root();
      const show = (note: string, repo = false, init = false) => {
        ui.note.textContent = note;
        ui.note.hidden = !note;
        ui.repo.hidden = !repo;
        ui.init.hidden = !init;
      };
      if (!fs.desktop) { show("Source control is in the desktop app."); opts.changed(null); return; }
      if (!root) { show("Open a folder to use source control."); opts.changed(null); return; }
      let status: GitStatus;
      try {
        status = await fs.git.status(root);
      } catch (err) {
        show(String(err));
        opts.changed(null);
        return;
      }
      if (!status.repo) { show("This folder isn't a git repository.", false, true); opts.changed(null); return; }
      show("", true);
      const staged = status.files.filter(f => f.index !== " " && f.index !== "?");
      const changes = status.files.filter(f => f.worktree !== " ");
      ui.push.textContent = status.ahead ? `Push ↑${status.ahead}` : "Push";
      ui.pull.textContent = status.behind ? `Pull ↓${status.behind}` : "Pull";
      last = status;
      if (!status.upstream) ui.push.textContent = "Publish";
      ui.pull.disabled = !status.upstream;
      ui.pull.title = status.upstream ? "" : `${status.branch} isn't on a remote yet: Publish puts it there.`;
      ui.push.title = status.upstream ? "" : `Push ${status.branch} to the remote for the first time, and track it`;
      // Git's paths start at the repository's top folder, which is above the open one when that's inside it.
      const top = gitTop(status, root);
      const nodes = [...section("Staged changes", staged, top, true), ...section("Changes", changes, top, false)];
      ui.lists.replaceChildren(...(nodes.length ? nodes : [el("p", { className: "hint scm-clean" }, "No changes.")]));
      opts.changed(status);
    },
  };
  return view;
}
