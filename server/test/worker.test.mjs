// node --test server/test/*.test.mjs   (Node 24: it reads the TypeScript itself)
import { test } from "node:test";
import assert from "node:assert/strict";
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
// The token is the username, for the tests.
globalThis.fetch = async (_url, init) => {
  const login = init.headers.authorization.slice(7);
  return login === "bad" ? new Response("", { status: 401 }) : Response.json({ login });
};

const env = () => ({ BUCKET: bucket(), ADMIN: "boss" });
const call = async (e, method, path, who, body) => {
  const res = await worker.fetch(new Request(`https://r.test${path}`, { method, body, headers: who ? { authorization: `Bearer ${who}` } : {} }), e);
  const text = await res.text();
  return { status: res.status, body: res.headers.get("content-type") === "application/json" ? JSON.parse(text) : text };
};
const pack = (extra = {}, files = []) => packTideex([...files, { path: "extension.json", bytes: new TextEncoder().encode(JSON.stringify({ name: "Mine", id: "ada.mine", version: "1.0.0", author: "Ada", description: "A theme.", ...extra })) }]);

test("an upload is listed only after the admin approves it", async () => {
  const e = env();
  assert.equal((await call(e, "POST", "/publish", "ada", await pack())).status, 202);
  assert.deepEqual((await call(e, "GET", "/index.json")).body.extensions, []);
  assert.equal((await call(e, "GET", "/ada.mine-1.0.0.TIdeex")).status, 404);
  assert.equal((await call(e, "POST", "/approve/ada.mine-1.0.0.TIdeex", "ada")).status, 403);
  assert.equal((await call(e, "GET", "/pending", "boss")).body.waiting.length, 1);
  assert.equal((await call(e, "POST", "/approve/ada.mine-1.0.0.TIdeex", "boss")).status, 200);
  assert.equal((await call(e, "GET", "/index.json")).body.extensions[0].publisher, "ada");
  assert.equal((await call(e, "GET", "/ada.mine-1.0.0.TIdeex")).status, 200);
});
test("an id belongs to its publisher, and updates need a higher version", async () => {
  const e = env();
  await call(e, "POST", "/publish", "ada", await pack());
  await call(e, "POST", "/approve/ada.mine-1.0.0.TIdeex", "boss");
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
test("an icon is served once approved, so that it can't run anything", async () => {
  const e = env();
  await call(e, "POST", "/publish", "ada", await pack({}, [{ path: "icon.svg", bytes: new TextEncoder().encode("<svg/>") }]));
  await call(e, "POST", "/approve/ada.mine-1.0.0.TIdeex", "boss");
  const res = await worker.fetch(new Request("https://r.test/icons/ada.mine.svg"), e);
  assert.equal(res.status, 200);
  assert.match(res.headers.get("content-security-policy"), /sandbox/);
});
