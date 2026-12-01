/* ─────────────────────────────────────────────────────────────
   UI — panels, chat, controls
   ───────────────────────────────────────────────────────────── */

const lastHTML = new WeakMap();
let uiReady = false;
let clockTick = 0;
let perfAcc = 0;
let focusReplyPending = false;

const escAttr = s => esc(String(s)).replace(/\n/g, ' ');
let pointerHeld = false;

function setHTML(el, html) {
  if (!el) return false;
  if (lastHTML.get(el) === html) return false;
  if (pointerHeld) return false;
  const active = document.activeElement;
  const typing = active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA');
  if (el.contains(active) && typing) return false;
  let restore = null;
  if (active && el.contains(active) && active.tagName !== 'BODY' && active.tagName !== 'CANVAS') {
    const attrs = ['data-act', 'data-agent', 'data-q', 'data-floor', 'data-fin', 'data-routine', 'data-key', 'data-prompt', 'data-split', 'data-scope', 'data-filter', 'data-sheet'];
    const sel = attrs.filter(a => active.hasAttribute(a)).map(a => `[${a}="${String(active.getAttribute(a)).replace(/"/g, '\\"')}"]`).join('');
    if (sel) restore = active.tagName.toLowerCase() + sel;
    else if (active.id) restore = '#' + active.id;
  }
  lastHTML.set(el, html);
  el.innerHTML = html;
  if (restore) {
    const n = el.querySelector(restore);
    if (n && n.focus) { try { n.focus({ preventScroll: true }); } catch (_) {} }
  }
  return true;
}

/* ─── boot ────────────────────────────────────────────────── */
function initUI() {
  uiReady = true;
  S.theme = document.documentElement.dataset.theme || 'light';
  const handleEl = $('.handle');
  if (handleEl) handleEl.textContent = CONFIG.handle;
  const av = $('.avatar');
  if (av) av.textContent = CONFIG.handle.replace('@', '').charAt(0).toUpperCase();

  $('#btn-theme').addEventListener('click', () => toggleTheme());
  $('#btn-help').addEventListener('click', () => toggleShortcuts(true));
  $('#btn-ask').addEventListener('click', () => toggleChat());
  $('#btn-building').addEventListener('click', () => selectFloor(null));
  $('#chat-close').addEventListener('click', () => closeChat());
  $('#shortcuts-close').addEventListener('click', () => toggleShortcuts(false));
  $('#shortcuts').addEventListener('click', e => { if (e.target.id === 'shortcuts') toggleShortcuts(false); });
  $('#sheet-backdrop').addEventListener('click', () => closeSheets());

  const search = $('#search');
  search.addEventListener('input', () => { S.search = search.value; });
  search.addEventListener('keydown', e => {
    if (e.key === 'Escape') { search.value = ''; S.search = ''; search.blur(); }
  });

  document.addEventListener('click', onDocClick);
  document.addEventListener('keydown', onKeyDown);
  document.addEventListener('pointerdown', () => { pointerHeld = true; }, true);
  document.addEventListener('pointerup', () => { pointerHeld = false; }, true);
  document.addEventListener('pointercancel', () => { pointerHeld = false; }, true);
  window.addEventListener('blur', () => { pointerHeld = false; });
  $('#chat-form').addEventListener('submit', e => { e.preventDefault(); submitChat(); });
  const chatInput = $('#chat-text');
  chatInput.addEventListener('input', () => {
    if (S.chat.replyTo) {
      const a = agentById(S.chat.replyTo.agentId);
      chatInput.placeholder = a ? `Reply to ${a.name}…` : 'Write a reply…';
    }
  });

  $$('#mobile-tabs button').forEach(b => b.addEventListener('click', () => {
    const sheet = b.dataset.sheet;
    if (sheet === 'none') closeSheets();
    else openSheet(sheet);
    $$('#mobile-tabs button').forEach(x => x.classList.toggle('active', x === b || (sheet !== 'none' && x.dataset.sheet === sheet)));
  }));

  updateClock();
  setInterval(updateClock, 1000);
  renderUI(true);
  setInterval(() => renderUI(false), 500);
  setInterval(() => { if (S.chat.open) BUS.chatSync(); }, 1200);

  BUS.dirty = () => { /* panels refresh on interval; this keeps hooks cheap */ };
  BUS.toast = toast;
  BUS.resolveAction = completeAction;
  BUS.chatSync = syncChatActions;
  BUS.selectAgent = selectAgent;
  BUS.selectFloor = selectFloor;

  window.__tower = {
    S, CONFIG, lift, openChat: openChatForAgent, selectFloor, selectAgent,
    approve: (name, note) => {
      const a = S.agents.find(x => x.name === name);
      return a && a.question ? answerQuestion(a, 'approve') : false;
    },
    skip: name => { const a = S.agents.find(x => x.name === name); return a && a.question ? answerQuestion(a, 'skip') : false; },
    reply: (name, note) => { const a = S.agents.find(x => x.name === name); return a && a.question ? answerQuestion(a, 'reply', note) : false; },
    fix: name => { const a = S.agents.find(x => x.name === name); return a ? requestFix(a) : false; },
    openChatUI: () => openChat(false),
  };
}

function updateClock() {
  const now = new Date();
  const t = fmtClock(now);
  const d = `${fmtDate(now)} · ${S.agents.length} agents`;
  const ct = $('#clock-time'), cd = $('#clock-date');
  if (ct && ct.textContent !== t) ct.textContent = t;
  if (cd && cd.textContent !== d) cd.textContent = d;
}

function toggleTheme() {
  setTheme(S.theme === 'dark' ? 'light' : 'dark', true);
}
function setTheme(theme, announce) {
  S.theme = theme;
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem('gbt-theme', theme); } catch (_) {}
  if (announce) toast(theme === 'dark' ? 'Night lights on' : 'Daylight on');
}

/* ─── selection ───────────────────────────────────────────── */
function selectFloor(idx) {
  if (idx == null) {
    S.view.floor = null;
    S.view.agentId = null;
  } else {
    if (!S.floors[idx]) return;
    S.view.floor = idx;
    S.view.agentId = null;
  }
  S.replyOpen = null;
  applyCameraTarget(false);
  if (S.layout.mobile) closeSheets();
  renderUI(true);
}
function selectAgent(id) {
  const a = agentById(id);
  if (!a) return;
  S.view.agentId = id;
  S.view.floor = a.floor;
  S.replyOpen = null;
  applyCameraTarget(false);
  if (S.layout.mobile) closeSheets();
  renderUI(true);
}

/* ─── rendering ───────────────────────────────────────────── */
function renderUI(force) {
  if (!uiReady) return;
  renderKpis();
  renderFloors();
  renderWaiting();
  renderRoutines();
  renderFinished();
  renderContext();
  renderSpend();
  renderActivity();
  if (S.chat.open) { renderChatHeader(); renderChatChips(); }
  if (focusReplyPending) {
    focusReplyPending = false;
    requestAnimationFrame(() => {
      const inp = $('.reply-input');
      if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    });
  }
}

