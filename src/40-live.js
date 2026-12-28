/* ─────────────────────────────────────────────────────────────
   Live layer — snapshots and autoloop actions via the Tower Bridge
   ───────────────────────────────────────────────────────────── */

function initLiveWorld() {
  S.live = true;
  S.liveReady = false;
  S.liveError = null;
  S.liveDegraded = false;
  S.liveUpdatedAt = 0;
  S.liveSources = [];
  S.liveSpend = null;
  S.liveSnapshot = null;
  S.liveBuildings = [];
  S.now = Date.now();
  S.dayStart = dayStartOf(S.now);
  S.floors = CONFIG.departments.map((d, i) => ({
    ...d, index: i, agents: [], spots: FLOOR_SPOTS[d.id],
  }));
  S.agents = [];
  S.feed = [];
  S.finished = [];
  S.routines = [];
  S.view = { floor: null, agentId: null };
  S.replyOpen = null;
}

function liveFloorIndex(id) {
  const i = S.floors.findIndex(f => f.id === id);
  return i >= 0 ? i : 0;
}

function liveTaskFor(agent, tasks) {
  const list = tasks.filter(t => t.agentId === agent.id);
  const active = list.find(t => t.state === 'running' || t.state === 'failed');
  if (!active) return null;
  const steps = (active.steps || []).map(st => ({
    kind: 'think',
    label: st.label || active.state,
    spot: agent.seat,
    dur: 1,
    t: 1,
    arrived: true,
    asked: false,
  }));
  if (!steps.length) {
    steps.push({ kind: 'think', label: active.state || 'working', spot: agent.seat, dur: 1, t: 1, arrived: true, asked: false });
  }
  const rawIdx = Number.isInteger(active.idx) ? active.idx : steps.length - 1;
  return {
    id: active.id,
    title: active.title || 'Live task',
    startedAt: active.startedAt || S.now,
    tokens: active.tokens || 0,
    cost: active.cost || 0,
    steps,
    idx: Math.max(0, Math.min(steps.length - 1, rawIdx)),
    answered: active.input || '',
  };
}

function liveQuestionFor(agent, questions) {
  const q = questions.find(item => item.agentId === agent.id && item.state === 'open');
  if (!q) return null;
  return {
    id: q.id,
    source: q.source || 'autoloop',
    text: q.body ? `${q.title} — ${q.body}` : q.title,
    approve: '',
    skip: '',
    replies: q.options || [],
    recommended: Number.isInteger(q.recommended) ? q.recommended : null,
    rule: q.rule || '',
    askedAt: q.createdAt || S.now,
    floor: agent.floor,
    agentId: agent.id,
  };
}

function liveEventItem(event) {
  const floorIdx = event.floor ? S.floors.findIndex(f => f.id === event.floor) : -1;
  return {
    id: event.id,
    at: event.at || S.now,
    agentId: event.agentId || null,
    agentName: event.agentName || '',
    floor: floorIdx >= 0 ? floorIdx : null,
    source: event.source || null,
    building: event.building || null,
    text: event.text || '',
    rawBody: event.text || '',
    meta: null,
    kind: event.kind || 'info',
  };
}

