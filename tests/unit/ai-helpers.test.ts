import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeLineDiff,
  extractCodeBlockAtCursor,
  MAX_DIFF_LINES,
} from '../../src/lib/ai/line-diff.ts';
import {
  MAX_HISTORY_TURNS,
  MAX_PROMPT_CHARS,
  validateCopilotPayload,
} from '../../src/lib/ai/copilot-validation.ts';

test('computeLineDiff: identical and empty inputs', () => {
  const same = computeLineDiff('a\nb', 'a\nb');
  assert.equal(same.tooLarge, false);
  assert.equal(same.addedCount, 0);
  assert.equal(same.removedCount, 0);
  assert.deepEqual(same.lines, []);

  const fromEmpty = computeLineDiff('', 'hello\nworld');
  assert.equal(fromEmpty.addedCount, 2);
  assert.equal(fromEmpty.removedCount, 0);
});

test('computeLineDiff: insert, delete, and replace', () => {
  const res = computeLineDiff('line1\nold\nline3', 'line1\nnew\nline3\nadded');
  assert.equal(res.tooLarge, false);
  assert.equal(res.removedCount, 1);
  assert.equal(res.addedCount, 2);
  assert.ok(res.lines.some((l) => l.type === 'remove' && l.text === 'old'));
  assert.ok(res.lines.some((l) => l.type === 'add' && l.text === 'new'));
  assert.ok(res.lines.some((l) => l.type === 'add' && l.text === 'added'));
});

test('computeLineDiff: enforces MAX_DIFF_LINES cap', () => {
  const big = Array.from({ length: MAX_DIFF_LINES + 5 }, (_, i) => `line ${i}`).join('\n');
  const res = computeLineDiff(big, big + '\nextra');
  assert.equal(res.tooLarge, true);
});

test('extractCodeBlockAtCursor: detects enclosing fenced block', () => {
  const doc = 'Intro\n```python\nprint(1)\n```\nOutro';
  const inside = extractCodeBlockAtCursor(doc, doc.indexOf('print'));
  assert.ok(inside);
  assert.equal(inside.language, 'python');
  assert.equal(extractCodeBlockAtCursor(doc, 0), null);
});

test('validateCopilotPayload: rejects invalid inputs and accepts valid ones', () => {
  assert.equal(validateCopilotPayload(null).ok, false);
  assert.equal(validateCopilotPayload({ prompt: '   ' }).ok, false);
  assert.equal(
    validateCopilotPayload({ prompt: 'a'.repeat(MAX_PROMPT_CHARS + 1) }).ok,
    false
  );
  assert.equal(
    validateCopilotPayload({
      prompt: 'ok',
      history: Array.from({ length: MAX_HISTORY_TURNS + 1 }, () => ({
        role: 'user',
        text: 'hi',
      })),
    }).ok,
    false
  );
  assert.equal(
    validateCopilotPayload({
      prompt: 'ok',
      history: [{ role: 'system', text: 'bad' }],
    }).ok,
    false
  );

  const valid = validateCopilotPayload({
    prompt: 'Fix bug',
    history: [{ role: 'user', text: 'hello' }],
    activeNote: { id: '1', title: 'Test', body: 'code', language: 'cpp' },
    targetScope: 'selection',
  });
  assert.equal(valid.ok, true);
});
