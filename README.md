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

- **实时数据**
  - agent-autoloop：Agent、run、card、规则、动态、花费
  - Hermes：profile、session、model、token、估算成本
- **实时刷新**：Bridge 轮询 + SSE，前端自动更新
- **autoloop 审批与授权**
  - 回答 / 结案卡片
  - 取消运行
  - 暂停 / 恢复 / 立即运行规则
- **动作反馈**
  - 点击即生效，不再弹出原生确认框
  - 自动定位到对应楼层和 Agent，放大特写
  - 机器人头顶显示动作气泡
  - 动作写入审计日志
- **仿真预览**
  - `?sim=1` 打开原来的内置模拟，不连接真实服务

Hermes 目前仍是 **只读**；它的审批和对话仍走自己的飞书/微信通道。Agent 聊天是基于实时快照的本地问答，不会向 Hermes 发送消息。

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

## 真实动作

Bridge 提供：

```http
POST /api/tower/actions/answer-card
POST /api/tower/actions/resolve-card
POST /api/tower/actions/cancel-run
POST /api/tower/actions/rule-action
GET  /api/tower/snapshot
GET  /api/tower/stream
GET  /api/tower/health
```

动作特性：

- 前端点击即生效，无原生确认弹框
- 自动定位到目标 Agent、放大、显示气泡
- 每个动作带 `idempotencyKey`，Bridge 做 5 分钟幂等缓存
- 动作元数据写入 `~/.grok-bot-tower/audit.jsonl`
  - 不记录密钥
  - 不记录卡片正文
- 只接受 loopback 来源
- 动作成功后立即刷新快照

多入口审批时，**源服务是最终真相**：

- 飞书先回答，塔里再点，autoloop 以第一次回答为准
- 塔里先回答，飞书卡片由 autoloop 自己更新
- 塔是最终一致的，不是审批状态的唯一真相源

## 目录结构

```text
.
├── bridge/
│   ├── server.mjs          # 本地 Bridge：读取、归一化、动作、审计
│   └── mapping.json        # 真实 Agent / profile → 楼层映射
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

### 楼层映射

编辑 `bridge/mapping.json`：

```json
{
  "autoloop": {
    "claude": "code",
    "qodercn": "content"
  },
  "hermes": {
    "default": "hq",
    "audio-transcribe": "studio"
  }
}
```

未映射的 Agent 会落到当前最空的兼容部门楼层；不需要改前端。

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

- Bridge 是唯一持有 autoloop owner key 的进程
- 密钥不进入 HTML、localStorage、浏览器请求或 git
- Hermes 数据库只读；不写源数据库
- Bridge 只绑定 loopback；动作只接受 loopback 来源
- 动作有幂等缓存和审计日志
- 不要把 `~/.agent-autoloop/config.json`、`.env`、`auth.json` 或任何密钥提交到仓库

## 当前限制 / 下一步

- Hermes 仍是只读；Hermes 审批和消息发送尚未接入
- 统一审批目前主要是 autoloop；多来源审批一致性仍是目标
- Bridge 还没有拆成正式的 connector 插件体系；新增来源需要新增适配逻辑
- 多楼栋、入职仪式、会议室、离职流程还在 [docs/vision.md](docs/vision.md) 的路线图中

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
