#!/usr/bin/env node
/*
 * Tower Bridge
 * Adapter between the real local services and the tower UI.
 *
 *   agent-autoloop  -> HTTPS /v1/state + owner actions (key stays here)
 *   Hermes          -> local /api/status + read-only profile state.db files
 *
 * No source database is written. No credential is sent to the browser.
 */
import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const HOME = os.homedir();
const PORT = Number(process.env.TOWER_PORT || 4174);
const HOST = process.env.TOWER_HOST || '127.0.0.1';
const REFRESH_MS = Math.max(1500, Number(process.env.TOWER_REFRESH_MS || 5000));
const DAY_MS = 24 * 3600 * 1000;

const FLOOR_IDS = ['ops', 'research', 'content', 'studio', 'code', 'hq'];
const FLOOR_LABELS = {
  ops: 'Ops',
  research: 'Research',
  content: 'Content',
  studio: 'Studio',
  code: 'Code',
  hq: 'HQ',
};

function readJson(file, fallback = null) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (_) { return fallback; }
}

const mapping = readJson(path.join(__dirname, 'mapping.json'), {}) || {};
const AUTO_FLOOR = mapping.autoloop || {};
const HERMES_FLOOR = mapping.hermes || {};

const HERMES_PROFILES = [
  { id: 'default', label: 'Default', db: path.join(HOME, '.hermes', 'state.db') },
  { id: 'audio-transcribe', label: 'Audio', db: path.join(HOME, '.hermes', 'profiles', 'audio-transcribe', 'state.db') },
  { id: 'content-capture', label: 'Capture', db: path.join(HOME, '.hermes', 'profiles', 'content-capture', 'state.db') },
  { id: 'content-rewrite', label: 'Rewrite', db: path.join(HOME, '.hermes', 'profiles', 'content-rewrite', 'state.db') },
];

function ts(value, fallback = null) {
  if (!value) return fallback;
  const n = typeof value === 'number' ? value : Date.parse(value);
  return Number.isFinite(n) ? n : fallback;
}

function secToMs(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n * 1000 : null;
}

function clip(value, n = 120) {
  const s = String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
}

function shortModel(model) {
  const s = String(model || 'Hermes').split('/').pop();
  return s.length > 18 ? s.slice(0, 17) + '…' : s;
}

function dayStartSec(now = Date.now()) {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  return d.getTime() / 1000;
}

/* ─── autoloop ───────────────────────────────────────────────── */

function autoloopCredentials() {
  const cfg = readJson(path.join(HOME, '.agent-autoloop', 'config.json'), {}) || {};
  return {
    url: process.env.AUTOLOOP_URL || cfg.url || '',
    key: process.env.AUTOLOOP_OWNER_KEY || cfg.owner || '',
  };
}

