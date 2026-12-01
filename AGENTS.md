# StadiaRef — agent context

**Version:** 3.4.1
**Repo:** https://github.com/segurudigital/stadiaref
**Maintained by:** Seguru Digital (hello@seguru.digital)
**License:** MIT (see `LICENSE` and `NOTICE`)

---

## Seguru + Argus (read this first)

- **Seguru** is Samuel Clarke's studio (Seguru Digital). `stadiaref` is one of its code repos; the others sit beside it in `~/Developer/Seguru/`.
- **Argus is the single tracker** for all Seguru work: https://claude.ai/artifact/UJSdHj67eJZH3BStMzqkts. Every task is an Argus card with a reference (`ARGUS-69`, `HUB-273`). The card's brief is your task. Do only that card, in its own lane.
- **Guardrails (Claude, Codex, Grok Build):** branch off the default branch; run this repo's local CI (below) before the one push; open a **draft** PR whose title starts with the card reference. Never merge, mark ready, re-run or start a workflow, tag, publish, deploy to production or spend money. A failing check is reproduced and fixed locally, then pushed once.
- **Questions:** a choice that changes the goal or can't be undone is Samuel's. Stop and put it in your close-out as one question with two to four options and a recommended default.
- **Close out** with one line per card: `<REF> <done | built | blocked: reason | needs decision: question> <commit or PR>`. Only Claude sessions with Argus tools write to Argus (`~/Developer/Seguru/argus/docs/closeout.md`); never edit Argus data or publish its page from another tool.

## What this project is

StadiaRef gives every part of the screen an address. It shows `data-ref` as labels you can point at and copy, for sites, web apps and PWAs. Ships as a script tag, an npm package (Vite plugin + Astro integration) and a WordPress plugin. Called Seguru Debug Toolbar until 2.5.0; every 2.x name still works.

## Tech stack

| Layer | Tech |
|---|---|
| Source | Plain JS ES modules in `src/`. No framework, no runtime deps |
| Build | esbuild, `scripts/build.mjs` |
| Types | Hand-written `.d.ts` in `types/` |
| WordPress | PHP 8.1+, WordPress 5.8+ |
| Tests | `node --test`, Playwright, Vite/Astro/WordPress Playground integration |

## Layout

`src/core/` — `stadiaref/core` (rules, profiles, registry; no DOM). `src/overlay/` — overlay modules (`index.js` script-tag, `module.js` ESM, `start.js`, `boot.js`, `state.js`, `mount.js`, `watch.js`, `layer.js`, labels/tiers/survey/pick/find/dialogs/dock/tree/chain/toolbar/panel/host/keys/theme/user/events, `styles/` with `tokens.js`). `src/compat/aliases.js` — 2.x names only. `src/integrations/` — Vite, Astro. `types/`, `dist/` (never edit), `wordpress/` (plugin, mu-plugin, frozen 2.5.1 bridge), `scripts/`, `docs/` (+ `docs/spec/`), `test/` (unit, browser, integration, fixtures, `demo.html`, `support/server.mjs`).

## Session protocol

**Start:** clean tree; read the Argus card (lane `stadiaref`), this file, TASKS.md, ROADMAP.md, CHANGELOG.md; `git log --oneline -5`. Those three docs must agree at start and end.

**During:** Argus owns open work; TASKS.md holds build detail. If they disagree, Argus wins — fix TASKS.md.

**End:** tick TASKS.md; `[Unreleased]` in CHANGELOG for user-facing changes; update ROADMAP if scope moved; `npm test`, then commit. Agents: one push of a draft PR (Seguru + Argus). Maintainer alone merges, tags, releases and publishes.

## Version locations

When the version changes, update all of these:

1. `package.json` → `version`
2. `src/overlay/constants.js` → `VERSION`
3. `wordpress/stadiaref/stadiaref.php` → `Version:` header and `STADIAREF_VERSION`
4. `wordpress/stadiaref.php` → `Version:` header and the `stadiaref_migrated_2x` value
5. `CHANGELOG.md` → move `[Unreleased]` under a new version heading

`test/unit/wordpress.test.mjs` checks WordPress files against `package.json`. The 2.5.1 bridge in `wordpress/bridge/` keeps its version; never rebuild it from 3.x source.

## Release flow (maintainer)

CI is local (`npm run ci:local`), not GitHub Actions. The Release workflow is disabled; its file records the build steps. Bump every version location, full `ci:local`, push `main`; build assets from a clean clone as `.github/workflows/release-assets.yml` does; GitHub release `v<version>` with `RELEASE_NOTES.md` and the three zips/js; npm publish the packed tgz from the maintainer login; then pin CDN/SRI and force-add the release zip. WordPress sees a new release when `stadiaref_github_release` expires (six hours).

## Commands

