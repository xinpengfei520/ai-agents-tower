import fs from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { expandHome, pickBuilding, readJson } from '../core/util.mjs';

const execFileAsync = promisify(execFile);

const CAPABILITIES = ['read'];
const DEFAULT_PRICING_URL = 'https://scys.com/tokenrank/api/subapp/pricing';
const PRICING_TTL_MS = 6 * 3600 * 1000;
const DEFAULT_REFRESH_MS = 30_000;

/*
 * Built-in fallback snapshot of scys TokenRank official pricing (USD / 1M tokens, reviewed 2026-12-22).
 * Used when the pricing endpoint is unreachable; refreshed from pricingUrl when online.
 */
const FALLBACK_PRICING_DATE = '2026-12-22';
const FALLBACK_MODELS = [
  ['gpt-6.3-astra', 8, 40, 0.4, 10],
  ['gpt-6.2-astra', 8, 40, 0.4, 10],
  ['gpt-6.2-sol', 2, 10, 0.1, 2.5],
  ['gpt-6-astra', 10, 50, 1, 12.5],
  ['gpt-6.1-sol', 2, 10, 0.1, 2.5],
  ['gpt-6.1-terra', 1, 5, 0.05, 1.25],
  ['gpt-6-sol', 2, 10, 0.2, 2.5],
  ['gpt-6-luna', 0.1, 0.5, 0.01, 0.125],
  ['gpt-5.6-sol', 5, 30, 0.5, 6.25],
  ['gpt-5.6-terra', 2, 12, 0.2, 2.5],
  ['gpt-5.6-luna', 0.2, 1.2, 0.02, 0.25],
  ['gpt-5.5', 5, 30, 0.5, 5],
  ['gpt-5.4', 2.5, 15, 0.25, 2.5],
  ['gpt-5-mini', 0.25, 2, 0.025, 0.25],
  ['claude-opus-5-6', 4, 20, 0.2, 5],
  ['claude-opus-5-5', 4, 20, 0.2, 5],
  ['claude-opus-5', 5, 25, 0.5, 6.25],
  ['claude-opus-4-8', 5, 25, 0.5, 6.25],
  ['claude-fable-5-2', 8, 40, 0.2, 10],
  ['claude-mythos-5-2', 8, 40, 0.2, 10],
  ['claude-fable-5-1', 10, 50, 0.25, 12.5],
  ['claude-mythos-5-1', 10, 50, 0.25, 12.5],
  ['claude-fable-5', 10, 50, 1, 12.5],
  ['claude-sonnet-5-6', 2, 10, 0.1, 2.5],
  ['claude-sonnet-5-5', 2, 10, 0.1, 2.5],
  ['claude-sonnet-5', 2, 10, 0.2, 2.5],
  ['claude-sonnet-4-6', 3, 15, 0.3, 3.75],
  ['claude-haiku-5-5', 0.1, 0.5, 0.01, 0.125],
  ['claude-haiku-4-5', 1, 5, 0.1, 1.25],
  ['gemini-4-neon', 3, 15, 0.15, 3],
  ['gemini-4-argon', 4, 20, 0.2, 4],
  ['gemini-4-carbon', 4, 20, 0.2, 4],
  ['gemini-4-hydrogen', 1.5, 7.5, 0.075, 1.5],
  ['gemini-helium', 1.5, 7.5, 0.075, 1.5],
  ['gemini-3.1-pro-preview', 2, 12, 0.2, 2],
  ['gemini-3.5-flash-lite', 0.3, 2.5, 0.03, 0.3],
  ['gemini-3.6-flash', 0.75, 3.75, 0.075, 0.75],
  ['gemini-3.7-flash', 0.75, 3.75, 0.075, 0.75],
  ['gemini-3.8-flash', 0.75, 3.75, 0.075, 0.75],
  ['glm-5.4', 1.4, 4.4, 0.26, 1.4],
  ['glm-5.3', 1.4, 4.4, 0.26, 1.4],
  ['glm-5.2', 1.4, 4.4, 0.26, 1.4],
  ['glm-5.1', 1.4, 4.4, 0.26, 1.4],
  ['glm-5.3-flashx', 0.37, 1.25, 0.075, 0.37],
  ['glm-5.3-flash', 0.15, 0.5, 0.03, 0.15],
  ['glm-4.7-flash', 0, 0, 0, 0],
  ['deepseek-v4-pro', 1.32, 3.96, 0.044, 1.32],
  ['deepseek-flash', 0.3, 1.2, 0.006, 0.3],
  ['deepseek-v4-flash', 0.3, 1.2, 0.006, 0.3],
  ['deepseek-chat', 0.28, 0.42, 0.028, 0.28],
  ['minimax-m4', 0.8, 3.1, 0.05, 0.8],
  ['minimax-m3.1-flash', 0.15, 0.6, 0.015, 0.15],
  ['minimax-m3', 0.3, 1.2, 0.06, 0.3],
  ['minimax-m2.7', 0.3, 1.2, 0.06, 0.375],
  ['minimax-m2.7-highspeed', 0.6, 2.4, 0.06, 0.375],
  ['kimi-k3.1-pro', 2, 10, 0.2, 2],
  ['kimi-k3.1-pro-highspeed', 4, 20, 0.2, 4],
  ['moonshot/kimi-k3', 3, 15, 0.3, 3],
  ['kimi-k2.7-code', 0.95, 4, 0.19, 0.95],
  ['moonshot/kimi-k2.6', 0.95, 4, 0.16, 0.95],
  ['mimo-v2.6-pro', 0.435, 0.87, 0.0036, 0.435],
  ['mimo-v2.6-pro-ultraspeed', 4.35, 8.7, 0.036, 4.35],
  ['mimo-v2.6-flash', 0.14, 0.28, 0.0028, 0.14],
  ['mimo-v2.5-pro', 1, 3, 0.2, 0],
  ['mimo-v2.5', 0.4, 2, 0.08, 0],
  ['grok-4.7', 2, 6, 0.5, 2],
  ['grok-4.7-fast', 4, 12, 1, 4],
  ['grok-4.6', 2, 6, 0.5, 2],
  ['grok-4.5', 2, 6, 0.3, 2],
  ['azure_ai/grok-4-fast-reasoning', 0.2, 0.5, 0.2, 0.2],
  ['hy4', 0.417, 1.2505, 0.021, 0.417],
  ['hy4-flash', 0.07, 0.281, 0.003, 0.07],
  ['hy4-preview', 0.834, 2.501, 0.042, 0.834],
  ['hy3', 0.132, 0.528, 0.033, 0.132],
  ['step-5', 1, 2.7, 0.1, 1],
  ['step-5-preview', 1, 2.7, 0.1, 1],
  ['step-3.7-flash', 0.2, 1.15, 0.04, 0.2],
  ['qwen4-max', 1.5, 4.5, 0.075, 1.875],
  ['qwen4-35b-a3b', 0.06, 0.36, 0.003, 0.075],
  ['qwen3.8-flash', 0.15, 0.47, 0.016, 0.2],
  ['muse-ember-1.1', 0.07, 0.35, 0.002, 0.07],
  ['solar-mini-4-5', 0.03, 0.12, 0.003, 0.03],
  ['sensenova-6.9-flash', 0.149, 0.596, 0.015, 0.149],
  ['swe-2.1', 0.5, 2.5, 0.05, 0.5],
  ['swe-2-flash', 0.1, 0.5, 0.01, 0.125],
  ['subq-savant-1.4', 0.1, 0.5, 0.01, 0.1],
  ['composer-2.5', 0.5, 2.5, 0.2, 0.5],
  ['composer-2.5-fast', 3, 15, 0.5, 3],
  ['glm-family', 1.4, 4.4, 0.26, 1.4],
  ['doubao-family', 0.11, 0.28, 0.0165, 0.11],
  ['minimax-family', 0.3, 1.2, 0.045, 0.3],
  ['hunyuan-family', 0.15, 0.4, 0.0225, 0.15],
  ['qwen-family', 0.4, 1.2, 0.06, 0.4],
  ['step-family', 0.5, 2, 0.075, 0.5],
  ['mimo-family', 0.4, 2, 0.06, 0.4],
  ['longcat-family', 0.3, 1.2, 0.006, 0.3],
  ['cn-family', 0.5, 2, 0.075, 0.5],
];

