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
  applyStaticLang();
  const handleEl = $('.handle');
  if (handleEl) handleEl.textContent = CONFIG.handle;
  const av = $('.avatar');
  if (av) av.textContent = CONFIG.handle.replace('@', '').charAt(0).toUpperCase();

  $('#btn-theme').addEventListener('click', () => toggleTheme());
  const langBtn = $('#btn-lang');
  if (langBtn) langBtn.addEventListener('click', () => switchLang());
  $('#btn-help').addEventListener('click', () => toggleShortcuts(true));
  $('#btn-ask').addEventListener('click', () => toggleChat());
  $('#btn-building').addEventListener('click', () => selectFloor(null));
  $('#chat-close').addEventListener('click', () => closeChat());
  $('#shortcuts-close').addEventListener('click', () => toggleShortcuts(false));
  $('#shortcuts').addEventListener('click', e => { if (e.target.id === 'shortcuts') toggleShortcuts(false); });
  $('#sheet-backdrop').addEventListener('click', () => closeSheets());

  const search = $('#search');
  const searchBox = $('#search-box');
  const searchDrop = $('#search-drop');
  if (searchBox) searchBox.addEventListener('click', () => search.focus());
  search.addEventListener('focus', () => {
    if (searchBox) searchBox.classList.add('open');
    renderSearchDrop();
  });
  search.addEventListener('blur', () => {
    setTimeout(() => {
      if (document.activeElement !== search) {
        if (searchBox && !search.value) searchBox.classList.remove('open');
        if (searchDrop) searchDrop.hidden = true;
      }
    }, 140);
  });
  search.addEventListener('input', () => {
    S.search = search.value;
    if (searchBox) searchBox.classList.toggle('open', !!search.value);
    renderSearchDrop();
  });
  search.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      const matches = searchMatches(search.value);
      if (matches.length) {
        e.preventDefault();
        pickSearchAgent(matches[0].id);
      }
      return;
    }
    if (e.key === 'Escape') {
      search.value = '';
      S.search = '';
      if (searchBox) searchBox.classList.remove('open');
      if (searchDrop) searchDrop.hidden = true;
      search.blur();
    }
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
      chatInput.placeholder = a ? lx(`Reply to ${a.name}…`, `回复 ${a.name}…`) : t('Write a reply…');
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
  const clock = fmtClock(now);
  const liveLabel = S.liveError ? t('Bridge offline') : S.liveDegraded ? lx('degraded', '降级') : t('live');
  const suffix = S.live ? ` · ${liveLabel}` : ` · ${lx('demo', '演示')}`;
  const d = `${fmtDate(now)} · ${S.agents.length} ${t('agents')}${suffix}`;
  const ct = $('#clock-time'), cd = $('#clock-date');
  if (ct && ct.textContent !== clock) ct.textContent = clock;
  if (cd && cd.textContent !== d) cd.textContent = d;
}

function toggleTheme() {
  setTheme(S.theme === 'dark' ? 'light' : 'dark', true);
}
function setTheme(theme, announce) {
  S.theme = theme;
  document.documentElement.dataset.theme = theme;
  document.documentElement.classList.toggle('dark', theme === 'dark');
  document.documentElement.classList.toggle('light', theme === 'light');
  try {
    localStorage.setItem('theme', theme);
    localStorage.setItem('cf_theme', theme);
    localStorage.setItem('gbt-theme', theme);
  } catch (_) {}
  if (announce) toast(theme === 'dark' ? lx('Night lights on', '夜间灯光已开') : lx('Daylight on', '日间模式已开'));
}

/* ─── selection ───────────────────────────────────────────── */
function selectFloor(idx) {
  S.filter = null;
  if (idx == null) {
    S.view.floor = null;
    S.view.agentId = null;
  } else {
    if (!S.floors[idx]) return;
    S.view.floor = idx;
    S.view.agentId = null;
  }
  S.replyOpen = null;
  S.camera.agentFocus = null;
  applyCameraTarget(false);
  if (S.layout.mobile) closeSheets();
  renderUI(true);
}
function selectAgent(id, zoomFocus = false) {
  const a = agentById(id);
  if (!a) return;
  S.filter = null;
  S.view.agentId = id;
  S.view.floor = a.floor;
  S.replyOpen = null;
  if (zoomFocus) {
    S.camera.agentFocus = id;
    S.camera.agentFocusFactor = 2.6;
  } else {
    S.camera.agentFocus = null;
  }
  applyCameraTarget(false);
  if (S.layout.mobile) closeSheets();
  renderUI(true);
}

function searchMatches(raw) {
  const q = String(raw || '').trim().toLowerCase();
  if (!q) return [];
  const prio = { stuck: 0, waiting: 1, working: 2, resting: 3 };
  return S.agents
    .filter(a => {
      const f = S.floors[a.floor];
      const hay = `${a.name} ${a.job} ${jobName(a)} ${f ? f.name : ''} ${floorName(a.floor)} ${modelLabel(a)} ${statusName(a.state)} ${a.state}`.toLowerCase();
      return hay.includes(q);
    })
    .sort((a, b) => (prio[a.state] ?? 9) - (prio[b.state] ?? 9) || a.name.localeCompare(b.name))
    .slice(0, 8);
}

function renderSearchDrop() {
  const drop = $('#search-drop');
  if (!drop) return;
  const q = S.search.trim();
  if (!q) {
    drop.hidden = true;
    return;
  }
  const matches = searchMatches(q);
  if (!matches.length) {
    drop.innerHTML = `<div class="search-empty">${t('No matching agents')}</div>`;
    drop.hidden = false;
    return;
  }
  drop.innerHTML = matches.map(a => `<button class="search-item" type="button" data-act="search-pick" data-agent="${a.id}">
    <span class="dot ${a.state}"></span>
    <span class="sn"><b>${esc(a.name)}</b><span>0${a.floor + 1} ${esc(floorName(a.floor))}</span></span>
    <span class="ss ${a.state}">${statusName(a.state)}</span>
  </button>`).join('');
  drop.hidden = false;
}

function pickSearchAgent(id) {
  const search = $('#search');
  const searchBox = $('#search-box');
  const searchDrop = $('#search-drop');
  if (search) { search.value = ''; search.blur(); }
  S.search = '';
  if (searchBox) searchBox.classList.remove('open');
  if (searchDrop) searchDrop.hidden = true;
  selectAgent(id, true);
}

function humanizeReason(text) {
  const raw = String(text || '').trim();
  if (!raw) return '';
  const m = raw.match(/Agent usage limit(?:\s+until\s+([0-9T:.+-]+Z?))?/i);
  if (m) {
    if (m[1]) {
      const d = new Date(m[1]);
      if (!Number.isNaN(d.getTime())) {
        const sameDay = dayStartOf(d) === dayStartOf(S.now);
        const hm = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
        const when = sameDay ? hm : (isZh() ? `${d.getMonth() + 1}月${d.getDate()}日 ${hm}` : `${d.getMonth() + 1}/${d.getDate()} ${hm}`);
        return isZh() ? `用量额度已达上限，预计 ${when} 恢复` : `Usage limit reached · resets at ${when}`;
      }
    }
    return isZh() ? '用量额度已达上限' : 'Usage limit reached';
  }
  const mapZh = {
    'Agent is offline with work waiting': '智能体离线，仍有任务等待处理',
    'Run state is unknown': '任务运行状态未知',
    'Run is retrying': '任务正在自动重试',
  };
  if (isZh() && mapZh[raw]) return mapZh[raw];
  return tr(raw);
}

function humanizeFix(text) {
  const raw = String(text || '').trim();
  if (!raw) return '';
  const mapZh = {
    'Wait for the limit to reset, or move the work to another agent.': '等待额度重置，或将任务切换到其他智能体。',
    'Bring the worker back online.': '请恢复对应 Worker 在线状态。',
    'Inspect the run or cancel it.': '检查运行详情或取消本次运行。',
  };
  if (isZh() && mapZh[raw]) return mapZh[raw];
  return tr(raw);
}

function humanizeFeedText(text) {
  const s = String(text || '');
  if (!isZh()) return s;
  return s
    .replace(/^card\s*·\s*/i, '卡片 · ')
    .replace(/\s*·\s*nothing(?=\s*·|$)/gi, ' · 无新变更')
    .replace(/\s*·\s*done(?=\s*·|$)/gi, ' · 已完成')
    .replace(/\s*·\s*running(?=\s*·|$)/gi, ' · 运行中')
    .replace(/\s*·\s*cancelled(?=\s*·|$)/gi, ' · 已取消')
    .replace(/\s*·\s*failed(?=\s*·|$)/gi, ' · 失败')
    .replace(/\s*·\s*retrying(?=\s*·|$)/gi, ' · 重试中')
    .replace(/\s*·\s*queued(?=\s*·|$)/gi, ' · 排队中')
    .replace(/\s*·\s*open(?=\s*·|$)/gi, ' · 待处理');
}