function renderKpis() {
  const c = statusCounts();
  const spend = totalSpend();
  const f = S.filter;
  const html = `
    <button class="kpi" data-filter="working" data-active="${f === 'working'}" title="Filter working agents">
      <i class="dot working"></i><b>${c.working}</b><span>working</span>
    </button>
    <button class="kpi" data-filter="waiting" data-active="${f === 'waiting'}" title="Filter waiting agents">
      <i class="dot waiting"></i><b>${c.waiting}</b><span>waiting</span>
    </button>
    <button class="kpi" data-filter="stuck" data-active="${f === 'stuck'}" title="Filter stuck agents">
      <i class="dot stuck"></i><b>${c.stuck}</b><span>stuck</span>
    </button>
    <button class="kpi" data-filter="resting" data-active="${f === 'resting'}" title="Filter resting agents">
      <i class="dot resting"></i><b>${c.resting}</b><span>resting</span>
    </button>
    <button class="kpi spend" data-filter="spend" data-active="${f === 'spend'}" title="Focus the biggest spenders">
      <span class="spend-ico">$</span><b>${fmtMoney(spend)}</b><span>today</span>
    </button>`;
  setHTML($('#kpis'), html);
  setHTML($('#mobile-live'), `<span title="Working"><i class="dot working"></i>${c.working}</span><span title="Waiting on you"><i class="dot waiting"></i>${c.waiting}</span><span title="Stuck"><i class="dot stuck"></i>${c.stuck}</span>`);
}

function renderFloors() {
  const rows = S.floors.slice().reverse().map(f => {
    const list = f.agents;
    const co = { working: 0, waiting: 0, stuck: 0, resting: 0 };
    list.forEach(a => co[a.state]++);
    const active = S.view.floor === f.index ? 'active' : '';
    const alerts = [
      co.waiting ? `<span class="mini-alert wait">${co.waiting}Q</span>` : '',
      co.stuck ? `<span class="mini-alert stuck">${co.stuck}!</span>` : '',
    ].join('');
    return `<button class="floor-btn ${active}" data-act="floor" data-floor="${f.index}">
      <span class="floor-rail" style="background:${f.accent}"></span>
      <span class="floor-name">
        <b>${f.name} <span class="floor-num">0${f.index + 1}</span></b>
        <span>${co.working} working · ${co.waiting} waiting${co.stuck ? ' · ' + co.stuck + ' stuck' : ''}</span>
      </span>
      <span class="floor-count">
        <span class="n">${list.length}</span>
        <span class="alerts">${alerts}</span>
      </span>
    </button>`;
  }).join('');
  setHTML($('#floors-list'), rows);
  const activeFloor = S.view.floor != null ? S.floors[S.view.floor] : null;
  const btn = $('#btn-building');
  if (btn) {
    btn.textContent = activeFloor ? 'Back to tower' : 'Whole tower';
    btn.disabled = !activeFloor;
    btn.style.opacity = activeFloor ? '1' : '.45';
  }
}

function renderWaiting() {
  const stuck = stuckAgents().sort((a, b) => a.stuck.since - b.stuck.since);
  const qs = openQuestions();
  const total = stuck.length + qs.length;
  const countEl = $('#waiting-count');
  if (countEl) {
    countEl.textContent = String(total);
    countEl.classList.toggle('zero', total === 0);
  }
  if (!total) {
    setHTML($('#waiting-body'), `<div class="empty-state">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 13 4 4L19 7"/></svg>
      <span>All clear. Every agent is moving.</span>
    </div>`);
    return;
  }
  const parts = [];
  for (const a of stuck) {
    const s = a.stuck;
    const fixer = a.stuck.fixerId ? agentById(a.stuck.fixerId) : null;
    const mins = Math.max(1, Math.round((S.now - s.since) / 60000));
    parts.push(`<article class="wait-card stuck">
      <div class="wait-head">
        <span class="dot stuck"></span>
        <span class="who"><b>${esc(a.name)}</b><span>${esc(S.floors[a.floor].name)} · floor 0${a.floor + 1}</span></span>
        <span class="badge red">${s.fixing ? 'Fixing' : 'Stuck'}</span>
        <span class="t">${mins}m</span>
      </div>
      <div class="why"><div class="k">Why stuck</div><p>${esc(s.reason)}</p></div>
      <div class="fix-hint"><b>Fix:</b> ${esc(s.fix)}</div>
      <div class="card-actions">
        ${s.fixing
          ? `<button class="btn" disabled><span class="spin"></span>${fixer ? esc(fixer.name) + ' en route' : 'Fixer en route'}</button>`
          : `<button class="btn danger" data-act="fix" data-agent="${a.id}">Fix</button>`}
        <button class="btn ghost" data-act="open-chat" data-agent="${a.id}">Chat</button>
      </div>
    </article>`);
  }
  for (const a of qs) {
    const q = a.question;
    const open = S.replyOpen === q.id;
    const mins = Math.max(0, Math.round((S.now - q.askedAt) / 60000));
    parts.push(`<article class="wait-card q" data-qid="${q.id}">
      <div class="wait-head">
        <span class="dot waiting"></span>
        <span class="who"><b>${esc(a.name)}</b><span>${esc(S.floors[a.floor].name)} · floor 0${a.floor + 1}</span></span>
        <span class="badge amber">Waiting</span>
        <span class="t">${mins < 1 ? 'now' : mins + 'm'}</span>
      </div>
      <p class="qtext">${esc(q.text)}</p>
      <div class="card-actions">
        <button class="btn primary" data-act="approve" data-agent="${a.id}">Approve</button>
        <button class="btn" data-act="reply" data-agent="${a.id}" data-q="${q.id}">Reply</button>
        <button class="btn ghost" data-act="skip" data-agent="${a.id}">Skip</button>
      </div>
      ${open ? `<div class="reply-box">
        <div class="suggestions">
          ${q.replies.map(r => `<button class="suggestion" data-act="reply-suggest" data-agent="${a.id}" data-text="${escAttr(r)}">${esc(r)}</button>`).join('')}
        </div>
        <div class="reply-row">
          <input class="reply-input" data-agent="${a.id}" placeholder="Write a note…" aria-label="Reply to ${escAttr(a.name)}">
          <button data-act="reply-send" data-agent="${a.id}" aria-label="Send reply">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M6 11l6-6 6 6"/></svg>
          </button>
        </div>
      </div>` : ''}
    </article>`);
  }
  setHTML($('#waiting-body'), parts.join(''));
}

function routineCadence(r) {
  if (r.cadence === 'every') return `every ${r.every} min`;
  if (r.cadence === 'weekly') return `Fri ${r.at}`;
  return `daily ${r.at}`;
}

function renderRoutines() {
  const enabled = S.routines.filter(r => r.enabled).length;
  const hint = $('#routines-hint');
  if (hint) hint.textContent = `${enabled}/${S.routines.length} on`;
  const html = S.routines.map(r => {
    const left = r.nextRun - S.now;
    const soon = r.enabled && left < 60000;
    const cd = r.enabled ? fmtCountdown(left) : 'paused';
    return `<div class="routine ${r.enabled ? '' : 'off'}">
      <div class="info"><b>${esc(r.name)}</b><span>${esc(r.agentName)} · ${routineCadence(r)}</span></div>
      <div class="cd ${soon ? 'soon' : ''}">${cd}</div>
      <button class="switch" role="switch" aria-checked="${r.enabled}" aria-label="${escAttr(r.name)} schedule" data-act="routine-toggle" data-routine="${r.id}"></button>
      <button class="run-now" data-act="routine-run" data-routine="${r.id}" title="Run now" aria-label="Run ${escAttr(r.name)} now">
        <svg width="9" height="9" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
      </button>
    </div>`;
  }).join('');
  setHTML($('#routines-list'), html);
}

