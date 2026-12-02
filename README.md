# GrokBot Tower / 智能体指挥中心

一个用等距玻璃大厦呈现的 **Agent 实时指挥中心**。  
默认中文，右上角 `EN / 中` 可切换语言。

它不是另一个 Agent 执行引擎，而是一个 **可视化控制面**：

- Agent 继续在各自的服务里运行
- Tower Bridge 负责读取状态、归一化数据、转发审批动作
- 前端只负责展示和交互，不执行 Agent 业务

```text
执行层（各自独立，继续运行）
  agent-autoloop hub / worker  ── 飞书 / 桌面通知
  Hermes gateway / profiles    ── 飞书 / 微信
              │
              │ 只读状态 + 授权动作
              ▼
集成层  Tower Bridge
  适配器 / 统一模型 / 动作路由 / 幂等 / 审计
              │
              │ snapshot + SSE + actions
              ▼
展示层  index.html
  等距大厦 / 面板 / 对话 / 审批入口
```

## 当前能力

- **多 connector 架构**
  - `autoloop`：Agent、run、card、规则、动态、花费
  - `hermes`：profile、session、model、token、估算成本
  - `cli-agents`：自动检测本机 CLI Agent
- **实时刷新**：Bridge 轮询 + SSE，前端自动更新
- **能力驱动 UI**
  - connector 声明 `read / answer-card / approve / resolve-card / cancel-run / rule-action`
  - 前端只显示当前来源支持的按钮；不支持就隐藏
- **autoloop 审批与授权**
  - 回答 / 批准 / 结案卡片
  - 取消运行
  - 暂停 / 恢复 / 立即运行规则
- **动作反馈**
  - 点击即生效，不再弹出原生确认框
  - 自动定位到对应楼层和 Agent，放大特写
  - 机器人头顶显示动作气泡
  - 动作按来源写入独立审计日志
- **多楼栋配置**
  - `bridge/config.json` 声明 buildings
  - `bridge/mapping.json` 声明 Agent / profile 的楼层和楼栋
- **仿真预览**
  - `?sim=1` 打开原来的内置模拟，不连接真实服务

本机检测结果以 `/api/tower/health` 的 `cli-agents` detail 为准，会列出已检测和缺失的 CLI。

Hermes 目前仍是 **只读**；它的审批和对话仍走自己的飞书/微信通道。Agent 聊天是基于实时快照的本地问答，不会向 Hermes 发送消息。`chat` 能力预留在 connector 接口中，但当前没有来源启用真实发送。

## 快速启动

要求：

- Node.js **22+**（Bridge 使用 `node:sqlite`）
- 本机运行 Hermes gateway（默认 `127.0.0.1:56914`）
- `~/.agent-autoloop/config.json` 中存在 `url` 和 owner key
- Hermes 的 profile `state.db` 存在

```bash
node build.mjs
node --no-warnings bridge/server.mjs
```

打开：

**http://127.0.0.1:4174/**

`--no-warnings` 只是隐藏 `node:sqlite` 的实验性提示，不影响功能。

### 仿真模式

```bash
open 'http://127.0.0.1:4174/?sim=1'
```

或者用普通静态服务器：

```bash
python3 -m http.server 4173 --bind 127.0.0.1
open 'http://127.0.0.1:4173/?sim=1'
```

仿真模式不会读取任何真实服务，也不会执行真实动作。

## 架构定位

| 层 | 组件 | 作用 | 关掉之后 |
|---|---|---|---|
| 执行层 | agent-autoloop、Hermes、飞书/微信通道 | 真正跑 Agent、处理业务、原生审批 | 业务停止 |
| 控制层 | Tower Bridge | 读状态、归一化、转动作、审计 | Agent 继续跑；塔失去统一视图和塔内动作 |
| 展示层 | `index.html` | 可视化、筛选、对话、审批入口 | Agent 继续跑；可继续用飞书/CLI 处理 |

**执行层是业务必需的；Bridge 和前端是可选的统一控制面。**

## 数据来源

### agent-autoloop

Bridge 读取生产 hub：

- `GET /v1/state`：全量快照
- `GET /v1/stream?after=<seq>`：SSE 增量
- 动作接口转发到 hub 的 card / run / rule API