function toggleFilter(f) {
  if (f === 'spend' && S.live) {
    focusSpendCard();
    return;
  }
  if (f !== 'spend') {
    const count = S.agents.filter(a => a.state === f).length;
    if (count === 0 && S.filter !== f) {
      toast(lx(`No ${f} agents right now`, `当前没有${statusName(f)}的智能体`));
      return;
    }
  }
  const next = S.filter === f ? null : f;
  S.filter = next;
  S.replyOpen = null;
  if (next) {
    S.view.floor = null;
    S.view.agentId = null;
    if (next !== 'spend') {
      const matches = S.agents.filter(a => a.state === next);
      if (matches.length === 1) {
        S.camera.agentFocus = matches[0].id;
        S.camera.agentFocusFactor = 2.4;
      } else {
        S.camera.agentFocus = null;
      }
    } else {
      S.camera.agentFocus = null;
    }
    applyCameraTarget(false);
    if (S.layout.mobile) openSheet('context');
  } else {
    S.camera.agentFocus = null;
    applyCameraTarget(false);
  }
  renderUI(true);
}

function focusSpendCard() {
  if (S.layout.mobile) {
    openSheet('spend');
    return;
  }
  const card = $('#card-spend');
  if (!card) return;
  card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  card.classList.remove('pulse-focus');
  void card.offsetWidth;
  card.classList.add('pulse-focus');
  setTimeout(() => card.classList.remove('pulse-focus'), 1100);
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
  renderDegraded();
  if (S.chat.open) { renderChatHeader(); renderChatChips(); }
  if (focusReplyPending) {
    focusReplyPending = false;
    requestAnimationFrame(() => {
      const inp = $('.reply-input');
      if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    });
  }
}

function renderDegraded() {
  const el = $('#degraded-banner');
  if (!el) return;
  if (!S.live) {
    el.hidden = true;
    el.textContent = '';
    return;
  }
  const offline = (S.liveSources || []).filter(s => s.state !== 'live');
  if (!S.liveError && !offline.length) {
    el.hidden = true;
    el.textContent = '';
    return;
  }
  if (S.liveError) {
    el.textContent = lx('Bridge offline · showing the last snapshot', '桥接服务离线 · 显示最后一次快照');
  } else {
    const names = offline.map(s => s.label || s.id).join(', ');
    const autoloopOffline = offline.some(s => s.id === 'autoloop');
    el.textContent = autoloopOffline
      ? lx(`Degraded: ${names} offline · actions paused`, `降级：${names} 离线 · 操作已暂停`)
      : lx(`Partial data: ${names} offline · showing the last snapshot`, `部分数据源离线：${names} · 显示最后一次快照`);
  }
  el.hidden = false;
}

function renderKpis() {
  const c = statusCounts();
  const spend = totalSpend();
  const localUsage = S.live && S.liveSpend && S.liveSpend.local;
  const spendTitle = localUsage
    ? lx(
      `Today: ${fmtTokenRank(localUsage.tokensWithCache)} Tokens · est. ${fmtMoneyShort(spend)}`,
      `当日消耗 ${fmtTokenRank(localUsage.tokensWithCache)} Tokens · 预估费用 ${fmtMoneyShort(spend)}`
    )
    : t('Focus the biggest spenders');
  const f = S.filter;
  const html = `
    <button class="kpi" data-filter="working" data-active="${f === 'working'}" data-empty="${c.working === 0}" title="${t('Filter working agents')}">
      <i class="dot working"></i><b>${c.working}</b><span>${t('working')}</span>
    </button>
    <button class="kpi" data-filter="waiting" data-active="${f === 'waiting'}" data-empty="${c.waiting === 0}" title="${t('Filter waiting agents')}">
      <i class="dot waiting"></i><b>${c.waiting}</b><span>${t('waiting')}</span>
    </button>
    <button class="kpi" data-filter="stuck" data-active="${f === 'stuck'}" data-empty="${c.stuck === 0}" title="${t('Filter stuck agents')}">
      <i class="dot stuck"></i><b>${c.stuck}</b><span>${t('stuck')}</span>
    </button>
    <button class="kpi" data-filter="resting" data-active="${f === 'resting'}" data-empty="${c.resting === 0}" title="${t('Filter resting agents')}">
      <i class="dot resting"></i><b>${c.resting}</b><span>${t('resting')}</span>
    </button>
    <button class="kpi spend" data-filter="spend" data-active="${!S.live && f === 'spend'}" title="${escAttr(spendTitle)}">
      <span class="spend-ico">$</span><b>${S.live && !localUsage ? '—' : fmtMoney(spend)}</b><span>${t('today')}</span>
    </button>`;
  setHTML($('#kpis'), html);
  setHTML($('#mobile-live'), `<span title="${t('working')}"><i class="dot working"></i>${c.working}</span><span title="${t('waiting')}"><i class="dot waiting"></i>${c.waiting}</span><span title="${t('stuck')}"><i class="dot stuck"></i>${c.stuck}</span>`);
}

function floorSubline(co, total) {
  if (!total) return lx('Empty floor', '暂无智能体');
  const parts = [];
  if (co.stuck) parts.push(lx(`${co.stuck} stuck`, `${co.stuck} 卡住`));
  if (co.waiting) parts.push(lx(`${co.waiting} waiting`, `${co.waiting} 待处理`));
  if (co.working) parts.push(lx(`${co.working} working`, `${co.working} 工作中`));
  if (!parts.length) return t('All resting');
  if (co.resting) parts.push(lx(`${co.resting} resting`, `${co.resting} 休息`));
  return parts.join(' · ');
}

