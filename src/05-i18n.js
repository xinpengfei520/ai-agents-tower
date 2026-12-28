/* ─────────────────────────────────────────────────────────────
   Language layer — Chinese (default) + English
   ───────────────────────────────────────────────────────────── */

const LANG_KEY = 'gbt-lang';

const FLOOR_ZH = {
  ops: '运维',
  research: '研究',
  content: '内容',
  studio: '工作室',
  code: '研发',
  hq: '总部',
};

const JOB_ZH = {
  'queue triage': '队列分诊',
  'incident fixer': '故障修复',
  'parcel intake': '包裹入库',
  'vendor follow-ups': '供应商跟进',
  'market digest': '市场简报',
  'competitor teardowns': '竞品拆解',
  'live map scans': '实时地图扫描',
  'long-read synthesis': '长文综述',
  'newsletter drafts': '简报草稿',
  'podcast edits': '播客剪辑',
  'social captions': '社交文案',
  'script polish': '脚本润色',
  'poster renders': '海报渲染',
  'motion drafts': '动效草稿',
  'mood boards': '情绪板',
  'color passes': '调色',
  'CI greenkeeper': 'CI 守护',
  'API migrations': 'API 迁移',
  'interface polish': '界面打磨',
  'test harness': '测试台',
  'lead desk': '总控台',
  'KPI sweep': 'KPI 巡检',
};