function renderFinished() {
  const el = $('#finished-count');
  if (el) el.textContent = String(S.finished.length);
  const html = S.finished.slice(0, 12).map(it => {
    const open = S.expandedFinished === it.id;
    return `<div class="fin-item ${open ? 'open' : ''}">
      <button class="fin-row" data-act="finish-toggle" data-fin="${it.id}" aria-expanded="${open}">
        <span class="tick"><svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="m5 13 4 4L19 7"/></svg></span>
        <span class="t"><b>${esc(it.title)}</b><span>${esc(it.agentName)}</span></span>
        <time>${fmtTimeShort(it.at)}</time>
        <span class="chev">›</span>
      </button>
      ${open ? `<div class="fin-detail">
        <p class="out">${esc(it.output)}</p>
        <div class="fin-grid">
          <div class="fin-stat"><span>Runtime</span><b>${fmtDuration(it.runtime)}</b></div>
          <div class="fin-stat"><span>Cost</span><b>${fmtCost(it.cost)}</b></div>
          <div class="fin-stat"><span>Tokens</span><b>${fmtTokens(it.tokens)}</b></div>
        </div>
        <p class="fin-input">My input · <b>${esc(it.input)}</b></p>
      </div>` : ''}
    </div>`;
  }).join('');
  setHTML($('#finished-list'), html);
}

/* ─── context ─────────────────────────────────────────────── */
function renderContext() {
  let html;
  if (S.view.agentId) {
    const a = agentById(S.view.agentId);
    if (!a) { S.view.agentId = null; html = buildingContext(); }
    else html = agentContext(a);
  } else if (S.view.floor != null) {
    html = floorContext(S.view.floor);
  } else {
    html = buildingContext();
  }
  setHTML($('#context-body'), html);
}

function buildingContext() {
  const c = statusCounts();
  const tiles = S.floors.slice().reverse().map(f => {
    const co = { working: 0, waiting: 0, stuck: 0, resting: 0 };
    f.agents.forEach(a => co[a.state]++);
    const st = floorStatus(f.index);
    const col = STATUS[st].color;
    const total = f.agents.length || 1;
    const segs = ['working', 'waiting', 'stuck', 'resting'].map(k =>
      co[k] ? `<i style="width:${co[k] / total * 100}%;background:${STATUS[k].color}"></i>` : ''
    ).join('');
    return `<button class="tower-tile" data-act="floor" data-floor="${f.index}">
      <span class="top"><span class="dot" style="background:${col}"></span><span class="nm">${f.name}</span><span class="fl">0${f.index + 1}</span></span>
      <span class="bottom">${co.working}w · ${co.waiting}q${co.stuck ? ` · ${co.stuck}!` : ''} · ${co.resting}r</span>
      <span class="bar">${segs}</span>
    </button>`;
  }).join('');
  return `<div class="ctx-head">
      <div class="tt">
        <span class="ctx-eyebrow">Command center</span>
        <span class="ctx-title">Whole tower <span class="dot" style="background:${c.stuck ? 'var(--stuck)' : c.waiting ? 'var(--waiting)' : 'var(--working)'}"></span></span>
        <span class="ctx-sub">${S.agents.length} agents · ${S.floors.length} floors · live</span>
      </div>
    </div>
    <div class="tower-grid">${tiles}</div>
    <div class="summary-strip">
      <span class="it"><span class="dot working"></span>${c.working} working</span>
      <span class="it"><span class="dot waiting"></span>${c.waiting} waiting</span>
      <span class="it"><span class="dot stuck"></span>${c.stuck} stuck</span>
      <span class="it"><span class="dot resting"></span>${c.resting} resting</span>
    </div>`;
}

function floorContext(i) {
  const f = S.floors[i];
  const c = statusCounts();
  const co = { working: 0, waiting: 0, stuck: 0, resting: 0 };
  f.agents.forEach(a => co[a.state]++);
  const rows = f.agents.map(a => `<button class="team-row" data-act="agent" data-agent="${a.id}">
    <span class="agent-av"></span>
    <span class="nm"><b>${esc(a.name)}</b><span>${esc(a.job)}</span></span>
    <span class="st" style="color:${a.state === 'waiting' ? 'var(--waiting)' : a.state === 'stuck' ? 'var(--stuck)' : a.state === 'working' ? 'var(--working)' : 'var(--ink-3)'}">${a.state}</span>
  </button>`).join('');
  const st = floorStatus(i);
  return `<div class="ctx-head">
      <div class="tt">
        <span class="ctx-eyebrow">Floor 0${i + 1} · ${STATUS[st].label}</span>
        <span class="ctx-title"><span class="dot" style="background:${f.accent}"></span>${f.name}</span>
        <span class="ctx-sub">${f.agents.length} agents · ${co.working} working · ${co.waiting} waiting${co.stuck ? ' · ' + co.stuck + ' stuck' : ''}</span>
      </div>
      <button class="ctx-back" data-act="building" aria-label="Back to tower">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>
      </button>
    </div>
    <div class="team-list">${rows}</div>
    <div class="ctx-actions" style="margin-top:10px">
      <button class="btn primary" data-act="open-chat" data-agent="${f.agents[0] ? f.agents[0].id : ''}">Chat with ${f.agents[0] ? esc(f.agents[0].name) : 'the floor'}</button>
      <button class="btn" data-act="building">Whole tower</button>
    </div>`;
}

function agentContext(a) {
  const f = S.floors[a.floor];
  const m = modelOf(a);
  const task = a.task;
  const steps = task ? task.steps : [];
  const idx = task ? task.idx : 0;
  let stepRows = '';
  if (task) {
    const from = Math.max(0, idx - 1), to = Math.min(steps.length, idx + 2);
    for (let k = from; k < to; k++) {
      const st = steps[k];
      const cls = k < idx ? 'done' : k === idx ? 'now' : 'next';
      const label = st.kind === 'ask' && k === idx && a.state === 'waiting' ? 'waiting on you' : st.label;
      const icon = k < idx ? '<span class="mk">✓</span>' : k === idx ? '<span class="mk"></span>' : '<span class="mk"></span>';
      stepRows += `<div class="step ${cls}">${icon}<span class="lb">${esc(label)}</span></div>`;
    }
  } else {
    stepRows = `<div class="step next"><span class="mk"></span><span class="lb">between tasks</span></div>`;
  }
  const runtime = task ? (S.now - task.startedAt) / 1000 : 0;
  const taskCost = task ? task.tokens / 1e6 * m.price : 0;
  const tokens = task ? task.tokens : 0;
  const recent = (a.recent || []).slice(0, 3).map(r => `<div class="r"><time>${fmtTimeShort(r.at)}</time><p>${esc(r.text.replace(a.name + ' ', ''))}</p></div>`).join('');
  const statusChip = `<span class="chip status ${a.state}">${a.state}</span>`;
  const fixBtn = a.state === 'stuck'
    ? `<button class="btn danger" data-act="fix" data-agent="${a.id}" style="flex:0 0 auto">Fix</button>`
    : '';
  return `<div class="ctx-agent-head">
      <span class="agent-avatar-lg">
        <span class="bot-face"><i></i><i></i></span>
        <span class="status-ring" style="border-color:${STATUS[a.state].ring}"></span>
      </span>
      <div class="nm">
        <b>${esc(a.name)}</b>
        <span>${esc(a.job)} · ${f.name} · floor 0${a.floor + 1}</span>
        <div class="chips">${statusChip}<span class="chip">${m.short} model</span><span class="chip">${fmtMoneyShort(agentSpend(a))} today</span></div>
      </div>
      <button class="ctx-back" data-act="floor" data-floor="${a.floor}" aria-label="Back to floor">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>
      </button>
    </div>
    <div class="task-block">
      <div class="k">${task ? 'Current task' : 'Status'}</div>
      <div class="title">${task ? esc(task.title) : (a.state === 'resting' ? 'Resting' : a.state === 'waiting' ? 'Waiting on you' : 'Between tasks')}</div>
      <div class="steps">${stepRows}</div>
    </div>
    <div class="metrics">
      <div class="metric"><span>Runtime</span><b>${task ? fmtDuration(runtime) : '—'}</b></div>
      <div class="metric"><span>Task cost</span><b>${fmtCost(taskCost)}</b></div>
      <div class="metric"><span>Tokens</span><b>${fmtTokens(tokens)}</b></div>
    </div>
    <div class="recent">${recent || `<div class="r"><p>No activity yet this session.</p></div>`}</div>
    <div class="ctx-actions">
      <button class="btn primary" data-act="open-chat" data-agent="${a.id}">Open chat</button>
      <button class="btn" data-act="floor" data-floor="${a.floor}">Floor view</button>
      ${fixBtn}
    </div>`;
}