function applyLiveSnapshot(snap) {
  if (!snap || !Array.isArray(snap.agents)) return;
  const previousAgent = S.view.agentId;
  const previousFloor = S.view.floor;
  const wasReady = S.liveReady;

  S.liveSnapshot = snap;
  S.liveSources = Array.isArray(snap.sources) ? snap.sources : [];
  S.liveBuildings = Array.isArray(snap.buildings) ? snap.buildings : [];
  S.liveSpend = snap.spend || null;
  S.liveError = null;
  S.liveDegraded = !!snap.degraded || (snap.sources || []).some(s => s.state !== 'live');
  S.liveUpdatedAt = Date.now();
  S.now = Date.now();
  S.replyOpen = null;

  S.floors = CONFIG.departments.map((d, i) => ({
    ...d, index: i, agents: [], spots: FLOOR_SPOTS[d.id],
  }));
  S.agents = [];

  const tasks = Array.isArray(snap.tasks) ? snap.tasks : [];
  const questions = Array.isArray(snap.questions) ? snap.questions : [];

  snap.agents.forEach((ra, idx) => {
    const floor = liveFloorIndex(ra.floor);
    const f = S.floors[floor];
    const slot = f.agents.length;
    const xs = f.id === 'hq' ? DESK_X.hq : DESK_X.default;
    const deskX = xs[slot % xs.length];
    const agent = {
      id: ra.id,
      source: ra.source,
      sourceId: ra.sourceId || null,
      agentKey: ra.agentKey || null,
      building: ra.building || null,
      capabilities: ra.capabilities || [],
      sources: ra.sources || [ra.source],
      installed: ra.installed !== false,
      name: ra.name || ra.id,
      job: ra.role || 'agent',
      floor,
      atFloor: floor,
      modelKey: 'pro',
      modelName: ra.modelName || ra.role || 'Live',
      modelShort: ra.modelShort || 'live',
      accent: ra.accent || f.accent,
      isFixer: false,
      deskX,
      seat: { x: deskX + 10, y: SPOT_Y },
      pos: { x: deskX + 10, y: SPOT_Y },
      state: ra.status || 'resting',
      task: null,
      question: null,
      stuck: null,
      trip: null,
      idle: null,
      reaction: null,
      bubble: null,
      queuedTask: null,
      tokensToday: ra.tokens || 0,
      liveCost: ra.cost || 0,
      walkPhase: rand(0, 6),
      blinkAt: S.now + rand(2000, 6000),
      blinking: 0,
      fidget: rand(0, 100),
      lastFeedAt: 0,
      recent: [],
      startIndex: idx,
    };

    const task = liveTaskFor(agent, tasks);
    if (task) agent.task = task;

    const question = liveQuestionFor(agent, questions);
    if (question) {
      agent.question = question;
      agent.state = 'waiting';
    }

    if (ra.status === 'stuck') {
      agent.state = 'stuck';
      agent.stuck = {
        id: 'live-' + ra.id,
        reason: ra.stuckReason || lx('Agent needs attention', '智能体需要关注'),
        fix: ra.stuckFix || lx('Inspect the source', '检查数据源'),
        since: ra.stuckSince || S.now,
        fixing: false,
      };
    }

    const recent = (snap.events || []).filter(e => e.agentId === agent.id).slice(0, 8).map(liveEventItem);
    agent.recent = recent;
    f.agents.push(agent);
    S.agents.push(agent);
  });

  S.finished = (snap.finished || []).map(item => ({
    id: item.id,
    agentId: item.agentId,
    agentName: item.agentName || (agentById(item.agentId)?.name || ''),
    floor: liveFloorIndex(item.floor),
    title: item.title || 'task',
    output: item.output || '',
    runtime: item.runtime || 0,
    cost: item.cost || 0,
    tokens: item.tokens || 0,
    input: item.input || '—',
    at: item.at || S.now,
  }));

  S.routines = (snap.routines || []).map(r => {
    const a = agentById(r.agentId);
    return {
      id: r.id,
      name: r.name || r.id,
      agentName: a ? a.name : (r.agentId || '—'),
      agentId: r.agentId || null,
      source: r.source || 'autoloop',
      building: r.building || null,
      cadence: 'cron',
      cronText: r.cronText || lx('event', '事件'),
      every: r.cronText || '',
      title: r.name || r.id,
      enabled: !r.paused,
      nextRun: r.nextAt || 0,
    };
  });

  S.feed = (snap.events || []).map(liveEventItem).sort((a, b) => b.at - a.at).slice(0, 90);

  if (S.liveBubble) {
    if (S.liveBubble.until > Date.now()) {
      const a = agentById(S.liveBubble.agentId);
      if (a) a.bubble = { text: S.liveBubble.text, until: S.liveBubble.until };
    } else {
      S.liveBubble = null;
    }
  }
  if (S.camera.agentFocus && !agentById(S.camera.agentFocus)) S.camera.agentFocus = null;

  if (previousAgent) {
    const a = agentById(previousAgent);
    if (a) {
      S.view.agentId = a.id;
      S.view.floor = a.floor;
    } else {
      S.view.agentId = null;
      S.view.floor = previousFloor != null && S.floors[previousFloor] ? previousFloor : null;
    }
  } else {
    S.view.agentId = null;
    S.view.floor = previousFloor != null && S.floors[previousFloor] ? previousFloor : null;
  }

  S.liveReady = true;
  if (!wasReady) {
    computeFit();
    applyCameraTarget(true);
  }
  renderUI(true);
  updateClock();
  if (S.chat.open) {
    updateChatChrome();
    renderChatFull();
  }
}

function bridgeUrl(pathname) {
  return (S.bridgeBase || '') + pathname;
}

function sanitizeBridgeBase(raw) {
  const s = String(raw || '').trim().replace(/\/+$/, '');
  if (!s) return '';
  try {
    const u = new URL(s);
    const loopback = u.hostname === '127.0.0.1' || u.hostname === 'localhost' || u.hostname === '::1' || u.hostname === '[::1]';
    if (u.protocol === 'https:' || (u.protocol === 'http:' && loopback)) {
      return u.origin;
    }
  } catch (_) {}
  return '';
}

