import fs from 'node:fs';
import path from 'node:path';
import { expandHome, pickBuilding } from '../core/util.mjs';

const CAPABILITIES = ['read'];

function isExecutable(file) {
  try {
    return fs.statSync(file).isFile() && (fs.accessSync(file, fs.constants.X_OK), true);
  } catch (_) {
    return false;
  }
}

function findInPath(command) {
  for (const dir of String(process.env.PATH || '').split(path.delimiter)) {
    if (!dir) continue;
    const file = path.join(dir, command);
    if (isExecutable(file)) return file;
  }
  return null;
}

function detectOne(def) {
  for (const candidate of def.paths || []) {
    const file = expandHome(candidate);
    if (isExecutable(file)) return file;
  }
  for (const command of def.commands || []) {
    const file = findInPath(command);
    if (file) return file;
  }
  return null;
}

export function createCliAgentsConnector({ id = 'cli-agents', config = {}, mapping = {}, building = 'mac-local' } = {}) {
  const sourceBuilding = pickBuilding(config.building, building);
  const detect = config.detect && typeof config.detect === 'object' ? config.detect : {};

  async function snapshot() {
    const agents = [];
    const installed = [];
    const missing = [];
    const detectedAt = Date.now();

    for (const [key, def] of Object.entries(detect)) {
      if (!def || def.enabled === false) continue;
      const binaryPath = detectOne(def);
      if (!binaryPath) {
        missing.push(key);
        continue;
      }
      installed.push(key);
      const floor = mapping.cli?.[key] || def.floor || 'code';
      const buildingId = pickBuilding(mapping.agentBuildings?.[`${id}:${key}`], sourceBuilding);
      agents.push({
        id: `${id}:${key}`,
        source: id,
        sourceId: key,
        agentKey: key,
        name: def.label || key,
        role: def.role || 'CLI agent',
        floor,
        building: buildingId,
        status: 'resting',
        online: true,
        installed: true,
        cliDetected: true,
        binaryPath,
        modelName: def.role || 'CLI',
        modelShort: 'CLI',
        tokens: 0,
        cost: 0,
        costEstimated: false,
        capabilities: CAPABILITIES,
        sources: [id],
        taskId: null,
        stuckReason: null,
        stuckFix: null,
        stuckSince: null,
      });
    }

    return {
      discovery: true,
      agents,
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
        detail: { installed, missing, detectedAt },
      },
      source: {
        id,
        label: config.label || 'Local CLIs',
        state: 'live',
        building: sourceBuilding,
        capabilities: CAPABILITIES,
        detail: `${installed.length}/${installed.length + missing.length} detected${installed.length ? ' · ' + installed.join(', ') : ''}${missing.length ? ' · missing: ' + missing.join(', ') : ''}`,
        lastEventAt: null,
      },
    };
  }

  async function action() {
    const err = new Error('CLI discovery is read-only');
    err.status = 403;
    throw err;
  }

  return {
    id,
    label: config.label || 'Local CLIs',
    capabilities: CAPABILITIES,
    building: sourceBuilding,
    discovery: true,
    snapshot,
    action,
  };
}

export function createConnector(opts) {
  return createCliAgentsConnector(opts);
}