function renderFloors() {
  const activeFilter = S.filter && S.filter !== 'spend' ? S.filter : null;
  const rows = S.floors.slice().reverse().map(f => {
    const list = f.agents;
    const co = { working: 0, waiting: 0, stuck: 0, resting: 0 };
    list.forEach(a => co[a.state]++);
    const active = S.view.floor === f.index ? 'active' : '';
    const filterMatch = activeFilter ? co[activeFilter] > 0 : null;
    const cls = [
      'floor-btn',
      active,
      filterMatch === false ? 'dimmed' : '',
      filterMatch === true ? 'match' : '',
      !co.working && !co.waiting && !co.stuck ? 'quiet' : '',
    ].filter(Boolean).join(' ');
    const alerts = [
      co.waiting ? `<span class="mini-alert wait">${co.waiting}${lx('Q', '待')}</span>` : '',
      co.stuck ? `<span class="mini-alert stuck">${co.stuck}${lx('!', '卡')}</span>` : '',
    ].join('');
    return `<button class="${cls}" data-act="floor" data-floor="${f.index}">
      <span class="floor-rail" style="background:${f.accent}"></span>
      <span class="floor-name">
        <b>${floorName(f.index)} <span class="floor-num">0${f.index + 1}</span></b>
        <span>${floorSubline(co, list.length)}</span>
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
    btn.textContent = activeFloor ? t('Back to tower') : t('Whole tower');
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
      <span>${S.live ? t('Nothing waiting on you.') : t('All clear. Every agent is moving.')}</span>
    </div>`);
    return;
  }
  const parts = [];
  for (const a of stuck) {
    const s = a.stuck;
    const fixer = a.stuck.fixerId ? agentById(a.stuck.fixerId) : null;
    const mins = Math.max(1, Math.round((S.now - s.since) / 60000));
    parts.push(`<article class="wait-card stuck">
      <button class="wait-head wait-focus" type="button" data-act="focus-agent" data-agent="${a.id}" title="${t('Locate')}">
        <span class="dot stuck"></span>
        <span class="who"><b>${esc(a.name)}</b><span>${esc(floorName(a.floor))} · ${lx(`floor 0${a.floor + 1}`, `0${a.floor + 1} 层`)}</span></span>
        <span class="badge red">${s.fixing ? t('Fixing') : t('Stuck')}</span>
        <span class="t">${lx(`${mins}m`, `${mins} 分`)}</span>
      </button>
      <div class="why"><div class="k">${t('Why stuck')}</div><p>${esc(humanizeReason(s.reason))}</p></div>
      <div class="fix-hint"><b>${t('Fix:')}</b> ${esc(humanizeFix(s.fix))}</div>
      <div class="card-actions">
        ${S.live
          ? (a.task && liveCan(a.source, 'cancel-run')
            ? `<button class="btn danger" data-act="live-cancel" data-agent="${a.id}">${t('Cancel run')}</button>`
            : `<button class="btn" data-act="focus-agent" data-agent="${a.id}">${t('Locate')}</button>`)
          : (s.fixing
            ? `<button class="btn" disabled><span class="spin"></span>${fixer ? esc(fixer.name) + ' ' + t('en route') : t('en route')}</button>`
            : `<button class="btn danger" data-act="fix" data-agent="${a.id}">${t('Fix')}</button>`)}
        <button class="btn ghost" data-act="open-chat" data-agent="${a.id}">${t('Chat')}</button>
      </div>
    </article>`);
  }
  for (const a of qs) {
    const q = a.question;
    const open = S.replyOpen === q.id;
    const mins = Math.max(0, Math.round((S.now - q.askedAt) / 60000));
    const canAnswer = liveCan(q.source, 'answer-card');
    const canApprove = liveCan(q.source, 'approve') && q.recommended != null;
    const canResolve = liveCan(q.source, 'resolve-card');
    const hasActions = canAnswer || canApprove || canResolve;
    parts.push(`<article class="wait-card q" data-qid="${q.id}">
      <button class="wait-head wait-focus" type="button" data-act="focus-agent" data-agent="${a.id}" title="${t('Locate')}">
        <span class="dot waiting"></span>
        <span class="who"><b>${esc(a.name)}</b><span>${esc(floorName(a.floor))} · ${lx(`floor 0${a.floor + 1}`, `0${a.floor + 1} 层`)}</span></span>
        <span class="badge amber">${t('Waiting')}</span>
        <span class="t">${mins < 1 ? t('now') : lx(`${mins}m`, `${mins} 分`)}</span>
      </button>
      <p class="qtext">${esc(tr(q.text))}</p>
      ${S.live ? `
        ${canAnswer ? `<div class="live-options">${(q.replies || []).map((r, i) => `<button class="suggestion" data-act="live-answer" data-card="${q.id}" data-choice="${i}">${esc(tr(r))}</button>`).join('')}</div>` : ''}
        ${canApprove && q.replies && q.replies[q.recommended] ? `<div class="live-hint">${t('Recommended')}: ${esc(tr(q.replies[q.recommended]))}</div>` : ''}
        ${canAnswer ? `<div class="reply-row live-reply">
          <input class="reply-input" data-card="${q.id}" placeholder="${t('Write a note…')}" aria-label="${t('Reply')} ${escAttr(a.name)}">
          <button data-act="live-answer-text" data-card="${q.id}" aria-label="${t('Send')}">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M6 11l6-6 6 6"/></svg>
          </button>
        </div>` : ''}
        <div class="card-actions">
          ${canApprove ? `<button class="btn primary" data-act="live-approve" data-card="${q.id}">${t('Approve')}</button>` : ''}
          ${canResolve ? `<button class="btn" data-act="live-resolve" data-card="${q.id}">${t('Resolve')}</button>` : ''}
          ${!hasActions ? `<span class="live-note">${t('Read-only')}</span>` : ''}
          <button class="btn ghost" data-act="open-chat" data-agent="${a.id}">${t('Chat')}</button>
        </div>` : `
        <div class="card-actions">
          <button class="btn primary" data-act="approve" data-agent="${a.id}">${t('Approve')}</button>
          <button class="btn" data-act="reply" data-agent="${a.id}" data-q="${q.id}">${t('Reply')}</button>
          <button class="btn ghost" data-act="skip" data-agent="${a.id}">${t('Skip')}</button>
        </div>
        ${open ? `<div class="reply-box">
          <div class="suggestions">
            ${q.replies.map(r => `<button class="suggestion" data-act="reply-suggest" data-agent="${a.id}" data-text="${escAttr(tr(r))}">${esc(tr(r))}</button>`).join('')}
          </div>
          <div class="reply-row">
            <input class="reply-input" data-agent="${a.id}" placeholder="${t('Write a note…')}" aria-label="Reply to ${escAttr(a.name)}">
            <button data-act="reply-send" data-agent="${a.id}" aria-label="Send reply">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M6 11l6-6 6 6"/></svg>
            </button>
          </div>
        </div>` : ''}`}
    </article>`);
  }
  setHTML($('#waiting-body'), parts.join(''));
}

function routineCadence(r) {
  if (r.cadence === 'cron') return r.cronText || lx('event', '事件');
  if (r.cadence === 'every') return lx(`every ${r.every} min`, `每 ${r.every} 分钟`);
  if (r.cadence === 'weekly') return lx(`Fri ${r.at}`, `周五 ${r.at}`);
  return lx(`daily ${r.at}`, `每天 ${r.at}`);
}

