// node --test server/test/*.test.mjs   (Node 24: it reads the TypeScript itself)
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import worker from "../src/worker.ts";
import { packTideex } from "../../src/tideex.ts";

/** R2, in memory. */
function bucket() {
  const store = new Map();
  const bytes = (v) => (typeof v === "string" ? new TextEncoder().encode(v) : new Uint8Array(v));
  return {
    async get(k) { const o = store.get(k); return o && { arrayBuffer: async () => o.body.slice().buffer, text: async () => new TextDecoder().decode(o.body), customMetadata: o.meta }; },
    async put(k, v, o) { if (o?.onlyIf?.get("if-none-match") === "*" && store.has(k)) return null; store.set(k, { body: bytes(v), meta: o?.customMetadata }); return {}; },
    async delete(k) { store.delete(k); },
    async list({ prefix }) { return { truncated: false, objects: [...store].filter(([k]) => k.startsWith(prefix)).map(([key, o]) => ({ key, customMetadata: o.meta })) }; },
  };
}
// The token is "github_pat_<username>", for the tests.
globalThis.fetch = async (_url, init) => {
  const login = init.headers.authorization.slice(7).replace("github_pat_", "");
  return login === "bad" ? new Response("", { status: 401 }) : Response.json({ login });
};

const KEY = "k".repeat(64);
const env = () => ({ BUCKET: bucket(), ADMIN: "boss", ADMIN_KEY: KEY });
const call = async (e, method, path, who, body) => {
  const res = await worker.fetch(new Request(`https://r.test${path}`, { method, body, headers: who ? { authorization: who === "key" ? `Admin ${KEY}` : /^(gho_|Admin )/.test(who) ? (who.startsWith("Admin") ? who : `Bearer ${who}`) : `Bearer github_pat_${who}` } : {} }), e);
  const text = await res.text();
  return { status: res.status, body: res.headers.get("content-type") === "application/json" ? JSON.parse(text) : text };
};
/** Approves what's waiting under that name now, as the admin who has looked at it. */
const approve = async (e, file) => {
  const seen = await worker.fetch(new Request(`https://r.test/pending/${file}`, { headers: { authorization: `Admin ${KEY}` } }), e);
  const hash = createHash("sha256").update(new Uint8Array(await seen.arrayBuffer())).digest("hex");
  return call(e, "POST", `/approve/${file}?sha256=${hash}`, "key");
};
const pack = (extra = {}, files = []) => packTideex([...files, { path: "extension.json", bytes: new TextEncoder().encode(JSON.stringify({ name: "Mine", id: "ada.mine", version: "1.0.0", author: "Ada", description: "A theme.", ...extra })) }]);

test("an upload is listed only after the admin approves it", async () => {
  const e = env();
  assert.equal((await call(e, "POST", "/publish", "ada", await pack())).status, 202);
  assert.deepEqual((await call(e, "GET", "/index.json")).body.extensions, []);
  assert.equal((await call(e, "GET", "/ada.mine-1.0.0.TIdeex")).status, 404);
  assert.equal((await call(e, "POST", "/approve/ada.mine-1.0.0.TIdeex", "ada")).status, 403);
  assert.equal((await call(e, "GET", "/pending", "key")).body.waiting.length, 1);
  assert.equal((await approve(e, "ada.mine-1.0.0.TIdeex")).status, 200);
  assert.equal((await call(e, "GET", "/index.json")).body.extensions[0].publisher, "ada");
  assert.equal((await call(e, "GET", "/ada.mine-1.0.0.TIdeex")).status, 200);
});
test("an id belongs to its publisher, and updates need a higher version", async () => {
  const e = env();
  await call(e, "POST", "/publish", "ada", await pack());
  await approve(e, "ada.mine-1.0.0.TIdeex");
  assert.equal((await call(e, "POST", "/publish", "eve", await pack({ version: "2.0.0" }))).status, 403);
  assert.equal((await call(e, "POST", "/publish", "ada", await pack())).status, 409);
  assert.equal((await call(e, "DELETE", "/extensions/ada.mine", "eve")).status, 403);
  assert.equal((await call(e, "DELETE", "/extensions/ada.mine", "ada")).status, 200);
});
test("bad uploads are refused", async () => {
  const e = env();
  assert.equal((await call(e, "POST", "/publish", undefined, await pack())).status, 401);
  assert.equal((await call(e, "POST", "/publish", "bad", await pack())).status, 401);
  assert.equal((await call(e, "POST", "/publish", "ada", "not a zip")).status, 400);
  assert.equal((await call(e, "POST", "/publish", "ada", await pack({ id: "../x" }))).status, 400);
  assert.equal((await call(e, "POST", "/publish", "ada", await pack({ id: "tide.fake" }))).status, 403);
  assert.equal((await call(e, "POST", "/publish", "ada", new Uint8Array(3 * 1024 * 1024))).status, 413);
  for (let i = 0; i < 5; i++) assert.equal((await call(e, "POST", "/publish", "ada", await pack({ id: `ada.n${i}` }))).status, 202);
  assert.equal((await call(e, "POST", "/publish", "ada", await pack({ id: "ada.more" }))).status, 429);
});
test("an icon.png is served once approved, and has to be a PNG", async () => {
  const e = env();
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.equal((await call(e, "POST", "/publish", "ada", await pack({}, [{ path: "icon.png", bytes: new TextEncoder().encode("<svg/>") }]))).status, 400);
  await call(e, "POST", "/publish", "ada", await pack({}, [{ path: "icon.png", bytes: png }]));
  await approve(e, "ada.mine-1.0.0.TIdeex");
  const res = await worker.fetch(new Request("https://r.test/icons/ada.mine.png"), e);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("content-type"), "image/png");
});

test("no GitHub token is the admin, not even the admin's own", async () => {
  const e = env();
  await call(e, "POST", "/publish", "ada", await pack());
  for (const who of [undefined, "boss", "gho_boss", `Admin ${"x".repeat(64)}`])
    assert.equal((await call(e, "GET", "/pending", who)).status, 403, String(who));
  assert.equal((await call({ ...e, ADMIN_KEY: undefined }, "GET", "/pending", "key")).status, 403);
  assert.equal((await call(e, "POST", "/publish", "gho_ada", await pack({ id: "ada.other" }))).status, 401);
});
test("only the bytes that were reviewed can be published", async () => {
  const e = env();
  await call(e, "POST", "/publish", "ada", await pack());
  const reviewed = createHash("sha256").update(new Uint8Array(await (await worker.fetch(new Request("https://r.test/pending/ada.mine-1.0.0.TIdeex", { headers: { authorization: `Admin ${KEY}` } }), e)).arrayBuffer())).digest("hex");
  await call(e, "POST", "/publish", "ada", await pack({ description: "Swapped." }));
  assert.equal((await call(e, "POST", `/approve/ada.mine-1.0.0.TIdeex?sha256=${reviewed}`, "key")).status, 409);
  assert.equal((await call(e, "POST", "/approve/ada.mine-1.0.0.TIdeex", "key")).status, 409);
  assert.deepEqual((await call(e, "GET", "/index.json")).body.extensions, []);
});
test("two files by one name, and local ids, are refused", async () => {
  const e = env(), empty = new Uint8Array();
  assert.equal((await call(e, "POST", "/publish", "ada", await pack({}, [{ path: "Main.js", bytes: empty }, { path: "main.js", bytes: empty }]))).status, 400);
  assert.equal((await call(e, "POST", "/publish", "ada", await pack({ id: "local.admin" }))).status, 400);
});
