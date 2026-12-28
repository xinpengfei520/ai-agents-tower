#!/usr/bin/env node
/*
 * Tower Bridge
 * Local control plane for independent agent services.
 *
 * Connectors own their own credentials, data shape and actions:
 *   autoloop  -> hub /v1/state + card/run/rule actions
 *   hermes    -> /api/status + read-only profile state.db
 *   cli-agents-> local CLI detection only (read)
 *
 * The browser only receives normalized snapshots. No credential reaches it.
 */
import http from 'node:http';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { loadConfig, loadMapping } from './core/config.mjs';
import { mergeSnapshots } from './core/merge.mjs';
import { auditAction } from './core/audit.mjs';
import { cleanText } from './core/util.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.TOWER_PORT || 4174);
const HOST = process.env.TOWER_HOST || '127.0.0.1';
const REFRESH_MS = Math.max(1500, Number(process.env.TOWER_REFRESH_MS || 5000));
const CONFIG = loadConfig(ROOT);
const MAPPING = loadMapping(ROOT);

async function buildConnectors() {
  const sources = CONFIG.sources || {};
  const list = [];
  for (const [id, config] of Object.entries(sources)) {
    if (!config || config.enabled === false) continue;
    const type = config.type || id;
    try {
      const module = await import(new URL(`./connectors/${type}.mjs`, import.meta.url));
      if (typeof module.createConnector !== 'function') {
        throw new Error(`${type} does not export createConnector`);
      }
      list.push(module.createConnector({ id, config, mapping: MAPPING }));
    } catch (err) {
      console.error(`Connector ${id} failed to load: ${err.message}`);
    }
  }
  return list;
}

const connectors = await buildConnectors();
const connectorById = new Map(connectors.map(c => [c.id, c]));
const lastSnapshots = new Map();
const lastErrors = new Map();
const lastFetched = new Map();
let refreshPromise = null;
let version = 0;
const cache = { version: 0, generatedAt: 0, data: null };

function emptySnapshot(connector, error) {
  return {
    discovery: !!connector.discovery,
    agents: [],
    tasks: [],
    questions: [],
    routines: [],
    events: [],
    finished: [],
    spend: {
      today: 0,
      week: 0,
      tokensToday: 0,
      tokensWeek: 0,
      roundsToday: 0,
      roundsWeek: 0,
      costKnown: true,
      costEstimated: false,
      detail: {},
    },
    source: {
      id: connector.id,
      label: connector.label,
      state: 'offline',
      building: connector.building,
      capabilities: connector.capabilities || ['read'],
      detail: error || 'unavailable',
      lastEventAt: null,
    },
  };
}

function withHealth(snapshot, connector, error, fetchedAt, now) {
  const source = {
    ...(snapshot?.source || {}),
    id: connector.id,
    label: connector.label,
    building: snapshot?.source?.building || connector.building,
    capabilities: connector.capabilities || snapshot?.source?.capabilities || ['read'],
  };
  if (error) {
    source.state = 'stale';
    source.detail = `${source.detail || 'last snapshot'} · last refresh failed`;
  } else if (fetchedAt && now - fetchedAt > Math.max(60_000, REFRESH_MS * 3)) {
    source.state = 'stale';
  }
  return { ...snapshot, source };
}

async function refresh() {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    const now = Date.now();
    const results = await Promise.all(connectors.map(async connector => {
      try {
        return { ok: true, connector, snapshot: await connector.snapshot() };
      } catch (err) {
        return { ok: false, connector, error: cleanText(err?.message || err, 160) };
      }
    }));

    for (const result of results) {
      if (result.ok) {
        lastSnapshots.set(result.connector.id, result.snapshot);
        lastErrors.delete(result.connector.id);
        lastFetched.set(result.connector.id, now);
      } else {
        lastErrors.set(result.connector.id, result.error || 'refresh failed');
      }
    }

    const snapshots = connectors.map(connector => {
      const snap = lastSnapshots.get(connector.id);
      const error = lastErrors.get(connector.id) || null;
      const fetched = lastFetched.get(connector.id) || 0;
      if (!snap) return emptySnapshot(connector, error || 'unavailable');
      return withHealth(snap, connector, error, fetched, now);
    });

    const data = mergeSnapshots(snapshots, { buildings: CONFIG.buildings || [], now });
    data.version = ++version;
    data.generatedAt = new Date(now).toISOString();
    cache.version = data.version;
    cache.generatedAt = now;
    cache.data = data;
  })();
  try { await refreshPromise; } finally { refreshPromise = null; }
}

/* ─── actions ─────────────────────────────────────────────────── */

const ACTION_CAPABILITY = {
  'answer-card': 'answer-card',
  'approve-card': 'approve',
  'resolve-card': 'resolve-card',
  'cancel-run': 'cancel-run',
  'rule-action': 'rule-action',
};

const actionMemo = new Map();
const ACTION_MEMO_MS = 5 * 60_000;

function actionMemoKey(source, action, body) {
  const key = body && typeof body.idempotencyKey === 'string' ? body.idempotencyKey.trim() : '';
  return key ? `${source}:${action}:${key.slice(0, 120)}` : null;
}

