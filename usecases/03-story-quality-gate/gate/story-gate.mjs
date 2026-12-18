// Story quality gate: deterministic "definition of ready" check for Jira stories.
// Read-only by default. Posts a comment only when GATE_COMMENT=true (or output.postComment) and needs Jira "Add comments".
import { readFileSync, appendFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';

export const MARKER = 'story-quality-gate:v1';

// Jira Cloud v3 returns descriptions as ADF (a JSON tree). Flatten it to text, keeping list markers and headings.
export function adfToText(node) {
  if (node == null) return '';
  if (typeof node === 'string') return node;
  const kids = (n) => (n.content ?? []).map(adfToText).join('');
  switch (node.type) {
    case 'text': return node.text ?? '';
    case 'hardBreak': return '\n';
    case 'heading': return `\n## ${kids(node)}\n`;
    case 'paragraph': return `${kids(node)}\n`;
    case 'codeBlock': return `${kids(node)}\n`;
    case 'bulletList': return (node.content ?? []).map((li) => `- ${adfToText(li).trim()}\n`).join('');
    case 'orderedList': return (node.content ?? []).map((li, i) => `${(node.attrs?.order ?? 1) + i}. ${adfToText(li).trim()}\n`).join('');
    case 'listItem': return kids(node);
    default: return kids(node);
  }
}

const rx = (list, flags = 'i') => list.map((p) => new RegExp(p, flags));
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const LIST_ITEM = /^\s*(?:[-*•]|\d+[.)])\s+(.*\S)\s*$/;