> 本地 `~/.agent-autoloop/hub.db` 是本地投影，可能过期；Bridge 不使用它作为实时数据源。  
> 本地 `rules.json` 也可能不是生产全量规则；以 hub `/v1/state` 为准。

### Hermes

Bridge 读取：

- `GET http://127.0.0.1:56914/api/status`
- 默认 profile：`~/.hermes/state.db`
- 其他 profile：`~/.hermes/profiles/<name>/state.db`

Hermes 数据库以 **只读** 方式打开，不写入。当前识别这些 profile：

- `default`
- `audio-transcribe`
- `content-capture`
- `content-rewrite`

### Local CLIs

`cli-agents` connector 只做本机检测，不执行 CLI：

- 按 `PATH` 和配置里的候选路径检查可执行文件
- 检测 Claude Code、Codex、Grok CLI、Antigravity CLI、Hermes CLI、Pi Agent、OpenClaw
- 已安装且没有被 autoloop/Hermes 覆盖的，会成为独立 Agent
- 与 autoloop/Hermes 同一个 Agent 的，只补充 `installed` / `binaryPath` 元数据，不重复造机器人
- 当前能力只有 `read`；真实发送/执行需要后续为具体 CLI 增加命令适配器

检测配置在 `bridge/config.json` 的 `sources.cli-agents.detect`。

## 真实动作

Bridge 提供：

```http
POST /api/tower/actions/answer-card
POST /api/tower/actions/approve-card
POST /api/tower/actions/resolve-card
POST /api/tower/actions/cancel-run
POST /api/tower/actions/rule-action
GET  /api/tower/snapshot
GET  /api/tower/stream
GET  /api/tower/health
```

动作特性：

- 请求带 `source`；Bridge 按 connector 能力校验，不支持直接 403
- 前端点击即生效，无原生确认弹框
- 自动定位到目标 Agent、放大、显示气泡
- 每个动作带 `idempotencyKey`，Bridge 做 5 分钟幂等缓存
- 动作元数据按来源写入 `~/.grok-bot-tower/audit/<source>.jsonl`
  - 不记录密钥
  - 不记录卡片正文
- 只接受 loopback 来源
- 动作成功后立即刷新快照
- 源服务返回 `changed:false` 时，前端提示“已在别处处理”

多入口审批时，**源服务是最终真相**：

- 飞书先回答，塔里再点，autoloop 以第一次回答为准
- 塔里先回答，飞书卡片由 autoloop 自己更新
- 塔是最终一致的，不是审批状态的唯一真相源

## 目录结构

```text
.
├── bridge/
│   ├── server.mjs          # HTTP / SSE / 动作路由 / 快照合并
│   ├── config.json         # buildings、sources、CLI 检测配置
│   ├── mapping.json        # Agent / profile → 楼层 / 楼栋映射
│   ├── core/               # config、merge、audit、通用工具
│   └── connectors/         # autoloop、hermes、cli-agents 独立适配器
├── src/
│   ├── 00-core.js          # CONFIG、状态、工具
│   ├── 05-i18n.js          # 中英文
│   ├── 10-sim.js           # 模拟逻辑；实时模式下跳过
│   ├── 20-scene.js         # Canvas 等距场景、相机、机器人、气泡
│   ├── 30-ui.js            # 面板、卡片、动作、聊天、快捷键
│   ├── 40-live.js          # 实时快照接入、动作反馈
│   ├── shell.html          # 页面骨架
│   └── style.css           # 主题与响应式
├── docs/
│   ├── integration.md      # 接入架构、契约、安全边界
│   └── vision.md           # 入职、会议室、楼层增长、多楼园区
├── build.mjs               # 把 src 拼成单文件 index.html
├── index.html              # 构建产物；不要直接改
└── README.md
```

## 配置

### Bridge 环境变量

| 变量 | 默认值 | 说明 |
|---|---|---|
| `TOWER_PORT` | `4174` | Bridge 端口 |
| `TOWER_HOST` | `127.0.0.1` | 只建议绑定 loopback |
| `TOWER_REFRESH_MS` | `5000` | 数据源刷新间隔 |
| `AUTOLOOP_URL` | config 中的 `url` | 覆盖 autoloop hub 地址 |
| `AUTOLOOP_OWNER_KEY` | config 中的 owner | 覆盖 owner key |

### Connector 配置

`bridge/config.json` 声明：

