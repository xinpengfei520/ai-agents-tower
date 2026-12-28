import path from 'node:path';
import { readJson } from './util.mjs';

export function loadConfig(root) {
  const base = readJson(path.join(root, 'bridge', 'config.json'), {}) || {};
  const local = readJson(path.join(root, 'bridge', 'config.local.json'), null);
  const config = {
    ...base,
    ...(local || {}),
    buildings: Array.isArray(local?.buildings)
      ? local.buildings
      : (Array.isArray(base.buildings) ? base.buildings : []),
    allowedOrigins: Array.from(new Set([
      ...(Array.isArray(base.allowedOrigins) ? base.allowedOrigins : []),
      ...(Array.isArray(local?.allowedOrigins) ? local.allowedOrigins : []),
    ])),
    sources: {
      ...(base.sources || {}),
      ...(local?.sources || {}),
    },
  };
  return config;
}

export function loadMapping(root) {
  const base = readJson(path.join(root, 'bridge', 'mapping.json'), {}) || {};
  const local = readJson(path.join(root, 'bridge', 'mapping.local.json'), null);
  if (!local) return base;
  return {
    ...base,
    ...local,
    autoloop: { ...(base.autoloop || {}), ...(local.autoloop || {}) },
    hermes: { ...(base.hermes || {}), ...(local.hermes || {}) },
    cli: { ...(base.cli || {}), ...(local.cli || {}) },
    agentBuildings: { ...(base.agentBuildings || {}), ...(local.agentBuildings || {}) },
  };
}