export function extractAcceptanceCriteria(text, cfg) {
  const lines = text.split('\n');
  const heading = new RegExp(`^\\s*(?:#+\\s*)?(?:\\*\\*|__)?(?:${cfg.headings.map(esc).join('|')})(?:\\*\\*|__)?\\s*:?\\s*$`, 'i');
  const ender = new RegExp(`^\\s*(?:#+\\s*)?(?:\\*\\*|__)?(?:${cfg.sectionEnders.map(esc).join('|')})(?:\\*\\*|__)?\\s*:?\\s*$`, 'i');
  const start = lines.findIndex((l) => heading.test(l));
  if (start < 0) return null;
  const section = [];
  for (const l of lines.slice(start + 1)) {
    if (ender.test(l) || /^\s*#+\s/.test(l)) break;
    if (l.trim()) section.push(l);
  }
  const listed = section.map((l) => LIST_ITEM.exec(l)?.[1]).filter(Boolean);
  return listed.length ? listed : section.map((l) => l.trim());
}

export function evaluate(issue, cfg) {
  const type = issue.type ?? '';
  const text = issue.description ?? '';
  const rows = [];
  const findings = [];
  const add = (check, rating, evidence, finding, severity) => {
    rows.push({ check, rating, evidence });
    if (finding) findings.push({ severity, check, finding, evidence });
  };

  // 1. Goal
  const goalRequired = cfg.goal.requiredForTypes.includes(type);
  const goalHit = rx(cfg.goal.patterns).map((r) => r.exec(text)).find(Boolean);
  const weakHeading = new RegExp(`^\\s*(?:#+\\s*)?(?:\\*\\*)?(?:${cfg.goal.weakHeadings.map(esc).join('|')})\\b`, 'im').test(text);
  if (goalHit) add('Goal', 'PASS', `"${goalHit[0].trim()}"`);
  else if (weakHeading || text.length >= cfg.scope.minDescriptionChars)
    add('Goal', goalRequired ? 'WEAK' : 'PASS', goalRequired ? 'no "as a ... so that ..." statement; description present' : `goal statement not required for ${type || 'this type'}; description present`, goalRequired ? 'Goal: state who benefits and why (e.g. "As a <user>, I want <x> so that <y>").' : null, 'should-fix');
  else add('Goal', goalRequired ? 'FAIL' : 'WEAK', 'not stated', 'Goal: description has no goal or value statement.', goalRequired ? 'blocker' : 'should-fix');

  // 2. Acceptance criteria
  const ac = extractAcceptanceCriteria(text, cfg.acceptanceCriteria);
  if (!ac || ac.length < cfg.acceptanceCriteria.minItems) {
    add('Acceptance criteria', 'FAIL', ac ? `${ac.length} found` : 'not stated', 'Acceptance criteria: none found under an "Acceptance criteria" heading.', 'blocker');
  } else {
    const vague = new RegExp(`\\b(${cfg.acceptanceCriteria.vagueWords.map(esc).join('|')})\\b`, 'i');
    const flagged = ac.map((t, i) => ({ n: i + 1, t, w: vague.exec(t)?.[1], long: t.length > cfg.acceptanceCriteria.maxItemChars })).filter((a) => a.w || a.long);
    if (flagged.length === 0) add('Acceptance criteria', 'PASS', `${ac.length} criteria, none vague`);
    else {
      add('Acceptance criteria', 'WEAK', flagged.map((a) => `AC${a.n}`).join(', '));
      for (const a of flagged)
        findings.push({ severity: 'should-fix', check: 'Acceptance criteria', finding: a.w ? `AC${a.n} uses the undefined term "${a.w}"; give a measurable outcome.` : `AC${a.n} is over ${cfg.acceptanceCriteria.maxItemChars} characters; it probably mixes behaviours.`, evidence: `"${a.t.slice(0, 120)}"` });
    }
  }

  // 3. Ambiguity
  const hits = (list) => rx(list).map((r) => r.exec(text)?.[0]).filter(Boolean);
  const blocking = hits(cfg.ambiguity.blockingMarkers);
  const weak = hits(cfg.ambiguity.weakMarkers);
  if (blocking.length) add('Ambiguity', 'FAIL', blocking.map((b) => `"${b}"`).join(', '), `Ambiguity: unresolved marker ${blocking.map((b) => `"${b}"`).join(', ')}; decide before starting.`, 'blocker');
  else if (weak.length) add('Ambiguity', 'WEAK', weak.map((b) => `"${b}"`).join(', '), `Ambiguity: open-ended wording ${weak.map((b) => `"${b}"`).join(', ')}; list the cases explicitly.`, 'should-fix');
  else add('Ambiguity', 'PASS', 'no open-ended markers');

  // 4. Edge cases (keyword signal only; the skill does the real semantic review)
  const failRe = new RegExp(`\\b(${cfg.edgeCases.failurePathKeywords.join('|')})`, 'i');
  const failHit = ac && ac.map((t) => failRe.exec(t)?.[1]).find(Boolean);
  if (!ac) add('Edge cases', 'WEAK', 'no criteria to inspect');
  else if (failHit) add('Edge cases', 'PASS', `failure/boundary wording in criteria ("${failHit}")`);
  else add('Edge cases', 'WEAK', 'no failure or boundary case in the criteria', 'Edge cases: no invalid-input, boundary, or error behaviour is stated.', 'should-fix');

  // 5. Scope and size
  const problems = [];
  if (ac && ac.length > cfg.acceptanceCriteria.maxItems) problems.push(`${ac.length} criteria (max ${cfg.acceptanceCriteria.maxItems})`);
  if (text.length > cfg.scope.maxDescriptionChars) problems.push(`description ${text.length} chars (max ${cfg.scope.maxDescriptionChars})`);
  if (problems.length) add('Scope and size', 'WEAK', problems.join('; '), `Scope: ${problems.join('; ')}; consider splitting.`, 'should-fix');
  else add('Scope and size', 'PASS', ac ? `${ac.length} criteria` : 'within limits');

  const blocker = findings.some((f) => f.severity === 'blocker');
  const verdict = blocker ? 'NOT READY' : rows.some((r) => r.rating !== 'PASS') ? 'READY WITH CHANGES' : 'READY';
  return { key: issue.key, summary: issue.summary, type, verdict, rows, findings };
}

export function renderMarkdown(r) {
  const out = [`### ${r.key} ${r.summary}`, `**Verdict: ${r.verdict}**`, '', '| Check | Rating | Evidence |', '|---|---|---|'];
  for (const row of r.rows) out.push(`| ${row.check} | ${row.rating} | ${row.evidence.replace(/[\\|]/g, '\\$&')} |`);
  if (r.findings.length) {
    out.push('', 'Findings');
    r.findings.forEach((f, i) => out.push(`${i + 1}. [${f.severity}] ${f.finding} Evidence: ${f.evidence}`));
  }
  return out.join('\n');
}

export function contentHash(issue) {
  return createHash('sha256').update(`${issue.summary}\n${issue.description ?? ''}`).digest('hex').slice(0, 12);
}

function substitute(jql, env) {
  const need = (name) => {
    const v = env[name];
    if (!v || /[<>]/.test(v)) throw new Error(`${name} is not set`);
    return v;
  };
  return jql.replaceAll('{{PROJECT_KEY}}', () => need('GATE_PROJECT_KEY')).replaceAll('{{READY_STATUS}}', () => need('GATE_READY_STATUS'));
}

async function main(env) {
  const { JIRA_BASE_URL, JIRA_USER_EMAIL, JIRA_API_TOKEN } = env;
  if (!JIRA_BASE_URL || !JIRA_USER_EMAIL || !JIRA_API_TOKEN) {
    console.log('Jira credentials are not configured (fork PR or missing secrets); skipping.');
    return 0;
  }
  const cfg = JSON.parse(readFileSync(env.GATE_CONFIG || 'definition-of-ready.json', 'utf8'));
  const base = JIRA_BASE_URL.replace(/\/+$/, '');
  const headers = { Authorization: `Basic ${Buffer.from(`${JIRA_USER_EMAIL}:${JIRA_API_TOKEN}`).toString('base64')}`, Accept: 'application/json', 'Content-Type': 'application/json' };

  let jql;
  if (env.GATE_KEYS) {
    const keys = env.GATE_KEYS.split(/[\s,]+/).filter(Boolean);
    if (!keys.length || !keys.every((k) => /^[A-Z][A-Z0-9]+-\d+$/.test(k))) throw new Error('GATE_KEYS must be Jira keys such as ET-3,ET-9');
    jql = `key in (${keys.join(',')})`;
  } else jql = substitute(cfg.jql, env);

  const url = `${base}/rest/api/3/search/jql?${new URLSearchParams({ jql, fields: 'summary,description,issuetype,status', maxResults: String(cfg.maxIssues) })}`;
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`Jira search failed: ${res.status} ${res.statusText}`);
  const issues = (await res.json()).issues ?? [];

  const postComment = (env.GATE_COMMENT ?? String(cfg.output.postComment)) === 'true';
  const reports = [];
  for (const i of issues) {
    const issue = { key: i.key, summary: i.fields.summary, type: i.fields.issuetype?.name, description: adfToText(i.fields.description).trim() };
    const r = evaluate(issue, cfg);
    reports.push(r);
    if (postComment && !(cfg.output.commentOnlyWhenNotReady && r.verdict === 'READY')) await upsertComment(base, headers, issue, r);
  }

  const body = reports.length ? reports.map(renderMarkdown).join('\n\n') : `No issues matched: \`${jql}\``;
  console.log(body);
  if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, `## Story quality gate\n\n${body}\n`);
  return env.GATE_STRICT === 'true' && reports.some((r) => r.verdict === 'NOT READY') ? 1 : 0;
}