const ZH_UI = {
  // shell / chrome
  'Agent command center': '智能体指挥中心',
  'More products': '更多产品',
  'Search agents': '搜索智能体',
  'Ask': '提问',
  'Connected workspace': '已连接工作区',
  'Theme (T)': '主题 (T)',
  'Shortcuts (?)': '快捷键 (?)',
  'Open chat (C)': '打开聊天 (C)',
  'Close (Esc)': '关闭 (Esc)',
  'Send': '发送',
  'Switch language': '切换语言',
  'Switch to English': 'Switch to English',
  'Switch to Chinese': '切换为中文',
  'Keyboard shortcuts': '键盘快捷键',
  'Move around the tower without lifting your hands.': '不离开键盘，也能逛完整座大厦。',
  'Go to floor': '前往楼层',
  'Whole building': '整座大厦',
  'Floor down / up': '楼层下移 / 上移',
  'Cycle agents': '切换智能体',
  'Next waiting agent': '下一个待处理',
  'Next stuck agent': '下一个卡住',
  'Approve / Reply / Skip': '批准 / 回复 / 跳过',
  'Call the fixer': '呼叫修复',
  'Chat': '聊天',
  'Toggle theme': '切换主题',
  'Zoom': '缩放',
  'Back / close': '返回 / 关闭',
  'This sheet': '快捷键表',
  'Click a floor or robot to inspect it.': '点击楼层或机器人查看详情。',
  'Drag to pan · scroll to zoom · double-click to refit': '拖动平移 · 滚轮缩放 · 双击复位',
  'Tower': '大厦',
  'Floors': '楼层',
  'Queue': '队列',
  'Status': '状态',
  'Feed': '动态',
  'Waiting on me': '待我处理',
  'Task list': '任务列表',
  'Finished today': '今日完成',
  'Activity': '动态',
  'Command center': '指挥中心',
  'Whole tower': '整座大厦',
  'Agent roster': '智能体总览',
  'Filtered view': '状态筛选',
  'Clear filter': '清除筛选',
  'All resting': '全部休息中',
  'Locate': '定位',
  'No matching agents': '没有匹配的智能体',
  'Back to tower': '返回大厦',
  'Back to floor': '返回楼层',
  'All': '全部',
  'This floor': '本层',
  'Show this floor': '只看本层',
  'Pick a floor first': '请先选择楼层',
  'No activity yet.': '暂无动态。',
  'No activity yet this session.': '本次会话还没有动态。',
  'Read-only': '只读',
  'Live total': '实时合计',
  'No projection': '不做预测',
  'Nothing waiting on you.': '没有待处理事项。',
  'Read-only view — actions are not enabled yet.': '只读视图 — 暂未开放操作。',
  'Bridge offline': '桥接服务离线',
  'Cost not reported': '成本未上报',
  'Cancel run': '取消运行',
  'Resolve': '结案',
  'Answer sent': '已提交选择',
  'Card resolved': '卡片已结案',
  'Run cancelled': '已取消运行',
  'Rule updated': '规则已更新',
  'Action failed': '操作失败',
  'Already handled elsewhere': '已在别处处理',
  'Answer this card?': '确认提交这个选择？',
  'Reason for resolving?': '结案原因？',
  'Choice required': '请选择一个选项或输入回复。',
  'Recommended': '推荐',

  // statuses / counts
  'working': '工作中',
  'waiting': '待处理',
  'stuck': '卡住',
  'resting': '休息中',
  'today': '今日',
  'now': '刚刚',
  'agents': '个智能体',
  'agent': '个智能体',
  'on': '已开',
  'paused': '已暂停',
  'Filter working agents': '筛选工作中的智能体',
  'Filter waiting agents': '筛选待处理的智能体',
  'Filter stuck agents': '筛选卡住的智能体',
  'Filter resting agents': '筛选休息中的智能体',
  'Focus the biggest spenders': '聚焦花费最高的智能体',

  // waiting / routines / finished
  'Why stuck': '为什么卡住',
  'Fix:': '修复：',
  'Fix': '修复',
  'Fixing': '修复中',
  'Stuck': '卡住',
  'Waiting': '待处理',
  'Approve': '批准',
  'Reply': '回复',
  'Skip': '跳过',
  'Write a note…': '写一句备注…',
  'All clear. Every agent is moving.': '全部正常。每个智能体都在运转。',
  'Chat': '聊天',
  'en route': '正在赶来',
  'Runtime': '运行时长',
  'Cost': '成本',
  'Tokens': 'Token 数',
  'Task cost': '任务成本',
  'My input': '我的输入',
  'Current task': '当前任务',
  'Resting': '休息中',
  'Waiting on you': '等你决定',
  'Between tasks': '任务间隙',
  'Open chat': '打开聊天',
  'Floor view': '楼层视图',
  'No activity yet': '暂无动态',
  'Open floor chat': '打开楼层聊天',
  'run now': '立即运行',
  'Run now': '立即运行',
  'Every {n} min': '每 {n} 分钟',
  'every {n} min': '每 {n} 分钟',
  'daily {time}': '每天 {time}',
  'Friday {time}': '周五 {time}',
  'Fri {time}': '周五 {time}',

  // spend
  'Spend': '花费',
  'Usage overview': '使用概况',
  'incl. cache': '含缓存口径',
  'Today\'s tokens': '当日消耗',
  'Estimated cost': '预估费用',
  'API-equiv. price': '等效 API 价格',
  'Local OpenToken unavailable': '本地 OpenToken 未就绪',
  'Today · live': '今日 · 实时',
  'By 22:00': '22:00 预测',
  'over budget': '超预算',
  'on track': '正常',
  'of budget': '占预算',
  'left': '剩余',
  'projected over': '预计超支',
  'By floor': '按楼层',
  'By agent': '按智能体',
  'Burning now': '当前消耗',
  'Idle': '空闲',
  'every agent is resting': '所有智能体都在休息',
  'Top burner': '最高消耗',
  'today · live': '今日 · 实时',
  'model': '模型',
  'hr': '小时',
  'Projection': '预测',
  'Looks good': '看起来不错',
  'Agent': '智能体',
  'floors': '层',
  'live': '实时',

  // chat
  'Ask the tower': '问问大厦',
  'Live answers from the simulation': '来自实时模拟的回答',
  'Ask about agents, floors, or spend': '问智能体、楼层或花费',
  'Summary': '摘要',
  'Who is waiting?': '谁在等我？',
  'What failed?': '哪里出故障了？',
  'Spend today': '今日花费',
  'What are you doing?': '你在做什么？',
  'Recent activity': '最近动态',
  'Who else is on this floor?': '这层还有谁？',
  'Write a reply…': '写回复…',
  'Cancel reply': '取消回复',
  'All handled.': '全部已处理。',
  'you': '我',
  'tower': '大厦',
  'Handled': '已处理',
  'Handled elsewhere': '已在别处处理',
  'Fixed · back to work': '已修复 · 继续工作',
  'Recovered on retry': '重试后恢复',
  'Approved': '已批准',
  'Skipped': '已跳过',
  'Replied': '已回复',
  'Talking to': '正在和',
  'Chat with': '和',
  'This question is already closed.': '这个问题已经关闭了。',
  'Tower link is live.': '大厦已连线。',
  'It\'s back to work.': '它继续工作了。',
  'Your note': '你的备注',

  // canvas
  'ON AIR': '直播中',
  'LIVE': '实时',
  'ONLINE': '在线',

  // misc
  'Recently': '最近',
};