async function refreshLive() {
  try {
    const res = await fetch(bridgeUrl('/api/tower/snapshot'), { cache: 'no-store' });
    if (!res.ok) {
      if ((res.status === 404 || res.status === 405) && !S.liveReady && !S.forceLive) {
        fallbackToSimulation();
        return;
      }
      throw new Error('snapshot ' + res.status);
    }
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (!ct.includes('application/json')) {
      if (!S.liveReady && !S.forceLive) {
        fallbackToSimulation();
        return;
      }
      throw new Error('non-json snapshot');
    }
    const snap = await res.json();
    applyLiveSnapshot(snap);
  } catch (_) {
    if (!S.live) return;
    const first = !S.liveError;
    S.liveError = 'offline';
    S.liveDegraded = true;
    S.liveUpdatedAt = Date.now();
    renderUI(true);
    updateClock();
    if (first && typeof BUS.toast === 'function') BUS.toast(t('Bridge offline'));
  }
}

function stopLive() {
  if (S.liveTimer) { clearInterval(S.liveTimer); S.liveTimer = null; }
  if (S.liveES) { try { S.liveES.close(); } catch (_) {} S.liveES = null; }
  window.removeEventListener('online', refreshLive);
}

function fallbackToSimulation() {
  stopLive();
  S.live = false;
  S.liveReady = false;
  S.liveError = null;
  S.liveDegraded = false;
  S.simDemo = true;
  initWorld();
  computeFit();
  applyCameraTarget(true);
  renderUI(true);
  updateClock();
}

