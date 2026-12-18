#!/usr/bin/env node
// Read-only sprint health digest. Usage:
//   node digest.mjs --config digest.config.json [--jira-file issues.json] [--out digest.md]
// Env: GH_TOKEN (gh CLI), JIRA_USER_EMAIL + JIRA_API_TOKEN (Jira REST, unless --jira-file),
//      GITHUB_REPOSITORY (owner/name, if github.repo is empty), GITHUB_STEP_SUMMARY (optional),
//      the webhook env var named in output.webhookEnv (optional).
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, appendFileSync } from 'node:fs';
import { analyze, normalizeJira, render } from './digest-lib.mjs';

const arg = (n) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : undefined; };
const config = JSON.parse(readFileSync(arg('config') ?? 'digest.config.json', 'utf8'));
const repo = config.github.repo || process.env.GITHUB_REPOSITORY;
if (!repo) throw new Error('Set github.repo in the config or GITHUB_REPOSITORY');
const projectKey = config.jira.projectKey;
const now = Date.now();

const gh = (args) => JSON.parse(execFileSync('gh', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }) || '[]');

async function loadJira() {
  const file = arg('jira-file');
  if (file) return { issues: normalizeJira(JSON.parse(readFileSync(file, 'utf8'))), jqlUsed: `file ${file}` };
  const { JIRA_USER_EMAIL: email, JIRA_API_TOKEN: token } = process.env;
  if (!email || !token) throw new Error('JIRA_USER_EMAIL and JIRA_API_TOKEN are required (or pass --jira-file)');
  const auth = 'Basic ' + Buffer.from(`${email}:${token}`).toString('base64');
  for (const tpl of [config.jira.jql, config.jira.fallbackJql]) {
    const jql = tpl.replaceAll('{PROJECT}', projectKey);
    const url = `${config.jira.baseUrl}/rest/api/3/search/jql?` +
      new URLSearchParams({ jql, maxResults: '100', fields: 'summary,status,assignee,updated' });
    const res = await fetch(url, { headers: { Authorization: auth, Accept: 'application/json' } });
    if (res.status === 400 && tpl !== config.jira.fallbackJql) continue; // e.g. no sprints on this board
    if (!res.ok) throw new Error(`Jira search failed: HTTP ${res.status}`);
    return { issues: normalizeJira(await res.json()), jqlUsed: jql };
  }
  throw new Error('Jira search failed for both jql and fallbackJql');
}

const prFields = 'number,title,url,headRefName,isDraft,createdAt,updatedAt,reviewDecision,author,statusCheckRollup';
const openPrs = gh(['pr', 'list', '-R', repo, '--state', 'open', '-L', '100', '--json', prFields]);
const since = new Date(now - config.github.mergedLookbackDays * 86400000).toISOString().slice(0, 10);
const mergedPrs = gh(['pr', 'list', '-R', repo, '--state', 'merged', '-L', '100', '--search', `merged:>=${since}`,
  '--json', 'number,title,url,headRefName']);

let defaultBranchFailing = [];
try {
  const def = gh(['repo', 'view', repo, '--json', 'defaultBranchRef']).defaultBranchRef.name;
  const runs = gh(['run', 'list', '-R', repo, '--branch', def, '-L', '20', '--json', 'name,conclusion,status']);
  const latest = new Map();
  for (const r of runs) if (!latest.has(r.name)) latest.set(r.name, r);
  defaultBranchFailing = [...latest.values()].filter((r) => r.conclusion === 'failure').map((r) => `${r.name} (${def})`);
} catch (e) {
  console.error(`Skipping default-branch CI check: ${e.message.split('\n')[0]}`);
}

const { issues, jqlUsed } = await loadJira();
const findings = analyze({ openPrs, mergedPrs, issues, defaultBranchFailing, config, now });
const md = render(findings, {
  repo, projectKey, now, jqlUsed, issueCount: issues.length,
  openCount: openPrs.length, mergedCount: mergedPrs.length, lookbackDays: config.github.mergedLookbackDays,
});

console.log(md);
if (arg('out')) writeFileSync(arg('out'), md);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n');
const hook = process.env[config.output.webhookEnv ?? ''];
if (hook) {
  const res = await fetch(hook, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: md }) });
  if (!res.ok) console.error(`Webhook post failed: HTTP ${res.status}`);
}
