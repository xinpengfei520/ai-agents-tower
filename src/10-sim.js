/* ─────────────────────────────────────────────────────────────
   Simulation — tasks, walking, questions, fixes, elevator, spend
   ───────────────────────────────────────────────────────────── */

const DESK_X = { hq: [32, 86], default: [14, 48, 82, 116] };
const SPOT_Y = 30;
const LIFT_X = PLATE_W + 18;
const LIFT_Y = 14;
const LIFT_STOP_Z = i => i * PITCH + SLAB;

const FLOOR_SPOTS = {
  ops: {
    render: { x: 110, y: 53 }, think: { x: 28, y: 46 },
    coffee: { x: 48, y: 43 }, sofa: { x: 68, y: 51 }, plant: { x: 142, y: 58 },
    chat: { x: 82, y: 55 }, nap: { x: 68, y: 51 },
  },
  research: {
    render: { x: 96, y: 37 }, think: { x: 20, y: 42 },
    coffee: { x: 26, y: 48 }, sofa: { x: 112, y: 57 }, plant: { x: 142, y: 58 },
    chat: { x: 120, y: 51 }, nap: { x: 112, y: 57 },
  },
  content: {
    render: { x: 126, y: 45 }, think: { x: 18, y: 46 },
    coffee: { x: 38, y: 46 }, sofa: { x: 66, y: 55 }, plant: { x: 144, y: 60 },
    chat: { x: 84, y: 53 }, nap: { x: 66, y: 55 },
  },
  studio: {
    render: { x: 86, y: 40 }, think: { x: 56, y: 53 },
    coffee: { x: 132, y: 45 }, sofa: { x: 74, y: 58 }, plant: { x: 142, y: 58 },
    chat: { x: 106, y: 51 }, nap: { x: 74, y: 58 },
  },
  code: {
    render: { x: 26, y: 42 }, think: { x: 72, y: 40 },
    coffee: { x: 30, y: 55 }, sofa: { x: 118, y: 51 }, plant: { x: 144, y: 58 },
    chat: { x: 100, y: 55 }, nap: { x: 118, y: 51 },
  },
  hq: {
    render: { x: 76, y: 38 }, think: { x: 70, y: 55 },
    coffee: { x: 126, y: 44 }, sofa: { x: 26, y: 57 }, plant: { x: 140, y: 58 },
    chat: { x: 110, y: 53 }, nap: { x: 26, y: 57 },
  },
};

const lift = {
  z: LIFT_STOP_Z(0), targetZ: LIFT_STOP_Z(0), floor: 0,
  state: 'idle', riders: [], queue: [], timer: 0, doors: 0, speed: 92,
};

/* ─── derived helpers ──────────────────────────────────────── */
const agentsOn = floorIdx => S.agents.filter(a => a.floor === floorIdx);
const openQuestions = () => S.agents.filter(a => a.question && a.state === 'waiting').sort((a, b) => a.question.askedAt - b.question.askedAt);
const stuckAgents = () => S.agents.filter(a => a.state === 'stuck' && a.stuck);
const agentById = id => S.agents.find(a => a.id === id);
const modelOf = a => MODELS[a.modelKey];
const modelLabel = a => a.modelName || modelOf(a).name;
const modelShortLabel = a => a.modelShort || modelOf(a).short;
const agentSpend = a => S.live ? (a.liveCost || 0) : a.tokensToday / 1e6 * modelOf(a).price;
const agentBurnPerHour = a => {
  if (S.live || a.state === 'resting' || a.state === 'stuck') return 0;
  const m = modelOf(a);
  return m.rate * m.price * 0.0036;
};
const totalSpend = () => {
  if (S.live && S.liveSpend && S.liveSpend.local) return Number(S.liveSpend.today) || 0;
  return S.agents.reduce((s, a) => s + agentSpend(a), 0);
};
const totalTokensToday = () => {
  if (S.live && S.liveSpend && S.liveSpend.local) return Number(S.liveSpend.tokensToday) || 0;
  return S.agents.reduce((s, a) => s + (a.tokensToday || 0), 0);
};
const floorSpend = i => agentsOn(i).reduce((s, a) => s + agentSpend(a), 0);
const burnNow = () => S.agents.reduce((s, a) => s + agentBurnPerHour(a), 0);
const remainingWorkSeconds = () => {
  const d = new Date(S.now);
  const end = new Date(S.now); end.setHours(22, 0, 0, 0);
  return Math.max(0, (end - d) / 1000);
};
const projectedSpend = () => S.live ? totalSpend() : totalSpend() + burnNow() / 3600 * remainingWorkSeconds() * 0.82;
const statusCounts = () => {
  const c = { working: 0, waiting: 0, stuck: 0, resting: 0 };
  for (const a of S.agents) c[a.state] = (c[a.state] || 0) + 1;
  return c;
};
const floorStatus = i => {
  const list = agentsOn(i);
  if (list.some(a => a.state === 'stuck')) return 'stuck';
  if (list.some(a => a.state === 'waiting')) return 'waiting';
  if (list.some(a => a.state === 'working')) return 'working';
  return 'resting';
};