async function fetchAutoloopState() {
  const { url, key } = autoloopCredentials();
  if (!url || !key) throw new Error('autoloop config missing');
  const res = await fetch(url.replace(/\/$/, '') + '/v1/state', {
    headers: { authorization: 'Bearer ' + key },
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) throw new Error('autoloop ' + res.status);
  return res.json();
}

function pickFloor(explicit, load, fallbackPool = FLOOR_IDS.slice(0, 5)) {
  if (FLOOR_IDS.includes(explicit)) return explicit;
  return fallbackPool.slice().sort((a, b) => (load[a] || 0) - (load[b] || 0))[0] || 'ops';
}

function uniqueNames(items) {
  const seen = new Map();
  return items.map(item => {
    const base = String(item.name || item.id || 'agent');
    const count = seen.get(base) || 0;
    seen.set(base, count + 1);
    if (!count) return base;
    const suffix = String(item.id || '').split(/[-_:]/).filter(Boolean).pop() || String(count + 1);
    return `${base} · ${suffix}`;
  });
}

function runSteps(run) {
  const steps = [];
  const created = ts(run.createdAt);
  if (created) steps.push({ label: 'queued', at: created });
  const claimed = ts(run.claimedAt);
  if (claimed) steps.push({ label: 'claimed', at: claimed });
  for (const event of (run.events || []).slice(0, 5)) {
    steps.push({
      label: clip(event.summary ? `${event.type}: ${event.summary}` : event.type, 80),
      at: ts(run.finishedAt, ts(run.claimedAt, created)) || Date.now(),
    });
  }
  const finished = ts(run.finishedAt);
  if (finished) steps.push({ label: 'finished', at: finished });
  if (!steps.length) steps.push({ label: run.state || 'run', at: created || Date.now() });
  return steps;
}

function mapAutoloop(state) {
  const fetchedAt = Date.now();
  const runs = Array.isArray(state.runs) ? state.runs : [];
  const rawAgents = Array.isArray(state.agents) ? state.agents : [];
  const names = uniqueNames(rawAgents);
  const load = Object.fromEntries(FLOOR_IDS.map(id => [id, 0]));
  const floorById = new Map();
  rawAgents.forEach(a => {
    const floor = pickFloor(AUTO_FLOOR[a.id], load);
    load[floor] = (load[floor] || 0) + 1;
    floorById.set(a.id, floor);
  });

  const activeByAgent = new Map();
  for (const run of runs) {
    if (!run || !run.agent) continue;
    if (['done', 'nothing', 'cancelled'].includes(run.state)) continue;
    const prev = activeByAgent.get(run.agent);
    if (!prev || (ts(run.createdAt) || 0) > (ts(prev.createdAt) || 0)) activeByAgent.set(run.agent, run);
  }

  const agents = rawAgents.map((a, idx) => {
    const totals = a.totals || {};
    const usage = totals.usage || {};
    const active = activeByAgent.get(a.id) || null;
    let status = 'resting';
    let stuckReason = null;
    let stuckFix = null;
    if (a.limited) {
      status = 'stuck';
      stuckReason = 'Agent usage limit' + (a.limited.until ? ` until ${a.limited.until}` : '');
      stuckFix = 'Wait for the limit to reset, or move the work to another agent.';
    } else if (!a.online && (totals.running || totals.queued || totals.retrying || totals.unknown)) {
      status = 'stuck';
      stuckReason = 'Agent is offline with work waiting';
      stuckFix = 'Bring the worker back online.';
    } else if (totals.retrying || totals.unknown) {
      status = 'stuck';
      stuckReason = totals.unknown ? 'Run state is unknown' : 'Run is retrying';
      stuckFix = 'Inspect the run or cancel it.';
    } else if (totals.running || active) {
      status = 'working';
    } else if (totals.queued) {
      status = 'working';
    }
    return {
      id: 'autoloop:' + a.id,
      source: 'autoloop',
      sourceId: a.id,
      name: names[idx],
      role: a.use === 'command' ? 'CLI agent' : (a.use || 'agent'),
      floor: floorById.get(a.id) || 'ops',
      status,
      online: !!a.online,
      modelName: a.use || 'agent',
      modelShort: a.use === 'command' ? 'CLI' : (a.use || 'auto'),
      tokens: (usage.input || 0) + (usage.output || 0),
      cost: usage.cost || 0,
      costEstimated: false,
      taskId: active ? `autoloop:run:${active.id}` : null,
      stuckReason,
      stuckFix,
      stuckSince: status === 'stuck' ? (ts(active && (active.claimedAt || active.createdAt), fetchedAt) || fetchedAt) : null,
    };
  });

  const tasks = runs.map(run => {
    const active = !['done', 'nothing', 'cancelled'].includes(run.state);
    const steps = runSteps(run);
    const usage = run.usage || {};
    const subject = (run.events || []).find(e => e.subject)?.subject || '';
    const answered = (run.events || []).find(e => e.type === 'card.answered')?.summary || '';
    return {
      id: `autoloop:run:${run.id}`,
      source: 'autoloop',
      agentId: 'autoloop:' + run.agent,
      title: clip(run.rule || 'run', 100) + (subject ? ` · ${clip(subject, 50)}` : ''),
      state: active ? ((run.state === 'retrying' || run.state === 'unknown') ? 'failed' : 'running') : 'done',
      runState: run.state || 'unknown',
      startedAt: ts(run.createdAt),
      finishedAt: ts(run.finishedAt),
      summary: clip(run.summary || '', 400),
      error: clip(run.error || '', 300),
      tokens: (usage.input || 0) + (usage.output || 0),
      cost: usage.cost || 0,
      input: clip(answered, 100),
      steps,
      idx: Math.max(0, steps.length - 1),
    };
  });

  const lines = Array.isArray(state.lines) ? state.lines : [];
  const ruleAgent = new Map(lines.map(line => [line.id, line.agent]));
  const openCards = Array.isArray(state.cards) ? state.cards : [];
  const questions = openCards.map(card => {
    const agent = card.agent || ruleAgent.get(card.rule) || null;
    return {
      id: 'autoloop:card:' + card.id,
      source: 'autoloop',
      agentId: agent ? 'autoloop:' + agent : null,
      taskId: null,
      title: clip(card.title || 'Question', 120),
      body: clip(card.text || '', 400),
      options: Array.isArray(card.options) ? card.options : [],
      recommended: Number.isInteger(card.recommend) ? card.recommend : null,
      state: 'open',
      createdAt: ts(card.createdAt, Date.now()),
      rule: card.rule || '',
    };
  });
  const questionAgents = new Set(questions.map(q => q.agentId).filter(Boolean));
  for (const agent of agents) {
    if (questionAgents.has(agent.id)) agent.status = 'waiting';
  }
  const routines = lines.map(line => ({
    id: 'autoloop:rule:' + line.id,
    source: 'autoloop',
    name: line.name || line.id,
    agentId: line.agent ? 'autoloop:' + line.agent : null,
    cronText: line.every || (line.types && line.types.length ? 'event' : 'manual'),
    nextAt: ts(line.next),
    paused: !!line.paused,
    detail: line.paused ? clip(line.paused.reason || 'paused', 80) : '',
  }));

  const agentName = new Map(agents.map(a => [a.sourceId, a.name]));
  const agentFloor = new Map(agents.map(a => [a.sourceId, a.floor]));
  const events = [];
  for (const run of runs.slice(0, 60)) {
    const at = ts(run.finishedAt, ts(run.claimedAt, ts(run.createdAt, fetchedAt)));
    const summary = clip(run.summary || '', 140);
    events.push({
      id: `autoloop:event:run:${run.id}`,
      source: 'autoloop',
      at,
      kind: 'run.' + (run.state || 'unknown'),
      agentId: 'autoloop:' + run.agent,
      agentName: agentName.get(run.agent) || run.agent,
      floor: agentFloor.get(run.agent) || 'ops',
      text: `${run.rule || 'run'} · ${run.state || 'unknown'}${summary ? ' · ' + summary : ''}`,
    });
  }
  for (const card of (Array.isArray(state.recentCards) ? state.recentCards : []).slice(0, 20)) {
    const at = ts(card.closedAt, ts(card.decidedAt, ts(card.createdAt, fetchedAt)));
    events.push({
      id: `autoloop:event:card:${card.id}`,
      source: 'autoloop',
      at,
      kind: 'card.' + (card.state || 'card'),
      agentId: card.agent ? 'autoloop:' + card.agent : null,
      agentName: card.agent ? (agentName.get(card.agent) || card.agent) : 'autoloop',
      floor: card.agent ? (agentFloor.get(card.agent) || 'ops') : null,
      text: `card · ${card.title || 'question'} · ${card.state || 'open'}${card.answer ? ' · ' + clip(card.answer, 80) : ''}`,
    });
  }
  events.sort((a, b) => b.at - a.at);

  const todayStart = dayStartSec() * 1000;
  const finished = runs
    .filter(run => run.finishedAt && ['done', 'nothing', 'cancelled'].includes(run.state))
    .filter(run => (ts(run.finishedAt) || 0) >= todayStart)
    .sort((a, b) => (ts(b.finishedAt) || 0) - (ts(a.finishedAt) || 0))
    .slice(0, 20)
    .map(run => {
      const usage = run.usage || {};
      const started = ts(run.createdAt, ts(run.finishedAt));
      const ended = ts(run.finishedAt, started);
      const answered = (run.events || []).find(e => e.type === 'card.answered')?.summary || '';
      return {
        id: `autoloop:finished:${run.id}`,
        source: 'autoloop',
        agentId: 'autoloop:' + run.agent,
        agentName: agentName.get(run.agent) || run.agent,
        floor: agentFloor.get(run.agent) || 'ops',
        title: run.rule || 'run',
        output: clip(run.summary || (run.events || [])[0]?.summary || run.state || 'done', 300),
        runtime: Math.max(1, Math.round(((ended || Date.now()) - (started || Date.now())) / 1000)),
        cost: usage.cost || 0,
        tokens: (usage.input || 0) + (usage.output || 0),
        input: answered || '—',
        at: ended || Date.now(),
      };
    });

  const today = state.spending?.today || {};
  const week = state.spending?.week || {};
  return {
    fetchedAt,
    agents,
    tasks,
    questions,
    routines,
    events,
    finished,
    spend: {
      today: today.cost || 0,
      week: week.cost || 0,
      tokensToday: today.tokens || 0,
      tokensWeek: week.tokens || 0,
      roundsToday: today.rounds || 0,
      roundsWeek: week.rounds || 0,
      costKnown: !(today.missingCost > 0),
      costEstimated: false,
      detail: { today, week },
    },
    source: {
      id: 'autoloop',
      label: 'agent-autoloop',
      state: 'live',
      detail: `${agents.length} agents · ${routines.length} rules`,
      lastEventAt: events[0]?.at || null,
    },
  };
}

/* ─── Hermes ─────────────────────────────────────────────────── */

async function fetchHermesStatus() {
  try {
    const res = await fetch('http://127.0.0.1:56914/api/status', { signal: AbortSignal.timeout(2500) });
    if (!res.ok) return null;
    return await res.json();
  } catch (_) { return null; }
}

function readHermesProfile(profile) {
  if (!fs.existsSync(profile.db)) return null;
  const db = new DatabaseSync(profile.db, { readOnly: true });
  try {
    const totals = db.prepare(`
      select count(*) sessions,
             coalesce(sum(input_tokens), 0) input,
             coalesce(sum(output_tokens), 0) output,
             coalesce(sum(cache_read_tokens), 0) cacheRead
      from sessions
    `).get();
    const recent = db.prepare(`
      select id, source, display_name, model, message_count, tool_call_count,
             input_tokens, output_tokens, started_at, ended_at
      from sessions
      order by started_at desc
      limit 5
    `).all();
    const usage = new Map();
    for (const row of db.prepare(`
      select session_id, coalesce(sum(estimated_cost_usd), 0) cost,
             coalesce(sum(input_tokens + output_tokens), 0) tokens
      from session_model_usage
      group by session_id
    `).all()) {
      usage.set(row.session_id, { cost: row.cost || 0, tokens: row.tokens || 0 });
    }
    const day = db.prepare(`
      select coalesce(sum(su.estimated_cost_usd), 0) cost,
             coalesce(sum(su.input_tokens + su.output_tokens), 0) tokens,
             count(distinct s.id) sessions
      from session_model_usage su
      join sessions s on s.id = su.session_id
      where s.started_at >= ?
    `).get(dayStartSec());
    const week = db.prepare(`
      select coalesce(sum(su.estimated_cost_usd), 0) cost,
             coalesce(sum(su.input_tokens + su.output_tokens), 0) tokens,
             count(distinct s.id) sessions
      from session_model_usage su
      join sessions s on s.id = su.session_id
      where s.started_at >= ?
    `).get((Date.now() - 7 * DAY_MS) / 1000);
    return { totals, recent, usage, day, week };
  } finally {
    db.close();
  }
}

function mapHermes(status) {
  const fetchedAt = Date.now();
  const nowSec = fetchedAt / 1000;
  const todayStart = dayStartSec() * 1000;
  const profiles = [];
  for (const profile of HERMES_PROFILES) {
    try {
      const data = readHermesProfile(profile);
      if (data) profiles.push({ ...profile, ...data });
    } catch (_) {
      // One corrupt/locked profile must not hide the others.
    }
  }
  if (!profiles.length) throw new Error('no Hermes profile databases');

  const load = Object.fromEntries(FLOOR_IDS.map(id => [id, 0]));
  profiles.forEach(p => {
    const floor = pickFloor(HERMES_FLOOR[p.id], load, ['hq']);
    load[floor] = (load[floor] || 0) + 1;
    p.floor = floor;
  });

  const agents = [];
  const tasks = [];
  const events = [];
  const finished = [];
  let todayCost = 0, weekCost = 0, todayTokens = 0, weekTokens = 0, roundsToday = 0, roundsWeek = 0;

  for (const profile of profiles) {
    const recent = profile.recent || [];
    const latest = recent[0] || null;
    const activeSession = recent.find(s => s.ended_at == null && Number(s.started_at) > nowSec - 900) || null;
    const statusName = activeSession ? 'working' : 'resting';
    const model = latest?.model || 'Hermes';
    const agentId = 'hermes:' + profile.id;
    const usageOf = id => profile.usage.get(id) || { cost: 0, tokens: 0 };

    todayCost += profile.day?.cost || 0;
    weekCost += profile.week?.cost || 0;
    todayTokens += profile.day?.tokens || 0;
    weekTokens += profile.week?.tokens || 0;
    roundsToday += profile.day?.sessions || 0;
    roundsWeek += profile.week?.sessions || 0;

    agents.push({
      id: agentId,
      source: 'hermes',
      sourceId: profile.id,
      name: `Hermes · ${profile.label}`,
      role: 'Hermes profile',
      floor: profile.floor,
      status: statusName,
      online: true,
      modelName: model,
      modelShort: shortModel(model),
      tokens: profile.day?.tokens || 0,
      cost: profile.day?.cost || 0,
      costEstimated: true,
      taskId: activeSession ? `hermes:session:${activeSession.id}` : null,
      stuckReason: null,
      stuckFix: null,
      stuckSince: null,
    });

    if (activeSession) {
      const u = usageOf(activeSession.id);
      tasks.push({
        id: `hermes:session:${activeSession.id}`,
        source: 'hermes',
        agentId,
        title: clip(activeSession.display_name || activeSession.source || 'Hermes session', 100),
        state: 'running',
        startedAt: secToMs(activeSession.started_at),
        finishedAt: null,
        summary: `${activeSession.message_count || 0} messages · ${activeSession.tool_call_count || 0} tool calls`,
        error: '',
        tokens: u.tokens || ((activeSession.input_tokens || 0) + (activeSession.output_tokens || 0)),
        cost: u.cost || 0,
        input: '',
        steps: [
          { label: 'session started', at: secToMs(activeSession.started_at) || fetchedAt },
          { label: `${activeSession.message_count || 0} messages`, at: fetchedAt },
        ],
        idx: 1,
      });
    }

    for (const session of recent) {
      const u = usageOf(session.id);
      const started = secToMs(session.started_at);
      const ended = secToMs(session.ended_at);
      if (ended && ended >= todayStart) {
        finished.push({
          id: `hermes:finished:${session.id}`,
          source: 'hermes',
          agentId,
          agentName: `Hermes · ${profile.label}`,
          floor: profile.floor,
          title: `Hermes · ${profile.label} · ${session.source || 'session'}`,
          output: `${session.message_count || 0} messages · ${session.tool_call_count || 0} tool calls`,
          runtime: Math.max(1, Math.round(((ended || Date.now()) - (started || Date.now())) / 1000)),
          cost: u.cost,
          tokens: u.tokens,
          input: '—',
          at: ended,
        });
      }
      const at = ended || started || fetchedAt;
      events.push({
        id: `hermes:event:${session.id}`,
        source: 'hermes',
        at,
        kind: 'hermes.session',
        agentId,
        agentName: `Hermes · ${profile.label}`,
        floor: profile.floor,
        text: `Hermes · ${profile.label} · ${session.source || 'session'} · ${session.message_count || 0} messages`,
      });
    }
  }

  events.sort((a, b) => b.at - a.at);
  finished.sort((a, b) => b.at - a.at);
  const activeAgents = agents.filter(a => a.status === 'working').length;
  const statusDetail = status
    ? `gateway ${status.gateway_state || 'unknown'} · ${status.active_agents || 0} active agents`
    : 'gateway status unavailable';

  return {
    fetchedAt,
    agents,
    tasks,
    questions: [],
    routines: [],
    events: events.slice(0, 30),
    finished: finished.slice(0, 20),
    spend: {
      today: todayCost,
      week: weekCost,
      tokensToday: todayTokens,
      tokensWeek: weekTokens,
      roundsToday,
      roundsWeek,
      costKnown: true,
      costEstimated: true,
      detail: { profiles: profiles.length, activeAgents },
    },
    source: {
      id: 'hermes',
      label: 'Hermes',
      state: 'live',
      detail: `${profiles.length} profiles · ${activeAgents} active · ${statusDetail}`,
      lastEventAt: events[0]?.at || null,
    },
  };
}

/* ─── merge ──────────────────────────────────────────────────── */

let lastAuto = null;
let lastHermes = null;
let lastAutoError = null;
let lastHermesError = null;
let autoFetchedAt = 0;
let hermesFetchedAt = 0;
let refreshPromise = null;
let version = 0;
const cache = { version: 0, generatedAt: 0, data: null };

function sourceState(base, fetchedAt, error, now) {
  if (!base) {
    return {
      id: error?.id || 'unknown',
      label: error?.label || 'unknown',
      state: 'offline',
      detail: error?.message || 'unavailable',
      lastEventAt: null,
    };
  }
  const age = now - fetchedAt;
  return {
    ...base,
    state: age > 60_000 ? 'stale' : base.state,
    detail: base.detail + (error ? ' · last refresh failed' : ''),
  };
}

function mergeSnapshots(auto, hermes, now) {
  const agents = [...(auto?.agents || []), ...(hermes?.agents || [])];
  const tasks = [...(auto?.tasks || []), ...(hermes?.tasks || [])];
  const questions = [...(auto?.questions || []), ...(hermes?.questions || [])];
  const routines = [...(auto?.routines || []), ...(hermes?.routines || [])];
  const events = [...(auto?.events || []), ...(hermes?.events || [])].sort((a, b) => b.at - a.at);
  const finished = [...(auto?.finished || []), ...(hermes?.finished || [])].sort((a, b) => b.at - a.at);
  const sources = [
    sourceState(auto?.source, autoFetchedAt, lastAutoError && { id: 'autoloop', label: 'agent-autoloop', message: lastAutoError }, now),
    sourceState(hermes?.source, hermesFetchedAt, lastHermesError && { id: 'hermes', label: 'Hermes', message: lastHermesError }, now),
  ];
  const spend = {
    today: (auto?.spend?.today || 0) + (hermes?.spend?.today || 0),
    week: (auto?.spend?.week || 0) + (hermes?.spend?.week || 0),
    tokensToday: (auto?.spend?.tokensToday || 0) + (hermes?.spend?.tokensToday || 0),
    tokensWeek: (auto?.spend?.tokensWeek || 0) + (hermes?.spend?.tokensWeek || 0),
    roundsToday: (auto?.spend?.roundsToday || 0) + (hermes?.spend?.roundsToday || 0),
    roundsWeek: (auto?.spend?.roundsWeek || 0) + (hermes?.spend?.roundsWeek || 0),
    costKnown: !!(auto?.spend?.costKnown && hermes?.spend?.costKnown),
    costEstimated: !!(auto?.spend?.costEstimated || hermes?.spend?.costEstimated),
    sources: {
      autoloop: auto?.spend || null,
      hermes: hermes?.spend || null,
    },
  };
  return {
    version: ++version,
    seq: auto?.source ? (auto?.source.lastEventAt || 0) : 0,
    generatedAt: new Date(now).toISOString(),
    sources,
    agents,
    tasks,
    questions,
    routines,
    events: events.slice(0, 80),
    finished: finished.slice(0, 30),
    spend,
    stats: {
      agents: agents.length,
      working: agents.filter(a => a.status === 'working').length,
      waiting: agents.filter(a => a.status === 'waiting').length + questions.filter(q => !q.agentId).length,
      stuck: agents.filter(a => a.status === 'stuck').length,
      resting: agents.filter(a => a.status === 'resting').length,
    },
  };
}

async function refresh() {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    const now = Date.now();
    const [a, h] = await Promise.allSettled([fetchAutoloopState(), fetchHermesStatus().then(mapHermes)]);
    if (a.status === 'fulfilled') {
      lastAuto = mapAutoloop(a.value);
      lastAutoError = null;
      autoFetchedAt = now;
    } else {
      lastAutoError = String(a.reason?.message || a.reason || 'autoloop unavailable').slice(0, 160);
    }
    if (h.status === 'fulfilled') {
      lastHermes = h.value;
      lastHermesError = null;
      hermesFetchedAt = now;
    } else {
      lastHermesError = String(h.reason?.message || h.reason || 'Hermes unavailable').slice(0, 160);
    }
    const data = mergeSnapshots(lastAuto, lastHermes, now);
    cache.version = data.version;
    cache.generatedAt = now;
    cache.data = data;
  })();
  try { await refreshPromise; } finally { refreshPromise = null; }
}

