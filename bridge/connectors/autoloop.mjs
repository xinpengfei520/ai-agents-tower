import path from 'node:path';
import {
  FLOOR_IDS,
  HOME,
  cleanText,
  clip,
  dayStartSec,
  parseId,
  pickBuilding,
  pickFloor,
  readJson,
  ts,
  uniqueNames,
} from '../core/util.mjs';

const CAPABILITIES = ['read', 'answer-card', 'approve', 'resolve-card', 'cancel-run', 'rule-action'];
const AGENT_KEYS = {
  claude: 'claude',
  codex: 'codex',
  grok: 'grok',
  agy: 'antigravity',
  'agy-gemini': 'antigravity',
};

function credentials(config) {
  const cfg = config?.credentials || {};
  const fallback = readJson(cfg.configFile || path.join(HOME, '.agent-autoloop', 'config.json'), {}) || {};
  return {
    url: process.env[cfg.urlEnv || 'AUTOLOOP_URL'] || fallback.url || '',
    key: process.env[cfg.keyEnv || 'AUTOLOOP_OWNER_KEY'] || fallback.owner || '',
  };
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

export function createAutoloopConnector({ id = 'autoloop', config = {}, mapping = {}, building = 'mac-local' } = {}) {
  const sourceBuilding = pickBuilding(config.building, building);

  async function fetchState() {
    const { url, key } = credentials(config);
    if (!url || !key) throw new Error('autoloop config missing');
    const res = await fetch(url.replace(/\/$/, '') + '/v1/state', {
      headers: { authorization: 'Bearer ' + key },
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) throw new Error('autoloop ' + res.status);
    return res.json();
  }

  async function post(pathname, body) {
    const { url, key } = credentials(config);
    if (!url || !key) {
      const err = new Error('autoloop config missing');
      err.status = 503;
      throw err;
    }
    const res = await fetch(url.replace(/\/$/, '') + pathname, {
      method: 'POST',
      headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json' },
      body: JSON.stringify(body || {}),
      signal: AbortSignal.timeout(15000),
    });
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch (_) {}
    if (!res.ok) {
      const err = new Error(cleanText(data && data.error, 240) || `autoloop ${res.status}`);
      err.status = res.status;
      throw err;
    }
    return data;
  }

  function mapAgentBuilding(sourceId) {
    return pickBuilding(mapping.agentBuildings?.[`${id}:${sourceId}`], sourceBuilding);
  }

  function mapState(state) {
    const fetchedAt = Date.now();
    const runs = Array.isArray(state.runs) ? state.runs : [];
    const rawAgents = Array.isArray(state.agents) ? state.agents : [];
    const names = uniqueNames(rawAgents);
    const load = Object.fromEntries(FLOOR_IDS.map(id => [id, 0]));
    const floorById = new Map();
    rawAgents.forEach(a => {
      const floor = pickFloor(mapping.autoloop?.[a.id], load);
      load[floor] = (load[floor] || 0) + 1;
      floorById.set(a.id, floor);
    });

    const activeByAgent = new Map();
    for (const run of runs) {
      if (!run || !run.agent || ['done', 'nothing', 'cancelled'].includes(run.state)) continue;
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
      const floor = floorById.get(a.id) || 'ops';
      return {
        id: `${id}:${a.id}`,
        source: id,
        sourceId: a.id,
        agentKey: AGENT_KEYS[a.id] || a.id,
        name: names[idx],
        role: a.use === 'command' ? 'CLI agent' : (a.use || 'agent'),
        floor,
        building: mapAgentBuilding(a.id),
        status,
        online: !!a.online,
        modelName: a.use || 'agent',
        modelShort: a.use === 'command' ? 'CLI' : (a.use || 'auto'),
        tokens: (usage.input || 0) + (usage.output || 0),
        cost: usage.cost || 0,
        costEstimated: false,
        capabilities: CAPABILITIES,
        sources: [id],
        taskId: active ? `${id}:run:${active.id}` : null,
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
        id: `${id}:run:${run.id}`,
        source: id,
        agentId: `${id}:${run.agent}`,
        building: mapAgentBuilding(run.agent),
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
        id: `${id}:card:${card.id}`,
        source: id,
        agentId: agent ? `${id}:${agent}` : null,
        building: agent ? mapAgentBuilding(agent) : sourceBuilding,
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
      id: `${id}:rule:${line.id}`,
      source: id,
      name: line.name || line.id,
      agentId: line.agent ? `${id}:${line.agent}` : null,
      building: line.agent ? mapAgentBuilding(line.agent) : sourceBuilding,
      cronText: line.every || (line.types && line.types.length ? 'event' : 'manual'),
      nextAt: ts(line.next),
      paused: !!line.paused,
      detail: line.paused ? clip(line.paused.reason || 'paused', 80) : '',
    }));

    const agentName = new Map(agents.map(a => [a.sourceId, a.name]));
    const agentFloor = new Map(agents.map(a => [a.sourceId, a.floor]));
    const agentBuilding = new Map(agents.map(a => [a.sourceId, a.building]));
    const events = [];
    for (const run of runs.slice(0, 60)) {
      const at = ts(run.finishedAt, ts(run.claimedAt, ts(run.createdAt, fetchedAt)));
      const summary = clip(run.summary || '', 140);
      events.push({
        id: `${id}:event:run:${run.id}`,
        source: id,
        at,
        kind: 'run.' + (run.state || 'unknown'),
        agentId: `${id}:${run.agent}`,
        agentName: agentName.get(run.agent) || run.agent,
        floor: agentFloor.get(run.agent) || 'ops',
        building: agentBuilding.get(run.agent) || sourceBuilding,
        text: `${run.rule || 'run'} · ${run.state || 'unknown'}${summary ? ' · ' + summary : ''}`,
      });
    }
    for (const card of (Array.isArray(state.recentCards) ? state.recentCards : []).slice(0, 20)) {
      const at = ts(card.closedAt, ts(card.decidedAt, ts(card.createdAt, fetchedAt)));
      events.push({
        id: `${id}:event:card:${card.id}`,
        source: id,
        at,
        kind: 'card.' + (card.state || 'card'),
        agentId: card.agent ? `${id}:${card.agent}` : null,
        agentName: card.agent ? (agentName.get(card.agent) || card.agent) : id,
        floor: card.agent ? (agentFloor.get(card.agent) || 'ops') : null,
        building: card.agent ? (agentBuilding.get(card.agent) || sourceBuilding) : sourceBuilding,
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
          id: `${id}:finished:${run.id}`,
          source: id,
          agentId: `${id}:${run.agent}`,
          agentName: agentName.get(run.agent) || run.agent,
          floor: agentFloor.get(run.agent) || 'ops',
          building: agentBuilding.get(run.agent) || sourceBuilding,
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
      discovery: false,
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
        id,
        label: config.label || 'agent-autoloop',
        state: 'live',
        building: sourceBuilding,
        capabilities: CAPABILITIES,
        detail: `${agents.length} agents · ${routines.length} rules`,
        lastEventAt: events[0]?.at || null,
      },
    };
  }

  async function action(name, body = {}) {
    if (name === 'answer-card') {
      const cardId = parseId(body.cardId, 'cardId');
      const payload = {};
      if (Number.isInteger(body.choice) && body.choice >= 0) payload.choice = body.choice;
      const text = cleanText(body.text);
      if (text) payload.text = text;
      if (payload.choice === undefined && !payload.text) {
        const err = new Error('choice or text required');
        err.status = 400;
        throw err;
      }
      try {
        return await post(`/v1/cards/${cardId}/answer`, payload);
      } catch (err) {
        if (err.status === 404) return { changed: false, handledElsewhere: true };
        throw err;
      }
    }
    if (name === 'approve') {
      const cardId = parseId(body.cardId, 'cardId');
      const state = await fetchState();
      const card = (state.cards || []).find(c => c.id === cardId);
      if (!card) return { changed: false, handledElsewhere: true };
      const choice = Number.isInteger(card.recommend) ? card.recommend : 0;
      try {
        return await post(`/v1/cards/${cardId}/answer`, { choice });
      } catch (err) {
        if (err.status === 404) return { changed: false, handledElsewhere: true };
        throw err;
      }
    }
    if (name === 'resolve-card') {
      const cardId = parseId(body.cardId, 'cardId');
      const reason = cleanText(body.reason, 500);
      if (!reason) {
        const err = new Error('reason required');
        err.status = 400;
        throw err;
      }
      try {
        return await post(`/v1/cards/${cardId}/resolve`, { reason });
      } catch (err) {
        if (err.status === 404) return { changed: false, handledElsewhere: true };
        throw err;
      }
    }
    if (name === 'cancel-run') {
      const runId = parseId(body.runId, 'runId');
      try {
        return await post(`/v1/runs/${runId}/cancel`, {});
      } catch (err) {
        if (err.status === 404) return { changed: false, handledElsewhere: true };
        throw err;
      }
    }
    if (name === 'rule-action') {
      const rule = cleanText(body.rule, 200);
      const verb = String(body.verb || body.action || '');
      if (!rule) {
        const err = new Error('rule required');
        err.status = 400;
        throw err;
      }
      if (!['pause', 'resume', 'run'].includes(verb)) {
        const err = new Error('invalid rule action');
        err.status = 400;
        throw err;
      }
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
      return post(`/v1/rules/${encodeURIComponent(rule)}/${verb}`, payload);
    }
    const err = new Error('unsupported autoloop action');
    err.status = 404;
    throw err;
  }

  return {
    id,
    label: config.label || 'agent-autoloop',
    capabilities: CAPABILITIES,
    building: sourceBuilding,
    snapshot: async () => mapState(await fetchState()),
    action,
  };
}

export function createConnector(opts) {
  return createAutoloopConnector(opts);
}