/* ─── initialization ───────────────────────────────────────── */
function initWorld() {
  S.now = Date.now();
  S.dayStart = dayStartOf(S.now);
  S.floors = CONFIG.departments.map((d, i) => ({
    ...d, index: i, agents: [], spots: FLOOR_SPOTS[d.id],
  }));
  S.agents = [];
  CONFIG.agents.forEach((def, idx) => {
    const floorIdx = S.floors.findIndex(f => f.id === def.floor);
    const f = S.floors[floorIdx];
    const slot = f.agents.length;
    const xs = def.floor === 'hq' ? DESK_X.hq : DESK_X.default;
    const deskX = xs[slot % xs.length];
    const agent = {
      id: newId('a'), name: def.name, job: def.job, floor: floorIdx, atFloor: floorIdx,
      modelKey: def.model || 'pro', accent: def.accent || f.accent,
      isFixer: !!def.fixer, deskX, seat: { x: deskX + 10, y: SPOT_Y },
      pos: { x: deskX + 10, y: SPOT_Y },
      state: 'working', task: null, question: null, stuck: null, trip: null,
      idle: null, reaction: null, bubble: null, queuedTask: null,
      tokensToday: 0, walkPhase: rand(0, 6), blinkAt: S.now + rand(2000, 6000), blinking: 0,
      fidget: rand(0, 100), lastFeedAt: 0, recent: [],
      startIndex: idx,
    };
    f.agents.push(agent);
    S.agents.push(agent);
  });

  seedAgentStates();
  seedSpend();
  seedFinished();
  seedFeed();
  buildRoutines();
}

function makeStep(agent, kind) {
  const floorId = S.floors[agent.floor].id;
  const spots = S.floors[agent.floor].spots;
  let spot = agent.seat;
  if (kind === 'render') spot = spots.render;
  else if (kind === 'think') spot = chance(0.55) ? spots.think : agent.seat;
  else if (kind === 'ask') spot = agent.seat;
  const d = STEP_STYLE[kind].dur;
  return {
    kind, label: pick(STEP_LABELS[kind]), spot, dur: rand(d[0], d[1]),
    t: 0, arrived: false, asked: false,
  };
}

function weightedKind(floorId) {
  const w = STEP_WEIGHTS[floorId] || STEP_WEIGHTS.ops;
  let total = 0;
  for (const k in w) total += w[k];
  let r = Math.random() * total;
  for (const k in w) { r -= w[k]; if (r <= 0) return k; }
  return 'think';
}

function buildTask(agent, title) {
  const floorId = S.floors[agent.floor].id;
  const n = randi(3, 4);
  const steps = [];
  for (let i = 0; i < n; i++) steps.push(makeStep(agent, weightedKind(floorId)));
  if (chance(0.42) && !steps.some(s => s.kind === 'ask')) {
    const at = randi(1, steps.length - 1);
    steps.splice(at, 0, makeStep(agent, 'ask'));
  }
  return {
    id: newId('task'), title: title || pick(TASKS[floorId]), steps,
    idx: 0, startedAt: S.now, tokens: 0, answered: null, awaiting: false,
  };
}

function startTask(agent, forcedTitle) {
  if (!agent || agent.state === 'stuck' || agent.state === 'waiting') return false;
  if (agent.trip) return false;
  agent.state = 'working';
  agent.idle = null;
  agent.reaction = null;
  agent.bubble = null;
  agent.task = buildTask(agent, forcedTitle);
  beginStep(agent);
  addFeed(agent, `started ${agent.task.title}`, 'start', { k: 'start', task: agent.task.title });
  BUS.dirty();
  return true;
}

function beginStep(agent) {
  const task = agent.task;
  if (!task) return;
  const st = task.steps[task.idx];
  if (!st) return;
  st.t = 0;
  st.arrived = dist(agent.pos, st.spot) < 2.5;
  st.asked = false;
  task.awaiting = false;
  if (st.kind === 'ask' && !st.arrived) {
    // arrival handler creates the question
  }
}

function completeStep(agent) {
  const task = agent.task;
  if (!task) return;
  task.idx += 1;
  task.awaiting = false;
  if (task.idx >= task.steps.length) { finishTask(agent); return; }
  if (chance(0.012) && Math.abs(agent.atFloor - agent.floor) < 0.01 && !agent.trip && lift.queue.length === 0 && lift.riders.length === 0) {
    if (startErrand(agent)) return;
  }
  beginStep(agent);
}

function finishTask(agent) {
  const task = agent.task;
  if (!task) return;
  const runtime = Math.max(4, (S.now - task.startedAt) / 1000);
  const mon = modelOf(agent);
  const cost = task.tokens / 1e6 * mon.price;
  const out = pick(OUTPUTS);
  const item = {
    id: newId('fin'), agentId: agent.id, agentName: agent.name, floor: agent.floor,
    title: task.title, output: out, runtime, cost, tokens: task.tokens,
    input: task.answered || '—', at: S.now,
  };
  S.finished.unshift(item);
  if (S.finished.length > 30) S.finished.pop();
  addFeed(agent, `finished ${task.title} · ${fmtDuration(runtime)}`, 'done', { k: 'done', task: task.title, sec: runtime });
  agent.task = null;
  agent.state = 'resting';
  agent.idle = null;
  agent.linger = agent.reaction ? 2.2 : 0.7;
  if (agent.queuedTask) {
    const t = agent.queuedTask;
    agent.queuedTask = null;
    setTimeout(() => startTask(agent, t), 1600);
  }
  BUS.dirty();
  BUS.chatSync();
}

