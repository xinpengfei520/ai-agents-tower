# GrokBot Tower / 智能体指挥中心

默认中文，右上角 EN/中 可切换中英文。The UI ships in Chinese by default; use the EN/中 toggle in the top bar to switch languages.

A live isometric command center for an always-on agent team. One self-contained page:
**`index.html`** (inline CSS + JS, Canvas 2D, Google Fonts only).

Live bridge: **http://127.0.0.1:4174/**  
Static/simulation preview: `http://127.0.0.1:4173/?sim=1`

## Live mode

The tower reads real, local services through a small local bridge:

- **agent-autoloop** — `GET /v1/state` with the owner key from
  `~/.agent-autoloop/config.json`
- **Hermes** — public `/api/status` plus read-only profile `state.db` files

The bridge is the only process that holds credentials. It binds to loopback and
never writes to a source database. Phase 2 actions are enabled for autoloop:
answer/resolve cards, cancel runs, and pause/resume/run rules. Actions apply
immediately, focus the target agent and show a short speech bubble; metadata is
appended to `~/.grok-bot-tower/audit.jsonl`. Hermes is still read-only; agent
chat is local Q&A over the live snapshot.

```bash
node build.mjs
node --no-warnings bridge/server.mjs
open http://127.0.0.1:4174/
```

`bridge/mapping.json` maps real agent/profile IDs to department floors. Unmapped
agents fall back to the least-full department floor; no frontend edit is needed.

The old static server still works for the simulation:

```bash
python3 -m http.server 4173 --bind 127.0.0.1
open 'http://127.0.0.1:4173/?sim=1'
```

## Design docs

- [Live integration architecture](docs/integration.md) — how the tower connects to
  agent-autoloop and Hermes without exposing credentials.
- [Spatial vision](docs/vision.md) — onboarding, meeting rooms, growing floors and
  multi-building campuses.

## Editing

The agent roster, handle, and daily budget live in the `CONFIG` block at the top of
`src/00-core.js`. The source is split for readability and concatenated into `index.html`:

```bash
node build.mjs
```

Open `http://127.0.0.1:4174/` for live data, or `?sim=1` for the simulation.
