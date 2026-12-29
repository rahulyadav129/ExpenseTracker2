// Run: node --test usecases/04-architecture-guard/tools/
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadRules, addedLines, check } from './adr-check.mjs';

const adr = (status, extra = '') => `# ADR-001: t\n\nStatus: ${status}.\n\n\`\`\`adr-check\nforbid: \\bdouble\\b\npaths: src/**/*.cs\nexcept: src/**/Generated/*.cs\nmessage: money is decimal\n\`\`\`\n${extra}`;

function rulesFor(status) {
  const dir = mkdtempSync(join(tmpdir(), 'adr-'));
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'ADR-001-x.md'), adr(status));
  return loadRules(dir);
}

const diff = (file, lines) => `+++ b/${file}\n@@ -1,0 +10,${lines.length} @@\n${lines.map((l) => `+${l}`).join('\n')}\n`;

test('flags a forbidden pattern on an added line with its line number', () => {
  const v = check(rulesFor('Accepted'), addedLines(diff('src/A/M.cs', ['int ok;', 'double Amount;'])));
  assert.equal(v.length, 1);
  assert.equal(v[0].line, 11);
});

test('passes clean code, excluded paths and out-of-scope paths', () => {
  const rules = rulesFor('Accepted');
  assert.equal(check(rules, addedLines(diff('src/A/M.cs', ['decimal Amount;']))).length, 0);
  assert.equal(check(rules, addedLines(diff('src/A/Generated/G.cs', ['double x;']))).length, 0);
  assert.equal(check(rules, addedLines(diff('web/a.ts', ['double x;']))).length, 0);
});

test('Superseded or Proposed decisions are not enforced', () => {
  assert.equal(rulesFor('Superseded').length, 0);
  assert.equal(rulesFor('Proposed').length, 0);
});

test('adr-allow needs a reason and works inline or on the line above', () => {
  const rules = rulesFor('Accepted');
  assert.equal(check(rules, addedLines(diff('src/a.cs', ['double x; // adr-allow: ADR-001 vendor API']))).length, 0);
  assert.equal(check(rules, addedLines(diff('src/a.cs', ['// adr-allow: ADR-001 vendor API', 'double x;']))).length, 0);
  assert.equal(check(rules, addedLines(diff('src/a.cs', ['double x; // adr-allow: ADR-001']))).length, 1);
});
