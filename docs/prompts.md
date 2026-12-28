# One-Click Recreation Prompts / 一键复刻提示词

Copy either prompt below into your favorite AI coding agent (Claude Code, Codex, Antigravity, Cursor, etc.) to generate a polished, interactive **AI Agents Tower** matching the current version of this repository—including external architectural floor callouts, priority-sorted agent roster, synchronized topbar status filters, instant search dropdown, usage overview card at the top right, bilingual Chinese/English UI, and optional local Bridge / static simulation auto-fallback.

复制下方任意一版提示词给你的 AI 编程助手（Claude Code、Codex、Antigravity、Cursor 等），即可一键生成与当前仓库最新版本一致的 **AI Agents Tower**（已结合后续迭代完成润色：包含外置建筑标高式楼层牌、右上使用概况置顶、智能体总览防重复排布、顶部状态筛选三端联动、搜索下拉直达、中英双语切换及可选本地 Bridge 实时/仿真自动切换）。

- [English Prompt](#english-prompt)
- [中文提示词](#中文提示词)

---

## English Prompt

```text
Full prompt for AI Agents Tower:

Build me a live command center for my AI agents: one self-contained HTML file (vanilla JS + Canvas 2D, no frameworks, only Google Fonts allowed; you may organize clean source files in src/ with a tiny zero-dependency Node build script that outputs a single standalone index.html), shown as an isometric glass office tower where every agent is a little robot doing its job. It must feel alive and polished, like a real commercial product, not a prototype. Support both English and Simplified Chinese UI (default Chinese, with an EN/中 toggle in the top bar).

MY AGENTS (edit this block; if left as is, invent a believable team of ~22 agents):
- Account handle shown in the top-right chip: Vance
- Departments, one per floor, bottom to top: Ops, Research, Content, Studio, Code, HQ
- Agents: name, floor, job, model. Example: "Atlas, Research, market digest, fast model"
- Daily budget (simulation mode): $80

THE CHARACTER
Every agent is the same cute robot: a rounded dark capsule head with a glossy highlight and two short white slanted strokes for eyes (like "//"), a small body and stubby legs, plus a per-agent accent color. Draw it procedurally on canvas, no images. Each robot has a colored status ring under its feet: green = working, amber = waiting on me, red = stuck (blinking, with a little smoke), grey = resting.

THE BUILDING
- True isometric projection with a painter's-order sort. One floor plate per department, stacked into a glass tower.
- Around the tower: a plaza, two roads with moving cars, trees and street lamps.
- A glass elevator runs on the side and actually carries robots between floors.
- External architectural floor callouts: place each floor plaque ("01 Ops" .. "06 HQ") cleanly OUTSIDE the left edge of the tower, connected to its floor slab by a thin horizontal leader line and subtle accent dot so labels NEVER overlap floor plates, LED strips, furniture, or robots. Do not print redundant floor numbers on the back wall near the elevator shaft.
- Each floor has its own look and signature furniture:
  - HQ: a lead desk, a live KPI wall screen (keep the cost/LIVE text cleanly inside the dark screen area, never colliding with roof elements), a round table.
  - Code: server racks and neon.
  - Studio: a render preview screen, a mood board, beanbags.
  - Content: a podcast booth with an ON AIR light, a kitchen.
  - Research: a library and a live map screen.
  - Ops: a monitor wall showing every agent, a repair bench, parcels.
  - Desks have monitors whose screens animate with what the agent is doing.
- Each floor slab has an LED strip: amber when someone on that floor waits on me, blinking red when someone is stuck. You can read the building's status from the outside.
- Camera:
  - Click a floor and the floors above it lift up and fade, the front glass fades, and the camera glides smoothly onto that floor.
  - Hovering a floor in building view lifts the floors above it a little so I can peek in.
  - Wheel or pinch to zoom, drag to pan, double-click to refit.
  - Use exponential smoothing for all camera moves.
  - Always fit the building (including its external left floor callouts) into the free space between the side panels, so panels never cover it at 1440px, 1920px, or 390px mobile widths.

THE SIMULATION (everything in the UI is computed from this, never hard-coded text)
- Every agent runs tasks made of steps such as browse, code, write, render, think, and ask. It walks to the right spot for each step, sits at its desk, and sometimes takes the elevator to visit another floor.
- "ask" steps put a question to me, with an approve outcome and a skip outcome. Allow at most 4 open questions.
- Risky steps can get an agent stuck with a concrete reason ("Stripe API rate limit (429)") and a named fix ("Switch to the backup key"). Allow at most 2 stuck agents; a stuck agent self-recovers after a few minutes.
- Fix: an Ops "fixer" robot rides the elevator to the stuck agent, repairs it with sparks for about 3s, and returns.
- Idle life: coffee, the sofa, watering plants, chatting in pairs, naps.
- Spend: tokens per second x model price per agent, accumulated all day.
- Routines run on real clock time ("every 4 min", "daily 09:00", "Fridays 16:00").

OPTIONAL LIVE BRIDGE MODE (auto-detected)
- Support connecting to an optional local Node 22+ Bridge server (/api/tower/snapshot, /api/tower/stream SSE, /api/tower/health, and capability-gated /api/tower/actions/*) with pluggable connectors (e.g. agent-autoloop, Hermes Agent, local OpenToken daily usage/cost).
- Auto-detect mode on boot: on static/remote hosts (like Vercel) with no Bridge, start immediately in simulation mode with zero flicker and silently probe /api/tower/health once; on localhost with a Bridge, connect live and support degraded mode if a source goes offline; support ?sim=1 and ?live=1 overrides.

PANELS (glassmorphic light/dark cards, zero left/right duplication)
- Top bar:
  - Brand mark, live clock, date, agent count, and live/demo indicator.
  - KPI status pills: working, waiting, stuck, resting, and $ today.
  - Clicking a status pill synchronizes across ALL views: the right panel immediately switches to a Filtered View listing matching agents (with a "Clear filter" button and Esc support), non-matching floors dim in the left panel, and non-matching robots dim on the canvas. Clicking a 0-count pill shows a gentle toast instead of dimming the tower. Clicking "$ today" highlights/scrolls to the Usage/Spend card in live mode (or filters top spenders in simulation mode).
  - Compact search icon that expands smoothly on focus/click and displays a crisp instant dropdown of matching agents; clicking a result or pressing Enter immediately zooms and focuses onto that robot.
  - Theme toggle, EN/中 language toggle, shortcuts (?) button, compact icon-only chat button, and account chip.
- Left column:
  - Floors navigator with accent rail, agent count, alert badges, and high-signal status lines (quiet floors calmly display "All resting" instead of noisy zeros; active/alert floors highlight non-zero states).
  - Waiting on me:
    - Stuck cards come first, with humanized local-time reasons, actionable fix hints, clickable card header + "Locate" button to zoom straight to the robot, and a Fix (or live Cancel run) button.
    - Questions get Approve / Reply (inline input with suggested replies) / Skip.
    - The robot reacts in the scene: a hop and a heart for approve, a shrug for skip, a speech bubble with my note for a reply.
  - Task list / Routines with live countdowns, on/off switches, and "run now".
  - Finished today: expands to show the output, runtime, cost, tokens, and my input.
- Right column (ordered for instant glanceability):
  1. Usage / Spend card (pinned at the very top, matching the glassmorphic surface of all other cards):
     - In live mode (when local token telemetry is connected): shows today's date + "incl. cache", two inset metric tiles for "Today's tokens" (formatted cleanly as 969.1万 / 9.69M Tokens) and "Estimated cost" (API-equivalent USD price), plus a footer showing "Last synced Xm ago".
     - In simulation mode: shows a budget bar with an end-of-day projection, a split by floor or by agent, and "burning now" with the top burner highlighted.
  2. Context card (Agent Roster — never duplicating the left floor list):
     - Whole-tower default view: shows a priority-sorted "Agent roster" (stuck -> waiting -> working -> resting) with each agent's status dot, name, floor tag, 1-line context subtitle, and status label; clicking any row zooms right onto that robot.
     - Filtered view (when a topbar status pill is active): shows only matching agents with a "Clear filter" button.
     - Floor view: shows the floor's team.
     - Agent view: shows the agent card with task, steps done / now / next, runtime, task cost, tokens, recent activity, and Open chat.
  3. Activity feed with an All / This floor switch, humanized status wording, and clickable rows that jump straight to the corresponding agent.

CHAT
- Main assistant: chat button opens a floating drawer with quick chips (Summary, Who is waiting?, What failed?, Spend today) and accepts free text ("what is Atlas doing?", "spend on Studio").
- Answers are built from live/simulated state and carry inline action buttons (Approve / Skip / Fix).
- Pressing an action turns that row green with what happened ("✓ Approved · going warm"), smoothly folds it away, and updates counts. Rows answered elsewhere fold away too. When nothing is left: "All handled."
- Per-agent chat: talking to one agent lets me inspect its status, answer its question, or trigger a fix.

EXTRAS
- Keyboard shortcuts:
  - 1–6: Go to a floor | 0: Whole building | [ / ]: Floor down / up
  - ← / →: Cycle agents | W: Next waiting agent | S: Next stuck agent
  - A / R / X: Approve / Reply / Skip | F: Fix | /: Search | C: Chat | T: Theme | + / −: Zoom | Esc: Clear filter / Back | ?: Shortcuts sheet
- Light and dark themes: dark mode turns the scene to night (deep blue palette, warm desk lamps and glowing screens, subtle lighting without yellow haze).
- Mobile phone layout (390px): full-screen tower with external floor callouts kept inside the viewport, plus bottom tabs that open panels as glass sheets.

QUALITY BAR
- 60 fps, with frame time under about 4 ms.
- Panels update a DOM node only when its markup changes (HTML cache + pointer-held guard + focus restoration), never stealing a click or focus mid-interaction.
- Clean console with zero uncaught errors.
- Every number on screen must agree with the scene and with the chat.
- Natural motion everywhere: eased walking, blinking eyes, small idle fidgets.
- When done, build and serve the app on a free local port, open it in Playwright, and verify end to end: topbar filters, search dropdown, external floor callouts (zero overlap), approve/skip/reply/fix flows, chat chips, 1440px / 390px widths, light/dark themes, and ZH/EN toggle. Fix whatever you find, then give me the URL.
```

---

## 中文提示词

```text
AI Agents Tower 完整提示词：

为我搭建一套 AI 智能体实时指挥中心（AI Agents Tower）：最终产物为单个独立可运行的 HTML 文件（原生 JS + Canvas 2D，不引入任何前端框架，仅允许使用 Google Fonts；源码可以拆分在 src/ 并用极简零依赖 Node 构建脚本打包输出单文件 index.html），画面呈现为等轴测玻璃办公大厦，每个智能体都是一台各司其职的小型机器人。成品质感要鲜活、克制、精致，对标正式商用产品而非粗糙原型。支持中英文双语切换（默认中文，顶栏提供 EN/中 切换按钮）。

我的智能体配置（可按需修改；若保留默认内容，自动生成约 22 个合理的智能体团队）：
- 右上角账号标签：Vance
- 部门与楼层（自下而上每层一个部门）：运维（Ops）、研究（Research）、内容（Content）、工作室（Studio）、研发（Code）、总部（HQ）
- 智能体字段：名称、所属楼层、职责、模型档位。示例：“Atlas，研究部，晨间市场简报，轻量高速模型”
- 仿真模式每日预算：$80

角色设定
所有智能体采用同款可爱机器人造型：圆润深色胶囊头部（带高光）+ 两道倾斜白色短划线眼睛（类似 "//"）+ 小巧躯干与短腿 + 专属点缀色。全部通过 Canvas 程序化绘制，不使用外部图片。机器人脚下有一圈彩色状态环：绿色 = 工作中，琥珀色 = 待处理，红色 = 卡住（闪烁 + 少量烟雾），灰色 = 休息中。

建筑与视觉设定
- 标准等轴测投影 + 画家算法排序渲染，每个部门对应一层玻璃楼板，垂直堆叠为大厦。
- 周边环境：广场、两条有行驶车辆的道路、树木与路灯。
- 侧边玻璃电梯可真实搭载机器人往返各楼层。
- 外置建筑标高式楼层牌：左侧「01 运维」～「06 总部」楼层标牌必须画在大厦轮廓左侧外部，用细水平引线和微小锚点连到对应楼板边缘，绝不能压在地板、LED 灯带、家具或机器人身上；不要在靠近电梯井的背墙上重复绘制冗余楼层编号。
- 每层专属陈设与风格：
  - 总部：主管办公桌、实时 KPI 大屏（屏幕内的费用和“实时”字样严格留在暗色屏幕框内，不与屋顶天线重叠）、圆桌会议桌
  - 研发：服务器机柜与霓虹灯带
  - 工作室：渲染预览屏、情绪板、豆袋沙发
  - 内容：带“直播中（ON AIR）”指示灯的播客间、茶水间
  - 研究：藏书区与实时地图扫描屏
  - 运维：全员监控墙、维修台、包裹堆
  - 办公桌显示器画面随智能体当前步骤动态变化
- 每层楼板边缘带 LED 状态灯带：本层有人待处理时亮琥珀色，有人卡住时红灯闪烁，从建筑外部一眼即可感知全局状态。
- 相机交互：
  - 点击楼层：上方楼层上浮渐隐、前方玻璃淡出、镜头平滑聚焦到该层
  - 整栋总览时悬停楼层：上层轻微抬起便于向内预览
  - 支持滚轮/双指缩放、拖拽平移、双击复位，全部镜头移动采用指数平滑
  - 建筑（包含左侧外置楼层牌）始终自适应两侧面板之间的可视区域，在 1440px、1920px 桌面端和 390px 移动端均不被遮挡或裁切。

模拟引擎（页面所有数值均由引擎实时计算，禁止硬编码假文案）
- 每个智能体执行由多个步骤组成的任务（浏览、编码、撰写、渲染、思考、提问），会走到对应工位、落座，偶尔乘电梯去其他楼层。
- “提问”步骤发起人工确认（批准 / 回复 / 跳过），最多同时存在 4 条待确认问题。
- 高风险步骤可能触发卡住，附带明确原因（如“Stripe API 限流（429）”）与修复方案（如“切换到备用密钥”），最多同时 2 个卡住；数分钟后会尝试自动恢复。
- 维修流程：运维部维修机器人乘电梯前往故障智能体处，火花特效维修约 3 秒后返回。
- 空闲行为：喝咖啡、坐沙发、浇花、两两闲聊、小憩。
- 费用统计：单智能体每秒 Token × 模型单价全天累计；定时任务按真实系统时钟运行（每 4 分钟、每日 09:00、每周五 16:00）。

可选本地 Bridge 实时模式与自动回退
- 支持通过本地 Node 22+ Bridge（/api/tower/snapshot、/api/tower/stream SSE、/api/tower/health 与按能力门控的 /api/tower/actions/*）对接真实服务（如 agent-autoloop、Hermes Agent 只读观测、本机 OpenToken 当日消耗与等效 API 费用统计）。
- 启动时自动探测模式：部署到 Vercel 等无 Bridge 的纯静态线上域名时，零闪烁直接进入仿真模式，并在后台静默探测一次 /api/tower/health；在本地运行 Bridge 时自动展示真实智能体与用量，数据源离线时进入降级保护模式；同时支持 ?sim=1 与 ?live=1 手动指定。

面板与交互（统一玻璃态日/夜间视觉，消除左右面板重复）
- 顶部栏：
  - 品牌图标、实时时钟、日期、智能体总数与实时/演示标记。
  - 状态 KPI 胶囊：工作中、待处理、卡住、休息中、$ 今日。
  - 点击状态胶囊实现三端强联动：右侧卡片立刻切为「状态筛选」智能体清单（附“清除筛选”按钮与 Esc 退出），左侧楼层弱化无关楼层，中间大厦仅高亮匹配机器人；点击数量为 0 的胶囊给出轻提示而不把整栋楼变灰；实时模式下点击「$ 今日」平滑滚动并脉冲高亮右侧「使用概况」卡片（仿真模式下聚焦高消耗者）。
  - 搜索图标点击展开为输入框，并弹出高对比度实时下拉候选列表，支持点击或回车直接放大聚焦对应机器人。
  - 主题切换、EN/中 语言切换、快捷键（?）、紧凑图标式聊天入口与账号标签。
- 左侧栏：
  - 楼层导航：展示色条、人数与告警徽标；全部空闲的楼层安静显示“全部休息中”，有运行或异常的楼层只突出非零状态，不刷屏显示一堆 0。
  - 待我处理：
    - 故障卡片置顶，将 UTC 时间戳与英文原因自动本地化为易懂文案，支持点击卡片头或「定位」按钮直接放大聚焦到对应机器人，并提供修复/取消运行按钮。
    - 提问卡片提供批准 / 回复（内联输入框 + 快捷回复）/ 跳过。
    - 场景内机器人即时反馈动画：批准→蹦跳 + 爱心；跳过→耸肩；回复→头顶弹出气泡显示留言。
  - 任务列表（定时任务）：实时倒计时、启停开关、立即运行按钮。
  - 今日完成：可点击展开输出摘要、运行时长、费用、Token 与我的输入。
- 右侧栏（按扫读优先级自上而下排布）：
  1. 使用概况 / 费用卡片（置顶，与其余面板保持一致的玻璃态底色与描边）：
     - 实时模式（接入本机 Token 统计时）：展示日期与「含缓存口径」，内置两格核心指标——「当日消耗」（中文按 万/亿 格式化，英文按 k/M/B）与「预估费用」（等效 API 价格），底部状态条实时显示「最近同步 X 分钟前」。
     - 仿真模式：预算进度条 + 22:00 预测、按楼层/按智能体拆分条、当前燃耗速率与最高消耗者。
  2. 上下文卡片（智能体总览——绝不再与左侧重复画一遍 6 个楼层网格）：
     - 默认整塔视图：直接展示按关注优先级排序（卡住 → 待处理 → 工作中 → 休息中）的全部智能体清单，每行带状态点、名字、楼层徽标、一句话动态摘要与状态标签，点击即可放大定位。
     - 筛选视图（顶栏筛选激活时）：只列匹配智能体，右上提供「清除筛选」。
     - 楼层视图：本层全部智能体。
     - 智能体详情卡：当前任务、已完成/进行中/待执行步骤、运行时长、任务费用、Token、近期动态与打开聊天。
  3. 动态日志：支持切换【全部】/【本层】，自动清洗原始技术状态词，点击任意关联智能体的动态可直接定位到对应机器人。

对话模块
- 主助手：点击顶栏聊天图标唤起浮层，提供快捷标签（摘要、谁在等我？、哪里出故障了？、今日花费）并支持自由提问（如“Atlas 在做什么？”“工作室花了多少？”）。
- 回答基于实时/仿真状态动态生成，并附带内联操作按钮（批准 / 跳过 / 修复）；点击后该行变绿展示结果并平滑收起，在别处处理的条目也会同步收起，全部清空后提示“全部已处理。”。
- 单智能体对话：单独与某个机器人对话，查看状态、回复提问或触发修复。

附加功能
- 键盘快捷键：1–6 直达楼层 | 0 整座大厦 | [ / ] 上下切层 | ← / → 切换智能体 | W 下一个待处理 | S 下一个卡住 | A / R / X 批准/回复/跳过 | F 修复 | / 搜索 | C 聊天 | T 切换主题 | + / − 缩放 | Esc 清除筛选或返回 | ? 快捷键表。
- 日间 / 夜间双主题：夜间模式切为深蓝夜景，室内由柔和暖光台灯与发光屏幕照亮，克制通透不泛黄雾。
- 移动端布局（390px）：大厦全屏自适应（外置楼层牌不越界），底部导航栏拉起玻璃态抽屉面板。

质量标准
- 稳定 60fps，单帧渲染耗时约 4ms 以内。
- 面板采用 HTML 缓存 + 指针按下保护 + 焦点恢复机制，仅在内容变化时更新 DOM，绝不在交互中途抢占点击或输入焦点。
- 控制台无报错；屏幕、面板与聊天中的数值完全一致。
- 全场景自然动效：缓动行走、眨眼、细微空闲动作。
- 完成后构建并在本地空闲端口启动，用 Playwright 全链路自测：顶栏状态筛选联动、搜索下拉定位、外置楼层牌零重叠、批准/跳过/回复/修复流程、聊天快捷标签、1440px 与 390px 宽度、日/夜间主题及中英文切换；修复发现的所有问题后再给出访问地址。
```
