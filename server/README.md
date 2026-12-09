# TIde's extension registry

A Cloudflare Worker with an R2 bucket. See `src/worker.ts` for the API.

## Deploy (once, with your Cloudflare account)

    cd server
    npx wrangler login
    npx wrangler r2 bucket create tide-extensions
    npx wrangler deploy

R2 has to be switched on in the Cloudflare dashboard first. `deploy` prints the registry's address.
Add rate limiting for `/publish` in the dashboard (Security → WAF).

## Publish and approve

    export TIDE_REGISTRY=<the address> TIDE_TOKEN=<GitHub token with no permissions>
    node cli.mjs publish ../path/to/extension
    node cli.mjs pending
    node cli.mjs get <file>       # read it first
    node cli.mjs approve <file>

## Test

    node --test test/worker.test.mjs

## TIde's own extensions

They are in `../extensions/`. Raise a `version`, then `node server/publish-own.mjs` (uses wrangler's login).