function renderRoutines() {
  const enabled = S.routines.filter(r => r.enabled).length;
  const hint = $('#routines-hint');
  if (hint) hint.textContent = `${enabled}/${S.routines.length} ${t('on')}`;
  const html = S.routines.map(r => {
    const left = r.nextRun ? r.nextRun - S.now : null;
    const soon = r.enabled && left != null && left < 60000;
    const cd = !r.enabled ? t('paused') : left == null ? (r.cronText || lx('event', '事件')) : fmtCountdown(left);
    const canRule = !S.live || liveCan(r.source, 'rule-action');
    return `<div class="routine ${r.enabled ? '' : 'off'}">
      <div class="info"><b>${esc(tr(r.name))}</b><span>${esc(r.agentName)} · ${routineCadence(r)}</span></div>
      <div class="cd ${soon ? 'soon' : ''}">${cd}</div>
      ${canRule ? `
        <button class="switch" role="switch" aria-checked="${r.enabled}" aria-label="${escAttr(r.name)} schedule" data-act="routine-toggle" data-routine="${r.id}"></button>
        <button class="run-now" data-act="routine-run" data-routine="${r.id}" title="${t('Run now')}" aria-label="${t('Run now')} ${escAttr(r.name)}">
          <svg width="9" height="9" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
        </button>` : `<span class="live-note">${t('Read-only')}</span>`}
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
        <span class="t"><b>${esc(tr(it.title))}</b><span>${esc(it.agentName)}</span></span>
        <time>${fmtTimeShort(it.at)}</time>
        <span class="chev">›</span>
      </button>
      ${open ? `<div class="fin-detail">
        <p class="out">${esc(tr(it.output))}</p>
        <div class="fin-grid">
          <div class="fin-stat"><span>${t('Runtime')}</span><b>${fmtDuration(it.runtime)}</b></div>
          <div class="fin-stat"><span>${t('Cost')}</span><b>${fmtCost(it.cost)}</b></div>
          <div class="fin-stat"><span>${t('Tokens')}</span><b>${fmtTokens(it.tokens)}</b></div>
        </div>
        <p class="fin-input">${t('My input')} · <b>${esc(resultText(it.input))}</b></p>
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

function rosterSubtitle(a) {
  if (a.state === 'stuck' && a.stuck) return humanizeReason(a.stuck.reason);
  if (a.question) return tr(a.question.text);
  if (a.task && a.state === 'working') return tr(a.task.title);
  return `${jobName(a)} · ${modelShortLabel(a)}`;
}

function buildingContext() {
  const c = statusCounts();
  const liveCount = S.liveSources.filter(s => s.state === 'live').length;
  const liveText = S.live
    ? (S.liveError ? t('Bridge offline') : lx(`${liveCount}/${S.liveSources.length} sources live`, `${liveCount}/${S.liveSources.length} 数据源在线`))
    : lx('live', '实时');
  const activeFilter = S.filter && S.filter !== 'spend' ? S.filter : null;
  const prio = { stuck: 0, waiting: 1, working: 2, resting: 3 };
  let list = S.agents.slice();
  if (activeFilter) {
    list = list.filter(a => a.state === activeFilter);
  }
  list.sort((a, b) => (prio[a.state] ?? 9) - (prio[b.state] ?? 9) || a.floor - b.floor || a.name.localeCompare(b.name));

  const rows = list.length
    ? list.map(a => `<button class="roster-row ${a.state}" data-act="focus-agent" data-agent="${a.id}">
        <span class="dot ${a.state}"></span>
        <span class="rm">
          <span class="rt"><b>${esc(a.name)}</b><em class="rf">0${a.floor + 1} ${esc(floorName(a.floor))}</em></span>
          <span class="rs">${esc(rosterSubtitle(a))}</span>
        </span>
        <span class="st ${a.state}">${statusName(a.state)}</span>
      </button>`).join('')
    : `<div class="roster-empty">${t('No matching agents')}</div>`;

  const headDot = activeFilter
    ? STATUS[activeFilter].color
    : (c.stuck ? 'var(--stuck)' : c.waiting ? 'var(--waiting)' : 'var(--working)');
  const titleText = activeFilter
    ? `${statusName(activeFilter)} (${list.length})`
    : t('Agent roster');
  const subText = activeFilter
    ? lx(`Click any agent to locate in tower`, `点击任意智能体即可在大厦中定位`)
    : lx(`${S.agents.length} agents · ${liveText}`, `${S.agents.length} 个智能体 · ${liveText}`);

  return `<div class="ctx-head">
      <div class="tt">
        <span class="ctx-eyebrow">${activeFilter ? t('Filtered view') : t('Command center')}</span>
        <span class="ctx-title">${esc(titleText)} <span class="dot" style="background:${headDot}"></span></span>
        <span class="ctx-sub">${esc(subText)}</span>
      </div>
      ${activeFilter ? `<button class="mini-link clear-filter" data-act="clear-filter">${t('Clear filter')}</button>` : ''}
    </div>
    <div class="roster-list">${rows}</div>`;
}

function floorContext(i) {
  const f = S.floors[i];
  const c = statusCounts();
  const co = { working: 0, waiting: 0, stuck: 0, resting: 0 };
  f.agents.forEach(a => co[a.state]++);
  const rows = f.agents.map(a => `<button class="team-row" data-act="agent" data-agent="${a.id}">
    <span class="agent-av"></span>
    <span class="nm"><b>${esc(a.name)}</b><span>${esc(jobName(a))}</span></span>
    <span class="st" style="color:${a.state === 'waiting' ? 'var(--waiting)' : a.state === 'stuck' ? 'var(--stuck)' : a.state === 'working' ? 'var(--working)' : 'var(--ink-3)'}">${statusName(a.state)}</span>
  </button>`).join('');
  const st = floorStatus(i);
  return `<div class="ctx-head">
      <div class="tt">
        <span class="ctx-eyebrow">${lx(`Floor 0${i + 1} · ${STATUS[st].label}`, `0${i + 1} 层 · ${statusName(st)}`)}</span>
        <span class="ctx-title"><span class="dot" style="background:${f.accent}"></span>${floorName(i)}</span>
        <span class="ctx-sub">${lx(`${f.agents.length} agents · ${co.working} working · ${co.waiting} waiting${co.stuck ? ' · ' + co.stuck + ' stuck' : ''}`, `${f.agents.length} 个智能体 · ${co.working} 工作中 · ${co.waiting} 待处理${co.stuck ? ' · ' + co.stuck + ' 卡住' : ''}`)}</span>
      </div>
      <button class="ctx-back" data-act="building" aria-label="${t('Back to tower')}">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>
      </button>
    </div>
    <div class="team-list">${rows}</div>
    <div class="ctx-actions" style="margin-top:10px">
      <button class="btn primary" data-act="open-chat" data-agent="${f.agents[0] ? f.agents[0].id : ''}">${f.agents[0] ? lx(`Chat with ${esc(f.agents[0].name)}`, `和 ${esc(f.agents[0].name)} 聊聊`) : (isZh() ? '楼层聊天' : 'Floor chat')}</button>
      <button class="btn" data-act="building">${t('Whole tower')}</button>
    </div>`;
}

function agentContext(a) {
  const f = S.floors[a.floor];
  const modelName = modelLabel(a);
  const task = a.task;
  const steps = task ? task.steps : [];
  const idx = task ? task.idx : 0;
  let stepRows = '';
  if (task) {
    const from = Math.max(0, idx - 1), to = Math.min(steps.length, idx + 2);
    for (let k = from; k < to; k++) {
      const st = steps[k];
      const cls = k < idx ? 'done' : k === idx ? 'now' : 'next';
      const label = st.kind === 'ask' && k === idx && a.state === 'waiting' ? t('waiting on you') : tr(st.label);
      const icon = k < idx ? '<span class="mk">✓</span>' : k === idx ? '<span class="mk"></span>' : '<span class="mk"></span>';
      stepRows += `<div class="step ${cls}">${icon}<span class="lb">${esc(label)}</span></div>`;
    }
  } else {
    stepRows = `<div class="step next"><span class="mk"></span><span class="lb">${t('Between tasks')}</span></div>`;
  }
  const runtime = task ? (S.now - task.startedAt) / 1000 : 0;
  const taskCost = task ? (S.live ? (task.cost || 0) : task.tokens / 1e6 * modelOf(a).price) : 0;
  const tokens = task ? task.tokens : 0;
  const recent = (a.recent || []).slice(0, 3).map(r => `<div class="r"><time>${fmtTimeShort(r.at)}</time><p>${esc(feedBody(r))}</p></div>`).join('');
  const statusChip = `<span class="chip status ${a.state}">${statusName(a.state)}</span>`;
  const fixBtn = a.state === 'stuck'
    ? `<button class="btn danger" data-act="fix" data-agent="${a.id}" style="flex:0 0 auto">${t('Fix')}</button>`
    : '';
  return `<div class="ctx-agent-head">
      <span class="agent-avatar-lg">
        <span class="bot-face"><i></i><i></i></span>
        <span class="status-ring" style="border-color:${STATUS[a.state].ring}"></span>
      </span>
      <div class="nm">
        <b>${esc(a.name)}</b>
        <span>${esc(jobName(a))} · ${floorName(a.floor)} · ${lx(`floor 0${a.floor + 1}`, `0${a.floor + 1} 层`)}</span>
        <div class="chips">${statusChip}<span class="chip" title="${escAttr(modelName)}">${modelShortLabel(a)} ${t('model')}</span><span class="chip">${fmtMoneyShort(agentSpend(a))} ${t('today')}</span></div>
      </div>
      <button class="ctx-back" data-act="floor" data-floor="${a.floor}" aria-label="${t('Back to floor')}">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>
      </button>
    </div>
    <div class="task-block">
      <div class="k">${task ? t('Current task') : t('Status')}</div>
      <div class="title">${task ? esc(tr(task.title)) : (a.state === 'resting' ? t('Resting') : a.state === 'waiting' ? t('Waiting on you') : t('Between tasks'))}</div>
      <div class="steps">${stepRows}</div>
    </div>
    <div class="metrics">
      <div class="metric"><span>${t('Runtime')}</span><b>${task ? fmtDuration(runtime) : '—'}</b></div>
      <div class="metric"><span>${t('Task cost')}</span><b>${fmtCost(taskCost)}</b></div>
      <div class="metric"><span>${t('Tokens')}</span><b>${fmtTokens(tokens)}</b></div>
    </div>
    <div class="recent">${recent || `<div class="r"><p>${t('No activity yet this session.')}</p></div>`}</div>
    <div class="ctx-actions">
      <button class="btn primary" data-act="open-chat" data-agent="${a.id}">${t('Open chat')}</button>
      <button class="btn" data-act="floor" data-floor="${a.floor}">${t('Floor view')}</button>
      ${S.live ? (task && liveCan(a.source, 'cancel-run') ? `<button class="btn danger" data-act="live-cancel" data-agent="${a.id}">${t('Cancel run')}</button>` : '') : fixBtn}
    </div>`;
}

/* ─── spend ───────────────────────────────────────────────── */
function localDateLabel() {
  const d = new Date(S.now);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function renderSpend() {
  const cardEl = $('#card-spend');
  if (S.live) {
    if (cardEl) cardEl.classList.add('usage-card');
    const local = S.liveSpend && S.liveSpend.local ? S.liveSpend.local : null;
    const dateStr = (local && local.date) || localDateLabel();
    const tokensText = local ? fmtTokenRank(local.tokensWithCache) : '—';
    const costText = local ? fmtMoneyShort(local.estimatedCostUsd || 0) : '—';
    const syncAt = local ? (local.lastSyncAt || local.scannedAt || 0) : 0;
    const syncAgo = syncAt ? fmtAgo(syncAt, S.now) : '';
    const syncText = syncAt
      ? lx(`Last synced ${syncAgo === 'now' ? 'just now' : syncAgo}`, `最近同步 ${syncAgo}`)
      : t('Local OpenToken unavailable');
    const html = `<div class="card-head usage-head">
        <h2>${t('Usage overview')}</h2>
        <span class="card-hint">${esc(dateStr)} · ${t('incl. cache')}</span>
      </div>
      <div class="usage-grid">
        <div class="usage-tile">
          <span class="usage-lbl">${t('Today\'s tokens')}</span>
          <div class="usage-val"><b>${esc(tokensText)}</b>${local ? '<em>Tokens</em>' : ''}</div>
        </div>
        <div class="usage-tile">
          <span class="usage-lbl">${t('Estimated cost')}</span>
          <div class="usage-val"><b>${esc(costText)}</b></div>
          <span class="usage-hint">${t('API-equiv. price')}</span>
        </div>
      </div>
      <div class="usage-foot">
        <span class="usage-sync"><span class="dot ${local ? 'working' : 'resting'}"></span>${esc(syncText)}</span>
        <span class="usage-live">${t('live')}</span>
      </div>`;
    setHTML($('#spend-body'), html);
    return;
  }
  if (cardEl) cardEl.classList.remove('usage-card');
  const total = totalSpend();
  const budget = CONFIG.budget;
  const pct = total / budget * 100;
  const proj = S.live ? total : projectedSpend();
  const over = S.live ? total > budget : proj > budget;
  const left = Math.max(0, budget - total);
  const burn = S.live ? 0 : burnNow();
  const rows = [];
  if (S.spendSplit === 'floor') {
    const list = S.floors.map(f => ({ name: floorName(f.index), value: floorSpend(f.index), color: f.accent }));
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
      <div class="spend-total"><span class="lbl">${t('Today · live')}</span><b>${fmtMoney(total)}<span>/ $${budget}</span></b></div>
      <div class="spend-proj">${S.live ? t('Live total') : t('By 22:00')}<b class="${over ? 'over' : ''}">${fmtMoney(proj)}</b>${S.live ? '' : (over ? t('over budget') : t('on track'))}</div>
    </div>
    <div class="budget-bar">
      <div class="budget-fill" style="width:${clamp(pct, 0, 100).toFixed(1)}%"></div>
      ${S.live ? '' : `<div class="budget-mark" style="left:${clamp(proj / budget * 100, 0, 100).toFixed(1)}%" title="${t('Projection')}"></div>`}
    </div>
    <div class="budget-note"><span>${lx(`${pct.toFixed(0)}% of budget`, `预算已用 ${pct.toFixed(0)}%`)}</span><span>${over ? t('projected over') : lx(`${fmtMoneyShort(left)} left`, `剩余 ${fmtMoneyShort(left)}`)}</span></div>
    ${S.live && S.liveSpend && !S.liveSpend.costKnown ? `<div class="budget-note"><span>${t('Cost not reported')}</span></div>` : ''}
    <div class="spend-toggle">
      <button class="${S.spendSplit === 'floor' ? 'active' : ''}" data-act="spend-split" data-split="floor">${t('By floor')}</button>
      <button class="${S.spendSplit === 'agent' ? 'active' : ''}" data-act="spend-split" data-split="agent">${t('By agent')}</button>
    </div>
    <div class="split-list">${rows.join('')}</div>
    <div class="burn">
      <div class="burn-top"><span class="k">${t('Burning now')}</span><b>$${burn.toFixed(2)}<em>/${t('hr')}</em></b></div>
      ${top && agentBurnPerHour(top) > 0
        ? `<div class="top-burner"><span class="flame">▲</span><span><b>${esc(top.name)}</b> · ${floorName(top.floor)}</span><span class="rate">$${agentBurnPerHour(top).toFixed(2)}/${t('hr')}</span></div>`
        : `<div class="top-burner"><span class="flame">·</span><span><b>${t('Idle')}</b> · ${t('every agent is resting')}</span></div>`}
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
    const text = humanizeFeedText(feedBody(f));
    const canJump = !!(f.agentId && agentById(f.agentId));
    if (canJump) {
      return `<button class="feed-item clickable" type="button" data-act="focus-agent" data-agent="${f.agentId}">
        <time>${fmtTimeShort(f.at)}</time>
        <span class="fd" style="background:${floor ? floor.accent : 'var(--ink-3)'}"></span>
        <p><b>${esc(f.agentName)}</b> ${esc(text)}</p>
      </button>`;
    }
    return `<div class="feed-item">
      <time>${fmtTimeShort(f.at)}</time>
      <span class="fd" style="background:${floor ? floor.accent : 'var(--ink-3)'}"></span>
      <p><b>${esc(f.agentName)}</b> ${esc(text)}</p>
    </div>`;
  }).join('');
  const html = `<div class="card-head">
      <h2>${t('Activity')}</h2>
      <div class="scope-toggle">
        <button class="${!scoped ? 'active' : ''}" data-act="feed-scope" data-scope="all" ${scoped ? '' : ''}>${t('All')}</button>
        <button class="${scoped ? 'active' : ''}" data-act="feed-scope" data-scope="floor" ${scopeAllowed ? '' : 'disabled'} title="${scopeAllowed ? t('Show this floor') : t('Pick a floor first')}">${t('This floor')}</button>
      </div>
    </div>
    <div class="feed" id="feed">${rows || `<div class="feed-empty">${t('No activity yet.')}</div>`}</div>`;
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
  S.chat.messages.push({ id: newId('m'), role: 'bot', html, actions, at: S.now, agentIntro: true });
  renderChatFull();
  setTimeout(() => { const inp = $('#chat-text'); if (inp) inp.focus(); }, 30);
}

function resetAssistantThread() {
  const html = isZh()
    ? `大厦已连线。每一层、每个智能体、每一笔花费，我都能看到。<br><span class="muted">可以问我楼层、智能体或花费——顶部状态始终实时。</span>`
    : `Tower link is live. I can see every floor, every agent, and every dollar.<br><span class="muted">Ask about a floor, an agent, or the money — the header stays current.</span>`;
  S.chat.messages = [{ id: newId('m'), role: 'bot', html, actions: [], at: S.now, greeting: true }];
}

function updateChatChrome() {
  const title = $('#chat-title'), sub = $('#chat-sub'), mark = $('#chat-mark');
  if (S.chat.mode === 'agent') {
    const a = agentById(S.chat.agentId);
    if (title) title.textContent = a ? lx(`Talking to ${a.name}`, `正在和 ${a.name} 聊天`) : (isZh() ? '智能体聊天' : 'Agent chat');
    if (sub) sub.textContent = a ? `${jobName(a)} · ${floorName(a.floor)} · ${lx(`floor 0${a.floor + 1}`, `0${a.floor + 1} 层`)}` : '';
    if (mark) { mark.textContent = a ? a.name.charAt(0) : '·'; mark.style.background = a ? `linear-gradient(140deg, ${a.accent}, ${darken(a.accent, 0.35)})` : ''; }
  } else {
    if (title) title.textContent = t('Ask the tower');
    if (sub) sub.textContent = t('Live answers from the simulation');
    if (mark) { mark.textContent = '✦'; mark.style.background = ''; }
  }
  const inp = $('#chat-text');
  if (inp) inp.placeholder = S.chat.replyTo ? t('Write a reply…') : t('Ask about agents, floors, or spend');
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
  if (q) parts.push(`${q} ${t('waiting')}`);
  if (s) parts.push(`${s} ${t('stuck')}`);
  const clear = parts.length === 0;
  const text = clear ? t('All handled.') : parts.join(' · ');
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
    html = `<button class="qchip" data-act="chip" data-prompt="status">${t('What are you doing?')}</button>
      <button class="qchip" data-act="chip" data-prompt="recent">${t('Recent activity')}</button>
      <button class="qchip" data-act="chip" data-prompt="team">${t('Who else is on this floor?')}</button>`;
  } else {
    html = `<button class="qchip" data-act="chip" data-prompt="summary">${t('Summary')}</button>
      <button class="qchip" data-act="chip" data-prompt="waiting">${t('Who is waiting?')}</button>
      <button class="qchip" data-act="chip" data-prompt="failed">${t('What failed?')}</button>
      <button class="qchip" data-act="chip" data-prompt="spend">${t('Spend today')}</button>`;
  }
  setHTML(el, html);
  if (S.chat.replyTo) {
    const a = agentById(S.chat.replyTo.agentId);
    const bar = `<button class="qchip" data-act="chat-cancel-reply">✕ ${t('Cancel reply')}${a ? ' ' + esc(a.name) : ''}</button>`;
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
      return `<div class="msg user"><div class="bubble">${esc(m.text)}</div><div class="meta">${t('you')} · ${fmtTimeShort(m.at)}</div></div>`;
    }
    const acts = (m.actions || []).map(k => actionRowHTML(k)).filter(Boolean).join('');
    return `<div class="msg bot"><div class="body">${m.html}</div>${acts ? `<div class="action-set">${acts}</div>` : ''}<div class="meta"><i></i>${t('tower')} · ${fmtTimeShort(m.at)}</div></div>`;
  }).join('');
  const { q, s } = chatCounts();
  const clearLine = (q + s) === 0 ? `<div class="chat-clear" style="font-size:10px;color:var(--working);display:flex;align-items:center;gap:5px;padding:4px 2px"><span>✓</span> ${t('All handled.')}</div>` : '';
  const html = rows + clearLine;
  if (lastHTML.get(el) !== html) {
    lastHTML.set(el, html);
    el.innerHTML = html;
    if (scroll || nearBottom) el.scrollTop = el.scrollHeight;
  }
}

