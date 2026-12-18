import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { adfToText, evaluate, extractAcceptanceCriteria, contentHash } from '../story-gate.mjs';

const cfg = JSON.parse(readFileSync(new URL('../../definition-of-ready.json', import.meta.url), 'utf8'));

const good = {
  key: 'ET-3', type: 'Story', summary: 'Prevent future-dated expenses',
  description: 'As a user, I want the app to reject expenses dated in the future, so that my records stay accurate.\n\nAcceptance criteria\n1. `POST` and `PUT /api/expenses` return 400 when `date` is later than today (UTC).\n2. Today\'s date is accepted.\n3. The Angular date input has a `max` of today.\n4. Integration tests cover: yesterday, today and tomorrow.',
};

test('well-formed story is READY', () => {
  assert.equal(evaluate(good, cfg).verdict, 'READY');
});

test('story without acceptance criteria is NOT READY', () => {
  const r = evaluate({ key: 'X-1', type: 'Task', summary: 's', description: 'Rework this into something generic with a long enough description to pass.' }, cfg);
  assert.equal(r.verdict, 'NOT READY');
  assert.equal(r.rows.find((x) => x.check === 'Acceptance criteria').rating, 'FAIL');
});

test('vague wording and open-ended terms give READY WITH CHANGES and cite the AC', () => {
  const r = evaluate({ ...good, description: `${good.description}\n5. The page loads fast, etc.` }, cfg);
  assert.equal(r.verdict, 'READY WITH CHANGES');
  assert.ok(r.findings.some((f) => f.finding.includes('AC5') && f.finding.includes('"fast"')));
  assert.ok(r.findings.some((f) => f.finding.includes('etc')));
});

test('TBD blocks the story', () => {
  const r = evaluate({ ...good, description: `${good.description}\n5. Limit is TBD.` }, cfg);
  assert.equal(r.verdict, 'NOT READY');
});

test('Story without "so that" is weak on goal; non-Story types are not penalised', () => {
  const d = 'Add a batch endpoint for budget status across categories.\n\nAcceptance criteria\n- One request loads all budgets.\n- Invalid month returns 400.';
  assert.equal(evaluate({ key: 'X-2', type: 'Story', summary: 's', description: d }, cfg).rows[0].rating, 'WEAK');
  assert.equal(evaluate({ key: 'X-2', type: 'Task', summary: 's', description: d }, cfg).rows[0].rating, 'PASS');
});

test('no failure path in criteria is flagged as an edge-case gap', () => {
  const r = evaluate({ ...good, description: 'As a user, I want a list so that I can see items.\n\nAcceptance criteria\n- The list shows items.' }, cfg);
  assert.equal(r.rows.find((x) => x.check === 'Edge cases').rating, 'WEAK');
});

test('too many criteria is flagged for scope', () => {
  const items = Array.from({ length: 9 }, (_, i) => `- Item ${i} returns 400 when invalid`).join('\n');
  const r = evaluate({ ...good, description: `As a user, I want x so that y.\n\nAcceptance criteria\n${items}` }, cfg);
  assert.equal(r.rows.find((x) => x.check === 'Scope and size').rating, 'WEAK');
});

test('criteria stop at the next section heading', () => {
  const ac = extractAcceptanceCriteria('Acceptance criteria\n- a\n- b\n\nOut of scope\n- c', cfg.acceptanceCriteria);
  assert.deepEqual(ac, ['a', 'b']);
});

test('ADF lists and headings are flattened with markers', () => {
  const adf = { type: 'doc', content: [
    { type: 'paragraph', content: [{ type: 'text', text: 'Acceptance criteria' }] },
    { type: 'orderedList', content: [
      { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'one' }] }] },
      { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'two' }] }] } ] } ] };
  assert.equal(adfToText(adf).trim(), 'Acceptance criteria\n1. one\n2. two');
});

test('content hash changes when the ticket text changes', () => {
  assert.notEqual(contentHash(good), contentHash({ ...good, description: `${good.description} x` }));
});
