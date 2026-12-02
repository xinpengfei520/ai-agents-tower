import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

export const HOME = os.homedir();
export const FLOOR_IDS = ['ops', 'research', 'content', 'studio', 'code', 'hq'];
export const FLOOR_LABELS = {
  ops: 'Ops',
  research: 'Research',
  content: 'Content',
  studio: 'Studio',
  code: 'Code',
  hq: 'HQ',
};

export function expandHome(value) {
  const s = String(value || '');
  if (s === '~') return HOME;
  if (s.startsWith('~/')) return path.join(HOME, s.slice(2));
  return s;
}

export function readJson(file, fallback = null) {
  try { return JSON.parse(fs.readFileSync(expandHome(file), 'utf8')); } catch (_) { return fallback; }
}

export function ts(value, fallback = null) {
  if (!value) return fallback;
  const n = typeof value === 'number' ? value : Date.parse(value);
  return Number.isFinite(n) ? n : fallback;
}

export function secToMs(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n * 1000 : null;
}

export function clip(value, n = 120) {
  const s = String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
}

export function shortModel(model) {
  const s = String(model || 'Hermes').split('/').pop();
  return s.length > 18 ? s.slice(0, 17) + '…' : s;
}

export function dayStartSec(now = Date.now()) {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  return d.getTime() / 1000;
}

export function pickFloor(explicit, load, fallbackPool = FLOOR_IDS.slice(0, 5)) {
  if (FLOOR_IDS.includes(explicit)) return explicit;
  return fallbackPool.slice().sort((a, b) => (load[a] || 0) - (load[b] || 0))[0] || 'ops';
}

export function uniqueNames(items) {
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

export function cleanText(value, max = 2000) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

export function parseId(value, label = 'id') {
  const s = String(value == null ? '' : value);
  const m = s.match(/(\d+)\s*$/);
  const n = m ? Number(m[1]) : NaN;
  if (!Number.isSafeInteger(n) || n <= 0) {
    const err = new Error(`invalid ${label}`);
    err.status = 400;
    throw err;
  }
  return n;
}

export function pickBuilding(explicit, fallback) {
  return explicit || fallback || 'mac-local';
}
