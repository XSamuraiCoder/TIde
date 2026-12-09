#!/usr/bin/env node
// Publishes an extension to TIde's registry, and the admin's side of it.
//
//   TIDE_REGISTRY=https://... TIDE_TOKEN=<GitHub token> node server/cli.mjs publish <folder or .TIdeex>
//   node server/cli.mjs pending | get <file> | approve <file> | reject <file> | remove <id>
//
// The token needs no permissions at all: it only shows who you are. Keep it in the environment, not a file
// in the extension.
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { packTideex } from "../src/tideex.ts";

const [command, target] = process.argv.slice(2);
const registry = process.env.TIDE_REGISTRY?.replace(/\/$/, ""), token = process.env.TIDE_TOKEN;
const stop = (text) => { console.error(text); process.exit(1); };
if (!registry || !token) stop("Set TIDE_REGISTRY (the registry's address) and TIDE_TOKEN (a GitHub token with no permissions).");
if (!/^https:\/\/|^http:\/\/(localhost|127\.0\.0\.1)[:/]/.test(`${registry}/`)) stop("TIDE_REGISTRY must be https.");

const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.name.startsWith(".") || e.name === "node_modules" || e.isSymbolicLink() ? [] : e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]);

async function send(method, path, body) {
  const res = await fetch(`${registry}${path}`, { method, body, headers: { authorization: `Bearer ${token}` } });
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
else if (command === "get") { const file = need(); writeFileSync(file.replace(/[/\\]/g, "_"), new Uint8Array(await (await send("GET", `/pending/${encodeURIComponent(file)}`)).arrayBuffer())); console.log(`Saved ${file}: unzip it and read it before approving.`); }
else if (command === "approve" || command === "reject") console.log(await (await send("POST", `/${command}/${encodeURIComponent(need())}`)).json());
else if (command === "remove") console.log(await (await send("DELETE", `/extensions/${encodeURIComponent(need())}`)).json());
else stop("Commands: publish, pending, get, approve, reject, remove.");
