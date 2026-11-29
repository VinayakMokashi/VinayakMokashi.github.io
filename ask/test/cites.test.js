import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCiteNormalizer, normalizeCites } from '../src/cites.js';

const stream = (parts) => {
  let out = '';
  const n = createCiteNormalizer((t) => (out += t));
  for (const p of parts) n.push(p);
  n.end();
  return out;
};

test('model-native citation markers become [n]', () => {
  assert.equal(normalizeCites('open to internships【1】【2】.'), 'open to internships[1][2].');
  assert.equal(normalizeCites('0.68 [0.56–0.80]【7†L1-L4】'), '0.68 [0.56–0.80][7]');
  assert.equal(normalizeCites('level [3†L1-L4].'), 'level [3].');
});

test('markers split across stream tokens are joined before conversion', () => {
  assert.equal(stream(['answered 34 of 50 ', '【', '7†L1', '-L4】', ' and more']), 'answered 34 of 50 [7] and more');
  assert.equal(stream(['as stated [', '2', '†L1-L4', ']', '.']), 'as stated [2].');
});

test('ordinary brackets and intervals pass through unchanged', () => {
  assert.equal(stream(['interval ', '[0', '.56–0.80]', ' then [2]', '.']), 'interval [0.56–0.80] then [2].');
  assert.equal(stream(['no markers here']), 'no markers here');
});
