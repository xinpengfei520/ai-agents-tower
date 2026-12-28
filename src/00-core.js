/* ─────────────────────────────────────────────────────────────
   AI Agents Tower
   A live simulation of an always-on agent team.
   ───────────────────────────────────────────────────────────── */
'use strict';

/* ─── workspace ───────────────────────────────────────────────
   Account handle shown in the top-right chip.
   Departments, one per floor, bottom to top.
   Agents: name, floor, job, model (fast · pro · deep)
   ───────────────────────────────────────────────────────────── */
const CONFIG = {
  handle: 'Vance',
  budget: 80,
  departments: [
    { id: 'ops',      name: 'Ops',      accent: '#d99a3e', note: 'queue · fixes · parcels' },
    { id: 'research', name: 'Research', accent: '#3fa9cf', note: 'digests · scans · sources' },
    { id: 'content',  name: 'Content',  accent: '#dd6894', note: 'newsletter · podcast · social' },
    { id: 'studio',   name: 'Studio',   accent: '#9177e0', note: 'renders · motion · mood' },
    { id: 'code',     name: 'Code',     accent: '#37b98c', note: 'shipping · tests · migrations' },
    { id: 'hq',       name: 'HQ',       accent: '#e96b52', note: 'plan · budget · signal' },
  ],
  agents: [
    { name: 'Sable',   floor: 'ops',      job: 'queue triage',       model: 'pro',  accent: '#e2a33f' },
    { name: 'Rook',    floor: 'ops',      job: 'incident fixer',     model: 'pro',  accent: '#d98a45', fixer: true },
    { name: 'Mica',    floor: 'ops',      job: 'parcel intake',      model: 'fast', accent: '#c9b46a' },
    { name: 'Briar',   floor: 'ops',      job: 'vendor follow-ups',  model: 'fast', accent: '#b98f5c' },

    { name: 'Atlas',   floor: 'research', job: 'market digest',      model: 'fast', accent: '#48b4d6' },
    { name: 'Juno',    floor: 'research', job: 'competitor teardowns', model: 'pro', accent: '#3f93c9' },
    { name: 'Wren',    floor: 'research', job: 'live map scans',     model: 'fast', accent: '#5cc7bf' },
    { name: 'Ovid',    floor: 'research', job: 'long-read synthesis', model: 'deep', accent: '#7d9edd' },

    { name: 'Sage',    floor: 'content',  job: 'newsletter drafts',  model: 'pro',  accent: '#e06a97' },
    { name: 'Pip',     floor: 'content',  job: 'podcast edits',      model: 'fast', accent: '#ef8fb2' },
    { name: 'Cosmo',   floor: 'content',  job: 'social captions',    model: 'fast', accent: '#d65b80' },
    { name: 'Nettle',  floor: 'content',  job: 'script polish',      model: 'deep', accent: '#c273a7' },

    { name: 'Vesper',  floor: 'studio',   job: 'poster renders',     model: 'pro',  accent: '#9b7fe6' },
    { name: 'Indigo',  floor: 'studio',   job: 'motion drafts',      model: 'fast', accent: '#8b91e9' },
    { name: 'Marlowe', floor: 'studio',   job: 'mood boards',        model: 'pro',  accent: '#b283dd' },
    { name: 'Fig',     floor: 'studio',   job: 'color passes',       model: 'fast', accent: '#a377d8' },

    { name: 'Ada',     floor: 'code',     job: 'CI greenkeeper',     model: 'pro',  accent: '#3fbf94' },
    { name: 'Titan',   floor: 'code',     job: 'API migrations',     model: 'deep', accent: '#31a284' },
    { name: 'Lumen',   floor: 'code',     job: 'interface polish',   model: 'fast', accent: '#57cfa9' },
    { name: 'Onyx',    floor: 'code',     job: 'test harness',       model: 'pro',  accent: '#47a38b' },

    { name: 'Iris',    floor: 'hq',       job: 'lead desk',          model: 'deep', accent: '#ef7a63' },
    { name: 'Quill',   floor: 'hq',       job: 'KPI sweep',          model: 'pro',  accent: '#e69a74' },
  ],
};

const MODELS = {
  fast: { key: 'fast', name: 'Kestrel Flash', short: 'Flash', price: 0.50, rate: 38 },
  pro:  { key: 'pro',  name: 'Kestrel Core',  short: 'Core',  price: 2.20, rate: 46 },
  deep: { key: 'deep', name: 'Kestrel Deep',  short: 'Deep',  price: 6.50, rate: 30 },
};