- `buildings`：楼栋 / 机器列表
- `sources`：启用哪些 connector，以及每个来源的独立配置
- `sources.cli-agents.detect`：CLI 名称、候选命令、候选路径

`bridge/mapping.json` 声明 Agent / profile 的楼层与楼栋：

```json
{
  "autoloop": {
    "claude": "code",
    "qodercn": "content"
  },
  "hermes": {
    "default": "hq",
    "audio-transcribe": "studio"
  },
  "cli": {
    "pi": "code",
    "openclaw": "code"
  },
  "agentBuildings": {
    "autoloop:claude": "mac-local",
    "hermes:default": "mac-local"
  }
}
```

未映射的 Agent 会落到当前最空的兼容部门楼层；来源的 `building` 默认来自 `config.json`，单个 Agent 可用 `agentBuildings` 覆盖。新增来源/Agent 不需要改前端。

### 能力矩阵

| connector | read | answer-card | approve | resolve-card | cancel-run | rule-action | chat |
|---|---:|---:|---:|---:|---:|---:|---:|
| autoloop | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | — |
| hermes | ✓ | — | — | — | — | — | — |
| cli-agents | ✓ | — | — | — | — | — | — |

前端根据来源能力显示/隐藏按钮。控制器不会调用未声明能力。

### 新增一个 Agent 服务

1. 新建 `bridge/connectors/<type>.mjs`，导出 `createConnector({ id, config, mapping })`
2. 返回 `{ id, label, capabilities, building, snapshot(), action() }`
3. 在 `bridge/config.json` 的 `sources` 增加一项，`type` 指向该模块
4. 在 `bridge/mapping.json` 配置 Agent / profile 的楼层、楼栋
5. 重启 Bridge；前端不需要改

connector 的 `snapshot()` 必须返回统一模型；`action()` 只实现自己声明过的能力。凭据由 connector 自己读取，不要放进前端。

## 开发

源码是拆分的，构建后得到单文件页面：

```bash
node build.mjs
```

- 改 `src/*` 后重新构建
- 改 `bridge/server.mjs` 后重启 Bridge
- 直接改 `index.html` 会在下一次构建时被覆盖
- 不要再引入框架或构建依赖；前端仍然是单文件、Canvas 2D、仅 Google Fonts

打开：

- 实时：`http://127.0.0.1:4174/`
- 仿真：`http://127.0.0.1:4174/?sim=1`

## 安全边界

- Bridge 是唯一持有各来源凭据的进程
- 密钥不进入 HTML、localStorage、浏览器请求或 git
- Hermes 数据库只读；不写源数据库
- Bridge 只绑定 loopback；动作只接受 loopback 来源
- 动作有幂等缓存和审计日志
- 不要把 `~/.agent-autoloop/config.json`、`.env`、`auth.json` 或任何密钥提交到仓库

## 当前限制 / 下一步

- Hermes 仍是只读；Hermes 审批和消息发送尚未接入
- Local CLIs 目前只检测和展示，不自动执行；`chat` 能力预留但未启用
- 统一审批目前主要是 autoloop；多来源审批一致性仍是目标
- 多楼栋数据已经进入快照和配置，但前端仍是单楼视图
- 后续开源方向：自动检测本机 Agent、按检测结果自动建楼、生成一份可用的 `config.json` / `mapping.json`
- 入职仪式、会议室、楼层增长、离职流程在 [docs/vision.md](docs/vision.md)

更完整的架构和契约见：

- [Live integration architecture](docs/integration.md)
- [Spatial vision](docs/vision.md)

## 常见问题

**页面显示“桥接服务离线”**  
检查 `http://127.0.0.1:4174/api/tower/health` 是否可访问，以及 Bridge 进程是否还在。

**autoloop 显示 offline / 401**  
检查 `~/.agent-autoloop/config.json` 的 `url` 和 owner key，或设置 `AUTOLOOP_URL` / `AUTOLOOP_OWNER_KEY`。

**Hermes 显示 offline**  
检查 `127.0.0.1:56914/api/status` 和对应 profile 的 `state.db` 是否存在。

**Node 报 `node:sqlite` 实验性警告**  
用 `node --no-warnings bridge/server.mjs` 启动。

**端口被占用**  
用 `TOWER_PORT=4180 node --no-warnings bridge/server.mjs` 换个端口。
