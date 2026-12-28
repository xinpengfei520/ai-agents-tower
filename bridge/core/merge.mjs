import { FLOOR_IDS } from './util.mjs';

function union(a, b) {
  return Array.from(new Set([...(a || []), ...(b || [])])).filter(Boolean);
}

function emptyStats() {
  return { agents: 0, working: 0, waiting: 0, stuck: 0, resting: 0 };
}

export function mergeSnapshots(snapshots, { buildings = [], now = Date.now() } = {}) {
  const discovered = [];
  const primary = [];

  for (const snap of snapshots) {
    if (!snap) continue;
    if (snap.discovery) discovered.push(...(snap.agents || []));
    else primary.push(...(snap.agents || []));
  }

  const byKey = new Map();
  for (const agent of primary) {
    if (!agent.agentKey) continue;
    const list = byKey.get(agent.agentKey) || [];
    list.push(agent);
    byKey.set(agent.agentKey, list);
  }

  for (const agent of discovered) {
    const matches = byKey.get(agent.agentKey) || [];
    if (matches.length) {
      for (const existing of matches) {
        existing.installed = existing.installed !== false;
        existing.cliDetected = true;
        existing.binaryPath = existing.binaryPath || agent.binaryPath || null;
        existing.capabilities = union(existing.capabilities, agent.capabilities);
        existing.sources = union(existing.sources, agent.sources);
      }
    } else {
      primary.push(agent);
      byKey.set(agent.agentKey, [agent]);
    }
  }

  const floorRank = new Map(FLOOR_IDS.map((id, i) => [id, i]));
  primary.sort((a, b) => {
    const fa = floorRank.get(a.floor) ?? 99;
    const fb = floorRank.get(b.floor) ?? 99;
    if (fa !== fb) return fa - fb;
    return String(a.name || '').localeCompare(String(b.name || ''));
  });

  const tasks = snapshots.flatMap(s => s?.tasks || []);
  const questions = snapshots.flatMap(s => s?.questions || []);
  const routines = snapshots.flatMap(s => s?.routines || []);
  const events = snapshots.flatMap(s => s?.events || []).sort((a, b) => b.at - a.at).slice(0, 80);
  const finished = snapshots.flatMap(s => s?.finished || []).sort((a, b) => b.at - a.at).slice(0, 30);
  const sources = snapshots.map(s => s?.source).filter(Boolean);
  const spend = {
    today: 0,
    week: 0,
    tokensToday: 0,
    tokensWeek: 0,
    roundsToday: 0,
    roundsWeek: 0,
    costKnown: sources.length > 0,
    costEstimated: false,
    local: null,
    localSource: null,
    sources: {},
  };
  let authoritativeSpend = null;
  for (const snap of snapshots) {
    if (snap?.discovery) continue;
    const s = snap?.spend;
    if (!s) continue;
    if (snap.source?.id) spend.sources[snap.source.id] = s;
    if (s.authoritative) {
      if (snap.source?.state !== 'offline') {
        authoritativeSpend = { sourceId: snap.source?.id || null, spend: s };
      }
      continue;
    }
    spend.today += s.today || 0;
    spend.week += s.week || 0;
    spend.tokensToday += s.tokensToday || 0;
    spend.tokensWeek += s.tokensWeek || 0;
    spend.roundsToday += s.roundsToday || 0;
    spend.roundsWeek += s.roundsWeek || 0;
    spend.costKnown = spend.costKnown && !!s.costKnown;
    spend.costEstimated = spend.costEstimated || !!s.costEstimated;
  }
  if (authoritativeSpend) {
    const s = authoritativeSpend.spend;
    spend.today = s.today || 0;
    spend.tokensToday = s.tokensToday || 0;
    spend.costKnown = !!s.costKnown;
    spend.costEstimated = !!s.costEstimated;
    spend.local = s.detail || null;
    spend.localSource = authoritativeSpend.sourceId;
  }

  const stats = emptyStats();
  stats.agents = primary.length;
  for (const agent of primary) {
    if (stats[agent.status] != null) stats[agent.status]++;
  }
  stats.waiting += questions.filter(q => !q.agentId).length;

  const degradedSources = sources
    .filter(s => s.state !== 'live')
    .map(s => ({ id: s.id, label: s.label, state: s.state }));

  return {
    version: 0,
    seq: Math.max(0, ...sources.map(s => Number(s.lastEventAt) || 0)),
    generatedAt: new Date(now).toISOString(),
    buildings,
    degraded: degradedSources.length > 0,
    degradedSources,
    sources,
    agents: primary,
    tasks,
    questions,
    routines,
    events,
    finished,
    spend,
    stats,
  };
}
