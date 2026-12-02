# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

There is no `package.json`, test runner, linter, or formatter. Validation is build + syntax check + manual browser testing.

| Task | Command |
|---|---|
| Build the single-file UI | `node build.mjs` |
| Syntax-check the built JS | `node --check .build-check.js` |
| Run the live bridge | `node --no-warnings bridge/server.mjs` |
| Open live mode | `http://127.0.0.1:4174/` |
| Open simulation mode | `http://127.0.0.1:4174/?sim=1` |
| Optional static simulation | `python3 -m http.server 4173 --bind 127.0.0.1` then `/?sim=1` |
| Bridge health | `curl http://127.0.0.1:4174/api/tower/health` |
| Bridge syntax check | `node --check bridge/server.mjs` |

Requirements: Node 22+ (the bridge uses `node:sqlite`), a local Hermes gateway on `127.0.0.1:56914`, and `~/.agent-autoloop/config.json` with `url` + owner key.

There is no single-test command because there are no automated tests. For UI changes, build and verify with Playwright at 1440px and 390px, light/dark, and both live and `?sim=1` modes.

For destructive live actions, do not test by clicking a real autoloop card. Start a second bridge against a local mock autoloop instead, for example `TOWER_PORT=4175 AUTOLOOP_URL=http://127.0.0.1:4180 AUTOLOOP_OWNER_KEY=test node --no-warnings bridge/server.mjs`. Node's `fetch` blocks some ports (e.g. 4190), so use a normal port such as 4180.

## Architecture

The project has two independent runtimes:

1. **`index.html`** — a generated, self-contained browser app (inline CSS/JS, Canvas 2D, Google Fonts only).
2. **`bridge/server.mjs`** — a local read/write control-plane adapter that serves that page and talks to real services.

The tower is a visualization and action surface, not an execution engine. If the browser or bridge stops, the agents and their native Feishu/desktop/WeChat channels continue running.

### Build model

`build.mjs` reads `src/shell.html`, injects `src/style.css` and concatenates these files into one IIFE in `index.html`:

```text
src/00-core.js -> 05-i18n.js -> 10-sim.js -> 20-scene.js -> 40-live.js -> 30-ui.js
```

Order matters:

- All files share one global IIFE scope; functions and constants are not module-scoped.
- `30-ui.js` calls `boot()` at load. `40-live.js` must load before it so `initLiveWorld()` and `startLive()` exist.
- `index.html` and `.build-check.js` are generated. Never edit `index.html` directly.
- Keep the replacement callbacks in `build.mjs` (`.replace(marker, () => value)`). Plain string replacement interprets `$` sequences in the JS and can corrupt the output.

### Shared state

`src/00-core.js` defines `S`, the single mutable app state: agents, floors, feed, routines, finished items, chat, camera, layout, language, theme, and live-mode fields. `CONFIG`, `MODELS`, and `STATUS` also live there.

`src/10-sim.js` owns the simulation state machine (tasks, steps, questions, stuck states, elevator, routines, seeded data). `src/20-scene.js` renders isometric floors and robots from `S`. `src/30-ui.js` renders the DOM panels and handles pointer/keyboard/chat actions.

### Live vs simulation

`boot()` defaults to **live mode**. `?sim=1` keeps the original simulation.

- `initLiveWorld()` clears seeded simulation state and sets `S.live = true`.
- `updateSim()` returns early in live mode; `src/40-live.js` maps bridge snapshots into the same `S.floors` / `S.agents` / `S.feed` / `S.routines` / `S.finished` shapes.
- `applyLiveSnapshot()` rebuilds agents and floors on every snapshot, preserving selection and camera focus. Any transient per-agent UI state must be reattached there (see `S.liveBubble`).
- Simulation-only actions are guarded in `10-sim.js`; live actions route through `liveAction()` in `40-live.js`.

New UI must work in both modes unless explicitly guarded. Simulation-only fake models/prices use `MODELS`; live agents use `modelName`, `modelShort`, `liveCost`, and real token/cost fields. Use `modelLabel(a)` / `modelShortLabel(a)` and `agentSpend(a)` rather than `modelOf(a)` in shared UI.

### Bridge

`bridge/server.mjs` is the only process holding credentials and the only writer of actions.

- **agent-autoloop**: reads `AUTOLOOP_URL` or `~/.agent-autoloop/config.json` and calls the production hub `GET /v1/state`; actions are forwarded to the hub. The local `~/.agent-autoloop/hub.db` is a stale local projection and is not a live source. Local `rules.json` is not necessarily the production rule list.
- **Hermes**: reads public `http://127.0.0.1:56914/api/status` and opens each profile's `state.db` read-only via `node:sqlite` (`~/.hermes/state.db`, `~/.hermes/profiles/<profile>/state.db`).
- The bridge normalizes both sources into one snapshot and serves:
  - `GET /api/tower/snapshot`
  - `GET /api/tower/stream` (SSE)
  - `GET /api/tower/health`
  - `POST /api/tower/actions/answer-card`
  - `POST /api/tower/actions/resolve-card`
  - `POST /api/tower/actions/cancel-run`
  - `POST /api/tower/actions/rule-action` (`pause` / `resume` / `run`)
- Actions use an in-memory idempotency cache, accept only loopback origins, append metadata (not secrets or card text) to `~/.grok-bot-tower/audit.jsonl`, then refresh the snapshot.
- `bridge/mapping.json` maps autoloop agent IDs and Hermes profiles to department floors. Unmapped agents fall back to the least-full compatible department floor.

Source of truth rules:

- autoloop hub owns runs/cards/rules; Hermes owns sessions/tokens/cost.
- The tower is eventually consistent. An approval made in Feishu can win; the next snapshot reflects it.
- Never write to a source database. Never add a second path that mutates autoloop/Hermes from the browser.

### UI behavior and i18n

- State strings are English; display-time translation uses `t()` for UI labels, `tr()` for known content, and `lx(en, zh)` for inline bilingual strings. Chinese is the default; `EN/中` toggles.
- Add new UI copy to the dictionaries in `src/05-i18n.js` or use `lx`.
- Frequent panels use `setHTML()` with a last-HTML cache, `pointerHeld`, and focus restoration to avoid stealing clicks. Do not replace their `innerHTML` directly.
- Live actions intentionally do **not** use native confirm/prompt dialogs. They apply immediately, focus/zoom the target agent (`S.camera.agentFocus`), and show a short speech bubble (`agent.bubble` / `S.liveBubble`).
- Hermes is read-only. The agent chat is local Q&A over the snapshot; it does not send messages to Hermes.

## Invariants

- Keep the deployed page a single self-contained HTML file; no frameworks, bundlers, or runtime JS/CSS imports. Only Google Fonts is external.
- In live mode, every displayed number must come from a real source. Do not fill missing cost/token data with simulation values; show `—` or the existing “cost not reported” state.
- New sources/agents should be added through mapping + bridge normalization, not by hardcoding them into the scene or panels.
- Do not put credentials in HTML, localStorage, browser requests, or git. The bridge reads them at runtime.
- Preserve the live/simulation split; don't let live mode accidentally run seeded simulation mutations.
- `docs/integration.md` is the contract reference; `docs/vision.md` is the spatial roadmap.