function actionLine(a) {
  if (!a) return '';
  if (a.kind === 'fix') return `${tr(a.reason || a.line)} · ${tr(a.fix || '')}`;
  return tr(a.line);
}

function actionRowHTML(key) {
  const a = S.chat.actions[key];
  if (!a) return '';
  const ag = agentById(a.agentId);
  const folded = a.state === 'folded';
  const done = a.state !== 'open';
  let buttons = '';
  if (a.kind === 'question') {
    buttons = `<button class="btn primary" data-act="chat-approve" data-key="${escAttr(key)}">${t('Approve')}</button>
      <button class="btn" data-act="chat-reply-start" data-key="${escAttr(key)}">${t('Reply')}</button>
      <button class="btn ghost" data-act="chat-skip" data-key="${escAttr(key)}">${t('Skip')}</button>`;
  } else {
    const fixing = ag && ag.stuck && ag.stuck.fixing;
    buttons = fixing
      ? `<button class="btn" disabled><span class="spin"></span></button>`
      : `<button class="btn danger" data-act="chat-fix" data-key="${escAttr(key)}">${t('Fix')}</button>`;
  }
  return `<div class="action-row ${done ? 'is-done' : ''} ${folded ? 'folding' : ''}" data-key="${escAttr(key)}">
    <div class="ar-top">
      <div class="who"><b>${esc(ag ? ag.name : lx('Agent', '智能体'))}</b><span>${esc(actionLine(a))}</span></div>
      <div class="acts">${buttons}</div>
    </div>
    <div class="done">✓ <span>${esc(resultText(a.result || ''))}</span></div>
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
      addBot(isZh() ? `已把备注发给 <b>${esc(a.name)}</b>，它继续工作了。` : `Note sent to <b>${esc(a.name)}</b>. It's back to work.`);
    } else {
      addBot(t('This question is already closed.'));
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
  const en = { summary: 'Summary', waiting: 'Who is waiting?', failed: 'What failed?', spend: 'Spend today', status: 'What are you doing?', recent: 'Recent activity', team: 'Who else is on this floor?' }[p] || p;
  return t(en);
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
    if (s) s.textContent = resultText(a.result || '');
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
  if (S.live || !agent.question) return null;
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
  if (S.live || !agent.stuck) return null;
  const key = 'fix:' + agent.id + ':' + agent.stuck.id;
  if (!S.chat.actions[key]) {
    S.chat.actions[key] = {
      key, kind: 'fix', agentId: agent.id, qid: null, stuckId: agent.stuck.id,
      reason: agent.stuck.reason, fix: agent.stuck.fix,
      line: agent.stuck.reason + ' · ' + agent.stuck.fix, state: 'open', result: '',
    };
  }
  return key;
}