/* ─── actions ─────────────────────────────────────────────────── */

class ActionError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const actionMemo = new Map();
const ACTION_MEMO_MS = 5 * 60_000;

function actionMemoKey(body) {
  const key = body && typeof body.idempotencyKey === 'string' ? body.idempotencyKey.trim() : '';
  return key ? key.slice(0, 120) : null;
}

function parseId(value, label) {
  const s = String(value == null ? '' : value);
  const m = s.match(/(\d+)\s*$/);
  const n = m ? Number(m[1]) : NaN;
  if (!Number.isSafeInteger(n) || n <= 0) throw new ActionError(400, `invalid ${label}`);
  return n;
}

function cleanText(value, max = 2000) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

async function autoloopPost(pathname, body) {
  const { url, key } = autoloopCredentials();
  if (!url || !key) throw new ActionError(503, 'autoloop config missing');
  const res = await fetch(url.replace(/\/$/, '') + pathname, {
    method: 'POST',
    headers: {
      authorization: 'Bearer ' + key,
      'content-type': 'application/json',
    },
    body: JSON.stringify(body || {}),
    signal: AbortSignal.timeout(15000),
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch (_) {}
  if (!res.ok) {
    const reason = cleanText(data && data.error, 240) || `autoloop ${res.status}`;
    throw new ActionError(res.status, reason);
  }
  return data;
}

async function auditAction(action, body, ok, detail) {
  try {
    const dir = path.join(HOME, '.grok-bot-tower');
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    const target = body && (body.cardId || body.runId || body.rule) || '';
    const line = JSON.stringify({
      at: new Date().toISOString(),
      action,
      target: String(target).slice(0, 120),
      ok: !!ok,
      detail: cleanText(detail, 120),
    }) + '\n';
    await fsp.appendFile(path.join(dir, 'audit.jsonl'), line, { mode: 0o600 });
  } catch (_) {
    // Auditing must never block the action result.
  }
}

async function refreshAfterAction() {
  if (refreshPromise) {
    try { await refreshPromise; } catch (_) {}
  }
  await refresh();
}

async function handleAction(action, body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new ActionError(400, 'invalid body');
  }
  const memoKey = actionMemoKey(body);
  if (memoKey) {
    const hit = actionMemo.get(memoKey);
    if (hit && Date.now() - hit.at < ACTION_MEMO_MS) return hit.result;
    if (hit) actionMemo.delete(memoKey);
  }

  let result;
  if (action === 'answer-card') {
    const cardId = parseId(body.cardId, 'cardId');
    const payload = {};
    if (Number.isInteger(body.choice) && body.choice >= 0) payload.choice = body.choice;
    const text = cleanText(body.text);
    if (text) payload.text = text;
    if (payload.choice === undefined && !payload.text) throw new ActionError(400, 'choice or text required');
    result = await autoloopPost(`/v1/cards/${cardId}/answer`, payload);
  } else if (action === 'resolve-card') {
    const cardId = parseId(body.cardId, 'cardId');
    const reason = cleanText(body.reason, 500);
    if (!reason) throw new ActionError(400, 'reason required');
    result = await autoloopPost(`/v1/cards/${cardId}/resolve`, { reason });
  } else if (action === 'cancel-run') {
    const runId = parseId(body.runId, 'runId');
    result = await autoloopPost(`/v1/runs/${runId}/cancel`, {});
  } else if (action === 'rule-action') {
    const rule = cleanText(body.rule, 200);
    const verb = String(body.action || '');
    if (!rule) throw new ActionError(400, 'rule required');
    if (!['pause', 'resume', 'run'].includes(verb)) throw new ActionError(400, 'invalid rule action');
    const payload = {};
    if (verb === 'pause') {
      const reason = cleanText(body.reason, 300);
      if (reason) payload.reason = reason;
    }
    if (verb === 'run') {
      const subject = cleanText(body.subject, 200);
      const reason = cleanText(body.reason, 300);
      if (subject) payload.subject = subject;
      if (reason) payload.reason = reason;
    }
    result = await autoloopPost(`/v1/rules/${encodeURIComponent(rule)}/${verb}`, payload);
  } else {
    throw new ActionError(404, 'unknown action');
  }

  if (memoKey) actionMemo.set(memoKey, { at: Date.now(), result });
  await auditAction(action, body, true, 'ok');
  try { await refreshAfterAction(); } catch (_) {}
  return result;
}

async function readJsonBody(req, limit = 64 * 1024) {
  const declared = Number(req.headers['content-length'] || 0);
  if (declared > limit) throw new ActionError(413, 'body too large');
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new ActionError(413, 'body too large');
    chunks.push(chunk);
  }
  const text = Buffer.concat(chunks).toString('utf8');
  if (!text.trim()) return {};
  try { return JSON.parse(text); } catch (_) { throw new ActionError(400, 'invalid JSON'); }
}

