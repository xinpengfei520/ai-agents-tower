# AI Agents Tower

**以等距玻璃大厦呈现的 AI 智能体实时指挥中心——零依赖 Canvas 2D 单文件前端、插件化 Bridge 适配层与开箱即用的仿真演示模式。**

[English](README.md) · **简体中文** · [日本語](README.ja.md) · [한국어](README.ko.md)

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
  <img src="docs/images/architecture.webp" alt="AI Agents Tower 架构图" width="100%" />
</p>

<p align="center">
  <sub>分层可视化控制面：单文件 Canvas 2D 前端、本地 Tower Bridge、插件化 Connector 与真实运行的智能体服务。</sub>
</p>

<p align="center">
  <a href="https://agents.vance.xin">
    <img src="https://img.shields.io/badge/Live_Demo-agents.vance.xin-2FAE83?style=for-the-badge" alt="打开在线演示" />
  </a>
</p>

---

## 目录

- [为什么选择这个项目](#为什么选择这个项目)
- [在线演示](#在线演示)
- [功能特性](#功能特性)
- [架构](#架构)
- [环境要求](#环境要求)
- [安装集成](#安装集成)
- [快速开始](#快速开始)
- [使用方法](#使用方法)
- [一键复刻提示词](#一键复刻提示词)
- [API 参考](#api-参考)
- [项目结构](#项目结构)
- [兼容性与已知限制](#兼容性与已知限制)
- [常见问题](#常见问题)
- [路线图](#路线图)
- [贡献指南](#贡献指南)
- [作者](#作者)
- [许可证](#许可证)
- [致谢](#致谢)
- [Star History](#star-history)

## 为什么选择这个项目

当你在本机和云端同时运行 [agent-autoloop](https://github.com/KKKKhazix/agent-autoloop)、[Hermes Agent](https://github.com/NousResearch/hermes-agent) 及多个 CLI 智能体时，状态、审批卡片和 Token 消耗往往散落在不同终端与飞书/微信会话里。**AI Agents Tower** 不是另一个 Agent 执行引擎，而是一个轻量、零依赖的**空间化可视化控制面**：各 Agent 继续在原有服务中独立运行，本地 Bridge 负责统一拉取状态、按能力门控转发审批动作，前端只需一个单文件 `index.html` 即可呈现整座大厦的实时运转。

## 在线演示

无需本地部署，点击即刻体验完整交互式仿真大厦：**[https://agents.vance.xin](https://agents.vance.xin)**

<p align="center">
  <a href="https://agents.vance.xin">
    <img src="docs/images/demo.webp" alt="AI Agents Tower 交互式仿真运行预览" width="100%" />
  </a>
</p>

<p align="center">
  <sub>仿真模式动态预览：日/夜间双主题、顶栏状态筛选三端联动、审批反馈动画、楼层平滑聚焦与实时问答抽屉。点击预览图即可在线体验。</sub>
</p>

## 功能特性

- ✅ **零依赖单文件前端** — 源码拆分在 `src/`，通过 `node build.mjs` 拼接为单个自包含 `index.html`，纯原生 Canvas 2D + 内联 CSS/JS，无需 `npm install` 或任何构建框架。
- ✅ **多 Connector 插件化架构** — 原生接入 [agent-autoloop](https://github.com/KKKKhazix/agent-autoloop)（Agent 列表、运行状态、审批卡片、任务规则与真实写入动作）、[Hermes Agent](https://github.com/NousResearch/hermes-agent)（多 profile 只读 SQLite 会话与用量观测）以及本机 `opentoken` 当日消耗与费用统计。
- ✅ **实时 / 仿真自动探测** — 本机运行 Bridge（`127.0.0.1:4174`）时自动展示真实智能体与本机用量；部署到 Vercel 等纯静态域名（无 Bridge）时自动零闪烁进入 22 个智能体的交互式仿真演示模式。
- ✅ **能力驱动审批与动作反馈** — 前端按钮严格依据 Connector 声明的能力（`answer-card` / `approve` / `resolve-card` / `cancel-run` / `rule-action`）动态显示或隐藏；点击即生效、自动放大聚焦目标机器人、头顶弹出气泡，并由 Bridge 完成 5 分钟幂等缓存与按来源审计落盘。
- ✅ **全局指挥台交互体验** — 建筑剖面式外置楼层标高牌（不遮挡楼体）、按关注优先级排序的智能体总览、顶栏状态筛选三端联动、搜索下拉回车直达、当日使用概况卡片（含缓存口径、等效 API 价格与最近同步时间）、中英双语与日/夜间主题。
- ✅ **降级保护与严格安全边界** — 所有凭据仅由本地 loopback Bridge 读取，绝不进入前端或仓库；Hermes 数据库全程只读；数据源离线时自动保留最后一次快照并暂停写操作。

## 架构

```mermaid
graph TB
    UI["展示层 (index.html)<br/>等距 Canvas 2D · 智能体总览 · 使用概况 · 本地问答"]
    Bridge["控制层 Tower Bridge (bridge/server.mjs)<br/>快照合并 · SSE 推送 · 动作路由 · 幂等缓存 · 审计日志"]
    C1["autoloop Connector<br/>只读 + 审批写操作"]
    C2["Hermes Connector<br/>只读观测"]
    C3["OpenToken Connector<br/>只读本机用量"]
    S1["agent-autoloop Hub<br/>飞书 / 桌面通知"]
    S2["Hermes Agent<br/>Gateway + state.db"]
    S3["本机 opentoken CLI<br/>当日 Token + 官方价目"]

    UI <-->|"HTTP / SSE + Actions"| Bridge
    Bridge --> C1
    Bridge --> C2
    Bridge --> C3
    C1 <--> S1
    C2 --> S2
    C3 --> S3
```

**执行层是业务必需的；Bridge 与前端是可选的统一控制面。** 关闭浏览器或 Bridge 不会中断任何正在运行的智能体或飞书/微信原生通道。完整的数据契约与安全设计见 [docs/integration.md](docs/integration.md) 与 [AGENTS.md](AGENTS.md)。

## 环境要求

| 项目 | 要求 |
| --- | --- |
| 本地 Bridge 运行时 | Node.js **22+**（使用内置 `node:sqlite`，无需 `npm install`） |
| 仿真 / Vercel 预览 | 任意现代桌面端或移动端浏览器 |
| [agent-autoloop](https://github.com/KKKKhazix/agent-autoloop)（可选） | `~/.agent-autoloop/config.json` 中存在 hub `url` 与 owner key（或通过环境变量传入） |
| [Hermes Agent](https://github.com/NousResearch/hermes-agent)（可选） | 本机 gateway（`127.0.0.1:56914`）及对应 profile 的 `state.db` |
| OpenToken CLI（可选） | 本机 `~/.opentoken/launcher/opentoken` 或 `~/.local/bin/opentoken` |

## 安装集成

### 方式一：通过 GitHub 一键部署仿真版到 Vercel

仓库已内置 [vercel.json](vercel.json) 与 [.vercelignore](.vercelignore)：

1. 打开 [vercel.com/new](https://vercel.com/new)，导入 `xinpengfei520/ai-agents-tower`。
2. 保持默认构建配置即可（`vercel.json` 会自动执行 `node build.mjs && mkdir -p dist && cp index.html dist/index.html` 并仅发布 `dist` 目录）。
3. 部署完成后打开线上域名，无 Bridge 时会自动进入交互式仿真演示模式。

### 方式二：从源码构建并在本地连接真实服务

```bash
git clone https://github.com/xinpengfei520/ai-agents-tower.git
cd ai-agents-tower
node build.mjs
```

零第三方 npm 依赖，无需执行 `npm install`。

## 快速开始

构建前端并启动本地 Tower Bridge（Node 22+）：

```bash
node build.mjs
node --no-warnings bridge/server.mjs
```

在浏览器打开：

- **实时模式**：`http://127.0.0.1:4174/`
- **仿真模式**：`http://127.0.0.1:4174/?sim=1`
- **健康检查**：`http://127.0.0.1:4174/api/tower/health`

`--no-warnings` 仅用于隐藏 Node `node:sqlite` 的实验性提示，不影响任何功能。

如果只想纯静态预览仿真效果（不启动 Bridge）：

```bash
python3 -m http.server 4173 --bind 127.0.0.1
# 打开 http://127.0.0.1:4173/（自动回退到仿真演示模式）
```

## 使用方法

### 本地配置覆盖（不污染 Git）

仓库默认配置位于 [bridge/config.json](bridge/config.json) 和 [bridge/mapping.json](bridge/mapping.json)。如需维护你本机专属的楼栋、Hermes profiles 或 Agent 楼层映射，可在同目录创建以下文件（已加入 `.gitignore`）：

- `bridge/config.local.json`
- `bridge/mapping.local.json`

`bridge/core/config.mjs` 启动时会自动将本地配置合并覆盖到默认配置之上。

### Bridge 环境变量

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `TOWER_PORT` | `4174` | Bridge 监听端口 |
| `TOWER_HOST` | `127.0.0.1` | 监听地址（强烈建议保持 loopback） |
| `TOWER_REFRESH_MS` | `5000` | 数据源轮询与 SSE 推送间隔（毫秒） |
| `TOWER_ALLOWED_ORIGINS` | `""` | 允许跨域连接本机 Bridge 的线上 HTTPS 域名（逗号分隔，例如 `https://your-domain.com`） |
| `AUTOLOOP_URL` | 读取 `~/.agent-autoloop/config.json` | 覆盖 `agent-autoloop` hub 地址 |
| `AUTOLOOP_OWNER_KEY` | 读取 `~/.agent-autoloop/config.json` | 覆盖 `agent-autoloop` owner key |

### 线上域名连接本机实时数据（后台常驻与无数据排查）

部署在 Vercel 等静态托管平台上的页面，在打开时及切回标签页时会自动探测本机 `http://127.0.0.1:4174/api/tower/health`。当你本机运行着 Tower Bridge 且放行了该域名时，页面会自动切换为**真实实时模式**；其他访客访问时则自动展示 **22 个智能体的仿真演示**。

#### 1. 在 `bridge/config.local.json` 放行你的线上域名

```json
{
  "allowedOrigins": ["https://your-domain.com"]
}
```

#### 2. 配置本机后台常驻服务（macOS `launchd`）

为避免关闭终端或重启电脑后 Bridge 停止导致线上变回演示数据，建议将 Bridge 注册为 macOS 用户级 `LaunchAgent`（`~/Library/LaunchAgents/com.ai-agents-tower.bridge.plist`，请将路径替换为你本机的 `node` 与仓库路径）：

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

常用服务管理命令：

```bash
# 启动并设置开机自启
mkdir -p ~/.ai-agents-tower
launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.ai-agents-tower.bridge.plist

# 修改配置后重启服务
launchctl kickstart -k gui/$(id -u)/com.ai-agents-tower.bridge

# 停止并卸载服务
launchctl bootout gui/$(id -u) ~/Library/LaunchAgents/com.ai-agents-tower.bridge.plist
```

#### 3. 排查清单：线上仍显示演示数据 / 没有实时数据怎么办？

按以下顺序逐项排查：

1. **检查本机 Bridge 服务是否在运行**：
   ```bash
   lsof -i :4174
   curl -i -H "Origin: https://your-domain.com" http://127.0.0.1:4174/api/tower/health
   ```
   如果没有任何监听进程或连接被拒，说明本地 Bridge 未启动——执行 `node --no-warnings bridge/server.mjs` 或按上文启动 `LaunchAgent`。
2. **核对 CORS 与私有网络响应头**：上面 `curl` 返回头中必须包含 `Access-Control-Allow-Origin: https://your-domain.com` 和 `Access-Control-Allow-Private-Network: true`。若缺失，请检查 `bridge/config.local.json` 的 `allowedOrigins`（带 `https://`、末尾不要加 `/`）并重启 Bridge。
3. **核对浏览器兼容性**：
   - **Chrome / Edge / Arc**：支持 HTTPS 页面直连 `http://127.0.0.1:4174`；若首次弹出「允许访问本地网络设备」，请点击**允许**并刷新。
   - **Safari**：会拦截 HTTPS 页面请求 `http://127.0.0.1`（Mixed Content）并自动降级为演示模式，建议改用 Chrome/Edge/Arc，或直接打开 `http://127.0.0.1:4174/`。
4. **检查上游数据源与日志**：查看 `http://127.0.0.1:4174/api/tower/health` 中各 `sources[].state` 与 `detail`，确认 `agent-autoloop`、`Hermes`、`opentoken` 服务正常，并可查看 `~/.ai-agents-tower/bridge.err.log` 定位报错。

### 快捷键

在页面按 `?` 可查看完整快捷键表：`1`–`6` 直达楼层，`0` 返回整座大厦，`[` / `]` 上下切层，`←` / `→` 切换智能体，`W` 下一个待处理，`S` 下一个卡住，`/` 搜索智能体，`C` 打开聊天，`T` 切换日/夜间主题，`Esc` 清除筛选或返回。

## 一键复刻提示词

想直接复制提示词，让你的 AI 编程助手一键生成同款交互式智能体大厦？我们在 [docs/prompts.md](docs/prompts.md) 中整理了基于当前版本润色更新后的**英文版**与**中文版**完整提示词（已同步外置建筑标高楼层牌、右上使用概况置顶、智能体总览防重复排布、顶栏状态筛选三端联动、搜索下拉直达及 Bridge 实时/仿真自动切换）：

- [English Prompt（英文提示词）](docs/prompts.md#english-prompt)
- [中文提示词](docs/prompts.md#中文提示词)

## API 参考

### Bridge HTTP 与 SSE 接口

| 方法与路径 | 说明 |
| --- | --- |
| `GET /api/tower/snapshot` | 获取合并后的统一快照（buildings、sources、agents、tasks、questions、routines、events、finished、spend、stats） |
| `GET /api/tower/stream` | SSE 实时事件流，按版本推送最新快照 |
| `GET /api/tower/health` | 返回各数据源健康状态、能力列表、降级标记与汇总统计 |
| `POST /api/tower/actions/answer-card` | 回答待处理卡片（`source`、`cardId`、`choice` 或 `text`、`idempotencyKey`） |
| `POST /api/tower/actions/approve-card` | 按推荐选项批准卡片（`source`、`cardId`、`idempotencyKey`） |
| `POST /api/tower/actions/resolve-card` | 结案卡片（`source`、`cardId`、`reason`、`idempotencyKey`） |
| `POST /api/tower/actions/cancel-run` | 取消运行中的任务（`source`、`runId`、`idempotencyKey`） |
| `POST /api/tower/actions/rule-action` | 控制规则（`source`、`rule`、`action`: `pause` \| `resume` \| `run`、`idempotencyKey`） |

### Connector 能力矩阵

| Connector | `read` | `answer-card` | `approve` | `resolve-card` | `cancel-run` | `rule-action` | `chat` |
| --- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `autoloop` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | — |
| `hermes` | ✓ | — | — | — | — | — | — |
| `opentoken` | ✓ | — | — | — | — | — | — |

接入新的 Agent 服务只需新建 `bridge/connectors/<type>.mjs`（导出 `createConnector({ id, config, mapping })`）并在 `bridge/config.json`（或 `bridge/config.local.json`）注册即可，无需改动前端代码。

## 项目结构

```text
ai-agents-tower/
├── bridge/
│   ├── server.mjs               # loopback HTTP / SSE / 动作路由
│   ├── config.json              # 默认楼栋与 Connector 配置
│   ├── mapping.json             # 默认 Agent / profile → 楼层映射
│   ├── core/                    # 配置合并、快照合并、审计日志与工具
│   └── connectors/              # autoloop、hermes、opentoken 独立适配器
├── src/
│   ├── 00-core.js               # CONFIG、全局状态、格式化工具
│   ├── 05-i18n.js               # 中英文（默认中文）词典与翻译层
│   ├── 10-sim.js                # 仿真状态机（实时模式下跳过）
│   ├── 20-scene.js              # Canvas 2D 等距大厦、机器人与外置楼层牌
│   ├── 30-ui.js                 # 面板、状态筛选、搜索下拉、使用概况、聊天
│   ├── 40-live.js               # 实时快照接入、自动模式探测、动作反馈
│   ├── shell.html               # 页面骨架模板
│   └── style.css                # 玻璃态日/夜间主题与响应式布局
├── docs/
│   ├── integration.md           # 实时接入架构、数据契约与安全边界
│   ├── vision.md                # 空间化演进路线（入职、会议室、多楼园区）
│   ├── prompts.md               # 一键复刻提示词（中英双版）
│   └── images/                  # 文档配图
├── AGENTS.md                    # 面向所有 AI 编程智能体的唯一可信源规范
├── CLAUDE.md                    # 引用 AGENTS.md 的入口说明
├── build.mjs                    # 将 src/* 构建为单文件 index.html
├── index.html                   # 构建产物（请勿直接手工修改）
├── vercel.json                  # Vercel 静态构建配置
└── LICENSE                      # MIT 许可证
```

## 兼容性与已知限制

| 范围 | 状态 |
| --- | --- |
| Node.js 运行时 | Bridge 需要 **Node 22+**（使用内置 `node:sqlite`）；纯静态前端无运行环境依赖 |
| [Hermes Agent](https://github.com/NousResearch/hermes-agent) | 当前为只读观测；Hermes 审批与对话仍通过其原生飞书/微信通道完成 |
| `opentoken` 使用概况 | 统计当前本机的实时当日消耗（含缓存口径）与官方等效 API 估算费用，内置离线价目兜底 |
| 应用内聊天 | 当前是基于实时/仿真快照的本地问答（`chat` 能力已预留，尚未开启真实消息下发） |
| 多楼栋园区视图 | 配置和快照已支持多楼栋结构，但当前 Canvas 画面仍为单楼视图 |
| 自动化测试 | 暂无单元测试框架，当前通过 `node build.mjs`、`node --check` 与 Playwright 人工回归验证 |

## 常见问题

<details>
<summary><b>为什么部署到 Vercel 后看到的是仿真数据，而不是我本机的 Agent？</b></summary>

Vercel 只托管静态前端 `index.html`，无法直接访问你电脑本地的 SQLite 数据库（`~/.hermes/**/state.db`）或本机 CLI。在你自己的电脑打开线上 HTTPS 域名时，页面会自动探测 `http://127.0.0.1:4174/api/tower/health`，只要本机 Tower Bridge 正在运行且放行了该域名就会自动切为实时模式。如果仍然看到演示数据，请按 [线上域名连接本机实时数据（后台常驻与无数据排查）](#线上域名连接本机实时数据后台常驻与无数据排查) 检查本机 Bridge 服务、`allowedOrigins` 配置以及浏览器兼容性。
</details>

<details>
<summary><b>4174 端口被占用怎么办？</b></summary>

通过 `TOWER_PORT` 环境变量指定其他端口：

```bash
TOWER_PORT=4180 node --no-warnings bridge/server.mjs
```
</details>

<details>
<summary><b>启动时看到 <code>node:sqlite</code> 实验性警告正常吗？</b></summary>

正常，这是 Node 22 的内置模块提示。使用 `node --no-warnings bridge/server.mjs` 启动即可隐藏。
</details>

<details>
<summary><b>真实操作的审计日志保存在哪里？</b></summary>

每次真实动作的元数据（不含密钥与卡片正文）会按来源追加写入 `~/.ai-agents-tower/audit/<source>.jsonl`。
</details>

## 路线图

- [ ] 多楼栋园区视图（本机 + 远端服务器统一呈现，见 [docs/vision.md](docs/vision.md)）
- [ ] 智能体入职仪式、会议室协同与楼层自动生长
- [ ] 开放 Connector `chat` 能力，支持从大厦直接向真实 Agent 下发指令
- [ ] 移动端经认证隧道远程访问的安全最佳实践指南

## 贡献指南

欢迎提交 Issue 与 PR：

1. Fork 本仓库。
2. 新建分支：`git checkout -b feat/my-feature`。
3. 请先阅读 [AGENTS.md](AGENTS.md) 中的架构约束；修改 `src/` 后执行 `node build.mjs` 并用 `node --check .build-check.js` 校验语法。
4. 使用 [Conventional Commits](https://www.conventionalcommits.org/) 规范提交，并在 PR 中说明验证场景。

## 作者

**Feifei** ([@xinpengfei520](https://github.com/xinpengfei520))

## 许可证

```text
MIT License — Copyright (c) 2026 Feifei
```

完整条款见 [LICENSE](LICENSE)。

## 致谢

- [agent-autoloop](https://github.com/KKKKhazix/agent-autoloop) — 感谢原作者开源的智能体自动化中台，为本项目提供实时 Agent 列表、任务运行、审批卡片与规则控制能力。
- [Hermes Agent](https://github.com/NousResearch/hermes-agent) — 感谢开源的多 profile 智能体框架，为本项目提供只读会话、模型与 Token 可观测数据。
- 感谢所有提出建议、参与测试与贡献代码的伙伴。

---

如果这个项目对你有帮助，欢迎点一颗 ⭐ 支持一下。

## Star History

[![Star History Chart](https://api.star-history.com/svg?repos=xinpengfei520/ai-agents-tower&type=Date)](https://star-history.com/#xinpengfei520/ai-agents-tower&Date)