/* ─── answers ─────────────────────────────────────────────── */
function answerQuery(raw, agentMode) {
  const text = String(raw).toLowerCase().trim();
  if (agentMode) {
    if (/recent|activity|最近|动态/.test(text)) return answerRecent(agentMode);
    if (/team|floor|这层|同事|团队/.test(text)) return answerTeam(agentMode);
    return agentAnswer(agentMode, false);
  }
  if (/summary|overview|how is the tower|摘要|总览|概况|整体|怎么样/.test(text)) return answerSummary();
  if (/waiting|needs me|question|等|待处理|问题|谁在/.test(text)) return answerWaiting();
  if (/fail|stuck|broken|error|故障|卡住|出错|失败|修复|修一下/.test(text)) return answerFailed();
  if (/spend|cost|burn|budget|money|花费|成本|消耗|预算|钱|花|用了/.test(text)) {
    const fl = S.floors.find(f => text.includes(f.name.toLowerCase()) || text.includes(floorName(f.index)));
    return answerSpend(fl ? fl.index : null);
  }
  const namedAgent = S.agents.find(a => text.includes(a.name.toLowerCase()));
  if (namedAgent) return agentAnswer(namedAgent, false);
  const namedFloor = S.floors.find(f => text.includes(f.name.toLowerCase()) || text.includes(floorName(f.index)));
  if (namedFloor) return answerFloor(namedFloor.index);
  if (/who|team|谁|团队/.test(text)) return answerSummary();
  return {
    html: isZh()
      ? `我可以根据实时数据回答。试试 <span class="muted">“Atlas 在做什么？”</span>、<span class="muted">“谁在等我？”</span>、<span class="muted">“哪里出故障了？”</span> 或 <span class="muted">“工作室花了多少？”</span>。`
      : `I can answer from the live floor. Try <span class="muted">“what is Atlas doing?”</span>, <span class="muted">“who is waiting?”</span>, <span class="muted">“what failed?”</span>, or <span class="muted">“spend on Studio”</span>.`,
    actions: [],
  };
}

function answerSummary() {
  const c = statusCounts();
  const spend = totalSpend();
  const proj = projectedSpend();
  const local = S.live && S.liveSpend && S.liveSpend.local;
  const qs = openQuestions();
  const ss = stuckAgents();
  let html;
  if (isZh()) {
    const spendLine = S.live
      ? (local
        ? `当日消耗 <span class="num">${fmtTokenRank(local.tokensWithCache)}</span> Tokens（含缓存口径），预估费用 <span class="num">${fmtMoneyShort(local.estimatedCostUsd || 0)}</span>。`
        : '本地 Token 统计暂未就绪。')
      : `今日花费 <span class="num">${fmtMoneyShort(spend)}</span> / $${CONFIG.budget}，预计 22:00 达到 <span class="num">${fmtMoneyShort(proj)}</span>。`;
    html = `<b>${c.working} 个</b>智能体工作中 · <b>${c.waiting}</b> 个待你处理 · <b>${c.stuck}</b> 个卡住 · ${c.resting} 个休息中。<br>${spendLine}`;
    if (qs.length) html += `<br>等你处理：${qs.map(a => `<b>${esc(a.name)}</b>`).join('、')}。`;
    if (ss.length) html += `<br>卡住：${ss.slice(0, 2).map(a => `<b>${esc(a.name)}</b> — ${esc(tr(a.stuck.reason))}`).join('；')}。`;
  } else {
    const spendLine = S.live
      ? (local
        ? `Today: <span class="num">${fmtTokenRank(local.tokensWithCache)}</span> tokens (incl. cache), est. <span class="num">${fmtMoneyShort(local.estimatedCostUsd || 0)}</span>.`
        : 'Local token usage is unavailable.')
      : `Spend <span class="num">${fmtMoneyShort(spend)}</span> of $${CONFIG.budget}, projected <span class="num">${fmtMoneyShort(proj)}</span> by 22:00.`;
    html = `<b>${c.working} agents</b> working · <b>${c.waiting}</b> waiting on you · <b>${c.stuck}</b> stuck · ${c.resting} resting.<br>${spendLine}`;
    if (qs.length) html += `<br>Waiting: ${qs.map(a => `<b>${esc(a.name)}</b>`).join(', ')}.`;
    if (ss.length) html += `<br>Stuck: ${ss.slice(0, 2).map(a => `<b>${esc(a.name)}</b> — ${esc(a.stuck.reason)}`).join('; ')}.`;
  }
  const actions = [];
  qs.slice(0, 2).forEach(a => { const k = ensureQuestionAction(a); if (k) actions.push(k); });
  ss.slice(0, 1).forEach(a => { const k = ensureFixAction(a); if (k) actions.push(k); });
  return { html, actions };
}

function answerWaiting() {
  const qs = openQuestions();
  if (!qs.length) {
    return { html: isZh() ? '没有待处理的问题。<b>全部已处理。</b>' : 'Nothing is waiting on you. <b>All handled.</b>', actions: [] };
  }
  const actions = [];
  const rows = qs.map(a => {
    const k = ensureQuestionAction(a);
    if (k) actions.push(k);
    return `<b>${esc(a.name)}</b> · ${floorName(a.floor)} — “${esc(tr(a.question.text))}”`;
  }).join('<br>');
  return {
    html: isZh()
      ? `有 <b>${qs.length} 个</b>问题在等你处理。<br>${rows}`
      : `<b>${qs.length} question${qs.length > 1 ? 's' : ''}</b> waiting on you.<br>${rows}`,
    actions,
  };
}

