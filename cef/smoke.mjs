// Checks a running TIde on Qt WebEngine through its debugging port: the page loaded, and the page's invoke() reaches
// the Rust side and back. Prints what it found.
//   node qt/smoke.mjs <debugging port>
const port = process.argv[2] ?? "9222";
const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
const page = targets.find((t) => t.type === "page");
if (!page) throw new Error(`No page in the debugging targets: ${JSON.stringify(targets)}`);
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = () => reject(new Error("debugging socket")); });
let next = 1;
const pending = new Map();
ws.onmessage = (e) => { const m = JSON.parse(e.data); pending.get(m.id)?.(m); };
const evaluate = (expression) => new Promise((resolve) => {
  const id = next++;
  pending.set(id, resolve);
  ws.send(JSON.stringify({ id, method: "Runtime.evaluate", params: { expression, awaitPromise: true, returnByValue: true } }));
});
const until = async (expression, seconds) => {
  for (let i = 0; i < seconds; i++) {
    const r = await evaluate(expression);
    if (r.result?.result?.value) return r.result.result.value;
    await new Promise((r) => setTimeout(r, 1000));
  }
  return null;
};
const ready = await until("document.readyState === 'complete' && !!document.querySelector('#status-terminal, .monaco-editor, #app, body > *')", 60);
console.log("page loaded:", ready ? "yes" : "NO", "-", page.url);
const answer = await evaluate(`(async () => {
  const out = { isolated: crossOriginIsolated, tauri: typeof window.__TAURI_INTERNALS__ };
  try { out.status = await window.__TAURI_INTERNALS__.invoke("toolchain_status", { kind: "luna", home: null }); } catch (e) { out.error = String(e); }
  return out;
})()`);
const value = answer.result?.result?.value ?? answer;
console.log(JSON.stringify(value));
// The page asks for events as it starts (an async command, which runs on another thread): the program has to
// still be there a few seconds later.
await new Promise((r) => setTimeout(r, 8000));
const alive = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.ok, () => false);
console.log("still running after 8 s:", alive ? "yes" : "NO (it crashed)");
ws.close();
if (!alive) process.exit(1);
if (!ready || !value.status || value.error) process.exit(1);