const ZH_CONTENT = {
  // jobs
  ...JOB_ZH,

  // tasks — ops
  'Inbox triage': '收件箱分诊',
  'Vendor reconciliation': '供应商对账',
  'Parcel intake audit': '包裹入库审计',
  'Runbook refresh': '运行手册更新',
  'On-call handoff': '值班交接',
  'Payments retry pass': '支付重试',
  'Access review': '权限复核',
  'Queue cleanup': '队列清理',
  // research
  'Morning market digest': '晨间市场简报',
  'Competitor teardown — Northwind': '竞品拆解 — Northwind',
  'Freshness crawl': '数据新鲜度扫描',
  'Eval notes — Kestrel Deep': '评测笔记 — Kestrel Deep',
  'Interview synthesis': '访谈综述',
  'Source dedupe': '信源去重',
  'Pricing landscape scan': '定价版图扫描',
  'Signal sweep — week 49': '信号扫描 — 第 49 周',
  // content
  'Newsletter #141': '简报 #141',
  'Newsletter #142': '简报 #142',
  'Newsletter #143': '简报 #143',
  'Podcast edit — Ep. 38': '播客剪辑 — 第 38 期',
  'Social captions batch': '社交文案批量',
  'Script polish — launch film': '脚本润色 — 发布片',
  'Guest prep kit': '嘉宾准备包',
  'Weekend reading roundup': '周末阅读精选',
  'Case study draft': '案例研究草稿',
  'Launch thread': '发布推文串',
  // studio
  'Key art pass': '主视觉',
  'Motion storyboard': '动效分镜',
  'Mood board refresh': '情绪板更新',
  'Render queue cleanup': '渲染队列清理',
  'Palette pass': '配色调整',
  'Thumbnail A/B set': '缩略图 A/B 组',
  'Hero animation pass': '主视觉动画',
  'Title card study': '片头研究',
  // code
  'API migration — v3': 'API 迁移 — v3',
  'CI greenkeeper': 'CI 守护',
  'Type safety sweep': '类型安全扫描',
  'Edge cache tuning': '边缘缓存调优',
  'Test harness v3': '测试台 v3',
  'Dependency audit': '依赖审计',
  'Latency budget review': '延迟预算复核',
  'Webhook retries': 'Webhook 重试',
  // hq
  'Daily plan': '每日计划',
  'KPI sweep': 'KPI 巡检',
  'Hiring loop': '招聘流程',
  'Budget check-in': '预算复盘',
  'Board memo draft': '董事会备忘草稿',
  'Weekly operating review': '周度经营复盘',

  // step labels
  'reading sources': '阅读资料',
  'scanning tickets': '扫描工单',
  'pulling metrics': '拉取指标',
  'checking inbox': '检查收件箱',
  'opening references': '打开参考',
  'crawling the changelog': '爬取更新日志',
  'patching handler': '修补处理器',
  'refactoring types': '重构类型',
  'writing tests': '编写测试',
  'fixing lint': '修复 lint',
  'tuning the query': '调优查询',
  'merging the branch': '合并分支',
  'drafting copy': '撰写文案',
  'tightening the intro': '精简开头',
  'writing captions': '编写字幕',
  'polishing the script': '润色脚本',
  'summarizing notes': '总结笔记',
  'composing a reply': '撰写回复',
  'rendering frames': '渲染帧',
  'compositing pass': '合成',
  'color grading': '调色',
  'exporting stills': '导出静帧',
  'baking lighting': '烘焙灯光',
  'upscaling v7': '放大 v7',
  'thinking through the plan': '思考方案',
  'comparing options': '比较选项',
  'checking numbers': '核对数字',
  'reviewing the draft': '审阅草稿',
  'mapping edge cases': '梳理边界',
  'weighing tradeoffs': '权衡取舍',
  'waiting on you': '等你决定',
  'needs a decision': '需要决策',
  'awaiting approval': '等待批准',

  // questions + outcomes + suggestions
  'Ship the newsletter to 12,400 subscribers?': '把简报发送给 12,400 位订阅者？',
  'going warm · 12.4k recipients': '开始发送 · 12.4k 收件人',
  'held for tomorrow': '保留到明天',
  'Send at 09:00': '09:00 发送',
  'Trim to 600 words': '精简到 600 字',
  'Wait for legal': '等法务确认',

  'Rerun the failed payments batch? 38 cards are queued.': '重跑失败的支付批次？38 张卡在队列中。',
  'rerun · 38 queued': '已重跑 · 38 张排队',
  'queued for midnight': '安排到午夜',
  'Only retry once': '只重试一次',
  'Skip the test cards': '跳过测试卡',
  'Tell finance first': '先通知财务',

  'Approve the $1,240 render-farm top-up?': '批准 $1,240 的渲染农场充值？',
  'topped up · 8 GPUs': '已充值 · 8 块 GPU',
  'kept on the free tier': '继续用免费额度',
  'Cap it at 4 GPUs': '限制在 4 块 GPU',
  'Use the spot pool': '使用抢占式实例',
  'Wait until Thursday': '等到周四',

  'Merge migration PR #482 into main?': '把迁移 PR #482 合入 main？',
  'merging · checks are green': '正在合并 · 检查已通过',
  'kept on the branch': '保留在分支',
  'Squash to one commit': '压缩为一个提交',
  'Ask Titan for review': '找 Titan 复核',
  'Hold until 17:00': '等到 17:00',

  'Publish the new pricing page?': '发布新的定价页？',
  'live in 2 minutes': '2 分钟后上线',
  'kept in draft': '保留为草稿',
  'Fix the EUR symbol first': '先修正欧元符号',
  'Preview on staging': '在预发环境预览',
  'Ask Iris to sign off': '让 Iris 签字确认',

  'Reply to Northwind with the two-week timeline?': '用两周时间表回复 Northwind？',
  'sent · thread updated': '已发送 · 会话已更新',
  'archived for now': '暂时归档',
  'Offer 10 days instead': '改为 10 天',
  'Loop in legal': '抄送法务',
  'Ask for their date': '问他们的日期',

  'Book the studio for Friday’s shoot?': '为周五拍摄预订工作室？',
  'booked 14:00–17:00': '已预订 14:00–17:00',
  'left the calendar open': '日历保持空闲',
  'Move it to 10:00': '改到 10:00',
  'Book the small room': '订小房间',
  'Confirm with Marlowe': '和 Marlowe 确认',

  'Share the market digest with the team?': '把市场简报分享给团队？',
  'posted to #research': '已发到 #research',
  'kept internal': '仅内部保留',
  'Add a TL;DR': '加一段摘要',
  'Cut the pricing section': '删掉定价部分',
  'Send it to Iris first': '先发给 Iris',

  'Swap the hero image to render v7?': '把主图换成渲染 v7？',
  'hero swapped · CDN warming': '主图已替换 · CDN 预热中',
  'kept v6 for now': '暂用 v6',
  'Use the tighter crop': '使用更紧的裁切',
  'Test on mobile first': '先在手机上测试',
  'Ask Studio for one more pass': '让工作室再出一版',

  'Pay vendor invoice #2291 for $860?': '支付供应商发票 #2291（$860）？',
  'paid · receipt filed': '已支付 · 收据已归档',
  'flagged for review': '标记待复核',
  'Split it across two months': '分两个月支付',
  'Ask for net-30': '争取 30 天账期',
  'Check the PO number': '核对采购单号',

  'Push the CI fix to production?': '把 CI 修复推到生产？',
  'deploying · 4 checks green': '正在部署 · 4 项检查通过',
  'parked in staging': '停在预发环境',
  'Deploy after 18:00': '18:00 后部署',
  'Add a feature flag': '加功能开关',
  'Run the smoke tests': '跑冒烟测试',

  'Send the podcast cut to the guest?': '把播客剪辑发给嘉宾？',
  'sent · link expires in 7 days': '已发送 · 链接 7 天后失效',
  'kept private': '暂不分享',
  'Trim the intro': '剪短开场',
  'Add chapter markers': '加章节标记',
  'Ask for notes by Friday': '周五前给反馈',

  'Top up the research API credits? $300.': '给研究 API 充值 $300？',
  'topped up · 30 days': '已充值 · 30 天',
  'running on cache': '使用缓存',
  'Use the smaller plan': '用小套餐',
  'Ask finance first': '先问财务',
  'Cap it at $150': '最多 $150',

  'Approve the weekend cover schedule?': '批准周末值班表？',
  'locked · 2 agents on': '已锁定 · 2 个智能体值班',
  'left unassigned': '暂不安排',
  'Add a third agent': '加第三个智能体',
  'Start at 08:00': '08:00 开始',
  'Give Rook the night shift': '让 Rook 上夜班',

  // stuck + fixes
  'Stripe API rate limit (429)': 'Stripe API 限流（429）',
  'Switch to the backup key': '切换到备用密钥',
  'Render node out of memory': '渲染节点内存不足',
  'Restart the render worker': '重启渲染进程',
  'Workspace token expired (401)': '工作区令牌过期（401）',
  'Refresh the OAuth token': '刷新 OAuth 令牌',
  'Build cache disk full': '构建缓存磁盘已满',
  'Prune the cache and retry': '清理缓存并重试',
  'Upstream schema changed (422)': '上游数据结构变更（422）',
  'Pin the schema version': '锁定数据结构版本',
  'Headless browser session dropped': '无头浏览器会话中断',
  'Reattach the session': '重新连接会话',
  'Registry timeout (504)': '包仓库超时（504）',
  'Retry through the mirror': '通过镜像重试',
  'Font license check failed': '字体许可校验失败',
  'Use the licensed fallback': '使用已授权字体',
  'Queue backlog over threshold': '队列积压超过阈值',
  'Raise worker concurrency': '提高工作进程并发',

  // Hermes session titles
  'Feishu session': '飞书会话',
  'WeChat session': '微信会话',
  'CLI session': 'CLI 会话',
  'One-shot session': '单次会话',
  'Hermes session': 'Hermes 会话',

  // outputs
  'Summary sent to #research · 6 sources cited': '摘要已发到 #research · 引用 6 个来源',
  'Draft saved · 812 words · ready for review': '草稿已保存 · 812 字 · 待审阅',
  'Render set exported · 4 stills · 2 sizes': '渲染合集已导出 · 4 张静帧 · 2 种尺寸',
  'PR opened · 12 files · checks queued': 'PR 已创建 · 12 个文件 · 检查排队中',
  'Thread scheduled · 5 posts · 09:10': '推文串已排期 · 5 条 · 09:10',
  'Digest published · 12.4k recipients': '简报已发布 · 12.4k 收件人',
  'Mood board refreshed · 18 references': '情绪板已更新 · 18 个参考',
  'Runbook updated · 3 new checks': '运行手册已更新 · 3 项新检查',
  'Invoice filed · receipt attached': '发票已归档 · 附收据',
  'Episode cut · 42:18 · chapters added': '单集已剪好 · 42:18 · 已加章节',

  // feed seed bodies
  'exported 4 stills · 2 sizes': '导出了 4 张静帧 · 2 种尺寸',
  'map scan complete · 18 sources': '地图扫描完成 · 18 个来源',
  'CI is green again · 38 checks': 'CI 恢复通过 · 38 项检查',
  'cleared 12 tickets from the queue': '清理了队列中的 12 个工单',
  'started Podcast edit — Ep. 38': '开始《播客剪辑 — 第 38 期》',
  'locked the daily plan · 6 floors': '锁定每日计划 · 6 层',
  'finished Competitor teardown — Northwind': '完成《竞品拆解 — Northwind》',
  'logged 23 parcels at the dock': '在码头记录 23 个包裹',
  'started color passes for key art': '开始主视觉调色',

  // seeds / finished input details
  'send at 09:00': '09:00 发送',
  'rerun · 38 queued': '重跑 · 38 张排队',
  'Use the tighter crop (seed)': '使用更紧的裁切',

  // routines
  'Ops queue sweep': '运维队列巡检',
  'Morning digest': '晨间简报',
  'Newsletter send': '简报发送',
  'Render queue drain': '渲染队列清理',
  'CI sweep': 'CI 巡检',
  'Friday retro': '周五复盘',
  'Morning market digest (routine)': '晨间市场简报',

  // misc
  'the agent': '该智能体',
  'just now': '刚刚',
};