const STATUS = {
  working: { label: 'working', color: '#2fae83', ring: '#38c795' },
  waiting: { label: 'waiting', color: '#e79a26', ring: '#f0a63a' },
  stuck:   { label: 'stuck',   color: '#e05252', ring: '#ef6262' },
  resting: { label: 'resting', color: '#8b97a8', ring: '#9aa7b8' },
};

/* ─── tiny utilities ────────────────────────────────────────── */
const $  = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (cur, tgt, speed, dt) => cur + (tgt - cur) * (1 - Math.exp(-speed * dt));
const rand = (a, b) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
const pick = arr => arr[(Math.random() * arr.length) | 0];
const chance = p => Math.random() < p;
const clamp01 = v => clamp(v, 0, 1);
const easeOutCubic = t => 1 - Math.pow(1 - t, 3);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad2 = n => String(n).padStart(2, '0');
const UID = (() => { let n = 0; return p => `${p}${++n}`; })();

const fmtMoney = v => (v < 100 ? '$' + v.toFixed(2) : '$' + v.toFixed(0));
const fmtMoneyShort = v => '$' + v.toFixed(2);
const fmtCost = v => (v > 0 && v < 0.01) ? '$' + v.toFixed(3) : '$' + v.toFixed(2);
const fmtNum = n => n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'k' : String(Math.round(n));
const fmtTokens = n => n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'k' : String(Math.round(n));
const fmtTokenRank = n => {
  const v = Number(n) || 0;
  if (S.lang === 'zh') {
    if (v >= 1e8) return (v / 1e8).toFixed(2) + '亿';
    if (v >= 1e4) return (v / 1e4).toFixed(1) + '万';
    return Math.round(v).toLocaleString('en-US');
  }
  if (v >= 1e9) return (v / 1e9).toFixed(2) + 'B';
  if (v >= 1e6) return (v / 1e6).toFixed(2) + 'M';
  if (v >= 1e3) return (v / 1e3).toFixed(1) + 'k';
  return String(Math.round(v));
};
const fmtClock = d => `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
const ZH_WEEK = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
const fmtDate = d => {
  if (S.lang === 'zh') return `${d.getMonth() + 1}月${d.getDate()}日 ${ZH_WEEK[d.getDay()]}`;
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
};
const fmtTimeShort = ts => {
  const d = new Date(ts);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
};
const fmtDuration = s => {
  s = Math.max(0, Math.round(s));
  if (S.lang === 'zh') {
    if (s < 60) return `${s}秒`;
    const m = Math.floor(s / 60), sec = s % 60;
    if (m < 60) return `${m}分${pad2(sec)}秒`;
    return `${Math.floor(m / 60)}时${pad2(m % 60)}分`;
  }
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60), sec = s % 60;
  if (m < 60) return `${m}m ${pad2(sec)}s`;
  const h = Math.floor(m / 60);
  return `${h}h ${pad2(m % 60)}m`;
};
const fmtAgo = (ts, now) => {
  const s = Math.max(0, (now - ts) / 1000);
  if (S.lang === 'zh') {
    if (s < 20) return '刚刚';
    if (s < 60) return `${Math.round(s)} 秒前`;
    if (s < 3600) return `${Math.floor(s / 60)} 分钟前`;
    return `${Math.floor(s / 3600)} 小时 ${pad2(Math.floor(s % 3600 / 60))} 分前`;
  }
  if (s < 20) return 'now';
  if (s < 60) return `${Math.round(s)}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  return `${Math.floor(s / 3600)}h ${pad2(Math.floor(s % 3600 / 60))}m ago`;
};
const fmtCountdown = ms => {
  ms = Math.max(0, ms);
  const s = Math.ceil(ms / 1000);
  if (s < 3600) return `${pad2(Math.floor(s / 60))}:${pad2(s % 60)}`;
  const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60);
  return S.lang === 'zh' ? `${h}时${pad2(m)}分` : `${h}h ${pad2(m)}m`;
};

const dayStartOf = d => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x.getTime();
};

