# Live Integration Architecture

> Status: confirmed 2026-12-02. **Phase 1 (live data) and Phase 2 (autoloop
> actions) are implemented in `bridge/server.mjs`.** Hermes remains read-only.
> The tower is a renderer over real sources; it is never the source of truth.
> Spatial follow-ups (onboarding, meeting rooms, multi-building campuses) are in
> [vision.md](vision.md).

## 1. Decision

Do not let `index.html` talk to Hermes or agent-autoloop directly.

Add a local **Tower Bridge**:

```text
autoloop hub ── HTTPS + SSE ──┐
                              ├──▶ Tower Bridge ── HTTP + SSE ──▶ index.html
Hermes gateway / state.db ────┘
```

The bridge is the only process that holds credentials. The browser receives a
normalized snapshot and action endpoints, never a key.

- **agent-autoloop** is the primary source for tasks, cards, schedules and spend.
- **Hermes** is the second source for conversational agents, sessions, models,
  tokens and estimated cost.
- **Read-only first.** Write actions are added behind an allowlist.
- **No fake data.** Missing values show `—` or an empty state; animations do not
  invent agents, meetings or events.

## 2. Source-of-truth rules

### agent-autoloop

- The production hub is the authority. The local daemon syncs to it.
- `~/.agent-autoloop/hub.db` is a local projection and can be stale. Never use it
  as the full dataset.
- `~/.agent-autoloop/rules.json` is local worker configuration, not necessarily
  the production rule list. The production hub can contain rules that are absent
  locally.
- Use the hub API:
  - `GET /v1/state` — full snapshot with `seq`
  - `GET /v1/stream?after=<seq>` — SSE facts; reconnect with `Last-Event-ID`
  - `POST /v1/cards/:id/answer` — answer a card
  - `POST /v1/cards/:id/resolve` — close a card
  - `POST /v1/runs/:id/cancel` — stop a run
  - `POST /v1/rules/:name/pause|resume|run` — rule control
- The owner key is all-powerful. Keep it server-side only.

### Hermes

- Hermes is multi-profile. Each profile has its own `state.db`; aggregate across
  profiles rather than reading only the default database.
- Current profiles observed: `default`, `audio-transcribe`, `content-capture`,
  `content-rewrite`.
- Public: `GET /api/health`, `GET /api/status`.
- Session, cron and usage endpoints require authentication (401 without it).
  For the read-only phase, prefer read-only SQLite access to each profile's
  `state.db`; pin the schema version and degrade gracefully if it changes.
- Active state = open `ended_at` plus a recent `messages.timestamp` (15 min),
  not the original `started_at`; a session can run for days. The bridge polls
  every 5 seconds by default, so this is near-real-time, not event push.
- Never write to Hermes databases. Actions go through the gateway later.
- Hermes has no autoloop-style approval cards. Do not fabricate a waiting queue
  for it; a waiting state must come from a real session/approval signal.

### Agent inventory

- All projects and tasks are intended to flow through **agent-autoloop** as
  rules/runs/cards. Claude Code, Codex, Grok, Antigravity, Pi Agent, OpenClaw
  and similar tools are configured and adapted inside autoloop.
- The Bridge must not scan or execute local CLIs. It consumes
  `/v1/state.agents` as the agent inventory.
- Installation detection, auto-building floors and one-click setup belong to
  autoloop / the installer.
- Hermes profiles remain a separate **read-only** source for session, token,
  cost and health. Hermes approvals stay in its native Feishu/WeChat channels.
- `chat` remains a reserved capability. The current UI chat is local Q&A over the
  snapshot, not a connector message send.
- Non-autoloop tasks are allowed to appear as read-only observations; they do
  not become a second approval/write path.

## 3. Canonical model

```ts
type Agent = {
  id: string;                 // "autoloop:txclaudeflash", "hermes:audio-transcribe"
  source: 'autoloop' | 'hermes' | string;
  sourceId?: string;
  agentKey?: string;          // stable identity; useful for future dedupe
  name: string;
  role: string;
  floor: string;
  building?: string;
  model?: string;
  status: 'working' | 'waiting' | 'stuck' | 'resting';
  capabilities: string[];     // read, answer-card, approve, ...
  taskId?: string;
  tokens?: number;
  cost?: number;
  costEstimated?: boolean;
};

type Task = {
  id: string;                 // "autoloop:run:892"
  source: string;
  agentId: string;
  title: string;
  state: 'queued' | 'running' | 'waiting' | 'done' | 'failed' | 'cancelled';
  startedAt?: number;
  finishedAt?: number;
  summary?: string;
  error?: string;
  usage?: { input: number; output: number; cached: number; cost?: number };
  steps?: { label: string; at: number; state?: string }[];
};

type Question = {
  id: string;                 // "autoloop:card:197"
  source: string;
  agentId?: string;
  taskId?: string;
  title: string;
  body?: string;
  options?: string[];
  recommended?: number;
  state: 'open' | 'answered' | 'closed';
  createdAt: number;
};

type Routine = {
  id: string;
  source: string;
  name: string;
  cron?: string;
  nextAt?: number;
  paused?: boolean;
};

type Meeting = {
  id: string;                 // "organizer:meeting:42"
  source: string;
  organizerId: string;        // Claude Code, emitting through autoloop
  buildingId: string;
  roomId: string;
  topic: string;
  participantIds: string[];   // max 4; >4 is rejected
  startsAt: number;
  endsAt?: number;
};

type FeedItem = {
  id: string;
  source: string;
  at: number;
  kind: string;
  agentId?: string;
  taskId?: string;
  text: string;
  meta?: Record<string, unknown>;
};
```