```bash
npm run build             # everything in dist/
npm run dev               # rebuild overlay on change
npm test                  # build, unit, browser
npm run size              # bundle-size budget
npm run ci:local          # CI gates (--quick, --from <step>, --list)
npm run test:integration  # Vite, Astro 7, types (network first time)
npm run test:wordpress    # WordPress Playground (network)
npm run build:wp          # dist/stadiaref-wp-v<version>.zip
npm run build:wp-bridge   # dist/seguru-debug-toolbar-wp-v2.5.1.zip
```

## Guardrails

- **CI locally first.** `npm run ci:local -- --quick` before every commit handed for a push; full `ci:local` when browser behaviour, integrations, WordPress or dependencies change, and before a release. Local run is the CI result. Run TruffleHog by hand before a release if it matters.
- **Agent PRs stay draft.** Never mark ready, re-run or start a workflow unless the maintainer says so. Fix failing checks locally with `ci:local`, then push once. Say what `ci:local` ran.
- **`data-ref` and the `dataref-` class prefix never change.**
- **No runtime dependencies, no network requests.** One-file overlay; esbuild bundles source modules.
- **Nothing written to the page while hidden** (class converter aside). Host and overlay layer on first show.
- **No state on the page's elements.** Per-element state in a `WeakMap` (`records.js`) and on StadiaRef nodes; global state is `data-stadiaref-*` on `<html>`. Exceptions: automatic `data-ref` + `data-stadiaref-auto`, and `--stadiaref-tree-w` with `tree: 'push'`.
- **Everything drawn is in the shadow root** (toolbar, panels, toast, card; since 3.4 labels/badges/frames via `layer.js`). No page stylesheets.
- **Shadow host carries `data-stadiaref-root`** — production marker; overlay builds only.
- **Config merge, per key:** `init()`/setters → `window.stadiarefConfig` → 2.x (`seguruDebugConfig`, then `sdtConfig`) → script-tag attrs → defaults (`readConfig()` in `src/overlay/config.js`).
- **2.x names only in `src/compat/aliases.js`**, each with a test (`test/unit/names.test.mjs`).
- **Brand is permanent.** No option removes icon or logotype.
- **No hooks for the host page.** Astro host is detected from the page, not config.
- **Colour pairs pass 4.5:1** (`tokens.js`); **bundle stays in budget** (`scripts/check-size.mjs`); **WordPress PHP 8.1+.**

## Git conventions

- Stage files by name, never `git add .` or `git add -A`.
- Never commit `docs/_internal/`.
- One commit per coherent step; Conventional Commits (`feat(find): …`, `fix(labels): …`, `docs: …`).
- Agents: one push for a draft PR. Maintainer: merge, tag, release, publish, GitHub settings.
- Public repo: no client names, URLs, internal paths or project names. Example addresses: `home-hero`, `ops-app-jobs`.

## Key behaviours

- **Keys** (rebindable or `false`): D toggle, L labels Off→Icons→Full, 1/2/3 Show tiers, P Pick, / Find, O Outline Off→Sections→Blocks, Esc hides. Match `event.key` (Shift ok); ignore typing targets (`composedPath()[0]`) and Cmd/Ctrl/Alt.
- **Esc:** leave Pick/Find first; else leave host modal; else close menus/Tree/chain and hide in one press.
- **Click any label** to copy; `stadiaref:address-click` carries `source` and `copied`.
- **Watching:** survey at most once per frame; slots follow scroll/resize/layout once per frame.
- **Dialogs:** labels narrow to an open host modal; status counts them; host moves into the modal.
- **Automatic addresses** are valid, counter-numbered, stable per element for the view; never change an authored address's tier.

## Docs

User docs in `docs/`. Change the doc in the same commit as the behaviour. Keys/controls → `using-the-toolbar.md`; API → `api.md`; profiles/rules → `addressing.md` + `docs/spec/stadia-address-core.md`; apps → `apps-and-pwas.md`; install → `docs/install/`; WordPress → `install/wordpress.md` + `wp-settings-page.md`; builders → `page-builders.md`; colours → `design.md` + `tokens.js`; 2.x → `migrating-from-2.x.md`.

## Argus close-out

- **Close out on Argus before you report back** (ARGUS-36) when a card changed or a tag was made: follow `~/Developer/Seguru/argus/docs/closeout.md`. Lane `stadiaref`. Update cards (`done`/`built`, `doneAt`, commit), set any tag live as a release, refresh `products/stadiaref` state and `checkedAt`, log and pin every write. Never publish the Argus page. No Argus tools: end with `<REF> <done | built | blocked: reason | needs decision: question> <commit or file>`.
- **Owners are `Code`, `Samuel`, `Cowork` or `Cameron`** (ARGUS-32). Never "Claude Code"; outsiders go in `waitingOn`.
