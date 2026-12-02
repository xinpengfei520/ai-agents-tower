import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import {
  FLOOR_IDS,
  clip,
  dayStartSec,
  expandHome,
  pickBuilding,
  pickFloor,
  secToMs,
  shortModel,
} from '../core/util.mjs';

const CAPABILITIES = ['read'];

const DEFAULT_PROFILES = [
  { id: 'default', label: 'Default', db: '~/.hermes/state.db' },
  { id: 'audio-transcribe', label: 'Audio', db: '~/.hermes/profiles/audio-transcribe/state.db' },
  { id: 'content-capture', label: 'Capture', db: '~/.hermes/profiles/content-capture/state.db' },
  { id: 'content-rewrite', label: 'Rewrite', db: '~/.hermes/profiles/content-rewrite/state.db' },
];

async function fetchStatus(baseUrl) {
  try {
    const res = await fetch(String(baseUrl || 'http://127.0.0.1:56914').replace(/\/$/, '') + '/api/status', {
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch (_) {
    return null;
  }
}

function readProfile(profile) {
  const file = expandHome(profile.db);
  if (!fs.existsSync(file)) return null;
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    const totals = db.prepare(`
      select count(*) sessions,
             coalesce(sum(input_tokens), 0) input,
             coalesce(sum(output_tokens), 0) output,
             coalesce(sum(cache_read_tokens), 0) cacheRead
      from sessions
    `).get();
    const recent = db.prepare(`
      select s.id, s.source, s.display_name, s.model, s.message_count, s.tool_call_count,
             s.input_tokens, s.output_tokens, s.started_at, s.ended_at,
             (select max(m.timestamp) from messages m where m.session_id = s.id) as last_message_at
      from sessions s
      order by coalesce(
        (select max(m.timestamp) from messages m where m.session_id = s.id),
        s.started_at
      ) desc
      limit 10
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
    `).get((Date.now() - 7 * 24 * 3600 * 1000) / 1000);
    return { totals, recent, usage, day, week };
  } finally {
    db.close();
  }
}

function sessionTitle(session) {
  const display = String(session.display_name || '').trim();
  if (display && !/^(oc|ou|on|cli)_/.test(display)) return clip(display, 100);
  const source = String(session.source || '').toLowerCase();
  if (source === 'feishu') return 'Feishu session';
  if (source === 'weixin') return 'WeChat session';
  if (source === 'cli') return 'CLI session';
  if (source === 'oneshot') return 'One-shot session';
  return 'Hermes session';
}

export function createHermesConnector({ id = 'hermes', config = {}, mapping = {}, building = 'mac-local' } = {}) {
  const sourceBuilding = pickBuilding(config.building, building);
  const baseUrl = config.baseUrl || 'http://127.0.0.1:56914';
  const profilesConfig = Array.isArray(config.profiles) && config.profiles.length ? config.profiles : DEFAULT_PROFILES;

  function mapProfileBuilding(profileId) {
    return pickBuilding(mapping.agentBuildings?.[`${id}:${profileId}`], sourceBuilding);
  }

  async function snapshot() {
    const status = await fetchStatus(baseUrl);
    const fetchedAt = Date.now();
    const nowSec = fetchedAt / 1000;
    const todayStart = dayStartSec() * 1000;
    const profiles = [];
    for (const profile of profilesConfig) {
      try {
        const data = readProfile(profile);
        if (data) profiles.push({ ...profile, ...data });
      } catch (_) {
        // One corrupt/locked profile must not hide the others.
      }
    }
    if (!profiles.length) throw new Error('no Hermes profile databases');

    const load = Object.fromEntries(FLOOR_IDS.map(id => [id, 0]));
    profiles.forEach(p => {
      const floor = pickFloor(mapping.hermes?.[p.id], load, ['hq']);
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
      const activeSession = recent.find(s => {
        if (s.ended_at != null) return false;
        const lastActivity = Number(s.last_message_at || s.started_at || 0);
        return lastActivity > nowSec - 900;
      }) || null;
      const statusName = activeSession ? 'working' : 'resting';
      const model = latest?.model || 'Hermes';
      const agentId = `${id}:${profile.id}`;
      const buildingId = mapProfileBuilding(profile.id);
      const usageOf = id => profile.usage.get(id) || { cost: 0, tokens: 0 };

      todayCost += profile.day?.cost || 0;
      weekCost += profile.week?.cost || 0;
      todayTokens += profile.day?.tokens || 0;
      weekTokens += profile.week?.tokens || 0;
      roundsToday += profile.day?.sessions || 0;
      roundsWeek += profile.week?.sessions || 0;

      agents.push({
        id: agentId,
        source: id,
        sourceId: profile.id,
        agentKey: profile.id === 'default' ? 'hermes' : `hermes:${profile.id}`,
        name: `Hermes · ${profile.label || profile.id}`,
        role: 'Hermes profile',
        floor: profile.floor,
        building: buildingId,
        status: statusName,
        online: true,
        modelName: model,
        modelShort: shortModel(model),
        tokens: profile.day?.tokens || 0,
        cost: profile.day?.cost || 0,
        costEstimated: true,
        capabilities: CAPABILITIES,
        sources: [id],
        taskId: activeSession ? `${id}:session:${activeSession.id}` : null,
        stuckReason: null,
        stuckFix: null,
        stuckSince: null,
      });

      if (activeSession) {
        const u = usageOf(activeSession.id);
        tasks.push({
          id: `${id}:session:${activeSession.id}`,
          source: id,
          agentId,
          building: buildingId,
          title: sessionTitle(activeSession),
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
            id: `${id}:finished:${session.id}`,
            source: id,
            agentId,
            agentName: `Hermes · ${profile.label || profile.id}`,
            floor: profile.floor,
            building: buildingId,
            title: `Hermes · ${profile.label || profile.id} · ${session.source || 'session'}`,
            output: `${session.message_count || 0} messages · ${session.tool_call_count || 0} tool calls`,
            runtime: Math.max(1, Math.round(((ended || Date.now()) - (started || Date.now())) / 1000)),
            cost: u.cost,
            tokens: u.tokens,
            input: '—',
            at: ended,
          });
        }
        const at = ended || secToMs(session.last_message_at) || started || fetchedAt;
        events.push({
          id: `${id}:event:${session.id}`,
          source: id,
          at,
          kind: 'hermes.session',
          agentId,
          agentName: `Hermes · ${profile.label || profile.id}`,
          floor: profile.floor,
          building: buildingId,
          text: `Hermes · ${profile.label || profile.id} · ${session.source || 'session'} · ${session.message_count || 0} messages`,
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
      discovery: false,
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
        id,
        label: config.label || 'Hermes',
        state: 'live',
        building: sourceBuilding,
        capabilities: CAPABILITIES,
        detail: `${profiles.length} profiles · ${activeAgents} active · ${statusDetail}`,
        lastEventAt: events[0]?.at || null,
      },
    };
  }

  async function action() {
    const err = new Error('Hermes is read-only');
    err.status = 403;
    throw err;
  }

  return {
    id,
    label: config.label || 'Hermes',
    capabilities: CAPABILITIES,
    building: sourceBuilding,
    snapshot,
    action,
  };
}

export function createConnector(opts) {
  return createHermesConnector(opts);
}