function startIdle(agent, afterTask) {
  const spots = S.floors[agent.floor].spots;
  const types = ['coffee', 'sofa', 'plant', 'chat', 'nap', 'coffee', 'sofa'];
  const type = pick(types);
  agent.state = 'resting';
  const base = spots[type] || spots.sofa;
  const ox = ((agent.startIndex * 7) % 5 - 2) * 1.7;
  const oy = ((agent.startIndex * 11) % 5 - 2) * 1.1;
  agent.idle = {
    type, t: afterTask ? rand(0, 4) : 0, dur: rand(16, 34),
    spot: { x: clamp(base.x + ox, 8, PLATE_W - 8), y: clamp(base.y + oy, 8, PLATE_D - 6) }, arrived: false,
  };
}

function updateAgent(agent, dt) {
  // ambient
  agent.walkPhase += dt * 7;
  if (S.now > agent.blinkAt) { agent.blinking = 0.14; agent.blinkAt = S.now + rand(3200, 8200); }
  agent.blinking = Math.max(0, agent.blinking - dt);

  if (agent.reaction) {
    agent.reaction.t += dt;
    if (agent.reaction.t > agent.reaction.dur) agent.reaction = null;
  }
  if (agent.bubble && S.now > agent.bubble.until) agent.bubble = null;

  if (agent.state === 'waiting') {
    accrueTokens(agent, dt, 'ask', 0.42);
    return;
  }
  if (agent.state === 'stuck') {
    if (agent.stuck && !agent.stuck.fixing && S.now >= agent.stuck.until) recoverStuck(agent, false);
    return;
  }
  if (agent.trip) { updateTrip(agent, dt); return; }
  if (agent.state === 'resting') {
    if (agent.linger > 0) { agent.linger -= dt; return; }
    if (!agent.idle) startIdle(agent, true);
    else updateIdle(agent, dt);
    return;
  }
  if (agent.state === 'working') { updateTask(agent, dt); }
}

function updateTask(agent, dt) {
  const task = agent.task;
  if (!task) { startTask(agent); return; }
  const st = task.steps[task.idx];
  if (!st) { finishTask(agent); return; }
  if (!st.arrived) {
    if (moveToward(agent, st.spot, dt, 22)) {
      st.arrived = true;
      onArrive(agent, st);
    }
    return;
  }
  if (st.kind === 'ask') return; // waiting for the question to resolve
  st.t += dt;
  accrueTokens(agent, dt, st.kind, 1);
  if (st.t >= st.dur) completeStep(agent);
}

function onArrive(agent, st) {
  if (st.kind === 'ask') {
    if (openQuestions().length >= S.qCap) {
      st.kind = 'think';
      st.label = pick(STEP_LABELS.think);
      st.dur = rand(3, 5);
      st.t = 0;
      return;
    }
    st.asked = true;
    createQuestion(agent, st);
    return;
  }
  const risk = st.kind === 'code' ? 0.07 : st.kind === 'render' ? 0.06 : st.kind === 'browse' ? 0.035 : 0.012;
  if (chance(risk)) maybeStuck(agent);
}

function createQuestion(agent, st) {
  const open = new Set(openQuestions().map(a => a.question.text));
  const pool = QUESTIONS.filter(q => !open.has(q.text));
  const qd = pick(pool.length ? pool : QUESTIONS);
  const q = {
    id: newId('q'), text: qd.text, approve: qd.approve, skip: qd.skip,
    replies: qd.replies, askedAt: S.now, floor: agent.floor, agentId: agent.id,
  };
  agent.question = q;
  agent.state = 'waiting';
  addFeed(agent, `asks · ${esc(q.text)}`, 'ask', { k: 'ask', q: q.text });
  BUS.dirty();
  BUS.chatSync();
}

function answerQuestion(agent, kind, text) {
  if (S.live) {
    BUS.toast(lx('Read-only view — actions are not enabled yet.', '只读视图 — 暂未开放操作。'));
    return false;
  }
  if (!agent || !agent.question) return false;
  const active = typeof document !== 'undefined' ? document.activeElement : null;
  if (active && active.classList && active.classList.contains('reply-input')) active.blur();
  const q = agent.question;
  let result, input;
  if (kind === 'approve') {
    result = `Approved · ${q.approve}`;
    input = `Approved · ${q.approve}`;
    agent.reaction = { type: 'approve', t: 0, dur: 2.6 };
  } else if (kind === 'skip') {
    result = `Skipped · ${q.skip}`;
    input = `Skipped · ${q.skip}`;
    agent.reaction = { type: 'skip', t: 0, dur: 2.4 };
  } else {
    const note = (text || 'Looks good').trim().slice(0, 80);
    result = `Replied · “${note}”`;
    input = `Replied · “${note}”`;
    agent.reaction = { type: 'note', t: 0, dur: 4.2, text: note };
  }
  agent.question = null;
  agent.state = 'working';
  if (agent.task) agent.task.answered = input;
  addFeed(agent, result, kind === 'skip' ? 'skip' : 'answer', { k: 'result', result });
  BUS.resolveAction('q:' + q.id, result);
  BUS.toast(resultText(result));
  BUS.dirty();
  BUS.chatSync();
  if (agent.task) completeStep(agent);
  return true;
}

/* ─── stuck + repair ──────────────────────────────────────── */
function maybeStuck(agent) {
  if (stuckAgents().length >= S.stuckCap) return false;
  const used = new Set(stuckAgents().map(a => a.stuck.reason));
  const pool = STUCK.filter(s => !used.has(s.reason));
  const s = pick(pool.length ? pool : STUCK);
  agent.state = 'stuck';
  agent.question = null;
  agent.stuck = {
    id: newId('s'), reason: s.reason, fix: s.fix, since: S.now,
    until: S.now + rand(150, 240) * 1000, fixing: false, fixerId: null,
  };
  addFeed(agent, `stuck · ${esc(s.reason)}`, 'stuck', { k: 'stuck', reason: s.reason });
  BUS.dirty();
  BUS.chatSync();
  return true;
}