/* ─── HTTP ───────────────────────────────────────────────────── */

const ALLOWED_ORIGINS = new Set([
  'http://127.0.0.1:4173',
  'http://localhost:4173',
  'http://127.0.0.1:4174',
  'http://localhost:4174',
]);

function isLoopbackOrigin(origin) {
  try {
    const u = new URL(origin);
    return (u.hostname === '127.0.0.1' || u.hostname === 'localhost' || u.hostname === '::1') &&
      (u.protocol === 'http:' || u.protocol === 'https:');
  } catch (_) {
    return false;
  }
}

function cors(req) {
  const origin = req.headers.origin;
  const allowed = origin && (ALLOWED_ORIGINS.has(origin) || isLoopbackOrigin(origin));
  return allowed ? { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' } : {};
}

function actionOriginAllowed(req) {
  const origin = req.headers.origin;
  return !origin || ALLOWED_ORIGINS.has(origin) || isLoopbackOrigin(origin);
}

function headers(req, extra = {}) {
  return {
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    ...cors(req),
    ...extra,
  };
}

function sendJson(req, res, status, value) {
  const body = JSON.stringify(value);
  res.writeHead(status, headers(req, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
  }));
  res.end(body);
}

async function serveStatic(req, res, pathname) {
  if (pathname !== '/' && pathname !== '/index.html') {
    res.writeHead(404, headers(req, { 'Content-Type': 'text/plain; charset=utf-8' }));
    res.end('Not found');
    return;
  }
  try {
    const body = await fsp.readFile(path.join(ROOT, 'index.html'));
    res.writeHead(200, headers(req, {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Length': body.length,
    }));
    res.end(body);
  } catch (_) {
    res.writeHead(404, headers(req, { 'Content-Type': 'text/plain; charset=utf-8' }));
    res.end('index.html not found; run node build.mjs first.');
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', 'http://127.0.0.1');
  try {
    if (req.method === 'OPTIONS') {
      res.writeHead(204, headers(req, {
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Last-Event-ID, X-Idempotency-Key',
      }));
      res.end();
      return;
    }
    if (url.pathname.startsWith('/api/tower/actions/')) {
      if (req.method !== 'POST') {
        sendJson(req, res, 405, { ok: false, error: 'POST required' });
        return;
      }
      if (!actionOriginAllowed(req)) {
        sendJson(req, res, 403, { ok: false, error: 'origin not allowed' });
        return;
      }
      const action = decodeURIComponent(url.pathname.slice('/api/tower/actions/'.length));
      let body = null;
      try {
        body = await readJsonBody(req);
        const result = await handleAction(action, body);
        sendJson(req, res, 200, { ok: true, result, snapshotVersion: cache.version });
      } catch (err) {
        const status = err instanceof ActionError ? err.status : 502;
        const message = cleanText(err && err.message, 240) || 'action failed';
        await auditAction(action, body || {}, false, message);
        sendJson(req, res, status, { ok: false, error: message });
      }
      return;
    }
    if (url.pathname === '/api/tower/health') {
      if (!cache.data) await refresh();
      sendJson(req, res, 200, {
        ok: true,
        generatedAt: cache.data?.generatedAt || null,
        sources: cache.data?.sources || [],
        stats: cache.data?.stats || null,
      });
      return;
    }
    if (url.pathname === '/api/tower/snapshot') {
      if (!cache.data || Date.now() - cache.generatedAt > REFRESH_MS) await refresh();
      sendJson(req, res, 200, cache.data || { agents: [], tasks: [], questions: [], routines: [], events: [], finished: [], sources: [] });
      return;
    }
    if (url.pathname === '/api/tower/stream') {
      if (!cache.data) await refresh();
      res.writeHead(200, headers(req, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      }));
      res.write(': tower stream\n\n');
      const send = () => {
        if (!cache.data) return;
        res.write(`id: ${cache.version}\ndata: ${JSON.stringify(cache.data)}\n\n`);
      };
      send();
      const timer = setInterval(() => {
        if (cache.data) send();
        else res.write(': waiting\n\n');
      }, REFRESH_MS);
      req.on('close', () => clearInterval(timer));
      return;
    }
    if (req.method === 'GET') {
      await serveStatic(req, res, url.pathname);
      return;
    }
    res.writeHead(405, headers(req, { 'Content-Type': 'text/plain; charset=utf-8' }));
    res.end('Method not allowed');
  } catch (err) {
    sendJson(req, res, 500, { ok: false, error: 'bridge error' });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Tower Bridge  http://${HOST}:${PORT}/`);
  console.log('Live: autoloop state + actions; Hermes status/state.db (read-only)');
  refresh().catch(() => {});
  setInterval(() => { refresh().catch(() => {}); }, REFRESH_MS);
});