/* ─── spend ───────────────────────────────────────────────── */
function renderSpend() {
  const total = totalSpend();
  const budget = CONFIG.budget;
  const pct = total / budget * 100;
  const proj = projectedSpend();
  const over = proj > budget;
  const left = Math.max(0, budget - total);
  const burn = burnNow();
  const rows = [];
  if (S.spendSplit === 'floor') {
    const list = S.floors.map(f => ({ name: f.name, value: floorSpend(f.index), color: f.accent }));
    list.sort((a, b) => b.value - a.value);
    const max = Math.max(1, ...list.map(x => x.value));
    for (const it of list) {
      rows.push(`<div class="split-row">
        <span class="nm"><i style="background:${it.color}"></i>${it.name}</span>
        <span class="track"><span class="fill" style="width:${it.value / max * 100}%;background:${it.color}"></span></span>
        <b>${fmtMoneyShort(it.value)}</b>
      </div>`);
    }
  } else {
    const list = S.agents.map(a => ({ name: a.name, agent: a, value: agentSpend(a), color: a.accent })).sort((a, b) => b.value - a.value).slice(0, 6);
    const max = Math.max(0.0001, ...list.map(x => x.value));
    for (const it of list) {
      rows.push(`<div class="split-row">
        <span class="nm"><i style="background:${it.color}"></i>${it.name}</span>
        <span class="track"><span class="fill" style="width:${it.value / max * 100}%;background:${it.color}"></span></span>
        <b>${fmtMoneyShort(it.value)}</b>
      </div>`);
    }
  }
  const top = S.agents.slice().sort((a, b) => agentBurnPerHour(b) - agentBurnPerHour(a))[0];
  const html = `<div class="spend-top">
      <div class="spend-total"><span class="lbl">Today · live</span><b>${fmtMoney(total)}<span>/ $${budget}</span></b></div>
      <div class="spend-proj">By 22:00<b class="${over ? 'over' : ''}">${fmtMoney(proj)}</b>${over ? 'over budget' : 'on track'}</div>
    </div>
    <div class="budget-bar">
      <div class="budget-fill" style="width:${clamp(pct, 0, 100).toFixed(1)}%"></div>
      <div class="budget-mark" style="left:${clamp(proj / budget * 100, 0, 100).toFixed(1)}%" title="Projection"></div>
    </div>
    <div class="budget-note"><span>${pct.toFixed(0)}% of budget</span><span>${over ? 'projected over' : fmtMoneyShort(left) + ' left'}</span></div>
    <div class="spend-toggle">
      <button class="${S.spendSplit === 'floor' ? 'active' : ''}" data-act="spend-split" data-split="floor">By floor</button>
      <button class="${S.spendSplit === 'agent' ? 'active' : ''}" data-act="spend-split" data-split="agent">By agent</button>
    </div>
    <div class="split-list">${rows.join('')}</div>
    <div class="burn">
      <div class="burn-top"><span class="k">Burning now</span><b>$${burn.toFixed(2)}<em>/hr</em></b></div>
      ${top && agentBurnPerHour(top) > 0
        ? `<div class="top-burner"><span class="flame">▲</span><span><b>${esc(top.name)}</b> · ${S.floors[top.floor].name}</span><span class="rate">$${agentBurnPerHour(top).toFixed(2)}/hr</span></div>`
        : `<div class="top-burner"><span class="flame">·</span><span><b>Idle</b> · every agent is resting</span></div>`}
    </div>`;
  setHTML($('#spend-body'), html);
}

/* ─── activity ────────────────────────────────────────────── */
function scopeFloor() {
  if (S.view.floor != null) return S.view.floor;
  if (S.view.agentId) {
    const a = agentById(S.view.agentId);
    if (a) return a.floor;
  }
  return null;
}
function renderActivity() {
  const sf = scopeFloor();
  const scoped = S.feedScope === 'floor';
  const scopeAllowed = sf != null;
  const items = S.feed.filter(f => !scoped || !scopeAllowed || f.floor === sf);
  const rows = items.slice(0, 40).map(f => {
    const floor = S.floors[f.floor];
    const text = f.text.startsWith(f.agentName + ' ') ? f.text.slice(f.agentName.length + 1) : f.text;
    return `<div class="feed-item">
      <time>${fmtTimeShort(f.at)}</time>
      <span class="fd" style="background:${floor ? floor.accent : 'var(--ink-3)'}"></span>
      <p><b>${esc(f.agentName)}</b> ${esc(text)}</p>
    </div>`;
  }).join('');
  const html = `<div class="card-head">
      <h2>Activity</h2>
      <div class="scope-toggle">
        <button class="${!scoped ? 'active' : ''}" data-act="feed-scope" data-scope="all" ${scoped ? '' : ''}>All</button>
        <button class="${scoped ? 'active' : ''}" data-act="feed-scope" data-scope="floor" ${scopeAllowed ? '' : 'disabled'} title="${scopeAllowed ? 'Show this floor' : 'Pick a floor first'}">This floor</button>
      </div>
    </div>
    <div class="feed" id="feed">${rows || '<div class="feed-empty">No activity yet.</div>'}</div>`;
  const el = $('#activity-body');
  const feedEl = el ? el.querySelector('.feed') : null;
  const keep = feedEl ? feedEl.scrollTop : 0;
  const changed = setHTML(el, html);
  if (changed && el) {
    const nf = el.querySelector('.feed');
    if (nf) nf.scrollTop = keep;
  }
}

/* ─── chat ────────────────────────────────────────────────── */
function chatCounts() {
  return { q: openQuestions().length, s: stuckAgents().length };
}

function openChat(force) {
  if (S.chat.open && !force) return;
  if (!S.chat.messages.length) resetAssistantThread();
  S.chat.open = true;
  S.chat.mode = 'assistant';
  S.chat.agentId = null;
  S.chat.replyTo = null;
  const chat = $('#chat');
  chat.setAttribute('aria-hidden', 'false');
  updateChatChrome();
  renderChatFull();
  setTimeout(() => { const inp = $('#chat-text'); if (inp) inp.focus(); }, 30);
}
function closeChat() {
  S.chat.open = false;
  S.chat.replyTo = null;
  const chat = $('#chat');
  if (chat.contains(document.activeElement) && document.activeElement.blur) document.activeElement.blur();
  chat.setAttribute('aria-hidden', 'true');
}
function toggleChat() {
  if (S.chat.open) closeChat();
  else openChat();
}

function openChatForAgent(id) {
  const a = agentById(id);
  if (!a) return;
  S.chat.open = true;
  S.chat.mode = 'agent';
  S.chat.agentId = id;
  S.chat.replyTo = null;
  S.chat.messages = [];
  $('#chat').setAttribute('aria-hidden', 'false');
  updateChatChrome();
  const { html, actions } = agentAnswer(a, true);
  S.chat.messages.push({ id: newId('m'), role: 'bot', html, actions, at: S.now });
  renderChatFull();
  setTimeout(() => { const inp = $('#chat-text'); if (inp) inp.focus(); }, 30);
}

function resetAssistantThread() {
  const html = `Tower link is live. I can see every floor, every agent, and every dollar.<br><span class="muted">Ask about a floor, an agent, or the money — the header stays current.</span>`;
  S.chat.messages = [{ id: newId('m'), role: 'bot', html, actions: [], at: S.now }];
}