function inferSource(body) {
  const target = String(body.cardId || body.runId || '');
  const m = target.match(/^([a-z0-9_-]+):/i);
  return m ? m[1] : (body.source || 'autoloop');
}

function actionTarget(body) {
  return String(body.cardId || body.runId || body.rule || '').slice(0, 120);
}

async function refreshAfterAction() {
  if (refreshPromise) {
    try { await refreshPromise; } catch (_) {}
  }
  await refresh();
}

async function readJsonBody(req, limit = 64 * 1024) {
  const declared = Number(req.headers['content-length'] || 0);
  if (declared > limit) {
    const err = new Error('body too large');
    err.status = 413;
    throw err;
  }
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) {
      const err = new Error('body too large');
      err.status = 413;
      throw err;
    }
    chunks.push(chunk);
  }
  const text = Buffer.concat(chunks).toString('utf8');
  if (!text.trim()) return {};
  try { return JSON.parse(text); } catch (_) {
    const err = new Error('invalid JSON');
    err.status = 400;
    throw err;
  }
}

async function handleAction(action, body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    const err = new Error('invalid body');
    err.status = 400;
    throw err;
  }
  const capability = ACTION_CAPABILITY[action];
  if (!capability) {
    const err = new Error('unknown action');
    err.status = 404;
    throw err;
  }
  const source = inferSource(body);
  const connector = connectorById.get(source);
  if (!connector) {
    const err = new Error(`unknown source: ${source}`);
    err.status = 404;
    throw err;
  }
  if (!Array.isArray(connector.capabilities) || !connector.capabilities.includes(capability)) {
    const err = new Error(`${source} does not support ${capability}`);
    err.status = 403;
    throw err;
  }

  const memoKey = actionMemoKey(source, action, body);
  if (memoKey) {
    const hit = actionMemo.get(memoKey);
    if (hit && Date.now() - hit.at < ACTION_MEMO_MS) return { source, result: hit.result, memo: true };
    if (hit) actionMemo.delete(memoKey);
  }

  const connectorAction = action === 'approve-card' ? 'approve' : action;
  const result = await connector.action(connectorAction, body);
  if (memoKey) actionMemo.set(memoKey, { at: Date.now(), result });
  await auditAction(source, action, actionTarget(body), true, 'ok');
  try { await refreshAfterAction(); } catch (_) {}
  return { source, result, memo: false };
}

/* ─── HTTP ───────────────────────────────────────────────────── */

const ALLOWED_ORIGINS = new Set([
  'http://127.0.0.1:4173',
  'http://localhost:4173',
  'http://127.0.0.1:4174',
  'http://localhost:4174',
  ...(Array.isArray(CONFIG.allowedOrigins) ? CONFIG.allowedOrigins : []),
  ...String(process.env.TOWER_ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean),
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
  if (!allowed) return {};
  const extra = {
    'Access-Control-Allow-Origin': origin,
    Vary: 'Origin',
  };
  if (req.headers['access-control-request-private-network'] === 'true' || !isLoopbackOrigin(origin)) {
    extra['Access-Control-Allow-Private-Network'] = 'true';
  }
  return extra;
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
      let source = null;
      try {
        body = await readJsonBody(req);
        source = inferSource(body);
        const out = await handleAction(action, body);
        sendJson(req, res, 200, { ok: true, source: out.source, result: out.result, snapshotVersion: cache.version });
      } catch (err) {
        const status = Number(err && err.status) || 502;
        const message = cleanText(err && err.message, 240) || 'action failed';
        await auditAction(source || (body && inferSource(body)) || 'unknown', action, actionTarget(body || {}), false, message);
        sendJson(req, res, status, { ok: false, error: message });
      }
      return;
    }
    if (url.pathname === '/api/tower/health') {
      if (!cache.data) refresh().catch(() => {});
      const fallbackSources = connectors.map(c => ({
        id: c.id,
        label: c.label,
        state: 'warming',
        building: c.building,
        capabilities: c.capabilities || ['read'],
      }));
      sendJson(req, res, 200, {
        ok: true,
        warming: !cache.data,
        generatedAt: cache.data?.generatedAt || null,
        buildings: cache.data?.buildings || CONFIG.buildings || [],
        degraded: !!cache.data?.degraded,
        degradedSources: cache.data?.degradedSources || [],
        sources: cache.data?.sources || fallbackSources,
        stats: cache.data?.stats || null,
      });
      return;
    }
    if (url.pathname === '/api/tower/snapshot') {
      if (!cache.data || Date.now() - cache.generatedAt > REFRESH_MS) await refresh();
      sendJson(req, res, 200, cache.data || {
        buildings: CONFIG.buildings || [],
        agents: [],
        tasks: [],
        questions: [],
        routines: [],
        events: [],
        finished: [],
        sources: [],
      });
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
  } catch (_) {
    sendJson(req, res, 500, { ok: false, error: 'bridge error' });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Tower Bridge  http://${HOST}:${PORT}/`);
  console.log(`Sources: ${connectors.map(c => c.id).join(', ')}`);
  refresh().catch(() => {});
  setInterval(() => { refresh().catch(() => {}); }, REFRESH_MS);
});
