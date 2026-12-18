// Pure logic for the sprint health digest: no network, no filesystem, fully unit-testable.

const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;
const FAIL = new Set(['FAILURE', 'TIMED_OUT', 'STARTUP_FAILURE', 'ERROR']);

export function jiraCategory(status) {
  const raw = (status?.statusCategory?.key ?? status?.statusCategory?.name ?? '').toLowerCase();
  if (raw === 'done') return 'done';
  if (raw === 'new' || raw === 'to do') return 'todo';
  return 'inprogress';
}

// Accepts a raw Jira REST search response ({issues:[{key,fields}]}) or a plain array of the same shape.
export function normalizeJira(input) {
  const list = Array.isArray(input) ? input : input?.issues ?? [];
  return list.map((i) => ({
    key: i.key,
    summary: i.fields?.summary ?? '',
    status: i.fields?.status?.name ?? 'Unknown',
    category: jiraCategory(i.fields?.status),
    assignee: i.fields?.assignee?.displayName ?? 'Unassigned',
    updated: i.fields?.updated ?? null,
  }));
}

export function keysIn(text, projectKey) {
  const re = new RegExp(`\\b${projectKey}-\\d+\\b`, 'g');
  return [...new Set((text ?? '').match(re) ?? [])];
}

export function failingChecks(pr) {
  return (pr.statusCheckRollup ?? [])
    .filter((c) => FAIL.has((c.conclusion ?? c.state ?? '').toUpperCase()))
    .map((c) => c.name ?? c.context ?? 'check');
}

const ageH = (iso, now) => (now - new Date(iso).getTime()) / HOUR;
const ageD = (iso, now) => (now - new Date(iso).getTime()) / DAY;

export function analyze({ openPrs, mergedPrs, issues, defaultBranchFailing = [], config, now = Date.now() }) {
  const key = config.jira.projectKey;
  const t = config.thresholds;
  const byKey = new Map(issues.map((i) => [i.key, i]));
  const prKeys = (pr) => keysIn(`${pr.title} ${pr.headRefName}`, key);
  const f = {
    awaitingReview: [], stale: [], failingCi: [], noTicket: [],
    doneButPrOpen: [], mergedButNotDone: [], startedNoPr: [], stuckInProgress: [],
    defaultBranchFailing,
  };

  for (const pr of openPrs) {
    const row = { number: pr.number, title: pr.title, url: pr.url, author: pr.author?.login ?? 'unknown' };
    const keys = prKeys(pr);
    if (!pr.isDraft && pr.reviewDecision !== 'APPROVED' && pr.reviewDecision !== 'CHANGES_REQUESTED') {
      const h = ageH(pr.createdAt, now);
      if (h >= t.reviewWaitHours) f.awaitingReview.push({ ...row, hours: Math.floor(h) });
    }
    const d = ageD(pr.updatedAt, now);
    if (d >= t.stalePrDays) f.stale.push({ ...row, days: Math.floor(d) });
    const bad = failingChecks(pr);
    if (bad.length) f.failingCi.push({ ...row, checks: bad });
    if (!keys.length) f.noTicket.push(row);
    for (const k of keys) {
      const issue = byKey.get(k);
      if (issue?.category === 'done') f.doneButPrOpen.push({ ...row, key: k });
    }
  }

  const openKeys = new Set(openPrs.flatMap(prKeys));
  for (const pr of mergedPrs) {
    for (const k of prKeys(pr)) {
      const issue = byKey.get(k);
      if (issue && issue.category !== 'done') {
        f.mergedButNotDone.push({ number: pr.number, url: pr.url, key: k, status: issue.status });
      }
    }
  }

  const mergedKeys = new Set(mergedPrs.flatMap(prKeys));
  for (const i of issues) {
    if (i.category !== 'inprogress') continue;
    const idleDays = i.updated ? ageD(i.updated, now) : 0;
    const hasPr = openKeys.has(i.key) || mergedKeys.has(i.key);
    if (!hasPr) f.startedNoPr.push({ key: i.key, summary: i.summary, assignee: i.assignee, status: i.status });
    if (idleDays >= t.stuckTicketDays) {
      f.stuckInProgress.push({ key: i.key, summary: i.summary, assignee: i.assignee, days: Math.floor(idleDays) });
    }
  }
  return f;
}

export function render(f, ctx) {
  const lines = [`# Sprint health digest: ${ctx.repo} / ${ctx.projectKey}`, ''];
  lines.push(`_Generated ${new Date(ctx.now).toISOString()}. Read-only; informs stand-up, changes nothing._`);
  lines.push(`_Scope: ${ctx.issueCount} Jira issues (${ctx.jqlUsed}); ${ctx.openCount} open PRs; ${ctx.mergedCount} PRs merged in the last ${ctx.lookbackDays} days._`, '');
  const pr = (r) => `[#${r.number}](${r.url}) ${r.title}`;
  const sections = [
    ['Blocked: waiting on review', f.awaitingReview, (r) => `${pr(r)} (${r.author}, waiting ${r.hours}h)`],
    ['Blocked: failing CI', f.failingCi, (r) => `${pr(r)} (${r.checks.join(', ')})`],
    ['Slipping: stale PRs', f.stale, (r) => `${pr(r)} (no activity ${r.days}d)`],
    ['Slipping: in progress but idle', f.stuckInProgress, (r) => `${r.key} ${r.summary} (${r.assignee}, idle ${r.days}d)`],
    ['Mismatch: Jira Done but PR still open', f.doneButPrOpen, (r) => `${r.key} ${pr(r)}`],
    ['Mismatch: PR merged but Jira not Done', f.mergedButNotDone, (r) => `${r.key} [#${r.number}](${r.url}) (Jira: ${r.status})`],
    ['Hygiene: in progress with no PR yet', f.startedNoPr, (r) => `${r.key} ${r.summary} (${r.assignee}, ${r.status})`],
    ['Hygiene: open PR without a ticket key', f.noTicket, pr],
  ];
  let total = 0;
  if (f.defaultBranchFailing.length) {
    total += f.defaultBranchFailing.length;
    lines.push(`## Blocked: default branch CI failing`, ...f.defaultBranchFailing.map((n) => `- ${n}`), '');
  }
  for (const [title, rows, fmt] of sections) {
    if (!rows.length) continue;
    total += rows.length;
    lines.push(`## ${title} (${rows.length})`, ...rows.map((r) => `- ${fmt(r)}`), '');
  }
  if (!total) lines.push('Nothing is blocked or slipping against the configured thresholds.', '');
  return lines.join('\n');
}
