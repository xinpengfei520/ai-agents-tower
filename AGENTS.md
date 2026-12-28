# AGENTS.md

This file is the **single source of truth** for AI coding agents working in this repository (`CLAUDE.md` references this file).

## Commands

There is no `package.json`, test runner, linter, or formatter. Validation is build + syntax check + manual browser testing.

| Task | Command |
|---|---|
| Build the single-file UI | `node build.mjs` |
| Syntax-check the built JS | `node --check .build-check.js` |
| Run the live bridge | `node --no-warnings bridge/server.mjs` |
| Open live mode | `http://127.0.0.1:4174/` |
| Open simulation mode | `http://127.0.0.1:4174/?sim=1` |
| Force live mode on non-loopback | `/?live=1` |
| Static simulation preview | `python3 -m http.server 4173 --bind 127.0.0.1` then open `http://127.0.0.1:4173/` |
| Bridge health | `curl http://127.0.0.1:4174/api/tower/health` |
| Bridge syntax checks | `node --check bridge/server.mjs && node --check bridge/core/config.mjs && node --check bridge/core/merge.mjs && node --check bridge/connectors/opentoken.mjs` |
| Vercel build (configured in `vercel.json`) | `node build.mjs && mkdir -p dist && cp index.html dist/index.html` |

Requirements for live mode: Node 22+ (the bridge uses `node:sqlite`), optional local [Hermes Agent](https://github.com/NousResearch/hermes-agent) gateway on `127.0.0.1:56914` + profile `state.db`, `~/.agent-autoloop/config.json` with `url` + owner key for [agent-autoloop](https://github.com/KKKKhazix/agent-autoloop), and optional local `opentoken` CLI (`~/.opentoken/launcher/opentoken` or `~/.local/bin/opentoken`) for daily token usage and cost telemetry.

There is no single-test command because there are no automated tests. For UI changes, build and verify with Playwright at 1440px and 390px, light/dark, ZH/EN, and both live and `?sim=1` modes.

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
- `30-ui.js` calls `boot()` at load. `40-live.js` must load before it so `initLiveWorld()`, `startLive()`, `probeBridge()`, and `isLoopbackHost()` exist.
- `index.html` and `.build-check.js` are generated. Never edit `index.html` directly.
- Keep the replacement callbacks in `build.mjs` (`.replace(marker, () => value)`). Plain string replacement interprets `$` sequences in the JS and can corrupt the output.

### Shared state

`src/00-core.js` defines `S`, the single mutable app state: agents, floors, feed, routines, finished items, chat, camera, layout, language, theme, and live-mode fields. `CONFIG`, `MODELS`, and `STATUS` also live there.

`src/10-sim.js` owns the simulation state machine (tasks, steps, questions, stuck states, elevator, routines, seeded data). `src/20-scene.js` renders isometric floors, external architectural floor callouts, and robots from `S`. `src/30-ui.js` renders the DOM panels and handles pointer/keyboard/filter/search/chat actions.

### Live vs simulation (auto-detection)

`boot()` automatically selects live or simulation mode:

- `?sim=1` or `file://`: forces simulation mode immediately.
- `?live=1`: forces live mode without simulation fallback.
- Loopback host (`127.0.0.1`, `localhost`, `::1`): starts in live mode (`initLiveWorld()` + `startLive()`). If the initial `/api/tower/snapshot` returns HTTP 404/405 or non-JSON (static file server without a bridge) before ever connecting, it falls back cleanly to simulation mode. Once connected (`S.liveReady === true`), bridge loss enters degraded mode instead of switching to simulation.
- Remote host (e.g. Vercel static deployment): boots immediately into simulation demo mode (`S.simDemo = true`) with zero flash, and silently probes `GET /api/tower/health` once; if a real bridge responds `{ ok: true, sources: [...] }`, it upgrades into live mode.

Live mode mechanics:

- `initLiveWorld()` clears seeded simulation state and sets `S.live = true`.
- `updateSim()` updates `S.now` and `updateFx(dt)`, then returns early in live mode; `src/40-live.js` maps bridge snapshots into the same `S.floors` / `S.agents` / `S.feed` / `S.routines` / `S.finished` shapes.
- `applyLiveSnapshot()` rebuilds agents and floors on every snapshot, preserving selection and camera focus. Any transient per-agent UI state must be reattached there (see `S.liveBubble`).
- Simulation-only actions are guarded in `10-sim.js`; live actions route through `liveAction()` in `40-live.js`.

New UI must work in both modes unless explicitly guarded. Simulation-only fake models/prices use `MODELS`; live agents use `modelName`, `modelShort`, `liveCost`, and real token/cost fields. Use `modelLabel(a)` / `modelShortLabel(a)` and `agentSpend(a)` rather than `modelOf(a)` in shared UI.

### Bridge and connectors

`bridge/server.mjs` is the HTTP/SSE/action router. Source-specific logic lives in `bridge/connectors/`; shared config, merge, audit and utility code lives in `bridge/core/`.

- **agent-autoloop** (`connectors/autoloop.mjs`): reads `AUTOLOOP_URL` or `~/.agent-autoloop/config.json` and calls the production hub `GET /v1/state`; actions forward to the hub. The local `~/.agent-autoloop/hub.db` is a stale projection and is not a live source.
- **Hermes** (`connectors/hermes.mjs`): reads `http://127.0.0.1:56914/api/status` and opens each profile's `state.db` read-only via `node:sqlite`. Active sessions are detected by an open `ended_at` plus a recent `messages.timestamp` (15 min), not by `started_at`; long-running sessions can start days ago.
- **OpenToken** (`connectors/opentoken.mjs`): read-only local token usage and estimated API-equivalent cost connector. Reuses the local `opentoken` CLI (`preview --since YYYY-MM-DD --json`, cached with 30s stale-while-revalidate), fetches TokenRank pricing (`https://scys.com/tokenrank/api/subapp/pricing`, 6h cache with offline fallback), reads `~/.opentoken/daemon_health.json` (`last_attempt`) for `lastSyncAt`, and marks its spend object `authoritative: true` so `merge.mjs` avoids double-counting with Hermes/autoloop.
- **Agent inventory** belongs to agent-autoloop. Claude Code, Codex, Grok, Antigravity, Pi Agent, OpenClaw and similar tools are configured inside autoloop; the bridge must not scan or execute local CLIs for agent discovery. It only reads `/v1/state.agents`.
- `bridge/config.json` and `bridge/mapping.json` store generic defaults. Optional gitignored `bridge/config.local.json` and `bridge/mapping.local.json` are merged on top by `bridge/core/config.mjs` for machine-specific overrides.
- The server dynamically imports `connectors/<type>.mjs` from each source's `type`. Adding a connector means adding the module plus config/mapping entries; do not add hardcoded imports to `server.mjs`.

Connector capability declarations are authoritative:

| connector | capabilities |
|---|---|
| autoloop | `read`, `answer-card`, `approve`, `resolve-card`, `cancel-run`, `rule-action` |
| hermes | `read` |
| opentoken | `read` |

The bridge serves:

- `GET /api/tower/snapshot`
- `GET /api/tower/stream` (SSE)
- `GET /api/tower/health`
- `POST /api/tower/actions/answer-card`
- `POST /api/tower/actions/approve-card`
- `POST /api/tower/actions/resolve-card`
- `POST /api/tower/actions/cancel-run`
- `POST /api/tower/actions/rule-action` (`pause` / `resume` / `run`)

Actions require a `source`, are checked against the connector's capabilities, use an in-memory idempotency cache, accept only loopback origins, append metadata (not secrets or card text) to `~/.ai-agents-tower/audit/<source>.jsonl`, then refresh the snapshot. A source response with `changed:false` is surfaced as “already handled elsewhere”.

Source of truth rules:

- autoloop hub owns runs/cards/rules and is the only write/approval source; Hermes owns sessions/tokens/cost and is read-only; OpenToken owns local aggregate daily token/cost telemetry and is read-only.
- The tower is eventually consistent. An approval made in Feishu can win; the next snapshot reflects it.
- Never write to a source database. Never add a second path that mutates autoloop/Hermes from the browser.
- New connectors must declare capabilities, own their credentials/health, and normalize into the canonical snapshot; the UI must gate actions by `source.capabilities`.

### UI behavior and i18n

- State strings are English; display-time translation uses `t()` for UI labels, `tr()` for known content, and `lx(en, zh)` for inline bilingual strings. Chinese is the default; `EN/中` toggles.
- Add new UI copy to the dictionaries in `src/05-i18n.js` or use `lx`.
- Right panel card order: `#card-spend` (Usage overview in live mode / Spend budget in simulation) → `#card-context` (priority-sorted Agent roster / filtered list / floor / agent detail) → `#card-activity` (clickable activity feed).
- Topbar status pills sync across the right panel roster, left floor list, and Canvas robot highlights; clicking a 0-count pill shows a toast rather than dimming the tower. Clicking `$ today` in live mode highlights `#card-spend`.
- Search bar renders an instant dropdown (`#search-drop`) supporting click or Enter to zoom/focus the matching agent.
- Frequent panels use `setHTML()` with a last-HTML cache, `pointerHeld`, and focus restoration to avoid stealing clicks. Do not replace their `innerHTML` directly.
- Live actions intentionally do **not** use native confirm/prompt dialogs. They apply immediately, focus/zoom the target agent (`S.camera.agentFocus`), and show a short speech bubble (`agent.bubble` / `S.liveBubble`).
- Action controls are gated by `S.liveSources[].capabilities` via `liveCaps()` / `liveCan()`. If a connector does not declare `answer-card`, `approve`, `cancel-run`, etc., the corresponding control must be hidden.
- `liveCan()` also requires `source.state === "live"`. Stale/offline sources become read-only; `S.liveDegraded` drives the degraded banner and the last snapshot is retained.
- Hermes is read-only. The agent chat is local Q&A over the snapshot; it does not send messages to Hermes. `chat` is a reserved connector capability.

## Invariants

- Keep the deployed page a single self-contained HTML file; no frameworks, bundlers, or runtime JS/CSS imports. Only Google Fonts is external.
- In live mode, every displayed number must come from a real source. Do not fill missing cost/token data with simulation values; show `—` or the existing “cost not reported” state.
- New sources/agents go through a connector + `config.json` / `mapping.json` normalization, not by hardcoding them into the scene or panels.
- Connector capabilities drive UI buttons. If a source does not declare `cancel-run`, `approve`, etc., the action must not be shown or sent.
- Do not scan or execute local CLIs for agent discovery in the bridge. Agent discovery belongs to autoloop / the installer; the bridge consumes autoloop's agent inventory.
- `chat` is a reserved capability. The current chat UI is local Q&A over the snapshot; it is not a connector message send.
- Only autoloop is writable today; Hermes and OpenToken are read-only. Do not add a second write path casually.
- Degraded mode is required: keep the last snapshot, show a banner, and disable stale-source actions when autoloop is offline. Clear the banner automatically on recovery.
- Do not put credentials in HTML, localStorage, browser requests, or git. Each connector reads its own credentials at runtime.
- Keep `bridge/config.local.json` and `bridge/mapping.local.json` gitignored; never commit personal agent mappings or credentials.
- Preserve the live/simulation split; don't let live mode accidentally run seeded simulation mutations.
- `docs/integration.md` is the contract reference; `docs/vision.md` is the spatial roadmap.
