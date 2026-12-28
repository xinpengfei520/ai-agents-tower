# AI Agents Tower

**An isometric glass-tower visual command center for live AI agents — zero-dependency Canvas 2D UI, pluggable Bridge connectors, and instant simulation demo mode.**

**English** · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · [한국어](README.ko.md)

[![Live Demo](https://img.shields.io/badge/Live%20Demo-agents.vance.xin-2FAE83.svg)](https://agents.vance.xin)
[![Platform](https://img.shields.io/badge/Platform-Web%20%2F%20Node%2022%2B-3DDC84.svg)](https://github.com/xinpengfei520/ai-agents-tower)
[![Stack](https://img.shields.io/badge/Stack-Canvas%202D%20%2B%20Vanilla%20JS-4D5FE0.svg)](https://github.com/xinpengfei520/ai-agents-tower)
[![Zero Deps](https://img.shields.io/badge/Dependencies-Zero-2FAE83.svg)](https://github.com/xinpengfei520/ai-agents-tower)
[![License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

[![GitHub stars](https://img.shields.io/github/stars/xinpengfei520/ai-agents-tower.svg?style=social)](https://github.com/xinpengfei520/ai-agents-tower/stargazers)
[![GitHub forks](https://img.shields.io/github/forks/xinpengfei520/ai-agents-tower.svg?style=social)](https://github.com/xinpengfei520/ai-agents-tower/network/members)
[![GitHub issues](https://img.shields.io/github/issues/xinpengfei520/ai-agents-tower.svg)](https://github.com/xinpengfei520/ai-agents-tower/issues)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](https://github.com/xinpengfei520/ai-agents-tower/pulls)

<p align="center">
  <img src="docs/images/architecture.webp" alt="AI Agents Tower architecture" width="100%" />
</p>

<p align="center">
  <sub>Layered visual control plane: single-file Canvas 2D UI, local Tower Bridge, pluggable connectors, and live agent services.</sub>
</p>

<p align="center">
  <a href="https://agents.vance.xin">
    <img src="https://img.shields.io/badge/Live_Demo-agents.vance.xin-2FAE83?style=for-the-badge" alt="Open Live Demo" />
  </a>
</p>

---

## Table of contents

- [Why this project](#why-this-project)
- [Live demo](#live-demo)
- [Features](#features)
- [Architecture](#architecture)
- [Requirements](#requirements)
- [Installation](#installation)
- [Quick start](#quick-start)
- [Usage](#usage)
- [One-click prompts](#one-click-prompts)
- [API reference](#api-reference)
- [Project structure](#project-structure)
- [Compatibility and known limitations](#compatibility-and-known-limitations)
- [FAQ](#faq)
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [Author](#author)
- [License](#license)
- [Acknowledgements](#acknowledgements)
- [Star History](#star-history)

## Why this project

Running multiple AI coding and automation agents across [agent-autoloop](https://github.com/KKKKhazix/agent-autoloop), [Hermes Agent](https://github.com/NousResearch/hermes-agent), and local CLI tools quickly fragments visibility across terminals, IM bots, and dashboards. **AI Agents Tower** provides a calm, spatial, zero-dependency visual control plane: agents continue running in their own native services and channels, while a lightweight local Bridge normalizes state, enforces capability boundaries, and forwards approved actions to a single self-contained `index.html`.

## Live demo

Try the interactive simulation online (no setup required): **[https://agents.vance.xin](https://agents.vance.xin)**

<p align="center">
  <a href="https://agents.vance.xin">
    <img src="docs/images/demo.webp" alt="AI Agents Tower interactive simulation preview" width="100%" />
  </a>
</p>

<p align="center">
  <sub>Interactive simulation preview: dark/light themes, synchronized topbar status filters, approval reactions, smooth floor zoom, and live Q&A chat. Click to try online.</sub>
</p>

## Features

- ✅ **Zero-dependency single-file frontend** — Built from modular `src/` files into one standalone `index.html` using native Canvas 2D, inline CSS/JS, and zero frameworks or `npm install` packages.
- ✅ **Pluggable multi-connector Bridge** — Integrates [agent-autoloop](https://github.com/KKKKhazix/agent-autoloop) (agents, runs, approval cards, rules, live actions), [Hermes Agent](https://github.com/NousResearch/hermes-agent) (read-only multi-profile SQLite session/token telemetry), and local `opentoken` daily token/cost stats.
- ✅ **Auto live / simulation detection** — Connects automatically to the local Bridge on loopback (`127.0.0.1:4174`) and seamlessly boots into a 22-agent interactive simulation demo on static hosts such as Vercel with zero flicker.
- ✅ **Capability-driven actions & visual feedback** — UI action buttons (`answer-card`, `approve`, `resolve-card`, `cancel-run`, `rule-action`) are gated by connector capabilities; clicking applies immediately, zooms to the target robot, shows a speech bubble, deduplicates via idempotency keys, and writes per-source audit logs.
- ✅ **Spatial & command UX** — External architectural floor callouts, priority-sorted agent roster, topbar status filters synchronized across panels and canvas, instant search quick-jump, daily token usage overview (including cache & API-equivalent USD cost), bilingual Chinese/English UI, and light/dark themes.
- ✅ **Degraded mode & strict security boundaries** — Credentials stay server-side in the local loopback Bridge only; Hermes databases open read-only; if a source goes offline, the last snapshot is retained while write controls pause automatically.

## Architecture

```mermaid
graph TB
    UI["Presentation Layer (index.html)<br/>Isometric Canvas 2D · Agent Roster · Usage Overview · Local Q&A"]
    Bridge["Tower Bridge (bridge/server.mjs)<br/>Snapshot Merge · SSE Stream · Action Router · Idempotency · Audit"]
    C1["autoloop Connector<br/>read + actions"]
    C2["Hermes Connector<br/>read-only"]
    C3["OpenToken Connector<br/>read-only usage"]
    S1["agent-autoloop Hub<br/>Feishu / Desktop"]
    S2["Hermes Agent<br/>Gateway + state.db"]
    S3["Local opentoken CLI<br/>Daily Tokens + Pricing"]

    UI <-->|"HTTP / SSE + Actions"| Bridge
    Bridge --> C1
    Bridge --> C2
    Bridge --> C3
    C1 <--> S1
    C2 --> S2
    C3 --> S3
```

AI Agents Tower is strictly a **visualization and control surface**, never the execution engine or source of truth. Stopping the browser or Bridge never stops running agents or their native IM channels. For full data contracts and security rules, see [docs/integration.md](docs/integration.md) and [AGENTS.md](AGENTS.md).

## Requirements

| Item | Requirement |
| --- | --- |
| Live Bridge runtime | Node.js **22+** (uses built-in `node:sqlite`, no `npm install`) |
| Simulation / Vercel demo | Any modern desktop or mobile browser |
| [agent-autoloop](https://github.com/KKKKhazix/agent-autoloop) (optional) | `~/.agent-autoloop/config.json` with hub `url` + owner key (or env vars) |
| [Hermes Agent](https://github.com/NousResearch/hermes-agent) (optional) | Local gateway (`127.0.0.1:56914`) and/or profile `state.db` files |
| OpenToken CLI (optional) | `~/.opentoken/launcher/opentoken` or `~/.local/bin/opentoken` |

## Installation

### Option 1: Deploy simulation demo to Vercel

This repository ships with [vercel.json](vercel.json) and [.vercelignore](.vercelignore):

1. Fork or import `xinpengfei520/ai-agents-tower` at [vercel.com/new](https://vercel.com/new).
2. Keep the default settings (`vercel.json` runs `node build.mjs && mkdir -p dist && cp index.html dist/index.html` and serves `dist`).
3. Open your deployed URL — it automatically boots into the interactive simulation demo with no Bridge required.

### Option 2: Build from source (local live mode)

```bash
git clone https://github.com/xinpengfei520/ai-agents-tower.git
cd ai-agents-tower
node build.mjs
```

No `npm install` step is needed.

## Quick start

Start the local Tower Bridge (Node 22+):

```bash
node build.mjs
node --no-warnings bridge/server.mjs
```

Then open:

- **Live mode**: `http://127.0.0.1:4174/`
- **Simulation mode**: `http://127.0.0.1:4174/?sim=1`
- **Bridge health**: `http://127.0.0.1:4174/api/tower/health`

`--no-warnings` simply hides Node's experimental `node:sqlite` notice.

To preview the static simulation without running the Bridge:

```bash
python3 -m http.server 4173 --bind 127.0.0.1
# Open http://127.0.0.1:4173/ (auto-falls back to simulation mode)
```

## Usage

### Local configuration overrides

Default templates live in [bridge/config.json](bridge/config.json) and [bridge/mapping.json](bridge/mapping.json). To customize your own machine's profiles, buildings, or floor mappings without dirtying git, create gitignored local override files:

- `bridge/config.local.json`
- `bridge/mapping.local.json`

`bridge/core/config.mjs` automatically merges local overrides on top of the base JSON files.

### Environment variables

| Variable | Default | Description |
| --- | --- | --- |
| `TOWER_PORT` | `4174` | Bridge HTTP port |
| `TOWER_HOST` | `127.0.0.1` | Bind host (loopback recommended) |
| `TOWER_REFRESH_MS` | `5000` | Connector polling & SSE refresh interval (ms) |
| `TOWER_ALLOWED_ORIGINS` | `""` | Comma-separated HTTPS origins allowed to connect to the local Bridge (e.g. `https://your-domain.com`) |
| `AUTOLOOP_URL` | From `~/.agent-autoloop/config.json` | Override `agent-autoloop` hub URL |
| `AUTOLOOP_OWNER_KEY` | From `~/.agent-autoloop/config.json` | Override `agent-autoloop` owner key |

### Connect a deployed HTTPS domain & keep Bridge running

A deployed static site (such as Vercel) automatically probes your local loopback Bridge (`http://127.0.0.1:4174/api/tower/health`) on load and when switching back to the tab. On your own machine it upgrades seamlessly to live data; for everyone else it stays in simulation demo mode.

#### 1. Allow your HTTPS origin in `bridge/config.local.json`

```json
{
  "allowedOrigins": ["https://your-domain.com"]
}
```

#### 2. Keep Tower Bridge running in the background (macOS `launchd`)

Save a user LaunchAgent at `~/Library/LaunchAgents/com.ai-agents-tower.bridge.plist` (replace `node` path and repo path with your own):

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>com.ai-agents-tower.bridge</string>
  <key>ProgramArguments</key>
  <array>
    <string>/path/to/node</string>
    <string>--no-warnings</string>
    <string>/path/to/ai-agents-tower/bridge/server.mjs</string>
  </array>
  <key>WorkingDirectory</key>
  <string>/path/to/ai-agents-tower</string>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>StandardOutPath</key><string>/Users/YOU/.ai-agents-tower/bridge.log</string>
  <key>StandardErrorPath</key><string>/Users/YOU/.ai-agents-tower/bridge.err.log</string>
</dict>
</plist>
```

Manage the background service:

```bash
# Start & enable at login
mkdir -p ~/.ai-agents-tower
launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.ai-agents-tower.bridge.plist

# Restart after editing bridge config
launchctl kickstart -k gui/$(id -u)/com.ai-agents-tower.bridge

# Stop & unload
launchctl bootout gui/$(id -u) ~/Library/LaunchAgents/com.ai-agents-tower.bridge.plist
```

#### 3. Troubleshooting: still seeing simulation / no live data?

Walk through these checks in order:

1. **Check whether the local Bridge process is running**:
   ```bash
   lsof -i :4174
   curl -i -H "Origin: https://your-domain.com" http://127.0.0.1:4174/api/tower/health
   ```
   If connection is refused, start `node --no-warnings bridge/server.mjs` or bootstrap the LaunchAgent above.
2. **Verify CORS & Private Network headers**: the `curl` output above must include both `Access-Control-Allow-Origin: https://your-domain.com` and `Access-Control-Allow-Private-Network: true`. If missing, add your exact origin (with `https://`, no trailing slash) to `allowedOrigins` in `bridge/config.local.json` and restart the Bridge.
3. **Check browser compatibility**:
   - **Chrome / Edge / Arc**: supports HTTPS → `http://127.0.0.1:4174`. If prompted to allow local network access, click **Allow** and reload.
   - **Safari**: blocks HTTPS pages from calling `http://127.0.0.1` (Mixed Content) and falls back to simulation mode. Use Chrome/Edge/Arc or open `http://127.0.0.1:4174/` directly.
4. **Inspect connector health & logs**: check `sources[].state` and `detail` in `http://127.0.0.1:4174/api/tower/health`, ensure upstream services (`autoloop`, `hermes`, `opentoken`) are running, and inspect `~/.ai-agents-tower/bridge.err.log`.

### Keyboard shortcuts

Press `?` in the app to view all shortcuts: `1`–`6` jump to floors, `0` whole tower, `[` / `]` step floors, `←` / `→` cycle agents, `W` next waiting, `S` next stuck, `/` search, `C` chat, `T` toggle light/dark theme, `Esc` clear filter or back.

## One-click prompts

Want to recreate or customize a tower like this from scratch with your own AI coding agent? We maintain polished, up-to-date **English** and **Chinese** one-click recreation prompts (updated to match the current UI layout, external floor callouts, topbar filter sync, search dropdown, usage overview card, and Bridge auto-fallback) in [docs/prompts.md](docs/prompts.md):

- [English Prompt](docs/prompts.md#english-prompt) — Full copy-paste prompt in English
- [中文提示词](docs/prompts.md#中文提示词) — Full copy-paste prompt in Simplified Chinese

## API reference

### Bridge HTTP & SSE endpoints

| Method & Path | Description |
| --- | --- |
| `GET /api/tower/snapshot` | Merged canonical snapshot (buildings, sources, agents, tasks, questions, routines, events, finished, spend, stats) |
| `GET /api/tower/stream` | Server-Sent Events stream pushing updated snapshots |
| `GET /api/tower/health` | Health summary with per-source states, capabilities, and degraded flags |
| `POST /api/tower/actions/answer-card` | Answer an open card (`source`, `cardId`, `choice` or `text`, `idempotencyKey`) |
| `POST /api/tower/actions/approve-card` | Approve a card using its recommended option (`source`, `cardId`, `idempotencyKey`) |
| `POST /api/tower/actions/resolve-card` | Close a card with a reason (`source`, `cardId`, `reason`, `idempotencyKey`) |
| `POST /api/tower/actions/cancel-run` | Cancel an active run (`source`, `runId`, `idempotencyKey`) |
| `POST /api/tower/actions/rule-action` | Control a rule (`source`, `rule`, `action`: `pause` \| `resume` \| `run`, `idempotencyKey`) |

### Connector capability matrix

| Connector | `read` | `answer-card` | `approve` | `resolve-card` | `cancel-run` | `rule-action` | `chat` |
| --- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `autoloop` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | — |
| `hermes` | ✓ | — | — | — | — | — | — |
| `opentoken` | ✓ | — | — | — | — | — | — |

To add a new agent service, drop a module in `bridge/connectors/<type>.mjs` exporting `createConnector({ id, config, mapping })` and register it in `bridge/config.json` (or `bridge/config.local.json`). No frontend edits are needed.

## Project structure

```text
ai-agents-tower/
├── bridge/
│   ├── server.mjs               # Loopback HTTP / SSE / action router
│   ├── config.json              # Default buildings & connector settings
│   ├── mapping.json             # Default agent/profile → floor mapping
│   ├── core/                    # Config merge, snapshot merge, audit, utilities
│   └── connectors/              # autoloop, hermes, opentoken adapters
├── src/
│   ├── 00-core.js               # Config, state, formatters, utilities
│   ├── 05-i18n.js               # Chinese (default) & English translations
│   ├── 10-sim.js                # Simulation engine (skipped in live mode)
│   ├── 20-scene.js              # Canvas 2D isometric tower, robots, callouts
│   ├── 30-ui.js                 # Panels, filters, search, usage card, chat
│   ├── 40-live.js               # Live snapshot sync, auto-detection, actions
│   ├── shell.html               # HTML shell template
│   └── style.css                # Glassmorphic light/dark responsive styles
├── docs/
│   ├── integration.md           # Integration architecture, contracts & security
│   ├── vision.md                # Spatial roadmap (onboarding, meetings, campus)
│   ├── prompts.md               # One-click recreation prompts (EN & ZH)
│   └── images/                  # Documentation visuals
├── AGENTS.md                    # Single source of truth for AI coding agents
├── CLAUDE.md                    # Pointer referencing AGENTS.md
├── build.mjs                    # Builds src/* into standalone index.html
├── index.html                   # Generated single-file app (do not edit directly)
├── vercel.json                  # Vercel static build configuration
└── LICENSE                      # MIT License
```

## Compatibility and known limitations

| Area | Status |
| --- | --- |
| Node.js runtime | Requires **Node 22+** for built-in `node:sqlite` (Bridge only; static frontend has no runtime requirement) |
| [Hermes Agent](https://github.com/NousResearch/hermes-agent) | Read-only today; Hermes approvals and messaging remain in native Feishu/WeChat channels |
| `opentoken` usage card | Reflects local machine real-time usage (including cache) using TokenRank's official API pricing table; offline fallback included |
| In-app chat | Local Q&A over the live/simulated snapshot (`chat` connector capability is reserved and not yet enabled) |
| Multi-building campus | Buildings are normalized in config and snapshots; the Canvas scene renders a single tower today |
| Automated tests | No automated test suite yet; validation uses `node build.mjs`, `node --check`, and Playwright verification |

## FAQ

<details>
<summary><b>Why does the Vercel deployment show simulated agents instead of my local agents?</b></summary>

Vercel hosts only the static `index.html` frontend and cannot directly read local databases (`~/.hermes/**/state.db`) or local CLIs on your laptop. When you open your deployed HTTPS URL on your own machine, the frontend automatically probes `http://127.0.0.1:4174/api/tower/health` and upgrades to live data if your local Tower Bridge is running and allows that origin. If you still see simulation data, follow [Connect a deployed HTTPS domain & keep Bridge running](#connect-a-deployed-https-domain--keep-bridge-running) to start the Bridge background service, configure `allowedOrigins`, and check Chrome vs. Safari behavior.
</details>

<details>
<summary><b>How do I change the Bridge port if 4174 is already in use?</b></summary>

Start the Bridge with `TOWER_PORT`:

```bash
TOWER_PORT=4180 node --no-warnings bridge/server.mjs
```
</details>

<details>
<summary><b>Why do I see an experimental warning from <code>node:sqlite</code>?</b></summary>

Node 22 emits a harmless experimental warning for `node:sqlite`. Pass `--no-warnings` (`node --no-warnings bridge/server.mjs`) to suppress it.
</details>

<details>
<summary><b>Where are action audit logs stored?</b></summary>

Metadata for live actions (never secrets or card body text) is appended per source to `~/.ai-agents-tower/audit/<source>.jsonl`.
</details>

## Roadmap

- [ ] Multi-building campus view across local machines and remote servers (see [docs/vision.md](docs/vision.md))
- [ ] Spatial onboarding ceremonies, meeting rooms, and dynamic floor growth
- [ ] Connector `chat` capability for sending live instructions directly from the tower
- [ ] Optional authenticated remote tunnel guide for mobile live access

## Contributing

Contributions are welcome:

1. Fork the repository.
2. Create a branch: `git checkout -b feat/my-feature`.
3. Follow the project invariants in [AGENTS.md](AGENTS.md), run `node build.mjs`, and verify with `node --check .build-check.js`.
4. Commit with [Conventional Commits](https://www.conventionalcommits.org/) and open a pull request describing what you tested.

## Author

**Feifei** ([@xinpengfei520](https://github.com/xinpengfei520))

## License

```text
MIT License — Copyright (c) 2026 Feifei
```

See [LICENSE](LICENSE) for the full text.

## Acknowledgements

- [agent-autoloop](https://github.com/KKKKhazix/agent-autoloop) — Upstream automation hub and approval control plane powering live agent inventory, runs, cards, and rules.
- [Hermes Agent](https://github.com/NousResearch/hermes-agent) — Upstream multi-profile agent framework powering read-only session and token observability.
- Everyone who reported issues, tested workflows, and contributed ideas.

---

If this project helps you, please consider giving it a ⭐.

## Star History

[![Star History Chart](https://api.star-history.com/svg?repos=xinpengfei520/ai-agents-tower&type=Date)](https://star-history.com/#xinpengfei520/ai-agents-tower&Date)