/* ─── content pools ─────────────────────────────────────────── */
const TASKS = {
  ops: ['Inbox triage', 'Vendor reconciliation', 'Parcel intake audit', 'Runbook refresh', 'On-call handoff', 'Payments retry pass', 'Access review', 'Queue cleanup'],
  research: ['Morning market digest', 'Competitor teardown — Northwind', 'Freshness crawl', 'Eval notes — Kestrel Deep', 'Interview synthesis', 'Source dedupe', 'Pricing landscape scan', 'Signal sweep — week 49'],
  content: ['Newsletter #142', 'Podcast edit — Ep. 38', 'Social captions batch', 'Script polish — launch film', 'Guest prep kit', 'Weekend reading roundup', 'Case study draft', 'Launch thread'],
  studio: ['Key art pass', 'Motion storyboard', 'Mood board refresh', 'Render queue cleanup', 'Palette pass', 'Thumbnail A/B set', 'Hero animation pass', 'Title card study'],
  code: ['API migration — v3', 'CI greenkeeper', 'Type safety sweep', 'Edge cache tuning', 'Test harness v3', 'Dependency audit', 'Latency budget review', 'Webhook retries'],
  hq: ['Daily plan', 'KPI sweep', 'Hiring loop', 'Budget check-in', 'Board memo draft', 'Weekly operating review'],
};

const STEP_LABELS = {
  browse: ['reading sources', 'scanning tickets', 'pulling metrics', 'checking inbox', 'opening references', 'crawling the changelog'],
  code:   ['patching handler', 'refactoring types', 'writing tests', 'fixing lint', 'tuning the query', 'merging the branch'],
  write:  ['drafting copy', 'tightening the intro', 'writing captions', 'polishing the script', 'summarizing notes', 'composing a reply'],
  render: ['rendering frames', 'compositing pass', 'color grading', 'exporting stills', 'baking lighting', 'upscaling v7'],
  think:  ['thinking through the plan', 'comparing options', 'checking numbers', 'reviewing the draft', 'mapping edge cases', 'weighing tradeoffs'],
  ask:    ['waiting on you', 'needs a decision', 'awaiting approval'],
};

const STEP_STYLE = {
  browse: { dur: [5, 9] },
  code:   { dur: [6, 11] },
  write:  { dur: [6, 10] },
  render: { dur: [7, 11] },
  think:  { dur: [5, 8] },
  ask:    { dur: [0, 0] },
};

const STEP_WEIGHTS = {
  ops:      { browse: 30, write: 20, think: 18, code: 14, ask: 18 },
  research: { browse: 38, think: 25, write: 16, code: 4,  ask: 17 },
  content:  { write: 34, browse: 14, think: 20, render: 6, ask: 26 },
  studio:   { render: 34, browse: 10, write: 15, think: 15, ask: 26 },
  code:     { code: 40, browse: 14, think: 20, render: 5, ask: 21 },
  hq:       { think: 34, browse: 18, write: 22, ask: 26 },
};

const QUESTIONS = [
  { text: 'Ship the newsletter to 12,400 subscribers?', approve: 'going warm · 12.4k recipients', skip: 'held for tomorrow', replies: ['Send at 09:00', 'Trim to 600 words', 'Wait for legal'] },
  { text: 'Rerun the failed payments batch? 38 cards are queued.', approve: 'rerun · 38 queued', skip: 'queued for midnight', replies: ['Only retry once', 'Skip the test cards', 'Tell finance first'] },
  { text: 'Approve the $1,240 render-farm top-up?', approve: 'topped up · 8 GPUs', skip: 'kept on the free tier', replies: ['Cap it at 4 GPUs', 'Use the spot pool', 'Wait until Thursday'] },
  { text: 'Merge migration PR #482 into main?', approve: 'merging · checks are green', skip: 'kept on the branch', replies: ['Squash to one commit', 'Ask Titan for review', 'Hold until 17:00'] },
  { text: 'Publish the new pricing page?', approve: 'live in 2 minutes', skip: 'kept in draft', replies: ['Fix the EUR symbol first', 'Preview on staging', 'Ask Iris to sign off'] },
  { text: 'Reply to Northwind with the two-week timeline?', approve: 'sent · thread updated', skip: 'archived for now', replies: ['Offer 10 days instead', 'Loop in legal', 'Ask for their date'] },
  { text: 'Book the studio for Friday’s shoot?', approve: 'booked 14:00–17:00', skip: 'left the calendar open', replies: ['Move it to 10:00', 'Book the small room', 'Confirm with Marlowe'] },
  { text: 'Share the market digest with the team?', approve: 'posted to #research', skip: 'kept internal', replies: ['Add a TL;DR', 'Cut the pricing section', 'Send it to Iris first'] },
  { text: 'Swap the hero image to render v7?', approve: 'hero swapped · CDN warming', skip: 'kept v6 for now', replies: ['Use the tighter crop', 'Test on mobile first', 'Ask Studio for one more pass'] },
  { text: 'Pay vendor invoice #2291 for $860?', approve: 'paid · receipt filed', skip: 'flagged for review', replies: ['Split it across two months', 'Ask for net-30', 'Check the PO number'] },
  { text: 'Push the CI fix to production?', approve: 'deploying · 4 checks green', skip: 'parked in staging', replies: ['Deploy after 18:00', 'Add a feature flag', 'Run the smoke tests'] },
  { text: 'Send the podcast cut to the guest?', approve: 'sent · link expires in 7 days', skip: 'kept private', replies: ['Trim the intro', 'Add chapter markers', 'Ask for notes by Friday'] },
  { text: 'Top up the research API credits? $300.', approve: 'topped up · 30 days', skip: 'running on cache', replies: ['Use the smaller plan', 'Ask finance first', 'Cap it at $150'] },
  { text: 'Approve the weekend cover schedule?', approve: 'locked · 2 agents on', skip: 'left unassigned', replies: ['Add a third agent', 'Start at 08:00', 'Give Rook the night shift'] },
];