function updateChatChrome() {
  const title = $('#chat-title'), sub = $('#chat-sub'), mark = $('#chat-mark');
  if (S.chat.mode === 'agent') {
    const a = agentById(S.chat.agentId);
    if (title) title.textContent = a ? `Talking to ${a.name}` : 'Agent chat';
    if (sub) sub.textContent = a ? `${a.job} · ${S.floors[a.floor].name} · floor 0${a.floor + 1}` : '';
    if (mark) { mark.textContent = a ? a.name.charAt(0) : '·'; mark.style.background = a ? `linear-gradient(140deg, ${a.accent}, ${darken(a.accent, 0.35)})` : ''; }
  } else {
    if (title) title.textContent = 'Ask the tower';
    if (sub) sub.textContent = 'Live answers from the simulation';
    if (mark) { mark.textContent = '✦'; mark.style.background = ''; }
  }
  const inp = $('#chat-text');
  if (inp) inp.placeholder = S.chat.replyTo ? 'Write a reply…' : 'Ask about agents, floors, or spend';
}

function renderChatFull() {
  renderChatHeader();
  renderChatChips();
  renderChatBody(true);
}

let chatWasClear = null;
function renderChatHeader() {
  const el = $('#chat-status');
  if (!el) return;
  const { q, s } = chatCounts();
  const parts = [];
  if (q) parts.push(`${q} waiting`);
  if (s) parts.push(`${s} stuck`);
  const clear = parts.length === 0;
  const text = clear ? 'All handled.' : parts.join(' · ');
  if (el.textContent !== text) el.textContent = text;
  el.classList.toggle('clear', clear);
  if (chatWasClear !== clear) {
    chatWasClear = clear;
    if (S.chat.messages && S.chat.messages.length) renderChatBody(false);
  }
}

function renderChatChips() {
  const el = $('#chat-chips');
  if (!el) return;
  let html = '';
  if (S.chat.mode === 'agent') {
    html = `<button class="qchip" data-act="chip" data-prompt="status">What are you doing?</button>
      <button class="qchip" data-act="chip" data-prompt="recent">Recent activity</button>
      <button class="qchip" data-act="chip" data-prompt="team">Who else is on this floor?</button>`;
  } else {
    html = `<button class="qchip" data-act="chip" data-prompt="summary">Summary</button>
      <button class="qchip" data-act="chip" data-prompt="waiting">Who is waiting?</button>
      <button class="qchip" data-act="chip" data-prompt="failed">What failed?</button>
      <button class="qchip" data-act="chip" data-prompt="spend">Spend today</button>`;
  }
  setHTML(el, html);
  if (S.chat.replyTo) {
    const a = agentById(S.chat.replyTo.agentId);
    const bar = `<button class="qchip" data-act="chat-cancel-reply">✕ Cancel reply${a ? ' to ' + esc(a.name) : ''}</button>`;
    if (el.lastElementChild && !el.querySelector('[data-act="chat-cancel-reply"]')) el.insertAdjacentHTML('beforeend', bar);
  }
}

function renderChatBody(scroll) {
  const el = $('#chat-body');
  if (!el || pointerHeld) return;
  const qEl = $('#chat-body');
  const nearBottom = qEl.scrollHeight - qEl.scrollTop - qEl.clientHeight < 60;
  const rows = S.chat.messages.map(m => {
    if (m.role === 'user') {
      return `<div class="msg user"><div class="bubble">${esc(m.text)}</div><div class="meta">you · ${fmtTimeShort(m.at)}</div></div>`;
    }
    const acts = (m.actions || []).map(k => actionRowHTML(k)).filter(Boolean).join('');
    return `<div class="msg bot"><div class="body">${m.html}</div>${acts ? `<div class="action-set">${acts}</div>` : ''}<div class="meta"><i></i>tower · ${fmtTimeShort(m.at)}</div></div>`;
  }).join('');
  const { q, s } = chatCounts();
  const clearLine = (q + s) === 0 ? `<div class="chat-clear" style="font-size:10px;color:var(--working);display:flex;align-items:center;gap:5px;padding:4px 2px"><span>✓</span> All handled.</div>` : '';
  const html = rows + clearLine;
  if (lastHTML.get(el) !== html) {
    lastHTML.set(el, html);
    el.innerHTML = html;
    if (scroll || nearBottom) el.scrollTop = el.scrollHeight;
  }
}

function actionRowHTML(key) {
  const a = S.chat.actions[key];
  if (!a) return '';
  const ag = agentById(a.agentId);
  const folded = a.state === 'folded';
  const done = a.state !== 'open';
  let buttons = '';
  if (a.kind === 'question') {
    buttons = `<button class="btn primary" data-act="chat-approve" data-key="${escAttr(key)}">Approve</button>
      <button class="btn" data-act="chat-reply-start" data-key="${escAttr(key)}">Reply</button>
      <button class="btn ghost" data-act="chat-skip" data-key="${escAttr(key)}">Skip</button>`;
  } else {
    const fixing = ag && ag.stuck && ag.stuck.fixing;
    buttons = fixing
      ? `<button class="btn" disabled><span class="spin"></span></button>`
      : `<button class="btn danger" data-act="chat-fix" data-key="${escAttr(key)}">Fix</button>`;
  }
  return `<div class="action-row ${done ? 'is-done' : ''} ${folded ? 'folding' : ''}" data-key="${escAttr(key)}">
    <div class="ar-top">
      <div class="who"><b>${esc(ag ? ag.name : 'Agent')}</b><span>${esc(a.line)}</span></div>
      <div class="acts">${buttons}</div>
    </div>
    <div class="done">✓ <span>${esc(a.result || '')}</span></div>
  </div>`;
}

function addBot(html, actions = []) {
  S.chat.messages.push({ id: newId('m'), role: 'bot', html, actions, at: Date.now() });
  renderChatBody(true);
}
function addUser(text) {
  S.chat.messages.push({ id: newId('m'), role: 'user', text, at: Date.now() });
  renderChatBody(true);
}

function submitChat() {
  const inp = $('#chat-text');
  if (!inp) return;
  const text = inp.value.trim();
  if (!text) return;
  inp.value = '';
  if (S.chat.replyTo) {
    const rt = S.chat.replyTo;
    const a = agentById(rt.agentId);
    S.chat.replyTo = null;
    addUser(text);
    if (a && a.question && a.question.id === rt.qid) {
      answerQuestion(a, 'reply', text);
      addBot(`Note sent to <b>${esc(a.name)}</b>. It's back to work.`);
    } else {
      addBot(`That question is already closed.`);
    }
    updateChatChrome();
    renderChatChips();
    return;
  }
  addUser(text);
  const agentMode = S.chat.mode === 'agent' ? agentById(S.chat.agentId) : null;
  const ans = agentMode ? answerQuery(text, agentMode) : answerQuery(text, null);
  addBot(ans.html, ans.actions || []);
}

function sendPrompt(prompt) {
  const inp = $('#chat-text');
  if (inp) inp.value = '';
  if (S.chat.replyTo) S.chat.replyTo = null;
  addUser(promptLabel(prompt));
  const agentMode = S.chat.mode === 'agent' ? agentById(S.chat.agentId) : null;
  const ans = agentMode ? answerQuery(prompt, agentMode) : answerQuery(prompt, null);
  addBot(ans.html, ans.actions || []);
  updateChatChrome();
}

function promptLabel(p) {
  return { summary: 'Summary', waiting: 'Who is waiting?', failed: 'What failed?', spend: 'Spend today', status: 'What are you doing?', recent: 'Recent activity', team: 'Who else is on this floor?' }[p] || p;
}