function recoverStuck(agent, byFixer, fixer) {
  if (!agent.stuck) return;
  const reason = agent.stuck.reason;
  const stuckId = agent.stuck.id;
  agent.stuck = null;
  agent.state = 'working';
  agent.reaction = { type: 'approve', t: 0, dur: 2.2 };
  if (agent.task) { agent.task.steps[agent.task.idx].t = 0; }
  addFeed(agent, byFixer ? `repaired by ${fixer ? fixer.name : 'Ops'} · ${esc(reason)}` : 'recovered on retry', 'fix', byFixer ? { k: 'repaired', fixer: fixer ? fixer.name : null, reason } : { k: 'recovered' });
  BUS.resolveAction('fix:' + agent.id + ':' + stuckId, byFixer ? 'Fixed · back to work' : 'Recovered on retry');
  BUS.toast(isZh() ? `${agent.name} ${byFixer ? '已修复 · 继续工作' : '重试后恢复'}` : `${agent.name} ${byFixer ? 'repaired · back to work' : 'recovered on retry'}`);
  BUS.dirty();
  BUS.chatSync();
}

function pickFixer(exclude) {
  const ready = S.agents.filter(a =>
    a.floor === 0 && a.id !== exclude.id && !a.stuck && a.state !== 'waiting' &&
    a.state !== 'stuck' && !a.trip && !a.question
  );
  return ready.find(a => a.isFixer) || ready[0] || null;
}

function requestFix(agent) {
  if (S.live) {
    BUS.toast(lx('Read-only view — actions are not enabled yet.', '只读视图 — 暂未开放操作。'));
    return false;
  }
  if (!agent || !agent.stuck) return false;
  if (agent.stuck.fixing) return true;
  const fixer = pickFixer(agent);
  if (!fixer) {
    BUS.toast(isZh() ? '运维正忙 — 稍后自动重试' : 'Ops is tied up — retrying in a moment');
    return false;
  }
  agent.stuck.fixing = true;
  agent.stuck.fixerId = fixer.id;
  agent.stuck.until = Math.max(agent.stuck.until, S.now + 60000);
  startTrip(fixer, {
    kind: 'fix', targetAgentId: agent.id, destFloor: agent.atFloor,
    destPoint: { x: agent.pos.x + 8, y: agent.pos.y + 4 },
  });
  addFeed(agent, `fixer dispatched · ${fixer.name} en route`, 'dispatch', { k: 'dispatch', fixer: fixer.name });
  BUS.toast(isZh() ? `${fixer.name} 正在前往 ${agent.name}` : `${fixer.name} is heading to ${agent.name}`);
  BUS.resolveAction('fix:' + agent.id + ':' + agent.stuck.id, `${fixer.name} en route`);
  BUS.dirty();
  return true;
}

/* ─── trips & elevator ────────────────────────────────────── */
function liftApproach() { return { x: PLATE_W - 8, y: 22 }; }
function liftExit() { return { x: PLATE_W - 10, y: 24 }; }

function startTrip(agent, opts) {
  if (!agent || agent.trip) return false;
  if (agent.state === 'stuck' || agent.state === 'waiting') return false;
  const homeFloor = agent.atFloor;
  agent.trip = {
    kind: opts.kind, leg: 'out', phase: 'toLift', homeFloor,
    destFloor: opts.destFloor, destPoint: opts.destPoint || liftApproach(),
    targetAgentId: opts.targetAgentId || null, timer: 0,
    startedAt: S.now,
  };
  agent.state = 'working';
  agent.idle = null;
  if (Math.abs(homeFloor - opts.destFloor) < 0.01) {
    agent.trip.phase = 'toDest';
  } else {
    agent.trip.phase = 'toLift';
  }
  return true;
}

function startErrand(agent) {
  if (agent.trip) return false;
  const options = S.floors.map(f => f.index).filter(i => i !== agent.atFloor);
  if (!options.length) return false;
  const destFloor = pick(options);
  const spots = S.floors[destFloor].spots;
  const destPoint = chance(0.5) ? spots.think : { x: rand(30, 120), y: rand(36, 56) };
  const ok = startTrip(agent, { kind: 'errand', destFloor, destPoint });
  if (ok) addFeed(agent, `heads up to ${S.floors[destFloor].name}`, 'trip', { k: 'trip', floor: destFloor });
  return ok;
}