// Map the English result strings that do not use the `Prefix · detail` shape.
Object.assign(ZH_UI, {
  'send at 09:00': '09:00 发送',
  'running on cache': '使用缓存',
  'Use the tighter crop': '使用更紧的裁切',
  'just now': '刚刚',
});

function isZh() { return S.lang === 'zh'; }
function lx(en, zh) { return isZh() ? zh : en; }
function t(en) { return isZh() ? (ZH_UI[en] || en) : en; }
function tr(en) {
  if (en == null) return en;
  if (!isZh()) return en;
  return ZH_CONTENT[en] || ZH_UI[en] || en;
}
function resultText(s) {
  if (!s) return s;
  if (!isZh()) return s;
  if (s.startsWith('Approved · ')) return '已批准 · ' + tr(s.slice(11));
  if (s.startsWith('Skipped · ')) return '已跳过 · ' + tr(s.slice(10));
  if (s.startsWith('Replied · “') && s.endsWith('”')) return '已回复 · “' + tr(s.slice(11, -1)) + '”';
  if (s.startsWith('Replied · ')) return '已回复 · ' + s.slice(10);
  const route = s.match(/^(.+) en route$/);
  if (route) return `${route[1]} 正在赶来`;
  return tr(s);
}
function floorName(i) {
  const f = S.floors[i];
  if (!f) return '';
  return isZh() ? (FLOOR_ZH[f.id] || f.name) : f.name;
}
function floorNameById(id) {
  const f = S.floors.find(x => x.id === id);
  if (!f) return id;
  return isZh() ? (FLOOR_ZH[f.id] || f.name) : f.name;
}
function statusName(state) {
  return isZh() ? ({ working: '工作中', waiting: '待处理', stuck: '卡住', resting: '休息中' }[state] || state) : state;
}
function jobName(a) {
  return isZh() ? (JOB_ZH[a.job] || a.job) : a.job;
}