function completeAction(key, text, delay = 1400) {
  const a = S.chat.actions[key];
  if (!a || a.state !== 'open') return;
  a.state = 'done';
  a.result = text;
  refreshActionNode(key);
  renderChatHeader();
  setTimeout(() => {
    if (a.state === 'done') {
      a.state = 'folded';
      refreshActionNode(key);
    }
  }, delay);
}

function refreshActionNode(key) {
  const a = S.chat.actions[key];
  if (!a) return;
  $$(`.action-row[data-key="${cssEscape(key)}"]`).forEach(el => {
    el.classList.toggle('is-done', a.state !== 'open');
    el.classList.toggle('folding', a.state === 'folded');
    const s = el.querySelector('.done span');
    if (s) s.textContent = a.result || '';
  });
}
function cssEscape(s) {
  if (window.CSS && CSS.escape) return CSS.escape(s);
  return String(s).replace(/[^a-zA-Z0-9_-]/g, '\\$&');
}

function syncChatActions() {
  let changed = false;
  for (const key in S.chat.actions) {
    const a = S.chat.actions[key];
    if (!a || a.state !== 'open') continue;
    const ag = agentById(a.agentId);
    if (a.kind === 'question') {
      if (!ag || !ag.question || ag.question.id !== a.qid) {
        completeAction(key, ag && ag.reaction ? 'Handled' : 'Handled elsewhere', 800);
        changed = true;
      }
    } else if (a.kind === 'fix') {
      if (!ag || !ag.stuck || ag.stuck.id !== a.stuckId) {
        completeAction(key, 'Fixed · back to work', 900);
        changed = true;
      }
    }
  }
  if (S.chat.open) {
    renderChatHeader();
    if (changed) renderChatChips();
  }
}

function ensureQuestionAction(agent) {
  if (!agent.question) return null;
  const key = 'q:' + agent.question.id;
  if (!S.chat.actions[key]) {
    S.chat.actions[key] = {
      key, kind: 'question', agentId: agent.id, qid: agent.question.id,
      line: agent.question.text, state: 'open', result: '',
    };
  }
  return key;
}
function ensureFixAction(agent) {
  if (!agent.stuck) return null;
  const key = 'fix:' + agent.id + ':' + agent.stuck.id;
  if (!S.chat.actions[key]) {
    S.chat.actions[key] = {
      key, kind: 'fix', agentId: agent.id, qid: null, stuckId: agent.stuck.id,
      line: agent.stuck.reason + ' · ' + agent.stuck.fix, state: 'open', result: '',
    };
  }
  return key;
}

/* ─── answers ─────────────────────────────────────────────── */
function answerQuery(raw, agentMode) {
  const text = String(raw).toLowerCase().trim();
  if (agentMode) return agentAnswer(agentMode, false);
  if (text === 'summary' || text.includes('summary') || text.includes('overview') || text.includes('how is the tower')) return answerSummary();
  if (text === 'waiting' || text.includes('waiting') || text.includes('needs me') || text.includes('question')) return answerWaiting();
  if (text === 'failed' || text.includes('fail') || text.includes('stuck') || text.includes('broken') || text.includes('error')) return answerFailed();
  if (text.includes('spend') || text.includes('cost') || text.includes('burn') || text.includes('budget') || text.includes('money')) {
    const fl = S.floors.find(f => text.includes(f.name.toLowerCase()));
    return answerSpend(fl ? fl.index : null);
  }
  const namedAgent = S.agents.find(a => text.includes(a.name.toLowerCase()));
  if (namedAgent) return agentAnswer(namedAgent, false);
  const namedFloor = S.floors.find(f => text.includes(f.name.toLowerCase()));
  if (namedFloor) return answerFloor(namedFloor.index);
  if (text.includes('who') || text.includes('team')) return answerSummary();
  return {
    html: `I can answer from the live floor. Try <span class="muted">“what is Atlas doing?”</span>, <span class="muted">“who is waiting?”</span>, <span class="muted">“what failed?”</span>, or <span class="muted">“spend on Studio”</span>.`,
    actions: [],
  };
}

function answerSummary() {
  const c = statusCounts();
  const spend = totalSpend();
  const proj = projectedSpend();
  const qs = openQuestions();
  const ss = stuckAgents();
  let html = `<b>${c.working} agents</b> working · <b>${c.waiting}</b> waiting on you · <b>${c.stuck}</b> stuck · ${c.resting} resting.<br>Spend <span class="num">${fmtMoneyShort(spend)}</span> of $${CONFIG.budget}, projected <span class="num">${fmtMoneyShort(proj)}</span> by 22:00.`;
  if (qs.length) html += `<br>Waiting: ${qs.slice(0, 3).map(a => `<b>${esc(a.name)}</b>`).join(', ')}.`;
  if (ss.length) html += `<br>Stuck: ${ss.slice(0, 2).map(a => `<b>${esc(a.name)}</b> — ${esc(a.stuck.reason)}`).join('; ')}.`;
  const actions = [];
  qs.slice(0, 2).forEach(a => { const k = ensureQuestionAction(a); if (k) actions.push(k); });
  ss.slice(0, 1).forEach(a => { const k = ensureFixAction(a); if (k) actions.push(k); });
  return { html, actions };
}

function answerWaiting() {
  const qs = openQuestions();
  if (!qs.length) return { html: `Nothing is waiting on you. <b>All handled.</b>`, actions: [] };
  const actions = [];
  const rows = qs.map(a => {
    const k = ensureQuestionAction(a);
    if (k) actions.push(k);
    return `<b>${esc(a.name)}</b> · ${S.floors[a.floor].name} — “${esc(a.question.text)}”`;
  }).join('<br>');
  return { html: `<b>${qs.length} question${qs.length > 1 ? 's' : ''}</b> waiting on you.<br>${rows}`, actions };
}

function answerFailed() {
  const ss = stuckAgents();
  if (!ss.length) return { html: `No agents are stuck right now. The tower is clean.`, actions: [] };
  const actions = [];
  const rows = ss.map(a => {
    const k = ensureFixAction(a);
    if (k) actions.push(k);
    return `<b>${esc(a.name)}</b> · ${S.floors[a.floor].name} — ${esc(a.stuck.reason)}<br><span class="muted">Fix: ${esc(a.stuck.fix)}</span>`;
  }).join('<br>');
  return { html: `<b>${ss.length} agent${ss.length > 1 ? 's' : ''} stuck.</b><br>${rows}`, actions };
}

function answerSpend(floorIdx) {
  const total = totalSpend();
  const proj = projectedSpend();
  const burn = burnNow();
  const top = S.agents.slice().sort((a, b) => agentBurnPerHour(b) - agentBurnPerHour(a))[0];
  if (floorIdx != null) {
    const f = S.floors[floorIdx];
    const fs = floorSpend(floorIdx);
    const topA = f.agents.slice().sort((a, b) => agentSpend(b) - agentSpend(a))[0];
    return {
      html: `<b>${f.name}</b> has spent <span class="num">${fmtMoneyShort(fs)}</span> today — ${(fs / total * 100).toFixed(0)}% of the tower. Top spender: <b>${topA ? esc(topA.name) : '—'}</b> at <span class="num">${topA ? fmtMoneyShort(agentSpend(topA)) : '$0.00'}</span>. Tower burn is <span class="num">$${burn.toFixed(2)}</span>/hr; projected <span class="num">${fmtMoneyShort(proj)}</span> by 22:00.`,
      actions: [],
    };
  }
  return {
    html: `Today is <span class="num">${fmtMoneyShort(total)}</span> of <span class="num">$${CONFIG.budget}</span> (${(total / CONFIG.budget * 100).toFixed(0)}%). Projected <span class="num">${fmtMoneyShort(proj)}</span> by 22:00.<br>Burning <span class="num">$${burn.toFixed(2)}</span>/hr${top && agentBurnPerHour(top) > 0 ? ` — <b>${esc(top.name)}</b> is the top burner at <span class="num">$${agentBurnPerHour(top).toFixed(2)}</span>/hr` : ''}.`,
    actions: [],
  };
}

