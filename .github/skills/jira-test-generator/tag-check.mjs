#!/usr/bin/env node
// story-tests tag check: keeps criterion tagging honest. Zero dependencies, Node >= 18.
//
// Rule 1 (tagged):  every test ADDED in the diff carries a criterion tag (or an explicit ignore marker).
// Rule 2 (covered): every criterion listed for the ticket has at least one test tag, and no tag
//                   for the ticket points at a criterion that is not listed.
//
// Usage:
//   node tag-check.mjs --staged                      # pre-commit: staged changes
//   node tag-check.mjs --base origin/main            # CI / before PR: HEAD vs merge-base
//   Options: --config <file> (default: story-tests.config.json next to this script)
//            --key <KEY>  (default: derived from the branch name via config.branchKeyRegex)
//            --criteria <KEY-1,KEY-2>  (default: the "criteria:" line of the traceability doc)
// Exit codes: 0 pass, 1 violations, 2 usage/config error.
import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const fail = (m) => { console.error(`tag-check: ${m}`); process.exit(2); };

const git = (a, allowFail = false) => {
  try { return execFileSync('git', a, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }); }
  catch (e) { if (allowFail) return ''; fail(`git ${a.join(' ')} failed: ${e.message.split('\n')[0]}`); }
};

const cfgPath = resolve(opt('--config') ?? join(here, 'story-tests.config.json'));
if (!existsSync(cfgPath)) fail(`config not found: ${cfgPath}`);
const cfg = JSON.parse(readFileSync(cfgPath, 'utf8'));
const root = git(['rev-parse', '--show-toplevel']).trim();

const globToRe = (g) => new RegExp('^' + g.replace(/[.+^${}()|\\]/g, '\\$&')
  .replace(/\*\*\//g, '\u0001').replace(/\*\*/g, '\u0002').replace(/\*/g, '[^/]*')
  .replace(/\u0001/g, '(?:.*/)?').replace(/\u0002/g, '.*') + '$');
const langs = cfg.languages.map((l) => ({
  ...l,
  globRes: l.globs.map(globToRe),
  marker: new RegExp(l.testMarker),
  tag: new RegExp(l.tagRegex, 'g'),
  contiguous: l.contiguousRegex ? new RegExp(l.contiguousRegex) : null,
}));
const ignoreMarker = cfg.ignoreMarker ?? 'story-tests:ignore';
const langFor = (f) => langs.find((l) => l.globRes.some((r) => r.test(f)));

const readTagsIn = (lang, text) => {
  const out = [];
  for (const m of text.matchAll(lang.tag)) out.push(`${m.groups.key}-${m.groups.n}`);
  return out;
};

// ---- changed files and added lines
const staged = args.includes('--staged');
const base = opt('--base');
if (!staged && !base) fail('pass --staged or --base <ref>');
const diffArgs = staged ? ['diff', '--cached', '-U0', '--no-color'] : ['diff', `${base}...HEAD`, '-U0', '--no-color'];
const diff = git(diffArgs);
const added = new Map(); // file -> Set(line numbers)
let file = null, ln = 0;
for (const line of diff.split('\n')) {
  if (line.startsWith('+++ ')) { file = line.startsWith('+++ b/') ? line.slice(6) : null; continue; }
  const h = line.match(/^@@ -\S+ \+(\d+)(?:,(\d+))? @@/);
  if (h) { ln = Number(h[1]); continue; }
  if (file && line.startsWith('+')) { (added.get(file) ?? added.set(file, new Set()).get(file)).add(ln++); }
}

const readFile = (f) => {
  if (staged) return git(['show', `:${f}`], true);
  const p = join(root, f);
  return existsSync(p) ? readFileSync(p, 'utf8') : '';
};

// ---- Rule 1: every added test has a tag
const violations = [];
const ignored = [];
let checkedTests = 0;
for (const [f, lines] of added) {
  const lang = langFor(f);
  if (!lang) continue;
  const src = readFile(f).split('\n');
  for (const n of [...lines].sort((a, b) => a - b)) {
    const i = n - 1;
    if (!lang.marker.test(src[i] ?? '')) continue;
    checkedTests++;
    let lo = i, hi = i;
    if (lang.contiguous) {
      while (lo > 0 && lang.contiguous.test(src[lo - 1])) lo--;
      while (hi < src.length - 1 && lang.contiguous.test(src[hi + 1])) hi++;
    }
    hi = Math.min(src.length - 1, hi + (lang.extraLinesAfter ?? 0));
    const region = src.slice(lo, hi + 1).join('\n');
    if (region.includes(ignoreMarker)) { ignored.push(`${f}:${n}`); continue; }
    if (readTagsIn(lang, region).length === 0) {
      violations.push(`${f}:${n}  new test has no criterion tag (${lang.tagHint}) and no "${ignoreMarker}" marker`);
    }
  }
}

// ---- Rule 2: criteria <-> tags for the ticket
let key = opt('--key');
if (!key) {
  const branch = git(['rev-parse', '--abbrev-ref', 'HEAD'], true).trim();
  const m = branch.match(new RegExp(cfg.branchKeyRegex ?? '(?!)'));
  key = m?.[1];
}
let criteria = opt('--criteria')?.split(',').map((s) => s.trim()).filter(Boolean);
let criteriaSource = '--criteria';
if (!criteria && key) {
  const docPath = join(root, (cfg.traceabilityPath ?? '').replace('{KEY}', key));
  if (cfg.traceabilityPath && existsSync(docPath)) {
    const m = readFileSync(docPath, 'utf8').match(/<!--\s*criteria:\s*([^>]*?)\s*-->/i);
    if (m) { criteria = m[1].split(',').map((s) => s.trim()).filter(Boolean); criteriaSource = docPath; }
  }
}
let covered = null;
if (key && criteria) {
  const allTags = new Set();
  const { readdirSync, statSync } = await import('node:fs');
  const walk = (d, rel = '') => readdirSync(d).flatMap((e) => {
    if (['node_modules', '.git', 'bin', 'obj', 'dist'].includes(e)) return [];
    const p = join(d, e), r = rel ? `${rel}/${e}` : e;
    return statSync(p).isDirectory() ? walk(p, r) : [r];
  });
  for (const f of walk(root)) {
    const lang = langFor(f);
    if (!lang) continue;
    for (const t of readTagsIn(lang, readFileSync(join(root, f), 'utf8'))) allTags.add(t);
  }
  const missing = criteria.filter((c) => !allTags.has(c));
  const unknown = [...allTags].filter((t) => t.startsWith(`${key}-`) && !criteria.includes(t));
  covered = { total: criteria.length, missing, unknown };
  for (const c of missing) violations.push(`criterion ${c} has no test tag (source: ${criteriaSource})`);
  for (const t of unknown) violations.push(`tag ${t} in tests is not a listed criterion for ${key} (source: ${criteriaSource})`);
}

// ---- report
console.log(`tag-check: ${checkedTests} new test(s) inspected, ${ignored.length} ignored via marker`
  + (covered ? `, ${key}: ${covered.total - covered.missing.length}/${covered.total} criteria covered` : ', coverage check skipped (no ticket key or criteria list)'));
for (const i of ignored) console.log(`  ignored  ${i}`);
if (violations.length) {
  for (const v of violations) console.error(`  FAIL  ${v}`);
  process.exit(1);
}
console.log('tag-check: PASS');