// Idempotent: one comment per ticket content version, identified by a hidden marker + content hash.
async function upsertComment(base, headers, issue, r) {
  const hash = contentHash(issue);
  const list = await fetch(`${base}/rest/api/3/issue/${issue.key}/comment?maxResults=100`, { headers });
  if (!list.ok) throw new Error(`Jira comment list failed for ${issue.key}: ${list.status}`);
  const existing = ((await list.json()).comments ?? []).some((c) => JSON.stringify(c.body).includes(`${MARKER} hash=${hash}`));
  if (existing) return;
  const lines = renderMarkdown(r).split('\n').filter((l) => !l.startsWith('|--') && !l.startsWith('###'));
  const para = (t) => ({ type: 'paragraph', content: [{ type: 'text', text: t || ' ' }] });
  const body = { type: 'doc', version: 1, content: [...lines.map(para), para(`Automated check (read-only). ${MARKER} hash=${hash}`)] };
  const res = await fetch(`${base}/rest/api/3/issue/${issue.key}/comment`, { method: 'POST', headers, body: JSON.stringify({ body }) });
  if (!res.ok) throw new Error(`Jira comment failed for ${issue.key}: ${res.status}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.env).then((code) => process.exit(code), (e) => { console.error(e.message); process.exit(2); });
}