function answerFloor(i) {
  const f = S.floors[i];
  const co = { working: 0, waiting: 0, stuck: 0, resting: 0 };
  f.agents.forEach(a => co[a.state]++);
  let html = `<b>${f.name}</b> has ${f.agents.length} agents: ${co.working} working, ${co.waiting} waiting, ${co.stuck} stuck, ${co.resting} resting.<br>Floor spend <span class="num">${fmtMoneyShort(floorSpend(i))}</span> today.`;
  const qs = f.agents.filter(a => a.question);
  const ss = f.agents.filter(a => a.stuck);
  if (qs.length) html += `<br>Waiting: ${qs.map(a => `<b>${esc(a.name)}</b> — “${esc(a.question.text)}”`).join('; ')}.`;
  if (ss.length) html += `<br>Stuck: ${ss.map(a => `<b>${esc(a.name)}</b> — ${esc(a.stuck.reason)}`).join('; ')}.`;
  const actions = [];
  qs.slice(0, 2).forEach(a => { const k = ensureQuestionAction(a); if (k) actions.push(k); });
  ss.slice(0, 1).forEach(a => { const k = ensureFixAction(a); if (k) actions.push(k); });
  return { html, actions };
}

function agentAnswer(a, initial) {
  const f = S.floors[a.floor];
  const m = modelOf(a);
  let html = '';
  const actions = [];
  if (a.state === 'stuck' && a.stuck) {
    const k = ensureFixAction(a);
    if (k) actions.push(k);
    html = `<b>${esc(a.name)}</b> is stuck on <b>${esc(a.task ? a.task.title : 'its task')}</b>.<br>${esc(a.stuck.reason)}<br><span class="muted">Fix: ${esc(a.stuck.fix)}</span>`;
  } else if (a.question) {
    const k = ensureQuestionAction(a);
    if (k) actions.push(k);
    html = `<b>${esc(a.name)}</b> is waiting on you:<br>“${esc(a.question.text)}”<br><span class="muted">${fmtAgo(a.question.askedAt, S.now)} · ${m.short}</span>`;
  } else if (a.state === 'resting' || !a.task) {
    html = `<b>${esc(a.name)}</b> is between tasks — ${a.idle ? esc(a.idle.type === 'coffee' ? 'at the coffee cart' : a.idle.type === 'plant' ? 'watering the plants' : a.idle.type === 'chat' ? 'talking with the floor' : a.idle.type === 'nap' ? 'taking a short nap' : 'on the sofa') : 'resting'}.<br><span class="muted">${m.name} · ${fmtMoneyShort(agentSpend(a))} today</span>`;
  } else {
    const task = a.task;
    const st = task.steps[task.idx];
    const done = task.idx;
    const total = task.steps.length;
    const runtime = (S.now - task.startedAt) / 1000;
    const cot = task.tokens / 1e6 * m.price;
    html = `<b>${esc(a.name)}</b> is working on <b>${esc(task.title)}</b> — step ${done + 1} of ${total}: ${esc(st ? (st.kind === 'ask' && a.state === 'waiting' ? 'waiting on you' : st.label) : 'finishing up')}.<br><span class="num">${fmtDuration(runtime)}</span> in · <span class="num">${fmtCost(cot)}</span> · <span class="num">${fmtTokens(task.tokens)}</span> tokens.<br><span class="muted">${f.name} · ${m.name}</span>`;
  }
  if (!initial) {
    const recent = (a.recent || []).slice(0, 2).map(r => `${fmtTimeShort(r.at)} · ${esc(r.text.startsWith(a.name + ' ') ? r.text.slice(a.name.length + 1) : r.text)}`).join('<br>');
    if (recent) html += `<br><span class="muted">${recent}</span>`;
  }
  return { html, actions };
}

function answerRecent(a) {
  const items = (a.recent || []).slice(0, 4);
  if (!items.length) return { html: `<b>${esc(a.name)}</b> has no activity logged yet.`, actions: [] };
  return {
    html: `<b>${esc(a.name)}</b> recently:<br>` + items.map(r => `${fmtTimeShort(r.at)} · ${esc(r.text.startsWith(a.name + ' ') ? r.text.slice(a.name.length + 1) : r.text)}`).join('<br>'),
    actions: [],
  };
}

/* ─── chat events ─────────────────────────────────────────── */
function handleChatAction(act, el) {
  const key = el.dataset.key;
  const meta = key ? S.chat.actions[key] : null;
  if (act === 'chat-approve' || act === 'chat-skip') {
    if (!meta) return;
    const ag = agentById(meta.agentId);
    if (ag) answerQuestion(ag, act === 'chat-approve' ? 'approve' : 'skip');
  } else if (act === 'chat-fix') {
    if (!meta) return;
    const ag = agentById(meta.agentId);
    if (ag) requestFix(ag);
  } else if (act === 'chat-reply-start') {
    if (!meta) return;
    S.chat.replyTo = { agentId: meta.agentId, qid: meta.qid };
    updateChatChrome();
    renderChatChips();
    const inp = $('#chat-text');
    if (inp) { inp.focus(); inp.placeholder = 'Write a reply…'; }
  } else if (act === 'chat-cancel-reply') {
    S.chat.replyTo = null;
    updateChatChrome();
    renderChatChips();
  }
}

function chipPrompt(prompt) {
  if (S.chat.mode === 'agent') {
    const a = agentById(S.chat.agentId);
    if (!a) return;
    addUser(promptLabel(prompt));
    if (prompt === 'recent') { const ans = answerRecent(a); addBot(ans.html, ans.actions); }
    else if (prompt === 'team') addBot(`<b>${S.floors[a.floor].name}</b>: ${S.floors[a.floor].agents.map(x => `<b>${esc(x.name)}</b> (${x.state})`).join(' · ')}.`, []);
    else { const ans = agentAnswer(a, false); addBot(ans.html, ans.actions); }
    return;
  }
  sendPrompt(prompt);
}

/* ─── events ──────────────────────────────────────────────── */
function onDocClick(e) {
  const filterBtn = e.target.closest('[data-filter]');
  if (filterBtn) {
    const f = filterBtn.dataset.filter;
    S.filter = S.filter === f ? null : f;
    renderKpis();
    return;
  }
  const btn = e.target.closest('[data-act]');
  if (!btn) return;
  const act = btn.dataset.act;
  if (act === 'floor') { selectFloor(Number(btn.dataset.floor)); return; }
  if (act === 'building') { selectFloor(null); return; }
  if (act === 'agent') { selectAgent(btn.dataset.agent); return; }
  if (act === 'approve' || act === 'skip') {
    const a = agentById(btn.dataset.agent);
    if (a) answerQuestion(a, act);
    return;
  }
  if (act === 'fix') {
    const a = agentById(btn.dataset.agent);
    if (a) requestFix(a);
    return;
  }
  if (act === 'reply') {
    const qid = btn.dataset.q;
    S.replyOpen = S.replyOpen === qid ? null : qid;
    focusReplyPending = true;
    if (S.layout.mobile) openSheet('waiting');
    renderWaiting();
    return;
  }
  if (act === 'reply-suggest') {
    const a = agentById(btn.dataset.agent);
    if (a) answerQuestion(a, 'reply', btn.dataset.text || '');
    return;
  }
  if (act === 'reply-send') {
    const input = btn.closest('.reply-row').querySelector('input');
    const a = agentById(btn.dataset.agent);
    if (a && input) {
      const value = input.value.trim() || 'Looks good';
      input.blur();
      answerQuestion(a, 'reply', value);
    }
    return;
  }
  if (act === 'open-chat') {
    const id = btn.dataset.agent;
    if (id) openChatForAgent(id);
    return;
  }
  if (act === 'routine-toggle') { toggleRoutine(btn.dataset.routine); renderRoutines(); return; }
  if (act === 'routine-run') { runRoutineNow(btn.dataset.routine); renderRoutines(); return; }
  if (act === 'finish-toggle') {
    const id = btn.dataset.fin;
    S.expandedFinished = S.expandedFinished === id ? null : id;
    renderFinished();
    return;
  }
  if (act === 'spend-split') { S.spendSplit = btn.dataset.split; renderSpend(); return; }
  if (act === 'feed-scope') {
    if (btn.disabled) return;
    S.feedScope = btn.dataset.scope; renderActivity(); return;
  }
  if (act === 'chip') { chipPrompt(btn.dataset.prompt); return; }
  if (act === 'chat-approve' || act === 'chat-skip' || act === 'chat-fix' || act === 'chat-reply-start' || act === 'chat-cancel-reply') {
    handleChatAction(act, btn); return;
  }
}

