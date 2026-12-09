// TIde's extension registry: a Cloudflare Worker that keeps packages in R2.
//
// Anyone may read: GET /index.json (what TIde's Extensions view lists) and GET /<id>-<version>.TIdeex.
// Publishing (POST /publish) takes a .TIdeex and a fine-grained GitHub token, used once to learn the
// username; it is never stored. An upload waits until the admin approves it, because an extension can run code.
// The admin proves it with ADMIN_KEY, a secret of the Worker's, never with a GitHub token; and approves the
// exact bytes reviewed, by their SHA-256.
//
// In the bucket: owner/<id> (who may publish that id), pending/<file>, public/<file>, public/index.json.
import { unpackTideex } from "../../src/tideex.ts";

/** The parts of an R2 bucket used here. */
export interface Bucket {
  get(key: string): Promise<{ arrayBuffer(): Promise<ArrayBuffer>; text(): Promise<string>; customMetadata?: Record<string, string> } | null>;
  put(key: string, value: ArrayBuffer | Uint8Array | string, options?: { customMetadata?: Record<string, string>; onlyIf?: Headers }): Promise<unknown>;
  delete(key: string): Promise<void>;
  list(options: { prefix: string; cursor?: string; include?: string[] }): Promise<{ objects: { key: string; customMetadata?: Record<string, string> }[]; truncated: boolean; cursor?: string }>;
}
export interface Env { BUCKET: Bucket; ADMIN: string; ADMIN_KEY?: string }

const MAX_ICON = 64 * 1024;
const ICON_TYPES: Record<string, string> = { svg: "image/svg+xml", png: "image/png" };
const MAX_UPLOAD = 2 * 1024 * 1024, MAX_UNPACKED = 4 * 1024 * 1024, MAX_FILES = 200, MAX_WAITING = 5;

interface Entry { id: string; name: string; version: string; author: string; publisher: string; description: string; file: string; size: number; runsCode: boolean; adds: string[]; icon?: string }

class Refused extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}

const cors = { "access-control-allow-origin": "*", "access-control-allow-methods": "GET, POST, DELETE", "access-control-allow-headers": "authorization, content-type" };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "content-type": "application/json", "cache-control": "no-cache" } });

/** The GitHub username a token belongs to. */
async function whoIs(request: Request): Promise<string> {
  const token = /^Bearer (\S+)$/.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!token) throw new Refused(401, "Send a GitHub token: Authorization: Bearer <token>.");
  // Apps that "sign in with GitHub" hold other kinds of token for their users: none of those can publish.
  if (!token.startsWith("github_pat_")) throw new Refused(401, "Use a fine-grained token (it starts with github_pat_), with no permissions.");
  const res = await fetch("https://api.github.com/user", { headers: { authorization: `Bearer ${token}`, accept: "application/vnd.github+json", "user-agent": "tide-registry" } });
  if (!res.ok) throw new Refused(401, "GitHub didn't accept that token.");
  const login = ((await res.json()) as { login?: string }).login;
  if (!login) throw new Refused(401, "GitHub didn't say whose token that is.");
  return login;
}

