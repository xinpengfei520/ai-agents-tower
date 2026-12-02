import path from 'node:path';
import { readJson } from './util.mjs';

export function loadConfig(root) {
  const config = readJson(path.join(root, 'bridge', 'config.json'), {}) || {};
  if (!Array.isArray(config.buildings)) config.buildings = [];
  if (!config.sources || typeof config.sources !== 'object') config.sources = {};
  return config;
}

export function loadMapping(root) {
  return readJson(path.join(root, 'bridge', 'mapping.json'), {}) || {};
}