function updateTrip(agent, dt) {
  const tr = agent.trip;
  if (!tr) return;
  if (agent.inLift) return;
  if (tr.phase === 'toLift') {
    if (moveToward(agent, liftApproach(), dt, 26)) {
      tr.phase = 'waitLift';
      const req = { agent, from: agent.atFloor, to: tr.leg === 'out' ? tr.destFloor : tr.homeFloor };
      if (tr.kind === 'fix') lift.queue.unshift(req);
      else lift.queue.push(req);
    }
    return;
  }
  if (tr.phase === 'waitLift') return;
  if (tr.phase === 'toDest') {
    if (moveToward(agent, tr.destPoint, dt, 24)) {
      if (tr.kind === 'fix') {
        tr.phase = 'repair'; tr.timer = 3.2;
        addFeed(agent, `repairing ${esc((agentById(tr.targetAgentId) || {}).name || 'the agent')}`, 'fix', { k: 'repairing', target: (agentById(tr.targetAgentId) || {}).name || (isZh() ? '该智能体' : 'the agent') });
        BUS.dirty();
      } else {
        tr.phase = 'dwell'; tr.timer = rand(3.5, 6);
        agent.bubble = { text: isZh() ? `正在与${S.floors[tr.destFloor].id ? FLOOR_ZH[S.floors[tr.destFloor].id] : S.floors[tr.destFloor].name}同步` : `syncing with ${S.floors[tr.destFloor].name}`, until: S.now + 3200 };
      }
    }
    return;
  }
  if (tr.phase === 'repair') {
    tr.timer -= dt;
    if (chance(dt * 22)) {
      const target = agentById(tr.targetAgentId);
      const base = target ? target.pos : agent.pos;
      spawnSparks(base.x + rand(-5, 5), base.y + rand(-3, 3), 11, tr.destFloor, 3);
    }
    if (tr.timer <= 0) {
      const target = agentById(tr.targetAgentId);
      if (target && target.stuck) recoverStuck(target, true, agent);
      agent.reaction = { type: 'approve', t: 0, dur: 1.8 };
      goBack(agent);
    }
    return;
  }
  if (tr.phase === 'dwell') {
    tr.timer -= dt;
    if (tr.timer <= 0) goBack(agent);
    return;
  }
  if (tr.phase === 'home') {
    if (moveToward(agent, agent.seat, dt, 24)) endTrip(agent);
  }
}

function goBack(agent) {
  const tr = agent.trip;
  if (!tr) return;
  tr.leg = 'back';
  tr.phase = 'toLift';
  tr.timer = 0;
}

function endTrip(agent) {
  agent.trip = null;
  agent.state = 'working';
  agent.atFloor = agent.floor;
  agent.pos = { ...agent.seat };
  if (agent.task) beginStep(agent);
  else startTask(agent);
  BUS.dirty();
}

function updateLift(dt) {
  lift.doors = Math.max(0, lift.doors - dt);
  if (lift.state === 'idle' && lift.queue.length) {
    const req = lift.queue[0];
    if (!req.agent || !req.agent.trip || req.agent.trip.phase !== 'waitLift') { lift.queue.shift(); return; }
    if (Math.abs(lift.floor - req.from) > 0.001) {
      lift.state = 'moving';
      lift.targetZ = LIFT_STOP_Z(req.from);
      lift.targetFloor = req.from;
      lift.floor = -1;
    } else {
      lift.state = 'boarding';
      lift.timer = 0.32;
      lift.doors = 0.6;
    }
    return;
  }
  if (lift.state === 'moving') {
    const diff = lift.targetZ - lift.z;
    const step = lift.speed * dt;
    if (Math.abs(diff) <= step) {
      lift.z = lift.targetZ;
      lift.floor = lift.targetFloor;
      if (lift.riders.length) {
        lift.state = 'unloading';
        lift.timer = 0.32;
      } else {
        lift.state = 'arrived';
        lift.timer = 0.18;
      }
      lift.doors = 0.6;
    } else {
      lift.z += Math.sign(diff) * step;
    }
    return;
  }
  if (lift.state === 'arrived') {
    lift.timer -= dt;
    if (lift.timer <= 0) lift.state = 'idle';
    return;
  }
  if (lift.state === 'boarding') {
    lift.timer -= dt;
    if (lift.timer <= 0) {
      const req = lift.queue.shift();
      const a = req.agent;
      if (a && a.trip && a.trip.phase === 'waitLift') {
        lift.riders = [a];
        a.inLift = true;
        a.trip.phase = 'riding';
        a.trip.boardedAt = S.now;
        const to = a.trip.leg === 'out' ? a.trip.destFloor : a.trip.homeFloor;
        a.trip.rideTo = to;
        lift.state = 'closing';
        lift.timer = 0.3;
        lift.doors = 0.3;
      } else {
        lift.state = 'idle';
      }
    }
    return;
  }
  if (lift.state === 'closing') {
    lift.timer -= dt;
    if (lift.timer <= 0) {
      const rider = lift.riders[0];
      if (!rider) { lift.state = 'idle'; return; }
      lift.state = 'moving';
      lift.targetFloor = rider.trip.rideTo;
      lift.targetZ = LIFT_STOP_Z(rider.trip.rideTo);
      lift.floor = -1;
    }
    return;
  }
  if (lift.state === 'unloading') {
    lift.timer -= dt;
    if (lift.timer <= 0) {
      const a = lift.riders.pop();
      if (a && a.trip) {
        a.inLift = false;
        a.atFloor = lift.targetFloor;
        a.pos = liftExit();
        a.trip.phase = a.trip.leg === 'out' ? 'toDest' : 'home';
        if (a.trip.leg === 'out') a.trip.phase = 'toDest';
      }
      lift.state = 'idle';
    }
    return;
  }
}

/* ─── idle life ───────────────────────────────────────────── */
function updateIdle(agent, dt) {
  const idle = agent.idle;
  if (!idle) { startTask(agent); return; }
  if (!idle.arrived) {
    if (moveToward(agent, idle.spot, dt, 16)) idle.arrived = true;
    return;
  }
  idle.t += dt;
  if (idle.t > idle.dur) {
    agent.idle = null;
    startTask(agent);
  }
}

