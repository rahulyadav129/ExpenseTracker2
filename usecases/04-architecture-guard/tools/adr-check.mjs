#!/usr/bin/env node
// Deterministic architecture guard. Zero dependencies, Node >= 18, any language/stack.
// Reads ```adr-check blocks from Accepted ADRs and applies them to ADDED lines of a git diff only.
//
// Usage: node adr-check.mjs [--base <ref> | --range <a..b> | --staged] [--decisions <dir>] [--list]
// Exit codes: 0 = no violations, 1 = violations, 2 = usage / configuration error.
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : fallback;
};

function fail(msg) {
  console.error(`adr-check: ${msg}`);
  process.exit(2);
}

export function globToRegExp(glob) {
  let re = '';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '*' && glob[i + 1] === '*') {
      if (glob[i + 2] === '/') { re += '(?:.*/)?'; i += 2; } else { re += '.*'; i += 1; }
    } else if (c === '*') re += '[^/]*';
    else if (c === '?') re += '[^/]';
    else re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${re}$`);
}

const list = (v) => (v || '').split(',').map((s) => s.trim()).filter(Boolean);

// Only Accepted ADRs are enforced, and only rules the author wrote in an adr-check block.
export function loadRules(dir) {
  if (!existsSync(dir)) fail(`decisions directory not found: ${dir}`);
  const rules = [];
  for (const file of readdirSync(dir).filter((f) => /^ADR-.*\.md$/i.test(f)).sort()) {
    const text = readFileSync(join(dir, file), 'utf8');
    const id = file.match(/^(ADR-\d+)/i)?.[1].toUpperCase();
    const status = text.match(/^Status:\s*(\w+)/im)?.[1];
    if (!id || status?.toLowerCase() !== 'accepted') continue;
    for (const block of text.matchAll(/```adr-check\r?\n([\s\S]*?)```/g)) {
      for (const chunk of block[1].split(/\r?\n\s*\r?\n/)) {
        const kv = {};
        for (const line of chunk.split(/\r?\n/)) {
          const m = line.match(/^(\w+):\s*(.*)$/);
          if (m) kv[m[1]] = m[2].trim();
        }
        if (!kv.forbid) continue;
        if (!kv.paths || !kv.message) fail(`${file}: every rule needs forbid, paths and message`);
        let pattern;
        try { pattern = new RegExp(kv.forbid); } catch (e) { fail(`${file}: bad regex: ${e.message}`); }
        rules.push({
          id, pattern, message: kv.message,
          paths: list(kv.paths).map(globToRegExp),
          except: list(kv.except).map(globToRegExp),
        });
      }
    }
  }
  return rules;
}

// Added lines only: pre-existing code is never reported (the main false-positive control).
export function addedLines(diffText) {
  const out = [];
  let file = null, line = 0;
  for (const raw of diffText.split(/\r?\n/)) {
    if (raw.startsWith('+++ ')) { file = raw.startsWith('+++ b/') ? raw.slice(6) : null; continue; }
    const h = raw.match(/^@@ -\d+(?:,\d+)? \+(\d+)/);
    if (h) { line = Number(h[1]); continue; }
    if (!file || raw.startsWith('---')) continue;
    if (raw.startsWith('+')) out.push({ file, line: line++, text: raw.slice(1) });
  }
  return out;
}

export function check(rules, added) {
  const violations = [];
  const allow = (text, id) => new RegExp(`adr-allow:\\s*${id}\\s+\\S+`, 'i').test(text);
  const byFile = new Map();
  for (const a of added) {
    if (!byFile.has(a.file)) byFile.set(a.file, []);
    byFile.get(a.file).push(a);
  }
  for (const [file, lines] of byFile) {
    for (const rule of rules) {
      if (!rule.paths.some((p) => p.test(file)) || rule.except.some((p) => p.test(file))) continue;
      lines.forEach((l, i) => {
        if (!rule.pattern.test(l.text)) return;
        const prev = lines[i - 1];
        const prevAllows = prev && prev.line === l.line - 1 && allow(prev.text, rule.id);
        if (allow(l.text, rule.id) || prevAllows) return;
        violations.push({ id: rule.id, file, line: l.line, message: rule.message, text: l.text.trim() });
      });
    }
  }
  return violations;
}

function git(...a) {
  return execFileSync('git', a, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
}

function main() {
  const rules = loadRules(opt('--decisions', process.env.ADR_DIR || 'docs/decisions'));
  if (args.includes('--list')) {
    for (const r of rules) console.log(`${r.id}: ${r.pattern} -> ${r.message}`);
    return;
  }
  let diffArgs;
  if (args.includes('--staged')) diffArgs = ['--cached'];
  else if (opt('--range')) diffArgs = [opt('--range')];
  else {
    const base = opt('--base', process.env.ADR_BASE || 'origin/main');
    try { git('rev-parse', '--verify', '--quiet', base); } catch { fail(`base ref not found: ${base} (git fetch, or pass --base)`); }
    diffArgs = [`${base}...HEAD`];
  }
  const diff = git('diff', '-U0', '--no-color', '--diff-filter=AM', ...diffArgs);
  const violations = check(rules, addedLines(diff));
  if (!violations.length) {
    console.log(`adr-check: OK (${rules.length} mechanical rules checked on added lines)`);
    return;
  }
  for (const v of violations) console.error(`${v.file}:${v.line}: ${v.id} ${v.message}\n    ${v.text}`);
  console.error(`\nadr-check: ${violations.length} violation(s). Fix them, or add "adr-allow: <ADR-ID> <reason>" on that line (or the line above) for a justified exception.`);
  process.exit(1);
}

if (process.argv[1]?.endsWith('adr-check.mjs')) main();