function feedBody(item) {
  if (!item) return '';
  if (isZh() && item.zh) return item.zh;
  const m = item.meta;
  if (m) {
    switch (m.k) {
      case 'start': return lx(`started ${m.task}`, `开始《${tr(m.task)}》`);
      case 'done': return lx(`finished ${m.task} · ${fmtDuration(m.sec)}`, `完成《${tr(m.task)}》 · ${fmtDuration(m.sec)}`);
      case 'ask': return lx(`asks · ${m.q}`, `提问：${tr(m.q)}`);
      case 'result': return resultText(m.result);
      case 'stuck': return lx(`stuck · ${m.reason}`, `卡住 · ${tr(m.reason)}`);
      case 'repaired': return lx(`repaired by ${m.fixer || 'Ops'} · ${m.reason}`, `已由 ${m.fixer || '运维'} 修复 · ${tr(m.reason)}`);
      case 'recovered': return lx('recovered on retry', '重试后恢复');
      case 'dispatch': return lx(`fixer dispatched · ${m.fixer} en route`, `已派单 · ${m.fixer} 正在赶来`);
      case 'repairing': return lx(`repairing ${m.target}`, `正在修复 ${m.target}`);
      case 'trip': return lx(`heads up to ${floorName(m.floor)}`, `前往${floorName(m.floor)}`);
      case 'routine': return lx(`routine · ${m.name}`, `例行 · ${tr(m.name)}`);
      case 'newday': return lx('new day · towers online', '新的一天 · 大厦上线');
      default: break;
    }
  }
  const txt = item.text || '';
  const name = item.agentName || '';
  if (name && txt.startsWith(name + ' ')) return tr(txt.slice(name.length + 1));
  return tr(txt);
}