function answerFailed() {
  const ss = stuckAgents();
  if (!ss.length) {
    return { html: isZh() ? '眼下没有智能体卡住，大厦运转正常。' : 'No agents are stuck right now. The tower is clean.', actions: [] };
  }
  const actions = [];
  const rows = ss.map(a => {
    const k = ensureFixAction(a);
    if (k) actions.push(k);
    return `<b>${esc(a.name)}</b> · ${floorName(a.floor)} — ${esc(tr(a.stuck.reason))}<br><span class="muted">${t('Fix:')} ${esc(tr(a.stuck.fix))}</span>`;
  }).join('<br>');
  return {
    html: isZh()
      ? `有 <b>${ss.length} 个</b>智能体卡住了。<br>${rows}`
      : `<b>${ss.length} agent${ss.length > 1 ? 's' : ''} stuck.</b><br>${rows}`,
    actions,
  };
}

function answerSpend(floorIdx) {
  if (S.live) {
    const local = S.liveSpend && S.liveSpend.local;
    if (!local) {
      return {
        html: isZh() ? '本地 OpenToken 统计暂未就绪。' : 'Local OpenToken usage is currently unavailable.',
        actions: [],
      };
    }
    return {
      html: isZh()
        ? `今日（${esc(local.date || localDateLabel())} · 含缓存口径）当日消耗 <span class="num">${fmtTokenRank(local.tokensWithCache)}</span> Tokens，预估费用 <span class="num">${fmtMoneyShort(local.estimatedCostUsd || 0)}</span>（等效 API 价格）。`
        : `Today (${esc(local.date || localDateLabel())} · incl. cache): <span class="num">${fmtTokenRank(local.tokensWithCache)}</span> Tokens, estimated cost <span class="num">${fmtMoneyShort(local.estimatedCostUsd || 0)}</span> (API-equiv. price).`,
      actions: [],
    };
  }
  const total = totalSpend();
  const proj = projectedSpend();
  const burn = burnNow();
  const top = S.agents.slice().sort((a, b) => agentBurnPerHour(b) - agentBurnPerHour(a))[0];
  if (floorIdx != null) {
    const f = S.floors[floorIdx];
    const fs = floorSpend(floorIdx);
    const topA = f.agents.slice().sort((a, b) => agentSpend(b) - agentSpend(a))[0];
    const pct = (fs / Math.max(0.0001, total) * 100).toFixed(0);
    return {
      html: isZh()
        ? `<b>${floorName(floorIdx)}</b> 今日花费 <span class="num">${fmtMoneyShort(fs)}</span>，占全楼 ${pct}%。最高消耗者是 <b>${topA ? esc(topA.name) : '—'}</b>，花费 <span class="num">${topA ? fmtMoneyShort(agentSpend(topA)) : '$0.00'}</span>。当前全楼每小时消耗 <span class="num">$${burn.toFixed(2)}</span>，预计 22:00 达到 <span class="num">${fmtMoneyShort(proj)}</span>。`
        : `<b>${f.name}</b> has spent <span class="num">${fmtMoneyShort(fs)}</span> today — ${pct}% of the tower. Top spender: <b>${topA ? esc(topA.name) : '—'}</b> at <span class="num">${topA ? fmtMoneyShort(agentSpend(topA)) : '$0.00'}</span>. Tower burn is <span class="num">$${burn.toFixed(2)}</span>/hr; projected <span class="num">${fmtMoneyShort(proj)}</span> by 22:00.`,
      actions: [],
    };
  }
  return {
    html: isZh()
      ? `今日已花费 <span class="num">${fmtMoneyShort(total)}</span> / <span class="num">$${CONFIG.budget}</span>（${(total / CONFIG.budget * 100).toFixed(0)}%）。预计 22:00 达到 <span class="num">${fmtMoneyShort(proj)}</span>。<br>当前每小时消耗 <span class="num">$${burn.toFixed(2)}</span>${top && agentBurnPerHour(top) > 0 ? ` — 最高消耗者是 <b>${esc(top.name)}</b>（<span class="num">$${agentBurnPerHour(top).toFixed(2)}</span>/小时）` : ''}。`
      : `Today is <span class="num">${fmtMoneyShort(total)}</span> of <span class="num">$${CONFIG.budget}</span> (${(total / CONFIG.budget * 100).toFixed(0)}%). Projected <span class="num">${fmtMoneyShort(proj)}</span> by 22:00.<br>Burning <span class="num">$${burn.toFixed(2)}</span>/hr${top && agentBurnPerHour(top) > 0 ? ` — <b>${esc(top.name)}</b> is the top burner at <span class="num">$${agentBurnPerHour(top).toFixed(2)}</span>/hr` : ''}.`,
    actions: [],
  };
}

function answerFloor(i) {
  const f = S.floors[i];
  const co = { working: 0, waiting: 0, stuck: 0, resting: 0 };
  f.agents.forEach(a => co[a.state]++);
  let html = isZh()
    ? `<b>${floorName(i)}</b> 有 ${f.agents.length} 个智能体：${co.working} 工作中、${co.waiting} 待处理、${co.stuck} 卡住、${co.resting} 休息中。<br>楼层今日花费 <span class="num">${fmtMoneyShort(floorSpend(i))}</span>。`
    : `<b>${f.name}</b> has ${f.agents.length} agents: ${co.working} working, ${co.waiting} waiting, ${co.stuck} stuck, ${co.resting} resting.<br>Floor spend <span class="num">${fmtMoneyShort(floorSpend(i))}</span> today.`;
  const qs = f.agents.filter(a => a.question);
  const ss = f.agents.filter(a => a.stuck);
  if (qs.length) html += isZh()
    ? `<br>等你处理：${qs.map(a => `<b>${esc(a.name)}</b> — “${esc(tr(a.question.text))}”`).join('；')}。`
    : `<br>Waiting: ${qs.map(a => `<b>${esc(a.name)}</b> — “${esc(a.question.text)}”`).join('; ')}.`;
  if (ss.length) html += isZh()
    ? `<br>卡住：${ss.map(a => `<b>${esc(a.name)}</b> — ${esc(tr(a.stuck.reason))}`).join('；')}。`
    : `<br>Stuck: ${ss.map(a => `<b>${esc(a.name)}</b> — ${esc(a.stuck.reason)}`).join('; ')}.`;
  const actions = [];
  qs.slice(0, 2).forEach(a => { const k = ensureQuestionAction(a); if (k) actions.push(k); });
  ss.slice(0, 1).forEach(a => { const k = ensureFixAction(a); if (k) actions.push(k); });
  return { html, actions };
}