/* ─── movement ────────────────────────────────────────────── */
function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
function moveToward(agent, target, dt, speed) {
  const dx = target.x - agent.pos.x, dy = target.y - agent.pos.y;
  const d = Math.hypot(dx, dy);
  const step = speed * dt;
  if (d <= Math.max(step, 1.2)) {
    agent.pos.x = target.x;
    agent.pos.y = target.y;
    return true;
  }
  agent.pos.x += dx / d * step;
  agent.pos.y += dy / d * step;
  agent.walkPhase += dt * 6;
  return false;
}

/* ─── spend ───────────────────────────────────────────────── */
function stepMultiplier(kind) {
  return { browse: 0.95, code: 1.15, write: 1.0, render: 1.3, think: 0.7, ask: 0.5 }[kind] || 1;
}
function accrueTokens(agent, dt, kind, phase) {
  const m = modelOf(agent);
  const add = m.rate * stepMultiplier(kind) * phase * dt;
  agent.tokensToday += add;
  if (agent.task) agent.task.tokens += add;
}

function seedSpend() {
  const now = new Date(S.now);
  const start = new Date(S.now); start.setHours(6, 0, 0, 0);
  const elapsed = Math.max(0, (now - start) / 1000);
  for (const a of S.agents) {
    const m = modelOf(a);
    a.tokensToday = m.rate * elapsed * 0.68 * rand(0.88, 1.12);
  }
}

/* ─── seeded states ───────────────────────────────────────── */
function seedAgentStates() {
  const questionTargets = ['Atlas', 'Sage'];
  const stuckTargets = ['Ada'];
  const restNames = new Set(['Briar', 'Wren', 'Cosmo', 'Indigo', 'Onyx', 'Quill']);
  const qTemplates = { Atlas: 7, Sage: 0 };

  for (const a of S.agents) {
    const f = S.floors[a.floor];
    if (stuckTargets.includes(a.name)) {
      const task = buildTask(a, a.name === 'Ada' ? 'CI greenkeeper' : undefined);
      task.idx = Math.min(1, task.steps.length - 1);
      const st = task.steps[task.idx];
      st.arrived = true; st.t = rand(2, 5);
      task.startedAt = S.now - rand(90, 320) * 1000;
      task.tokens = modelOf(a).rate * Math.max(20, (S.now - task.startedAt) / 1000) * 0.4;
      a.task = task;
      a.pos = { ...st.spot };
      a.state = 'stuck';
      const s = a.name === 'Ada' ? STUCK[3] : pick(STUCK);
      a.stuck = {
        id: newId('s'), reason: s.reason, fix: s.fix, since: S.now - rand(40, 120) * 1000,
        until: S.now + rand(110, 180) * 1000, fixing: false, fixerId: null,
      };
      a.tokensToday += task.tokens;
      continue;
    }
    if (questionTargets.includes(a.name)) {
      const task = buildTask(a, a.name === 'Atlas' ? 'Morning market digest' : 'Newsletter #142');
      const askAt = Math.min(1, task.steps.length - 1);
      task.steps[askAt] = makeStep(a, 'ask');
      task.steps[askAt].arrived = true;
      task.steps[askAt].asked = true;
      task.idx = askAt;
      task.startedAt = S.now - rand(120, 300) * 1000;
      task.tokens = modelOf(a).rate * Math.max(20, (S.now - task.startedAt) / 1000) * 0.55;
      a.task = task;
      a.pos = { ...a.seat };
      const qd = QUESTIONS[qTemplates[a.name]] || pick(QUESTIONS);
      a.question = {
        id: newId('q'), text: qd.text, approve: qd.approve, skip: qd.skip,
        replies: qd.replies, askedAt: S.now - rand(60, 260) * 1000, floor: a.floor, agentId: a.id,
      };
      a.state = 'waiting';
      continue;
    }
    if (restNames.has(a.name)) {
      a.state = 'resting';
      const spots = f.spots;
      const type = pick(['coffee', 'sofa', 'plant', 'chat', 'nap']);
      const base = spots[type] || spots.sofa;
      const ox = ((a.startIndex * 7) % 5 - 2) * 1.7, oy = ((a.startIndex * 11) % 5 - 2) * 1.1;
      const spot = { x: clamp(base.x + ox, 8, PLATE_W - 8), y: clamp(base.y + oy, 8, PLATE_D - 6) };
      a.pos = { ...spot };
      a.idle = { type, t: rand(2, 22), dur: rand(20, 36), spot, arrived: true };
      continue;
    }
    const task = buildTask(a);
    task.idx = randi(0, Math.min(2, task.steps.length - 1));
    task.startedAt = S.now - rand(70, 780) * 1000;
    const st = task.steps[task.idx];
    if (st.kind === 'ask') {
      st.kind = 'think'; st.label = pick(STEP_LABELS.think); st.dur = rand(3, 5);
    }
    st.arrived = true; st.t = rand(0, Math.max(1, st.dur * 0.55));
    task.tokens = modelOf(a).rate * Math.max(20, (S.now - task.startedAt) / 1000) * rand(0.55, 0.8);
    a.task = task;
    a.tokensToday += task.tokens;
    a.pos = { ...st.spot };
    a.state = 'working';
  }
}