function buildPriceMap(entries) {
  const map = new Map();
  for (const item of entries) {
    if (Array.isArray(item)) {
      const [model, input, output, cacheRead, cacheWrite] = item;
      const key = String(model).toLowerCase();
      const price = { input, output, cacheRead, cacheWrite };
      map.set(key, price);
      if (key.includes('/')) map.set(key.split('/').pop(), price);
    } else if (item && item.model) {
      const key = String(item.model).toLowerCase();
      const input = Number(item.inputUsdPerMillion) || 0;
      const output = Number(item.outputUsdPerMillion) || 0;
      const cacheRead = Number(item.cacheReadUsdPerMillion) || 0;
      const cacheWrite = Number(item.cacheWriteUsdPerMillion ?? input) || 0;
      const price = { input, output, cacheRead, cacheWrite };
      map.set(key, price);
      if (key.includes('/')) map.set(key.split('/').pop(), price);
    }
  }
  return map;
}

const FALLBACK_PRICE_MAP = buildPriceMap(FALLBACK_MODELS);

function localDateKey(now = Date.now()) {
  const d = new Date(now);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function stripVariantSuffixes(name) {
  let s = name;
  // Remove trailing date/tier/mode qualifiers used by harnesses (e.g. -tiered-high, -medium, -free, -1017)
  const patterns = [
    /-(tiered-(high|medium|low)|high|medium|low|control|free|thinking|reasoning|latest|preview|chat)$/,
    /-(20\d{6}|\d{4})$/,
  ];
  for (let i = 0; i < 4; i++) {
    let next = s;
    for (const re of patterns) next = next.replace(re, '');
    if (next === s) break;
    s = next;
  }
  return s;
}

function resolvePrice(rawModel, priceMap) {
  const original = String(rawModel || '').trim().toLowerCase();
  if (!original) return null;

  const base = original.includes('/') ? original.split('/').pop() : original;
  const candidates = [original, base];

  // Explicit TokenRank alias rules from official pricing notes
  if (base.startsWith('gemini-pro-orchestrator-neon')) candidates.push('gemini-4-neon');
  else if (base.startsWith('gemini-pro-orchestrator')) candidates.push('gemini-4-carbon');
  if (base.startsWith('gemini-flash-worker-agy')) candidates.push('gemini-4-hydrogen');
  if (base.startsWith('gemini-4-helium')) candidates.push('gemini-helium');
  if (base.startsWith('deepseek-v4.1-flash') || base.startsWith('deepseek-v4-flash')) candidates.push('deepseek-flash');
  if (base.startsWith('hy4.1-flash') || base.startsWith('hy4-flash')) candidates.push('hy4-flash');
  else if (base.startsWith('hy4.1') || base.startsWith('workbuddy-hy4')) candidates.push('hy4');
  if (base.startsWith('auto-claude-opus-5-5')) candidates.push('claude-opus-5-5');

  const stripped = stripVariantSuffixes(base);
  if (stripped && stripped !== base) candidates.push(stripped);

  // Normalize dots/underscores to hyphens as secondary candidate
  const hyphenated = stripped.replace(/[._]/g, '-');
  if (hyphenated !== stripped) candidates.push(hyphenated);

  for (const key of candidates) {
    if (priceMap.has(key)) return priceMap.get(key);
  }

  // Longest prefix match among known non-family model IDs
  let bestKey = '';
  for (const key of priceMap.keys()) {
    if (key.endsWith('-family') || key.includes('/')) continue;
    if ((base.startsWith(key + '-') || base.startsWith(key + '.') || stripped.startsWith(key + '-')) && key.length > bestKey.length) {
      bestKey = key;
    }
  }
  if (bestKey) return priceMap.get(bestKey);

  // Family fallbacks matching TokenRank pricing table
  if (base.includes('glm')) return priceMap.get('glm-family') || null;
  if (base.includes('doubao') || base.includes('ark')) return priceMap.get('doubao-family') || null;
  if (base.includes('minimax')) return priceMap.get('minimax-family') || null;
  if (base.includes('hunyuan') || /^hy\d/.test(base)) return priceMap.get('hunyuan-family') || null;
  if (base.includes('qwen')) return priceMap.get('qwen-family') || null;
  if (base.includes('step')) return priceMap.get('step-family') || null;
  if (base.includes('mimo')) return priceMap.get('mimo-family') || null;
  if (base.includes('longcat')) return priceMap.get('longcat-family') || null;
  if (base.includes('deepseek')) return priceMap.get('deepseek-flash') || null;
  if (base.includes('claude-opus')) return priceMap.get('claude-opus-5-5') || null;
  if (base.includes('claude-sonnet')) return priceMap.get('claude-sonnet-5-5') || null;
  if (base.includes('claude-haiku')) return priceMap.get('claude-haiku-5-5') || null;
  if (base.includes('gemini') && base.includes('flash')) return priceMap.get('gemini-3.8-flash') || null;
  if (base.includes('gemini')) return priceMap.get('gemini-4-hydrogen') || null;
  if (base.includes('grok')) return priceMap.get('grok-4.7') || null;
  if (base.includes('gpt-')) return priceMap.get('gpt-6.1-sol') || null;
  if (base.includes('kimi')) return priceMap.get('kimi-k3.1-pro') || null;
  if (base.includes('qoder')) return priceMap.get('cn-family') || null;

  return null;
}

function rowCostUsd(row, priceMap) {
  const price = resolvePrice(row.model, priceMap);
  if (!price) return { cost: 0, matched: false };
  const input = Number(row.input) || 0;
  const output = Number(row.output) || 0;
  const cacheRead = Number(row.cache_read) || 0;
  const cacheWrite = Number(row.cache_write) || 0;
  const cost = (
    input * price.input +
    output * price.output +
    cacheRead * price.cacheRead +
    cacheWrite * price.cacheWrite
  ) / 1_000_000;
  return { cost, matched: true };
}

function formatShortTokens(n) {
  if (n >= 1e8) return `${(n / 1e8).toFixed(2)}亿`;
  if (n >= 1e4) return `${(n / 1e4).toFixed(1)}万`;
  return String(Math.round(n));
}

function resolveBinary(config) {
  const candidates = [
    config.binary ? expandHome(config.binary) : null,
    expandHome('~/.opentoken/launcher/opentoken'),
    config.fallbackBinary ? expandHome(config.fallbackBinary) : null,
    expandHome('~/.local/bin/opentoken'),
  ].filter(Boolean);
  for (const bin of candidates) {
    try {
      fs.accessSync(bin, fs.constants.X_OK);
      return bin;
    } catch (_) {}
  }
  return null;
}

function readLastSyncAt(config) {
  const health = readJson(config.healthFile || '~/.opentoken/daemon_health.json', null);
  const sec = Number(health && health.last_attempt);
  return Number.isFinite(sec) && sec > 0 ? Math.round(sec * 1000) : null;
}

export function createOpenTokenConnector({ id = 'opentoken', config = {}, building = 'mac-local' } = {}) {
  const sourceBuilding = pickBuilding(config.building, building);
  const pricingUrl = config.pricingUrl || DEFAULT_PRICING_URL;
  const refreshMs = Math.max(10_000, Number(config.refreshMs || DEFAULT_REFRESH_MS));

  let pricingCache = {
    fetchedAt: 0,
    date: FALLBACK_PRICING_DATE,
    source: 'fallback',
    map: FALLBACK_PRICE_MAP,
  };
  let pricingPromise = null;

  let scanCache = null;
  let scanPromise = null;

  async function getPricing() {
    const now = Date.now();
    if (pricingCache.fetchedAt && now - pricingCache.fetchedAt < PRICING_TTL_MS) {
      return pricingCache;
    }
    if (pricingPromise) return pricingPromise;
    pricingPromise = (async () => {
      try {
        const res = await fetch(pricingUrl, { signal: AbortSignal.timeout(8000) });
        if (!res.ok) throw new Error(`pricing HTTP ${res.status}`);
        const data = await res.json();
        if (Array.isArray(data?.models) && data.models.length) {
          pricingCache = {
            fetchedAt: Date.now(),
            date: data.manualPriceReviewDate || data.snapshotDate || FALLBACK_PRICING_DATE,
            source: 'tokenrank-api',
            map: buildPriceMap(data.models),
          };
        }
      } catch (_) {
        // Keep built-in fallback pricing when offline.
        pricingCache.fetchedAt = Date.now() - PRICING_TTL_MS + 10 * 60_000;
      }
      return pricingCache;
    })();
    try {
      return await pricingPromise;
    } finally {
      pricingPromise = null;
    }
  }

  async function runScan(today) {
    const bin = resolveBinary(config);
    if (!bin) throw new Error('opentoken binary not found');

    const [pricing, execResult] = await Promise.all([
      getPricing(),
      execFileAsync(bin, ['preview', '--since', today, '--json'], {
        timeout: 20_000,
        maxBuffer: 8 * 1024 * 1024,
      }),
    ]);

    const parsed = JSON.parse(String(execResult.stdout || '{}'));
    const rows = Array.isArray(parsed.rows) ? parsed.rows.filter(r => r && r.date === today) : [];

    let inputTokens = 0;
    let outputTokens = 0;
    let cacheReadTokens = 0;
    let cacheWriteTokens = 0;
    let costToday = 0;
    const toolMap = new Map();
    const unmatchedModels = new Set();

    for (const row of rows) {
      const input = Number(row.input) || 0;
      const output = Number(row.output) || 0;
      const cacheRead = Number(row.cache_read) || 0;
      const cacheWrite = Number(row.cache_write) || 0;
      const withCache = input + output + cacheRead + cacheWrite;
      const { cost, matched } = rowCostUsd(row, pricing.map);
      if (!matched && row.model) unmatchedModels.add(row.model);

      inputTokens += input;
      outputTokens += output;
      cacheReadTokens += cacheRead;
      cacheWriteTokens += cacheWrite;
      costToday += cost;

      const toolId = String(row.tool || 'unknown');
      const prev = toolMap.get(toolId) || { tool: toolId, tokens: 0, cost: 0 };
      prev.tokens += withCache;
      prev.cost += cost;
      toolMap.set(toolId, prev);
    }

    const tokensWithCache = inputTokens + outputTokens + cacheReadTokens + cacheWriteTokens;
    const normalizedTokens = inputTokens + outputTokens;
    const scannedAt = Date.now();
    const lastSyncAt = readLastSyncAt(config) || scannedAt;
    const tools = Array.from(toolMap.values()).sort((a, b) => b.tokens - a.tokens);

    const detail = {
      date: today,
      tokensWithCache,
      normalizedTokens,
      inputTokens,
      outputTokens,
      cacheReadTokens,
      cacheWriteTokens,
      estimatedCostUsd: costToday,
      unmatchedModels: Array.from(unmatchedModels),
      tools,
      pricingDate: pricing.date,
      pricingSource: pricing.source,
      scannedAt,
      lastSyncAt,
    };

    const result = {
      date: today,
      scannedAt,
      snapshot: {
        discovery: false,
        agents: [],
        tasks: [],
        questions: [],
        routines: [],
        events: [],
        finished: [],
        spend: {
          authoritative: true,
          today: costToday,
          week: 0,
          tokensToday: tokensWithCache,
          tokensWeek: 0,
          roundsToday: 0,
          roundsWeek: 0,
          costKnown: true,
          costEstimated: true,
          detail,
        },
        source: {
          id,
          label: config.label || 'OpenToken',
          state: 'live',
          building: sourceBuilding,
          capabilities: CAPABILITIES,
          detail: `${formatShortTokens(tokensWithCache)} tokens · $${costToday.toFixed(2)} · ${tools.length} tools`,
          lastEventAt: scannedAt,
        },
      },
    };
    scanCache = result;
    return result;
  }

  async function snapshot() {
    const today = localDateKey();
    const now = Date.now();

    if (scanCache && scanCache.date === today) {
      if (now - scanCache.scannedAt >= refreshMs && !scanPromise) {
        scanPromise = runScan(today).catch(() => null).finally(() => { scanPromise = null; });
      }
      const latestSync = readLastSyncAt(config);
      if (latestSync && scanCache.snapshot?.spend?.detail) {
        scanCache.snapshot.spend.detail.lastSyncAt = latestSync;
      }
      return scanCache.snapshot;
    }

    if (!scanPromise) {
      scanPromise = runScan(today).finally(() => { scanPromise = null; });
    }
    const fresh = await scanPromise;
    return fresh.snapshot;
  }

  async function action() {
    const err = new Error('OpenToken is read-only');
    err.status = 403;
    throw err;
  }

  return {
    id,
    label: config.label || 'OpenToken',
    capabilities: CAPABILITIES,
    building: sourceBuilding,
    snapshot,
    action,
  };
}

export function createConnector(opts) {
  return createOpenTokenConnector(opts);
}
