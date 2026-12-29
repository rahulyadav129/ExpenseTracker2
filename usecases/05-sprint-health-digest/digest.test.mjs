import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyze, normalizeJira, keysIn, render } from './digest-lib.mjs';

const now = Date.parse('2026-12-18T00:00:00Z');
const config = { jira: { projectKey: 'ET' }, thresholds: { reviewWaitHours: 24, stalePrDays: 5, stuckTicketDays: 3 } };
const iso = (daysAgo) => new Date(now - daysAgo * 86400000).toISOString();
const pr = (o) => ({ number: 1, title: 'ET-1 x', url: 'u', headRefName: 'feature/ET-1-x', isDraft: false,
  createdAt: iso(0), updatedAt: iso(0), reviewDecision: '', author: { login: 'a' }, statusCheckRollup: [], ...o });
const jira = (key, name, updatedDaysAgo = 0) => ({ key, fields: { summary: 's', status: { name, statusCategory: { name } }, updated: iso(updatedDaysAgo) } });
const run = (o) => analyze({ openPrs: [], mergedPrs: [], issues: [], config, now, ...o });

test('keysIn finds only the configured project key', () => {
  assert.deepEqual(keysIn('ET-12 fix, ABC-3 and ET-12', 'ET'), ['ET-12']);
});

test('PR waiting longer than threshold is flagged; drafts and approved PRs are not', () => {
  const f = run({ openPrs: [pr({ number: 1, createdAt: iso(2) }), pr({ number: 2, createdAt: iso(2), isDraft: true }),
    pr({ number: 3, createdAt: iso(2), reviewDecision: 'APPROVED' }), pr({ number: 4, createdAt: iso(0) })] });
  assert.deepEqual(f.awaitingReview.map((r) => r.number), [1]);
});

test('stale PR and failing CI are flagged', () => {
  const f = run({ openPrs: [pr({ updatedAt: iso(6), statusCheckRollup: [{ name: 'backend', conclusion: 'FAILURE' }, { name: 'ok', conclusion: 'SUCCESS' }] })] });
  assert.equal(f.stale.length, 1);
  assert.deepEqual(f.failingCi[0].checks, ['backend']);
});

test('Jira Done with open PR, and merged PR with Jira not Done, are cross-checked both ways', () => {
  const issues = normalizeJira({ issues: [jira('ET-1', 'Done'), jira('ET-2', 'In Progress')] });
  const f = run({ issues, openPrs: [pr({ number: 1 })], mergedPrs: [{ number: 9, title: 'ET-2 y', url: 'u', headRefName: 'feature/ET-2-y' }] });
  assert.equal(f.doneButPrOpen[0].key, 'ET-1');
  assert.equal(f.mergedButNotDone[0].key, 'ET-2');
});

test('in-progress ticket without PR or idle too long is flagged; open PR without key is hygiene', () => {
  const issues = normalizeJira({ issues: [jira('ET-5', 'In Progress', 4)] });
  const f = run({ issues, openPrs: [pr({ title: 'no key', headRefName: 'misc' })] });
  assert.equal(f.startedNoPr.length, 1);
  assert.equal(f.stuckInProgress[0].days, 4);
  assert.equal(f.noTicket.length, 1);
});

test('empty findings render an explicit all-clear', () => {
  const ctx = { repo: 'o/r', projectKey: 'ET', now, jqlUsed: 'q', issueCount: 0, openCount: 0, mergedCount: 0, lookbackDays: 14 };
  assert.match(render(run({}), ctx), /Nothing is blocked or slipping/);
});