function agentAnswer(a, initial) {
  const f = S.floors[a.floor];
  const modelName = modelLabel(a);
  const modelShort = modelShortLabel(a);
  let html = '';
  const actions = [];
  const taskTitle = a.task ? tr(a.task.title) : (isZh() ? '当前任务' : 'its task');
  if (a.state === 'stuck' && a.stuck) {
    const k = ensureFixAction(a);
    if (k) actions.push(k);
    html = isZh()
      ? `<b>${esc(a.name)}</b> 卡在《${esc(taskTitle)}》上。<br>${esc(tr(a.stuck.reason))}<br><span class="muted">修复：${esc(tr(a.stuck.fix))}</span>`
      : `<b>${esc(a.name)}</b> is stuck on <b>${esc(taskTitle)}</b>.<br>${esc(a.stuck.reason)}<br><span class="muted">Fix: ${esc(a.stuck.fix)}</span>`;
  } else if (a.question) {
    const k = ensureQuestionAction(a);
    if (k) actions.push(k);
    html = isZh()
      ? `<b>${esc(a.name)}</b> 正在等你：<br>“${esc(tr(a.question.text))}”<br><span class="muted">${fmtAgo(a.question.askedAt, S.now)} · ${modelShort}</span>`
      : `<b>${esc(a.name)}</b> is waiting on you:<br>“${esc(a.question.text)}”<br><span class="muted">${fmtAgo(a.question.askedAt, S.now)} · ${modelShort}</span>`;
  } else if (a.state === 'resting' || !a.task) {
    const idleEn = a.idle ? (a.idle.type === 'coffee' ? 'at the coffee cart' : a.idle.type === 'plant' ? 'watering the plants' : a.idle.type === 'chat' ? 'talking with the floor' : a.idle.type === 'nap' ? 'taking a short nap' : 'on the sofa') : 'resting';
    const idleZh = a.idle ? (a.idle.type === 'coffee' ? '在咖啡车旁' : a.idle.type === 'plant' ? '在给植物浇水' : a.idle.type === 'chat' ? '在和同事聊天' : a.idle.type === 'nap' ? '在小睡' : '在沙发上休息') : '休息中';
    html = isZh()
      ? `<b>${esc(a.name)}</b> 正在任务间隙——${idleZh}。<br><span class="muted">${modelName} · 今日 ${fmtMoneyShort(agentSpend(a))}</span>`
      : `<b>${esc(a.name)}</b> is between tasks — ${esc(idleEn)}.<br><span class="muted">${modelName} · ${fmtMoneyShort(agentSpend(a))} today</span>`;
  } else {
    const task = a.task;
    const st = task.steps[task.idx];
    const done = task.idx;
    const total = task.steps.length;
    const runtime = (S.now - task.startedAt) / 1000;
    const cot = S.live ? (task.cost || 0) : task.tokens / 1e6 * modelOf(a).price;
    const stepEn = st ? (st.kind === 'ask' && a.state === 'waiting' ? 'waiting on you' : st.label) : 'finishing up';
    const stepZh = st ? (st.kind === 'ask' && a.state === 'waiting' ? t('waiting on you') : tr(st.label)) : '收尾';
    html = isZh()
      ? `<b>${esc(a.name)}</b> 正在处理《${esc(taskTitle)}》——第 ${done + 1}/${total} 步：${esc(stepZh)}。<br>已运行 <span class="num">${fmtDuration(runtime)}</span> · <span class="num">${fmtCost(cot)}</span> · <span class="num">${fmtTokens(task.tokens)}</span> 个 token。<br><span class="muted">${floorName(a.floor)} · ${modelName}</span>`
      : `<b>${esc(a.name)}</b> is working on <b>${esc(taskTitle)}</b> — step ${done + 1} of ${total}: ${esc(stepEn)}.<br><span class="num">${fmtDuration(runtime)}</span> in · <span class="num">${fmtCost(cot)}</span> · <span class="num">${fmtTokens(task.tokens)}</span> tokens.<br><span class="muted">${f.name} · ${modelName}</span>`;
  }
  if (!initial) {
    const recent = (a.recent || []).slice(0, 2).map(r => `${fmtTimeShort(r.at)} · ${esc(feedBody(r))}`).join('<br>');
    if (recent) html += `<br><span class="muted">${recent}</span>`;
  }
  return { html, actions };
}

function answerRecent(a) {
  const items = (a.recent || []).slice(0, 4);
  if (!items.length) {
    return { html: isZh() ? `<b>${esc(a.name)}</b> 还没有动态记录。` : `<b>${esc(a.name)}</b> has no activity logged yet.`, actions: [] };
  }
  return {
    html: (isZh() ? `<b>${esc(a.name)}</b> 最近：<br>` : `<b>${esc(a.name)}</b> recently:<br>`) + items.map(r => `${fmtTimeShort(r.at)} · ${esc(feedBody(r))}`).join('<br>'),
    actions: [],
  };
}

function answerTeam(a) {
  const f = S.floors[a.floor];
  return {
    html: `<b>${floorName(a.floor)}</b>${isZh() ? '：' : ': '}${f.agents.map(x => `<b>${esc(x.name)}</b>${isZh() ? `（${statusName(x.state)}）` : ` (${x.state})`}`).join(' · ')}${isZh() ? '。' : '.'}`,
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
    if (inp) { inp.focus(); inp.placeholder = t('Write a reply…'); }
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
    else if (prompt === 'team') { const ans = answerTeam(a); addBot(ans.html, ans.actions); }
    else { const ans = agentAnswer(a, false); addBot(ans.html, ans.actions); }
    return;
  }
  sendPrompt(prompt);
}

/* ─── events ──────────────────────────────────────────────── */
function onDocClick(e) {
  const filterBtn = e.target.closest('[data-filter]');
  if (filterBtn) {
    toggleFilter(filterBtn.dataset.filter);
    return;
  }
  const btn = e.target.closest('[data-act]');
  if (!btn) return;
  const act = btn.dataset.act;
  if (act === 'clear-filter') {
    S.filter = null;
    S.camera.agentFocus = null;
    applyCameraTarget(false);
    renderUI(true);
    return;
  }
  if (act === 'search-pick') {
    pickSearchAgent(btn.dataset.agent);
    return;
  }
  if (act === 'focus-agent') {
    selectAgent(btn.dataset.agent, true);
    return;
  }
  if (act === 'live-answer') {
    const found = findLiveQuestion(btn.dataset.card);
    if (!found) return;
    const choice = Number(btn.dataset.choice);
    if (!Number.isInteger(choice) || choice < 0) return;
    liveAnswerCard(found.question, choice);
    return;
  }
  if (act === 'live-approve') {
    const found = findLiveQuestion(btn.dataset.card);
    if (found) liveApproveCard(found.question);
    return;
  }
  if (act === 'live-answer-text') {
    const found = findLiveQuestion(btn.dataset.card);
    if (!found) return;
    const input = btn.closest('.wait-card') && btn.closest('.wait-card').querySelector('.reply-input');
    const text = input ? input.value.trim() : '';
    if (!text) {
      BUS.toast(t('Choice required'));
      if (input) input.focus();
      return;
    }
    liveAnswerCard(found.question, null, text);
    return;
  }
  if (act === 'live-resolve') {
    const found = findLiveQuestion(btn.dataset.card);
    if (!found) return;
    liveResolveCard(found.question, lx('Resolved from tower', '已从塔结案'));
    return;
  }
  if (act === 'live-cancel') {
    const a = agentById(btn.dataset.agent);
    if (!a) return;
    liveCancelTask(a);
    return;
  }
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
      const value = input.value.trim() || lx('Looks good', '看起来不错');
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
  if (act === 'routine-toggle') {
    toggleRoutine(btn.dataset.routine);
    renderRoutines();
    return;
  }
  if (act === 'routine-run') {
    runRoutineNow(btn.dataset.routine);
    renderRoutines();
    return;
  }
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
    if (S.filter) { S.filter = null; S.camera.agentFocus = null; applyCameraTarget(false); renderUI(true); return; }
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
  const color = /fail|stuck|error|tied|失败|卡住|故障|出错|忙/i.test(text) ? 'var(--stuck)' : /skip|paused|跳过|暂停/i.test(text) ? 'var(--waiting)' : 'var(--working)';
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
  const saved = (() => {
    try {
      return localStorage.getItem('theme') || localStorage.getItem('cf_theme') || localStorage.getItem('gbt-theme');
    } catch (_) { return null; }
  })();
  const savedLang = (() => { try { return localStorage.getItem(LANG_KEY); } catch (_) { return null; } })();
  S.lang = savedLang === 'en' ? 'en' : 'zh';
  document.documentElement.lang = S.lang === 'zh' ? 'zh-CN' : 'en';
  const prefers = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const theme = saved === 'dark' || (!saved && prefers) ? 'dark' : 'light';
  S.theme = theme;
  document.documentElement.dataset.theme = theme;
  document.documentElement.classList.toggle('dark', theme === 'dark');
  document.documentElement.classList.toggle('light', theme === 'light');
  const params = new URLSearchParams(location.search);
  const forceSim = params.get('sim') === '1' || location.protocol === 'file:';
  const forceLive = params.get('live') === '1';
  const explicitBridge = sanitizeBridgeBase(params.get('bridge'));
  S.forceLive = forceLive;
  S.bridgeBase = explicitBridge || '';
  const startInLive = !forceSim && (forceLive || !!explicitBridge || isLoopbackHost());
  initWorld();
  if (startInLive) initLiveWorld();
  else S.simDemo = true;
  initScene();
  initUI();
  startLoop();
  if (startInLive) {
    startLive();
  } else if (!forceSim) {
    // Remote deployment (e.g. Vercel): run simulation immediately with zero flash,
    // and silently upgrade to live mode if a local loopback or same-origin Bridge is available.
    const tryUpgrade = () => {
      if (S.live) return;
      probeBridge(2400).then(base => {
        if (base == null || S.live) return;
        S.bridgeBase = base;
        S.simDemo = false;
        initLiveWorld();
        computeFit();
        applyCameraTarget(true);
        renderUI(true);
        updateClock();
        startLive();
      });
    };
    tryUpgrade();
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && S.simDemo && !S.live) tryUpgrade();
    });
  }
}

boot();