const STUCK = [
  { reason: 'Stripe API rate limit (429)', fix: 'Switch to the backup key' },
  { reason: 'Render node out of memory', fix: 'Restart the render worker' },
  { reason: 'Workspace token expired (401)', fix: 'Refresh the OAuth token' },
  { reason: 'Build cache disk full', fix: 'Prune the cache and retry' },
  { reason: 'Upstream schema changed (422)', fix: 'Pin the schema version' },
  { reason: 'Headless browser session dropped', fix: 'Reattach the session' },
  { reason: 'Registry timeout (504)', fix: 'Retry through the mirror' },
  { reason: 'Font license check failed', fix: 'Use the licensed fallback' },
  { reason: 'Queue backlog over threshold', fix: 'Raise worker concurrency' },
];

const OUTPUTS = [
  'Summary sent to #research · 6 sources cited',
  'Draft saved · 812 words · ready for review',
  'Render set exported · 4 stills · 2 sizes',
  'PR opened · 12 files · checks queued',
  'Thread scheduled · 5 posts · 09:10',
  'Digest published · 12.4k recipients',
  'Mood board refreshed · 18 references',
  'Runbook updated · 3 new checks',
  'Invoice filed · receipt attached',
  'Episode cut · 42:18 · chapters added',
];

/* ─── world constants ───────────────────────────────────────── */
const ISO_C = Math.cos(Math.PI / 6);
const ISO_S = Math.sin(Math.PI / 6);
const PLATE_W = 150;
const PLATE_D = 66;
const PITCH = 88;
const SLAB = 5;
const WALL_H = 30;
const CUT = 5;

/* ─── state ─────────────────────────────────────────────────── */
const S = {
  now: Date.now(),
  dayStart: dayStartOf(Date.now()),
  agents: [],
  floors: [],
  routines: [],
  finished: [],
  feed: [],
  fx: [],
  nextId: 1,
  view: { floor: null, agentId: null },
  hover: { floor: null, agentId: null },
  filter: null,
  search: '',
  replyOpen: null,
  spendSplit: 'floor',
  feedScope: 'all',
  expandedFinished: null,
  chat: { open: false, mode: 'assistant', agentId: null, messages: [], actions: {}, unread: 0 },
  camera: {
    zoom: 1, x: 0, y: 0,
    target: { zoom: 1, x: 0, y: 0 },
    fit: { zoom: 1, x: 0, y: 0 },
    initialized: false,
    panning: false,
    agentFocus: null,
    agentFocusFactor: 4,
  },
  theme: 'light',
  lang: 'zh',
  layout: { left: 0, right: 0, top: 0, bottom: 0, mobile: false, rect: { x: 0, y: 0, w: 1, h: 1 } },
  lift: {},
  fade: {},
  glass: {},
  hrPulse: 0,
  qCap: 4,
  stuckCap: 2,
  perf: { ms: 0, fps: 60 },
  started: false,
  live: false,
  liveReady: false,
  liveError: null,
  liveDegraded: false,
  liveUpdatedAt: 0,
  liveSources: [],
  liveSpend: null,
  liveSnapshot: null,
  liveBuildings: [],
  liveBubble: null,
  liveES: null,
  liveTimer: null,
};

S.nextId = 1;
const newId = p => `${p}-${S.nextId++}`;

/* hooks filled in by the UI layer */
const BUS = {
  dirty: () => {},
  toast: () => {},
  resolveAction: () => {},
  chatSync: () => {},
  focusFloor: () => {},
};