function onKeyDown(e) {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const tag = (e.target.tagName || '').toLowerCase();
  const typing = tag === 'input' || tag === 'textarea' || e.target.isContentEditable;
  if (e.key === 'Escape') {
    if (!$('#shortcuts').hidden) { toggleShortcuts(false); return; }
    if (S.chat.open) { closeChat(); return; }
    if (S.replyOpen) { S.replyOpen = null; renderWaiting(); return; }
    if (S.layout.mobile && document.body.classList.contains('sheet-open')) { closeSheets(); return; }
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    if (S.view.floor != null) { selectFloor(null); return; }
    return;
  }
  if (typing) {
    if (e.key === 'Enter' && e.target.classList.contains('reply-input')) {
      e.preventDefault();
      const a = agentById(e.target.dataset.agent);
      const value = e.target.value.trim() || 'Looks good';
      e.target.blur();
      if (a) answerQuestion(a, 'reply', value);
    }
    return;
  }
  if (e.key === '?') { e.preventDefault(); toggleShortcuts($('#shortcuts').hidden); return; }
  if (e.key === '/') { e.preventDefault(); $('#search').focus(); return; }
  if (e.key >= '1' && e.key <= '6') { selectFloor(Number(e.key) - 1); return; }
  if (e.key === '0') { selectFloor(null); return; }
  if (e.key === '[' || e.key === ']') {
    const cur = S.view.floor == null ? (e.key === ']' ? -1 : 0) : S.view.floor;
    selectFloor(clamp(cur + (e.key === ']' ? 1 : -1), 0, 5));
    return;
  }
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    e.preventDefault();
    cycleAgent(e.key === 'ArrowRight' ? 1 : -1);
    return;
  }
  if (e.key === 'w' || e.key === 'W') { const a = nextWaitingFor(S.view.agentId); if (a) selectAgent(a.id); return; }
  if (e.key === 's' || e.key === 'S') { const a = nextStuckFor(S.view.agentId); if (a) selectAgent(a.id); return; }
  if (e.key === 'a' || e.key === 'A') { const a = targetQuestionAgent(); if (a) answerQuestion(a, 'approve'); return; }
  if (e.key === 'x' || e.key === 'X') { const a = targetQuestionAgent(); if (a) answerQuestion(a, 'skip'); return; }
  if (e.key === 'r' || e.key === 'R') {
    const a = targetQuestionAgent();
    if (a && a.question) {
      S.replyOpen = a.question.id;
      if (S.layout.mobile) openSheet('waiting');
      renderWaiting();
      focusReplyPending = true;
      renderUI(false);
    }
    return;
  }
  if (e.key === 'f' || e.key === 'F') {
    let a = S.view.agentId ? agentById(S.view.agentId) : null;
    if (!a || !a.stuck) a = stuckAgents()[0];
    if (a) requestFix(a);
    return;
  }
  if (e.key === 'c' || e.key === 'C') { toggleChat(); return; }
  if (e.key === 't' || e.key === 'T') { toggleTheme(); return; }
  if (e.key === '+' || e.key === '=') { zoomBy(1.18); return; }
  if (e.key === '-' || e.key === '_') { zoomBy(1 / 1.18); return; }
}

function targetQuestionAgent() {
  if (S.view.agentId) {
    const a = agentById(S.view.agentId);
    if (a && a.question) return a;
  }
  return openQuestions()[0] || null;
}

function cycleAgent(dir) {
  const list = S.agents.slice().sort((a, b) => a.floor - b.floor || a.name.localeCompare(b.name));
  let i = list.findIndex(a => a.id === S.view.agentId);
  if (i === -1) i = dir > 0 ? -1 : 0;
  const next = list[(i + dir + list.length) % list.length];
  if (next) selectAgent(next.id);
}

function toast(text) {
  const wrap = $('#toasts');
  if (!wrap) return;
  const el = document.createElement('div');
  el.className = 'toast';
  const color = /fail|stuck|error|tied/i.test(text) ? 'var(--stuck)' : /skip|paused/i.test(text) ? 'var(--waiting)' : 'var(--working)';
  el.innerHTML = `<span class="td" style="background:${color}"></span><span>${esc(text)}</span>`;
  wrap.appendChild(el);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 280); }, 2600);
}

function toggleShortcuts(show) {
  const el = $('#shortcuts');
  if (!el) return;
  el.hidden = !show;
}

/* ─── mobile sheets ───────────────────────────────────────── */
function openSheet(name) {
  const left = $('#panel-left'), right = $('#panel-right');
  document.body.classList.add('sheet-open');
  left.classList.remove('open');
  right.classList.remove('open');
  const panel = (name === 'floors' || name === 'waiting') ? left : right;
  panel.classList.add('open');
  requestAnimationFrame(() => {
    const map = {
      floors: '#card-floors', waiting: '#card-waiting',
      context: '#card-context', feed: '#card-activity', spend: '#card-spend',
    };
    const card = panel.querySelector(map[name]);
    if (card && name !== 'floors') {
      const pr = panel.getBoundingClientRect();
      const cr = card.getBoundingClientRect();
      panel.scrollTop = Math.max(0, panel.scrollTop + cr.top - pr.top - 10);
    } else {
      panel.scrollTop = 0;
    }
  });
  $$('#mobile-tabs button').forEach(b => b.classList.toggle('active', b.dataset.sheet === name));
}
function closeSheets() {
  document.body.classList.remove('sheet-open');
  $('#panel-left').classList.remove('open');
  $('#panel-right').classList.remove('open');
  $$('#mobile-tabs button').forEach(b => b.classList.toggle('active', b.dataset.sheet === 'none'));
}

/* ─── animation loop ──────────────────────────────────────── */
let _lastFrame = 0;
function startLoop() {
  const tick = ts => {
    if (!_lastFrame) _lastFrame = ts;
    const dt = Math.min(0.05, (ts - _lastFrame) / 1000);
    _lastFrame = ts;
    const t0 = performance.now();
    updateSim(dt);
    updateSceneAnim(dt);
    renderScene(dt);
    const ms = performance.now() - t0;
    perfAcc = perfAcc * 0.92 + ms * 0.08;
    S.perf.ms = perfAcc;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/* ─── package boot ────────────────────────────────────────── */
function boot() {
  const saved = (() => { try { return localStorage.getItem('gbt-theme'); } catch (_) { return null; } })();
  const prefers = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const theme = saved || (prefers ? 'dark' : 'light');
  S.theme = theme;
  document.documentElement.dataset.theme = theme;
  initWorld();
  initScene();
  initUI();
  startLoop();
}

boot();