function seedFinished() {
  S.finished = [];
  const items = [
    { name: 'Sage', floor: 'content', title: 'Newsletter #141', mins: 22, input: 'Approved · send at 09:00' },
    { name: 'Ada', floor: 'code', title: 'CI greenkeeper', mins: 48, input: '—' },
    { name: 'Atlas', floor: 'research', title: 'Freshness crawl', mins: 76, input: 'Skipped · running on cache' },
    { name: 'Vesper', floor: 'studio', title: 'Thumbnail A/B set', mins: 104, input: 'Replied · “Use the tighter crop”' },
    { name: 'Juno', floor: 'research', title: 'Competitor teardown — Northwind', mins: 138, input: '—' },
    { name: 'Rook', floor: 'ops', title: 'Payments retry pass', mins: 171, input: 'Approved · rerun · 38 queued' },
    { name: 'Titan', floor: 'code', title: 'API migration — v3', mins: 214, input: '—' },
  ];
  for (const it of items) {
    const a = S.agents.find(x => x.name === it.name);
    if (!a) continue;
    const floor = S.floors[a.floor];
    const runtime = rand(95, 480);
    const tokens = modelOf(a).rate * runtime * rand(0.55, 0.9);
    S.finished.push({
      id: newId('fin'), agentId: a.id, agentName: a.name, floor: a.floor,
      title: it.title, output: pick(OUTPUTS), runtime, cost: tokens / 1e6 * modelOf(a).price,
      tokens, input: it.input, at: S.now - it.mins * 60000,
    });
  }
  S.finished.sort((a, b) => b.at - a.at);
}

function seedFeed() {
  const entries = [
    { name: 'Vesper', text: 'exported 4 stills · 2 sizes', zh: '导出了 4 张静帧 · 2 种尺寸', mins: 4, kind: 'done' },
    { name: 'Wren', text: 'map scan complete · 18 sources', zh: '地图扫描完成 · 18 个来源', mins: 9, kind: 'done' },
    { name: 'Ada', text: 'CI is green again · 38 checks', zh: 'CI 恢复通过 · 38 项检查', mins: 14, kind: 'done' },
    { name: 'Sable', text: 'cleared 12 tickets from the queue', zh: '清理了队列中的 12 个工单', mins: 21, kind: 'done' },
    { name: 'Pip', text: 'started Podcast edit — Ep. 38', zh: '开始《播客剪辑 — 第 38 期》', mins: 27, kind: 'start' },
    { name: 'Iris', text: 'locked the daily plan · 6 floors', zh: '锁定每日计划 · 6 层', mins: 35, kind: 'routine' },
    { name: 'Juno', text: 'finished Competitor teardown — Northwind', zh: '完成《竞品拆解 — Northwind》', mins: 61, kind: 'done' },
    { name: 'Mica', text: 'logged 23 parcels at the dock', zh: '在码头记录 23 个包裹', mins: 88, kind: 'done' },
    { name: 'Fig', text: 'started color passes for key art', zh: '开始主视觉调色', mins: 96, kind: 'start' },
  ];
  for (const e of entries) {
    const a = S.agents.find(x => x.name === e.name);
    if (!a) continue;
    const item = {
      id: newId('f'), at: S.now - e.mins * 60000, agentId: a.id, agentName: a.name,
      floor: a.floor, text: `${e.name} ${e.text}`, zh: e.zh, kind: e.kind,
    };
    S.feed.push(item);
    a.recent.unshift(item);
  }
  S.feed.sort((a, b) => b.at - a.at);
}

/* ─── feed ────────────────────────────────────────────────── */
function addFeed(agent, text, kind = 'info', meta = null) {
  const item = {
    id: newId('f'), at: S.now, agentId: agent.id, agentName: agent.name,
    floor: agent.floor, text: agent.name + ' ' + text, rawBody: text, meta, kind,
  };
  S.feed.unshift(item);
  if (S.feed.length > 90) S.feed.pop();
  agent.recent.unshift(item);
  if (agent.recent.length > 8) agent.recent.pop();
  BUS.dirty();
}

/* ─── routines ────────────────────────────────────────────── */
function makeRoutine(def) {
  const a = S.agents.find(x => x.name === def.agentName);
  const r = {
    id: def.id, name: def.name, agentName: def.agentName, agentId: a ? a.id : null,
    cadence: def.cadence, every: def.every, at: def.at, dow: def.dow,
    title: def.title || def.name, enabled: true, nextRun: 0,
  };
  r.nextRun = nextRoutineTime(r, S.now + 500, true);
  return r;
}

function buildRoutines() {
  S.routines = [
    { id: 'r1', name: 'Ops queue sweep', agentName: 'Sable', cadence: 'every', every: 6, title: 'Queue cleanup' },
    { id: 'r2', name: 'Morning digest', agentName: 'Atlas', cadence: 'daily', at: '09:00', title: 'Morning market digest' },
    { id: 'r3', name: 'Newsletter send', agentName: 'Sage', cadence: 'daily', at: '09:30', title: 'Newsletter #143' },
    { id: 'r4', name: 'Render queue drain', agentName: 'Vesper', cadence: 'every', every: 12, title: 'Render queue cleanup' },
    { id: 'r5', name: 'CI sweep', agentName: 'Ada', cadence: 'every', every: 4, title: 'CI greenkeeper' },
    { id: 'r6', name: 'Friday retro', agentName: 'Iris', cadence: 'weekly', dow: 5, at: '16:00', title: 'Weekly operating review' },
  ].map(makeRoutine);
}

