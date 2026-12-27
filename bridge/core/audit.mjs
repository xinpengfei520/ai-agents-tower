import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { HOME, cleanText } from './util.mjs';

function safeSource(source) {
  const s = String(source || 'unknown').replace(/[^a-zA-Z0-9_-]/g, '_');
  return s || 'unknown';
}

export async function auditAction(source, action, target, ok, detail) {
  try {
    const dir = path.join(HOME, '.ai-agents-tower', 'audit');
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    const file = path.join(dir, `${safeSource(source)}.jsonl`);
    const line = JSON.stringify({
      at: new Date().toISOString(),
      source: String(source || 'unknown'),
      action: String(action || 'unknown'),
      target: String(target || '').slice(0, 120),
      ok: !!ok,
      detail: cleanText(detail, 120),
    }) + '\n';
    await fsp.appendFile(file, line, { mode: 0o600 });
  } catch (_) {
    // Auditing must never block the action result.
  }
}