function applyStaticLang() {
  document.documentElement.lang = isZh() ? 'zh-CN' : 'en';
  document.title = isZh() ? 'AI Agents Tower · 智能体指挥中心' : 'AI Agents Tower · Live agent command center';
  document.querySelectorAll('[data-i18n]').forEach(el => {
    el.textContent = t(el.getAttribute('data-i18n'));
  });
  document.querySelectorAll('[data-i18n-ph]').forEach(el => {
    const s = t(el.getAttribute('data-i18n-ph'));
    el.placeholder = s;
    el.setAttribute('aria-label', s);
  });
  document.querySelectorAll('[data-i18n-title]').forEach(el => {
    const s = t(el.getAttribute('data-i18n-title'));
    el.title = s;
    el.setAttribute('aria-label', s);
  });
  const langBtn = document.getElementById('btn-lang');
  if (langBtn) {
    langBtn.textContent = isZh() ? 'EN' : '中';
    const label = isZh() ? 'Switch to English' : 'Switch to Chinese';
    langBtn.title = label;
    langBtn.setAttribute('aria-label', label);
  }
}

function switchLang() {
  S.lang = isZh() ? 'en' : 'zh';
  try { localStorage.setItem(LANG_KEY, S.lang); } catch (_) {}
  if (S.chat) S.chat.replyTo = null;
  const chatInput = document.getElementById('chat-text');
  if (chatInput) chatInput.value = '';
  applyStaticLang();
  if (typeof updateClock === 'function') updateClock();
  if (typeof renderUI === 'function') renderUI(true);
  if (S.chat) {
    if (S.chat.mode === 'agent' && S.chat.open) {
      const a = agentById(S.chat.agentId);
      S.chat.messages = [];
      if (a) {
        const ans = agentAnswer(a, true);
        S.chat.messages.push({ id: newId('m'), role: 'bot', html: ans.html, actions: ans.actions, at: Date.now(), agentIntro: true });
      }
    } else {
      resetAssistantThread();
    }
    if (S.chat.open) {
      updateChatChrome();
      renderChatFull();
    }
  }
  if (typeof toast === 'function') toast(isZh() ? '已切换为中文' : 'Switched to English');
}