async function listAll(bucket: Bucket, prefix: string) {
  const objects: { key: string; customMetadata?: Record<string, string> }[] = [];
  let cursor: string | undefined;
  do {
    const page = await bucket.list({ prefix, cursor, include: ["customMetadata"] });
    objects.push(...page.objects);
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  return objects;
}

/** Reads an uploaded package and says what it is, or why it can't be published. */
export async function describe(bytes: Uint8Array, publisher: string, admin: boolean): Promise<Entry> {
  const files = await unpackTideex(bytes).catch((err: Error) => { throw new Refused(400, err.message); });
  // Two files by one name would let what's reviewed differ from what's installed (Windows and macOS ignore case).
  if (new Set(files.map((f) => f.path.toLowerCase())).size !== files.length) throw new Refused(400, "It has two files with the same name.");
  if (files.length > MAX_FILES) throw new Refused(400, `Up to ${MAX_FILES} files are allowed.`);
  if (files.reduce((n, f) => n + f.bytes.length, 0) > MAX_UNPACKED) throw new Refused(400, "It's too large unpacked (4 MB is the most).");
  let m: Record<string, any>;
  try { m = JSON.parse(new TextDecoder().decode(files.find((f) => f.path === "extension.json")!.bytes)); }
  catch { throw new Refused(400, "extension.json isn't valid JSON."); }
  for (const key of ["name", "id", "version", "author", "description"])
    if (typeof m?.[key] !== "string" || !m[key].trim()) throw new Refused(400, `extension.json needs "${key}".`);
  if (!/^[a-z0-9][a-z0-9.-]{2,63}$/.test(m.id)) throw new Refused(400, '"id" is 3 to 64 lower case letters, digits, "-" and ".".');
  if (!/^\d{1,6}\.\d{1,6}\.\d{1,6}$/.test(m.version)) throw new Refused(400, '"version" is three numbers, such as 1.0.0.');
  if (m.name.length > 50 || m.author.length > 50 || m.description.length > 300) throw new Refused(400, "The name and author are at most 50 characters, the description 300.");
  if (m.id.startsWith("local.")) throw new Refused(400, 'Ids starting "local." are for extensions that stay on your computer.');
  if (!admin && (m.id.startsWith("tide.") || /^\s*tide\s*$/i.test(m.author))) throw new Refused(403, 'Ids starting "tide." and the author "TIde" are TIde\'s own.');
  if (m.main !== undefined && !files.some((f) => f.path === String(m.main).replace(/^\.\//, ""))) throw new Refused(400, `"main" is ${m.main}, which isn't there.`);
  const adds = Object.entries(m.contributes ?? {}).filter(([, v]) => Array.isArray(v) && v.length)
    .map(([k, v]) => `${(v as unknown[]).length} ${(v as unknown[]).length === 1 ? k.replace(/s$/, "") : k}`);
  const picture = files.find((f) => f.path === "icon.svg" || f.path === "icon.png");
  if (picture && picture.bytes.length > MAX_ICON) throw new Refused(400, `${picture.path} is at most 64 KB.`);
  const icon = picture ? `icons/${m.id}.${picture.path.slice(-3)}` : undefined;
  return { id: m.id, name: m.name, version: m.version, author: m.author, publisher, description: m.description, file: `${m.id}-${m.version}.TIdeex`, size: bytes.length, runsCode: !!m.main, adds, icon };
}

const newer = (a: string, b: string) => { const x = a.split(".").map(Number), y = b.split(".").map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };

async function readIndex(bucket: Bucket): Promise<Entry[]> {
  const object = await bucket.get("public/index.json");
  return object ? (JSON.parse(await object.text()) as { extensions: Entry[] }).extensions : [];
}
const writeIndex = (bucket: Bucket, extensions: Entry[]) =>
  bucket.put("public/index.json", JSON.stringify({ format: 1, extensions: extensions.sort((a, b) => a.name.localeCompare(b.name)) }));

async function publish(request: Request, env: Env): Promise<Response> {
  const login = await whoIs(request);
  const admin = login === env.ADMIN;
  if (Number(request.headers.get("content-length") ?? 0) > MAX_UPLOAD) throw new Refused(413, "A package is at most 2 MB.");
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.length > MAX_UPLOAD) throw new Refused(413, "A package is at most 2 MB.");
  const entry = await describe(bytes, login, admin);

  // An id belongs to whoever sent it first. "If-None-Match: *" writes only if nobody has.
  await env.BUCKET.put(`owner/${entry.id}`, login, { onlyIf: new Headers({ "if-none-match": "*" }) });
  const owner = await (await env.BUCKET.get(`owner/${entry.id}`))!.text();
  if (owner !== login && !admin) throw new Refused(403, `The id ${entry.id} belongs to someone else.`);
  entry.publisher = owner;
  const listed = (await readIndex(env.BUCKET)).find((e) => e.id === entry.id);
  if (listed && !newer(entry.version, listed.version)) throw new Refused(409, `Raise "version" above ${listed.version}.`);
  const waiting = (await listAll(env.BUCKET, "pending/")).filter((o) => o.customMetadata?.publisher === owner && o.key !== `pending/${entry.file}`);
  if (!admin && waiting.length >= MAX_WAITING) throw new Refused(429, `You have ${MAX_WAITING} uploads waiting already.`);

  await env.BUCKET.put(`pending/${entry.file}`, bytes, { customMetadata: { publisher: owner, entry: JSON.stringify(entry) } });
  return json({ status: "waiting for approval", id: entry.id, version: entry.version }, 202);
}

const sha256 = async (data: ArrayBuffer | Uint8Array) =>
  [...new Uint8Array(await crypto.subtle.digest("SHA-256", data as BufferSource))].map((b) => b.toString(16).padStart(2, "0")).join("");

/** Whether the request carries the admin's key: "Authorization: Admin <key>". */
async function isAdmin(request: Request, env: Env): Promise<boolean> {
  const sent = /^Admin (\S+)$/.exec(request.headers.get("authorization") ?? "")?.[1];
  const key = env.ADMIN_KEY?.trim() ?? "";
  if (!sent || key.length < 32) return false;
  // Comparing digests, so the time taken says nothing about the key.
  const enc = new TextEncoder();
  return (await sha256(enc.encode(sent))) === (await sha256(enc.encode(key)));
}
async function asAdmin(request: Request, env: Env) {
  if (!(await isAdmin(request, env))) throw new Refused(403, "Only the admin can do that.");
}

async function route(request: Request, env: Env): Promise<Response> {
  const { pathname } = new URL(request.url);
  const [first = "", second] = pathname.slice(1).split("/").map(decodeURIComponent);
  const get = request.method === "GET", post = request.method === "POST";

  if (get && first === "index.json") return json({ format: 1, extensions: await readIndex(env.BUCKET) });
  if (post && first === "publish") return publish(request, env);
  if (get && first === "pending" && !second) {
    await asAdmin(request, env);
    return json({ waiting: (await listAll(env.BUCKET, "pending/")).map((o) => JSON.parse(o.customMetadata?.entry ?? "{}")) });
  }
  if (first === "pending" && second && get) {
    await asAdmin(request, env);
    return download(env, `pending/${second}`, second);
  }
  if (post && (first === "approve" || first === "reject") && second) {
    await asAdmin(request, env);
    const object = await env.BUCKET.get(`pending/${second}`);
    if (!object) throw new Refused(404, "Nothing by that name is waiting.");
    if (first === "approve") {
      const entry = JSON.parse(object.customMetadata!.entry) as Entry;
      const bytes = await object.arrayBuffer();
      // The publisher can send the same version again: only what the admin looked at gets published.
      if (new URL(request.url).searchParams.get("sha256") !== (await sha256(bytes))) throw new Refused(409, "It changed since you looked at it, or no sha256 was given. Review it again.");
      await env.BUCKET.put(`public/${second}`, bytes);
      if (entry.icon) {
        const picture = (await unpackTideex(new Uint8Array(bytes))).find((f) => f.path === `icon.${entry.icon!.slice(-3)}`);
        if (picture) await env.BUCKET.put(`public/${entry.icon}`, picture.bytes);
      }
      const others = await readIndex(env.BUCKET);
      const old = others.find((e) => e.id === entry.id);
      if (old && old.file !== entry.file) await env.BUCKET.delete(`public/${old.file}`);
      await writeIndex(env.BUCKET, [...others.filter((e) => e.id !== entry.id), entry]);
    }
    await env.BUCKET.delete(`pending/${second}`);
    return json({ status: first === "approve" ? "published" : "rejected", file: second });
  }
  if (request.method === "DELETE" && first === "extensions" && second) {
    const login = (await isAdmin(request, env)) ? null : await whoIs(request);
    const entries = await readIndex(env.BUCKET);
    const entry = entries.find((e) => e.id === second);
    if (!entry) throw new Refused(404, "No such extension.");
    if (login !== null && login !== entry.publisher) throw new Refused(403, "Only its publisher or the admin can remove it.");
    await writeIndex(env.BUCKET, entries.filter((e) => e !== entry));
    await env.BUCKET.delete(`public/${entry.file}`);
    if (entry.icon) await env.BUCKET.delete(`public/${entry.icon}`);
    return json({ status: "removed", id: entry.id });
  }
  const picture = first === "icons" && get ? /^[a-z0-9][a-z0-9.-]*\.(svg|png)$/.exec(second ?? "") : null;
  if (picture) {
    const object = await env.BUCKET.get(`public/icons/${second}`);
    if (!object) throw new Refused(404, "Not found.");
    // An SVG is a document: opened on its own it must not run anything.
    return new Response(await object.arrayBuffer(), { headers: { ...cors, "content-type": ICON_TYPES[picture[1]], "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox", "x-content-type-options": "nosniff", "cache-control": "no-cache" } });
  }
  if (get && /^[a-z0-9][a-z0-9.-]*\.TIdeex$/.test(first) && !second) return download(env, `public/${first}`, first);
  throw new Refused(404, "Not found.");
}

async function download(env: Env, key: string, name: string): Promise<Response> {
  const object = /^[a-z0-9][a-z0-9.-]*\.TIdeex$/.test(name) ? await env.BUCKET.get(key) : null;
  if (!object) throw new Refused(404, "Not found.");
  return new Response(await object.arrayBuffer(), { headers: { ...cors, "content-type": "application/octet-stream", "content-disposition": `attachment; filename="${name}"`, "x-content-type-options": "nosniff" } });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === "OPTIONS") return new Response(null, { headers: cors });
    try {
      return await route(request, env);
    } catch (err) {
      if (err instanceof Refused) return json({ error: err.message }, err.status);
      console.error(err);
      return json({ error: "Something went wrong." }, 500);
    }
  },
};
