#!/usr/bin/env node
// Publishes an extension to TIde's registry, and the admin's side of it.
//
//   TIDE_REGISTRY=https://... TIDE_TOKEN=<GitHub token> node server/cli.mjs publish <folder or .TIdeex>
//   TIDE_ADMIN_KEY=<key> node server/cli.mjs pending | get <file> | approve <file> <sha256> | reject <file>
//   remove <id>        with either
//
// The token needs no permissions at all: it only shows who you are. Keep it and the key in the environment,
// not in a file in an extension.
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { createHash } from "node:crypto";
import { packTideex } from "../src/tideex.ts";

const [command, target, hash] = process.argv.slice(2);
const registry = process.env.TIDE_REGISTRY?.replace(/\/$/, ""), token = process.env.TIDE_TOKEN, key = process.env.TIDE_ADMIN_KEY?.trim();
const stop = (text) => { console.error(text); process.exit(1); };
if (!registry || !(token || key)) stop("Set TIDE_REGISTRY (the registry's address), and TIDE_TOKEN (a GitHub token with no permissions) or TIDE_ADMIN_KEY.");
if (!/^https:\/\/|^http:\/\/(localhost|127\.0\.0\.1)[:/]/.test(`${registry}/`)) stop("TIDE_REGISTRY must be https.");

const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.name.startsWith(".") || e.name === "node_modules" || e.isSymbolicLink() ? [] : e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]);

async function send(method, path, body) {
  const res = await fetch(`${registry}${path}`, { method, body, headers: { authorization: key && command !== "publish" ? `Admin ${key}` : `Bearer ${token}` } });
  if (!res.ok) stop(`${res.status}: ${(await res.json().catch(() => null))?.error ?? res.statusText}`);
  return res;
}

const need = () => target ?? stop(`${command} needs a name.`);
if (command === "publish") {
  const path = need();
  const bytes = statSync(path).isDirectory()
    ? await packTideex(walk(path).map((p) => ({ path: relative(path, p).split(sep).join("/"), bytes: new Uint8Array(readFileSync(p)) })))
    : readFileSync(path);
  console.log(await (await send("POST", "/publish", bytes)).json());
} else if (command === "pending") console.table((await (await send("GET", "/pending")).json()).waiting, ["file", "publisher", "name", "runsCode", "size"]);
else if (command === "get") {
  const file = need(), bytes = new Uint8Array(await (await send("GET", `/pending/${encodeURIComponent(file)}`)).arrayBuffer());
  writeFileSync(file.replace(/[/\\]/g, "_"), bytes);
  console.log(`Saved ${file}: unzip it and read it, then\n  approve ${file} ${createHash("sha256").update(bytes).digest("hex")}`);
} else if (command === "approve") console.log(await (await send("POST", `/approve/${encodeURIComponent(need())}?sha256=${hash ?? stop("approve needs the sha256 that get printed.")}`)).json());
else if (command === "reject") console.log(await (await send("POST", `/reject/${encodeURIComponent(need())}`)).json());
else if (command === "remove") console.log(await (await send("DELETE", `/extensions/${encodeURIComponent(need())}`)).json());
else stop("Commands: publish, pending, get, approve, reject, remove.");