async function probeBridgeOrigin(base, timeoutMs = 1500) {
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
  try {
    const res = await fetch((base || '') + '/api/tower/health', {
      cache: 'no-store',
      signal: ctrl ? ctrl.signal : undefined,
    });
    if (!res.ok) return false;
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (!ct.includes('application/json')) return false;
    const data = await res.json();
    return !!(data && data.ok === true && Array.isArray(data.sources));
  } catch (_) {
    return false;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function probeBridge(timeoutMs = 2400) {
  if (location.protocol === 'file:') return null;
  const params = new URLSearchParams(location.search);
  const explicit = sanitizeBridgeBase(params.get('bridge'));
  const candidates = [];
  if (explicit) candidates.push(explicit);
  if (isLoopbackHost()) {
    candidates.push('');
  } else {
    // On remote static hosts (e.g. Vercel), check local loopback Bridge first so
    // the owner's machine upgrades immediately without waiting on a remote 404.
    candidates.push('http://127.0.0.1:4174', 'http://localhost:4174', '');
  }
  const unique = Array.from(new Set(candidates));
  for (const base of unique) {
    if (await probeBridgeOrigin(base, timeoutMs)) return base;
  }
  return null;
}

function isLoopbackHost() {
  const h = String(location.hostname || '').toLowerCase();
  return h === '127.0.0.1' || h === 'localhost' || h === '::1' || h === '[::1]';
}

function startLive() {
  refreshLive();
  if (S.liveTimer) clearInterval(S.liveTimer);
  S.liveTimer = setInterval(refreshLive, 5000);
  if (typeof EventSource !== 'undefined') {
    try {
      const es = new EventSource(bridgeUrl('/api/tower/stream'));
      es.onmessage = event => {
        try { applyLiveSnapshot(JSON.parse(event.data)); } catch (_) {}
      };
      es.onerror = () => { /* polling remains the fallback */ };
      S.liveES = es;
    } catch (_) {}
  }
  window.addEventListener('online', refreshLive);
}

function liveBubble(agent, text, ms = 2600) {
  if (!agent) return;
  const until = Date.now() + ms;
  S.liveBubble = { agentId: agent.id, text, until };
  agent.bubble = { text, until };
}

function celebrateLiveAgent(agent, text) {
  if (!agent) return;
  liveBubble(agent, text, 5000);
  S.view.agentId = agent.id;
  S.view.floor = agent.floor;
  S.replyOpen = null;
  S.camera.agentFocus = agent.id;
  S.camera.agentFocusFactor = 4;
  if (S.layout.mobile) closeSheets();
  applyCameraTarget(false);
  renderUI(true);
}

function liveCaps(sourceId) {
  const source = S.liveSources.find(s => s.id === sourceId);
  return Array.isArray(source?.capabilities) ? source.capabilities : [];
}

function liveCan(sourceId, capability) {
  if (S.liveError) return false;
  const source = S.liveSources.find(s => s.id === sourceId);
  return !!source && source.state === 'live' && liveCaps(sourceId).includes(capability);
}

function findLiveQuestion(id) {
  for (const agent of S.agents) {
    if (agent.question && agent.question.id === id) return { agent, question: agent.question };
  }
  return null;
}

function actionDone(data, okText) {
  if (data && data.result && data.result.changed === false) {
    BUS.toast(t('Already handled elsewhere'));
  } else {
    BUS.toast(okText);
  }
}

function liveAction(action, payload) {
  const key = (typeof crypto !== 'undefined' && crypto.randomUUID)
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return fetch(bridgeUrl('/api/tower/actions/' + action), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Idempotency-Key': key },
    body: JSON.stringify({ ...payload, idempotencyKey: key }),
  }).then(async res => {
    let data = null;
    try { data = await res.json(); } catch (_) {}
    if (!res.ok) throw new Error((data && data.error) || `HTTP ${res.status}`);
    await refreshLive();
    return data;
  });
}

async function liveAnswerCard(question, choice, text) {
  const source = question.source || 'autoloop';
  if (!liveCan(source, 'answer-card')) {
    BUS.toast(t('Read-only view — actions are not enabled yet.'));
    return;
  }
  const payload = { cardId: question.id, source };
  if (Number.isInteger(choice) && choice >= 0) payload.choice = choice;
  if (text) payload.text = text;
  if (payload.choice === undefined && !payload.text) {
    BUS.toast(t('Choice required'));
    return;
  }
  const agent = agentById(question.agentId);
  const phrase = lx('Got it — starting work~', '收到，开始干活～');
  if (agent) celebrateLiveAgent(agent, phrase);
  try {
    const data = await liveAction('answer-card', payload);
    if (agent) liveBubble(agent, phrase, 5000);
    actionDone(data, t('Answer sent'));
  } catch (err) {
    liveBubble(agent, lx('Action failed', '操作失败'));
    BUS.toast(`${t('Action failed')}: ${err.message}`);
  }
}

async function liveApproveCard(question) {
  const source = question.source || 'autoloop';
  if (!liveCan(source, 'approve')) {
    BUS.toast(t('Read-only view — actions are not enabled yet.'));
    return;
  }
  const agent = agentById(question.agentId);
  const phrase = lx('Got it — starting work~', '收到，开始干活～');
  if (agent) celebrateLiveAgent(agent, phrase);
  try {
    const data = await liveAction('approve-card', { source, cardId: question.id });
    if (agent) liveBubble(agent, phrase, 5000);
    actionDone(data, t('Answer sent'));
  } catch (err) {
    liveBubble(agent, lx('Action failed', '操作失败'));
    BUS.toast(`${t('Action failed')}: ${err.message}`);
  }
}

async function liveResolveCard(question, reason) {
  if (!reason) return;
  const source = question.source || 'autoloop';
  if (!liveCan(source, 'resolve-card')) {
    BUS.toast(t('Read-only view — actions are not enabled yet.'));
    return;
  }
  const agent = agentById(question.agentId);
  const phrase = lx('Got it — closing it~', '收到，已结案～');
  if (agent) celebrateLiveAgent(agent, phrase);
  try {
    const data = await liveAction('resolve-card', { source, cardId: question.id, reason });
    if (agent) liveBubble(agent, phrase, 5000);
    actionDone(data, t('Card resolved'));
  } catch (err) {
    liveBubble(agent, lx('Action failed', '操作失败'));
    BUS.toast(`${t('Action failed')}: ${err.message}`);
  }
}

async function liveCancelTask(agent) {
  if (!agent || !agent.task || !agent.task.id) return;
  const source = agent.source || agent.task.source || 'autoloop';
  if (!liveCan(source, 'cancel-run')) {
    BUS.toast(t('Read-only view — actions are not enabled yet.'));
    return;
  }
  const phrase = lx('Got it — stopping~', '收到，先停下～');
  celebrateLiveAgent(agent, phrase);
  try {
    const data = await liveAction('cancel-run', { source, runId: agent.task.id });
    liveBubble(agent, phrase, 5000);
    actionDone(data, t('Run cancelled'));
  } catch (err) {
    liveBubble(agent, lx('Action failed', '操作失败'));
    BUS.toast(`${t('Action failed')}: ${err.message}`);
  }
}

async function liveRuleAction(rule, action) {
  if (!rule) return;
  const r = S.routines.find(x => x.name === rule);
  const source = r?.source || 'autoloop';
  if (!liveCan(source, 'rule-action')) {
    BUS.toast(t('Read-only view — actions are not enabled yet.'));
    return;
  }
  const agent = r ? agentById(r.agentId) : null;
  const phrase = action === 'pause'
    ? lx('Got it — pausing~', '收到，先暂停～')
    : action === 'resume'
      ? lx('Got it — back to work~', '收到，继续干活～')
      : lx('Got it — starting work~', '收到，开始干活～');
  if (agent) celebrateLiveAgent(agent, phrase);
  try {
    const data = await liveAction('rule-action', { source, rule, action });
    if (agent) liveBubble(agent, phrase, 5000);
    actionDone(data, t('Rule updated'));
  } catch (err) {
    liveBubble(agent, lx('Action failed', '操作失败'));
    BUS.toast(`${t('Action failed')}: ${err.message}`);
  }
}