function nextRoutineTime(r, from, first) {
  const d = new Date(from);
  if (r.cadence === 'every') {
    const ms = r.every * 60000;
    const day = new Date(from); day.setHours(0, 0, 0, 0);
    const elapsed = from - day.getTime();
    return from + (ms - (elapsed % ms));
  }
  const [hh, mm] = (r.at || '09:00').split(':').map(Number);
  const t = new Date(from);
  t.setSeconds(0, 0);
  if (r.cadence === 'daily') {
    t.setHours(hh, mm, 0, 0);
    if (t.getTime() <= from) t.setDate(t.getDate() + 1);
    return t.getTime();
  }
  if (r.cadence === 'weekly') {
    t.setHours(hh, mm, 0, 0);
    let add = (r.dow - t.getDay() + 7) % 7;
    if (add === 0 && t.getTime() <= from) add = 7;
    t.setDate(t.getDate() + add);
    return t.getTime();
  }
  return from + 86400000;
}

function updateRoutines() {
  for (const r of S.routines) {
    if (!r.enabled) continue;
    if (S.now >= r.nextRun) {
      r.nextRun = nextRoutineTime(r, S.now + 1000);
      const a = S.agents.find(x => x.name === r.agentName);
      if (a) runRoutine(r, false);
    }
  }
}

function runRoutine(r, manual) {
  const a = S.agents.find(x => x.name === r.agentName);
  if (!a) return;
  if (a.state === 'stuck' || a.state === 'waiting' || a.trip) {
    a.queuedTask = r.title;
    if (manual) BUS.toast(isZh() ? `${a.name} 正忙 — 已排队` : `${a.name} is busy — queued for later`);
    return;
  }
  if (a.state === 'working' && a.task) {
    a.queuedTask = r.title;
    if (manual) BUS.toast(isZh() ? `已为 ${a.name} 排队` : `Queued for ${a.name}`);
  } else {
    startTask(a, r.title);
    if (manual) BUS.toast(isZh() ? `${tr(r.name)} 已启动 · ${a.name}` : `${r.name} started · ${a.name}`);
    else addFeed(a, `routine · ${r.name}`, 'routine', { k: 'routine', name: r.name });
  }
  BUS.dirty();
}

function toggleRoutine(id) {
  if (S.live) {
    const r = S.routines.find(x => x.id === id);
    if (r && liveCan(r.source, 'rule-action')) liveRuleAction(r.name, r.enabled ? 'pause' : 'resume');
    else BUS.toast(lx('Read-only view — actions are not enabled yet.', '只读视图 — 暂未开放操作。'));
    return;
  }
  const r = S.routines.find(x => x.id === id);
  if (!r) return;
  r.enabled = !r.enabled;
  if (r.enabled) r.nextRun = nextRoutineTime(r, S.now + 500);
  BUS.toast(isZh() ? `${tr(r.name)} ${r.enabled ? '已开启' : '已暂停'}` : `${r.name} ${r.enabled ? 'on' : 'paused'}`);
  BUS.dirty();
}

function runRoutineNow(id) {
  if (S.live) {
    const r = S.routines.find(x => x.id === id);
    if (r && liveCan(r.source, 'rule-action')) liveRuleAction(r.name, 'run');
    else BUS.toast(lx('Read-only view — actions are not enabled yet.', '只读视图 — 暂未开放操作。'));
    return;
  }
  const r = S.routines.find(x => x.id === id);
  if (r) runRoutine(r, true);
}

/* ─── particles ───────────────────────────────────────────── */
let sparkBudget = 0;
function spawnSparks(x, y, z, floor, n = 3) {
  for (let i = 0; i < n; i++) {
    const life = rand(0.35, 0.8);
    S.fx.push({
      x, y, z, floor,
      vx: rand(-30, 30), vy: rand(-20, 16), vz: rand(36, 95),
      life, maxLife: life, color: chance(0.4) ? '#ffffff' : (chance(0.5) ? '#ffe6a8' : '#ffb347'), size: rand(1.4, 3.1),
    });
  }
}
function updateFx(dt) {
  for (let i = S.fx.length - 1; i >= 0; i--) {
    const p = S.fx[i];
    p.life -= dt;
    if (p.life <= 0) { S.fx.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    p.vz -= 160 * dt;
    if (p.z < 4) { p.z = 4; p.vz *= -0.25; }
  }
}

/* ─── master update ───────────────────────────────────────── */
function updateSim(dt) {
  S.now = Date.now();
  if (S.live) {
    updateFx(dt);
    return;
  }
  const ds = dayStartOf(S.now);
  if (ds !== S.dayStart) resetDay(ds);

  for (const a of S.agents) updateAgent(a, dt);
  updateLift(dt);
  updateFx(dt);

  if (!S._lastRoutine || S.now - S._lastRoutine > 800) {
    S._lastRoutine = S.now;
    updateRoutines();
  }

  if (S.chat.open) {
    const c = S.chat;
    if (!c._lastSync || S.now - c._lastSync > 700) { c._lastSync = S.now; BUS.chatSync(); }
  }
}

function resetDay(ds) {
  S.dayStart = ds;
  S.finished = [];
  S.feed = [];
  for (const a of S.agents) { a.tokensToday = 0; a.recent = []; }
  for (const r of S.routines) r.nextRun = nextRoutineTime(r, S.now + 1000);
  addFeed(S.agents[0], 'new day · towers online', 'routine', { k: 'newday' });
  BUS.dirty();
}

/* ─── selected-waiting helpers (keyboard + chat) ──────────── */
function nextWaitingFor(agentId) {
  const qs = openQuestions();
  if (!qs.length) return null;
  const i = qs.findIndex(a => a.id === agentId);
  return qs[(i + 1) % qs.length];
}
function nextStuckFor(agentId) {
  const ss = stuckAgents();
  if (!ss.length) return null;
  const i = ss.findIndex(a => a.id === agentId);
  return ss[(i + 1) % ss.length];
}