All IDs are namespaced by source. A source connector may only emit these types;
the UI does not learn source-specific fields.

### Connector contract

`bridge/connectors/<type>.mjs` exports a factory; the server loads it dynamically from the source's `type`:

```js
createConnector({ id, config, mapping }) => {
  id, label, capabilities: string[], building,
  snapshot(): Promise<SourceSnapshot>,
  action(name, params): Promise<ActionResult>,
}
```

Capabilities are authoritative and checked by both the UI and the bridge:

| connector | read | answer-card | approve | resolve-card | cancel-run | rule-action | chat |
|---|---:|---:|---:|---:|---:|---:|---:|
| autoloop | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | — |
| hermes | ✓ | — | — | — | — | — | — |

`bridge/config.json` owns buildings, enabled sources and credentials references.
`bridge/mapping.json` owns floors and per-agent buildings. Agent detection is
owned by autoloop / the installer, not the bridge.
Adding a source means adding a connector plus config/mapping entries; the UI
must not need edits. A connector with no `chat` capability cannot send messages
from the tower; the existing chat is local Q&A.

## 4. Mapping

| Tower concept | agent-autoloop | Hermes |
|---|---|---|
| Agent | `agents`, `rules.agents`, `runs.agent` | profile |
| Current task | `runs` (`rule`, `state`, `attempts`, `summary`, `error`, `usage`) | active session / turn |
| Task steps | run state transitions, `run_events` | message / tool-call events |
| Waiting on me | open `cards` with `kind=ask` | none by default; only a real approval signal |
| Meeting | Claude Code organizer emits through autoloop; max 4 | Claude Code organizer emits through autoloop; max 4 |
| Activity | `events`, facts | message / tool events |
| Routines | `schedules` (`cron`, `next_at`) | `/api/cron/jobs` |
| Finished today | runs in `done` / `nothing` / `cancelled` | ended sessions |
| Spend | `spending.today/week` | `session_model_usage.estimated_cost_usd` |
| Stuck | run error / unknown / repeated attempts; card delivery failure; agent `limited` | session error / interruption |
| Repair action | real cancel / retry / resume | real recover / resend |
| Chat | `/v1/tell` (later) | session chat (later) |

Floor assignment is configuration, not code. Start with a `mapping.json` that
maps agent/rule IDs to floors, and allow overrides as the roster changes.

## 5. Bridge contract

```http
GET  /api/tower/snapshot
GET  /api/tower/stream          # SSE; event id is the global sequence
POST /api/tower/actions/answer-card
POST /api/tower/actions/approve-card
POST /api/tower/actions/resolve-card
POST /api/tower/actions/cancel-run
POST /api/tower/actions/rule-action   # { action: "pause" | "resume" | "run" }
GET  /api/tower/health
```

Every action body carries `source`; the bridge resolves the connector and checks
its capability before forwarding. Unsupported actions return 403. `changed:false`
from the source is surfaced to the UI as “already handled elsewhere”. Audit
files are per source under `~/.ai-agents-tower/audit/<source>.jsonl`.

Snapshot shape:

```json
{
  "seq": 12345,
  "generatedAt": "2026-12-02T04:00:00Z",
  "buildings": [{ "id": "mac-local", "label": "Local Mac" }],
  "sources": [{
    "id": "autoloop", "state": "live", "building": "mac-local",
    "capabilities": ["read", "answer-card", "approve", "resolve-card", "cancel-run", "rule-action"],
    "lastEventAt": "..."
  }],
  "agents": [],
  "tasks": [],
  "questions": [],
  "routines": [],
  "meetings": [],
  "events": [],
  "spend": { "today": 0, "currency": "USD", "estimated": true }
}
```

Every action carries `source` and `idempotencyKey`. The bridge validates the
action against the connector's capabilities, calls the source, records a
per-source audit entry, and returns a normalized result. A source response with
`changed:false` becomes “already handled elsewhere” in the UI.

## 5.1 Degraded mode

When autoloop or Hermes is offline:

- Keep the last successful snapshot; never clear the tower to empty.
- Mark the source `stale` and set `degraded` / `degradedSources` in the snapshot.
- Show a banner: degraded, last snapshot, actions paused.
- `liveCan()` requires `source.state === "live"`, so stale-source action
  controls disappear (approve/answer/cancel/routines).
