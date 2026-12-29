import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validate } from './validate-pr.mjs';

const baseUrl = 'https://example.atlassian.net';

const goodBody = `Jira: ${baseUrl}/browse/ET-12

## Summary
Adds a date filter to the expense list.

## Changes
- API accepts from/to; Angular shows inputs.

## How tested
dotnet test and ng test, both green.

## Risks
Low: read-only query change.

## Rollback
Revert the merge commit.
`;

const good = { title: 'ET-12 Filter expenses by date', branch: 'feature/ET-12-date-filter', body: goodBody, baseUrl };

test('accepts a compliant PR', () => {
  const result = validate(good);
  assert.deepEqual(result.errors, []);
  assert.equal(result.key, 'ET-12');
});

test('rejects a title without a Jira key', () => {
  const { errors } = validate({ ...good, title: 'Filter expenses' });
  assert.equal(errors.length, 1);
  assert.match(errors[0], /Title must start with a ticket key/);
});

test('rejects a branch whose key differs from the title', () => {
  const { errors } = validate({ ...good, branch: 'feature/ET-99-other' });
  assert.match(errors.join('\n'), /Branch must be named "feature\/ET-12-/);
});

test('rejects a missing Jira URL', () => {
  const { errors } = validate({ ...good, body: goodBody.replace(/^Jira:.*\n/m, '') });
  assert.match(errors.join('\n'), /Jira: https:\/\/example\.atlassian\.net\/browse\/ET-12/);
});

test('rejects a Jira URL for a different ticket', () => {
  const { errors } = validate({ ...good, body: goodBody.replace('ET-12', 'ET-13') });
  assert.match(errors.join('\n'), /same key as the title/);
});

test('rejects an untouched template (hints only)', () => {
  const template = goodBody.replace(/## (\w[\w ]*)\n[^\n#]+\n/g, '## $1\n<!-- fill me in -->\n');
  const { errors } = validate({ ...good, body: template });
  assert.equal(errors.length, 5);
  assert.match(errors[0], /empty or too short/);
});

test('rejects a missing section', () => {
  const { errors } = validate({ ...good, body: goodBody.replace(/## Rollback[\s\S]*$/, '') });
  assert.deepEqual(errors, ['Missing section "## Rollback".']);
});

test('skips the ticket-link line when no tracker base URL is configured', () => {
  const { errors } = validate({ ...good, baseUrl: '', body: goodBody.replace(/^Jira:.*$/m, '') });
  assert.deepEqual(errors, []);
});

test('honours a custom key pattern and rejects the default-shaped key', () => {
  const custom = { ...good, keyPattern: 'PROJ-[0-9]+', title: 'PROJ-7 Add thing', branch: 'feature/PROJ-7-add-thing',
    body: goodBody.replace('ET-12', 'PROJ-7') };
  assert.deepEqual(validate(custom).errors, []);
  assert.ok(validate({ ...custom, title: 'ET-7 Add thing' }).errors.length > 0);
});

test('honours a custom section list', () => {
  const { errors } = validate({ ...good, sections: ['Summary', 'Security'] });
  assert.deepEqual(errors, ['Missing section "## Security".']);
});

test('rejects hidden text smuggled inside nested HTML comments', () => {
  const sneaky = goodBody.replace(/## Rollback[\s\S]*$/, '## Rollback\n<!<!-- a -->-- this is hidden filler text -->\n');
  const { errors } = validate({ ...good, body: sneaky });
  assert.deepEqual(errors, ['Section "## Rollback" is empty or too short (needs at least 10 characters of real content).']);
});

test('treats an unterminated comment as hiding the rest of the section', () => {
  const open = goodBody.replace(/## Rollback[\s\S]*$/, '## Rollback\n<!-- never closed, so this is not real content\n');
  const { errors } = validate({ ...good, body: open });
  assert.match(errors.join('\n'), /"## Rollback" is empty or too short/);
});
