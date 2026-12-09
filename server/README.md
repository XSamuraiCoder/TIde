# TIde's extension registry

A Cloudflare Worker with an R2 bucket. See `src/worker.ts` for the API.

## Deploy (once, with your Cloudflare account)

    cd server
    npx wrangler login
    npx wrangler r2 bucket create tide-extensions
    npx wrangler deploy

R2 has to be switched on in the Cloudflare dashboard first. `deploy` prints the registry's address.
Add rate limiting for `/publish` in the dashboard (Security → WAF).

## The admin key (once)

Approving needs `ADMIN_KEY`, a long random secret. This makes one, keeps it where only you can read it, and
gives it to the Worker:

    mkdir -p ~/.config/tide-admin && (umask 077; openssl rand -hex 32 > ~/.config/tide-admin/key)
    npx wrangler secret put ADMIN_KEY < ~/.config/tide-admin/key

To change it, do the same again.

## Publish and approve

    export TIDE_REGISTRY=<the address> TIDE_TOKEN=<fine-grained GitHub token with no permissions>
    node cli.mjs publish ../path/to/extension
    export TIDE_ADMIN_KEY=$(cat ~/.config/tide-admin/key)
    node cli.mjs pending
    node cli.mjs get <file>                # read it first
    node cli.mjs approve <file> <sha256>   # the sha256 that get printed

## Test

    node --test test/worker.test.mjs

## TIde's own extensions

They are in `../extensions/`. Raise a `version`, then `node server/publish-own.mjs` (uses wrangler's login).
