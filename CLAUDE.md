# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Personal website (unstoppablemango.io). F# compiled to JS via Fable, styled with Tailwind, deployed as a Cloudflare Worker. Infrastructure managed with Alchemy.

## Commands

```bash
# Install deps (also runs dotnet tool restore)
npm ci

# Dev server (Fable watch + webpack dev server on :8080)
npm start

# Dev server + Tailwind watch + wrangler dev (full stack)
npm run start:all

# Full production build (Fable → JS → webpack + tailwind minify)
npm run build

# Lint (ESLint; app/public output is ignored by config)
npm run lint

# Tests (compile test/App.Tests with Fable, run with mocha)
npm test

# Format F# code
fantomas <file>

# Infrastructure (infra/ is a separate npm package)
npm ci --prefix infra        # Install Alchemy
npm --prefix infra run plan  # alchemy plan --stage prod
make infra                   # npm run build, then alchemy deploy --stage prod
```

**F# formatting:** use `fantomas` (dotnet tool, installed via `dotnet tool restore`).

**No single-file test run** — `npm test` recompiles all tests then runs mocha on `dist/tests`.

## Architecture

### Build pipeline

`src/App/*.fs` → Fable (F#→JS) → `src/App/*.fs.js` (generated) → webpack → `public/bundle.js`

Fable compiles each `.fs` file to a sibling `.fs.js`. Webpack entry is `src/App/App.fs.js`. The `.fs.js` files are generated during `dotnet fable` and are gitignored (see `*.fs.js` in `.gitignore`).

### Reading generated output

Two codegen layers sit between the source and what ships: Fable compiles `.fs` to `.fs.js`, and Tailwind compiles utility class strings to CSS.
Verify any claim about the generated JavaScript or CSS against the build output rather than the source text.

- **F# interpolated strings are `PrintfFormat`.** A literal percent is written `%%`. `$"width: {pct}%%"` compiles to `` `width: ${pct}%` ``; a single `%` does not survive.
- **Tailwind normalizes math in arbitrary values.** `calc(100%-9px)` emits `calc(100% - 9px)`, with the whitespace the CSS spec requires around the binary operator. Spelling it `calc(100%_-_9px)` emits the same declaration; only the escaped class selector differs.

To check: `dotnet fable src/App` then read `src/App/**/*.fs.js`, or `npm run tailwind:prod` then read `public/tailwind.css`.

### Runtime: Cloudflare Workers + Assets

`wrangler.jsonc` configures a Worker that serves `./public` as static assets.

### F# app structure (`src/App/`)

- **`App.fs`** — entry point: loads stylesheets, sets title, hash-based router, mounts Sutil app
- **`Navigable.fs`** — hash-based routing via `window.location.hash`; `bindHash` maps hash → view; `nav` sets hash
- **`Components.fs`** — shared UI primitives (`page` wrapper)
- **`pages/`** — one module per route: `Hero`, `Music`, `Artists`, `Cannes`, `Wishlist`

UI is built with **Sutil** (reactive Elmish-style for browser, no React). Styling is **Tailwind v4** utility classes inline on `Html.*c` helpers (the `c` suffix takes a class string).

### Styling: Pulp (`src/pulp/`)

Pulp is the design system behind the v2 site. There is no `tailwind.config.ts`; the theme lives in CSS.

- **`src/app.css`** — the entry point. `@import "tailwindcss" source(none)` then `@source "./App/**/*.fs.js"`. Automatic content detection is off on purpose: it respects `.gitignore`, which excludes the compiled `.fs.js` files Tailwind has to scan, and it otherwise generates utilities out of prose in Markdown files. An explicit `@source` glob is exempt from the gitignore filter. A new source directory outside `src/App` needs the glob widened or it produces no CSS.
- **`src/pulp/palettes.css`** — one class-scoped block per palette (`.pulp-theme-slate` and friends), plus a shared block deriving the glows with `color-mix`. Slate also sits on `:root` as the default. Adding a palette means editing both the block and the derived selector list; a derived value declared only on `:root` freezes against the default and inherits that way into every other palette.
- **`src/pulp/surfaces.css`** — everything palette independent: status colours, and the `glass` material family where white tints lift a surface and black tints cut it in.
- **`src/pulp/tokens.css`** — maps the `--pulp-*` variables onto Tailwind tokens. These blocks must be `@theme inline`: a plain `@theme` emits the token on `:root`, where it resolves once against the default palette and inherits frozen, which silently breaks palette switching. `h-screen`, `min-h-screen` and `bg-v2-glass` have no v4 theme namespace and are written as `@utility` rules.
- **`src/App/Pulp/Theme.fs`** — owns the palette choice: a Sutil store, `localStorage` persistence, and the class swap on the root element, which removes only palette classes so a second axis can share the element. A synchronous script in `public/index.html` applies the stored palette before the bundle loads to prevent a flash; it duplicates the storage key and class prefix because it runs before any module exists.

### Infrastructure (`infra/`)

[Alchemy](https://alchemy.run) stack in `infra/alchemy.run.ts`, with its own `package.json` so Effect and Alchemy stay out of the Fable build. Deploys:
- An assets-only Cloudflare Worker serving `../public` (no script; Cloudflare's asset layer serves every request)
- Custom domain `unstoppablemango.io`; `unstoppablemang.io` 301-redirects to it
- Both zones (adopted, kept on destroy) with `ssl: strict` and `automatic_https_rewrites: on`

State lives in Cloudflare (`Cloudflare.state()`, a Durable Object Worker in the account). Requires `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`, or a profile from `npx alchemy profile`.

Alchemy is a 2.0 beta and its API changes between betas. Read the types under `infra/node_modules/@alchemy.run/cloudflare/src` rather than relying on remembered APIs.

`wrangler.jsonc` remains for `npm run dev` (`wrangler dev`) only; deploys never read it.

### CI (`.github/workflows/ci.yml`)

1. `build` job: `npm ci` → `npm run build` → `npm run lint` → upload `public/` artifact
2. `infra` job: downloads artifact, runs `alchemy plan` (PR) or `alchemy deploy` (main push)
3. `nix` job: `nix flake check`

### Nix dev environment

`flake.nix` provides `devShells.default` with all tooling (dotnet SDK 10, fable, fantomas, node, tailwind, webpack-cli, etc.). Use `nix develop` or direnv (`.envrc` present).