- Autoloop recovery clears the banner and restores actions automatically.
- Hermes read-only data can remain visible even while autoloop is degraded.

## 6. Phases

### Phase 0 — remove simulation data, add the bridge skeleton

- Remove seeded agents, tasks, feed, finished items and fake token/spend values.
- Keep the building, robots, camera and animation layers.
- Replace the fixed 22-seat layout with a roster-driven desk allocator.
- Return an empty snapshot and make the empty states real.

### Phase 1 — read-only live data

- autoloop: snapshot + SSE for runs, cards, events, schedules, spend.
- Hermes: `/api/status` plus read-only per-profile databases for sessions,
  models, tokens and estimated cost.
- Stale/offline sources are marked as such. No synthetic continuation.

### Phase 2 — safe write actions

- Answer/resolve cards, cancel runs, pause/resume/run rules.
- Actions apply immediately; no native confirm dialogs.
- Focus the target agent, zoom in and show a short speech bubble.
- Audit every action.

### Phase 3 — Hermes actions and more sources

- Hermes session chat / message sending / cron operations.
- New connectors (GitHub, alerts, Feishu, other servers) without UI changes.
- Mobile access only through an authenticated tunnel, never by exposing the
  bridge port directly.

## 7. Extensibility

```ts
interface Connector {
  id: string;
  snapshot(): Promise<SourceSnapshot>;
  subscribe?(emit: (event: TowerEvent) => void): () => void;
  actions: Record<string, ActionHandler>;
}
```

Config holds source definitions and `secretRef` pointers; `mapping.json` holds
agent/rule → building/floor/desk assignments. Adding a source means adding a
connector and a mapping entry, not changing the UI.

## 8. Security and truthfulness

- The autoloop owner key can read everything and control runs. Create a dedicated
  key for the bridge (for example `tower`) so it can be revoked independently.
- Store secrets in Keychain or an environment file outside the repo; never in
  HTML, localStorage or a browser request.
- Bind the bridge to loopback, use a CSRF token, and do not enable wildcard CORS.
- Hermes databases are opened read-only. Schema drift degrades the Hermes panels,
  not the autoloop panels.
- Hermes cost is **estimated** unless `actual_cost_usd` is non-zero. Label it.
- A repair animation is only allowed if it represents a real user-triggered
  retry/cancel/resume action. Do not claim a robot repaired an external service.
- No fake meetings, agents or events. An empty room is an honest state.

## 9. Open decisions

1. Represent Hermes as four profile agents, or one aggregated Hermes agent?
2. Create a dedicated autoloop owner key for the bridge?
3. Which Phase 2 actions are allowed on day one?
4. Local-only, or also phone access through a tunnel?
5. Confirm the initial agent/rule → floor mapping.
6. Remove the 22 simulated agents entirely, or keep decorative non-data staff?

Spatial decisions already made on 2026-12-02 (details in [vision.md](vision.md)):
agents sit at a desk on their department floor; Claude Code is the meeting
organizer and emits through autoloop; meetings are hard-capped at 4 participants
and >4 is rejected; the local Mac is building 1 and ECS is building 2, carrying
the production Hermes and autoloop services; onboarding queues FIFO; offboarding
is triggered only by `agent.removed`; a full department floor is named
`Content 2`; the caps are 10 floors per building and 6 buildings per campus. At
the cap, reject new onboarding and show a capacity warning (no manual override).
The campus overview becomes available at 3 buildings but does not auto-switch;
the current building stays focused. Pending external contracts: ECS
endpoints/auth and the autoloop meeting event schema.

## 10. Implemented in Phases 1–2

- `bridge/server.mjs` — HTTP/SSE/action router; serves the app on
  `127.0.0.1:4174`, merges connector snapshots, and keeps credentials
  server-side.
- `bridge/connectors/autoloop.mjs` — autoloop snapshot + actions.
- `bridge/connectors/hermes.mjs` — read-only profile snapshots.
- `bridge/core/` — connector config, merge, per-source audit, shared utilities.
- `bridge/config.json` — buildings, sources, per-source settings.
- `bridge/mapping.json` — agent/profile → floor and building mapping.
- Agent inventory / CLI detection is owned by autoloop or the installer.
- `src/40-live.js` — maps real snapshots into the tower state, gates actions by
  source capabilities, and disables simulation while live.
- `index.html` — built with live mode by default; `?sim=1` keeps the simulation
  preview available for UI work.
- **Actions**:
  - `answer-card`, `approve-card`, `resolve-card`, `cancel-run`, `rule-action`
  - UI actions apply immediately, focus the target agent and show a speech
    bubble; the bridge keeps an idempotency cache and appends action metadata
    (no credential, no card text) to `~/.ai-agents-tower/audit/<source>.jsonl`.
  - Unsupported connector actions return 403; `changed:false` is surfaced as
    “already handled elsewhere”.
- Hermes remains read-only. Agent chat is local Q&A over the live snapshot; it
  does not send messages to Hermes. `chat` is a reserved capability.
