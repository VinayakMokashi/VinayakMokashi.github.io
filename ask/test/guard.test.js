import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRedactor, fixedReply, fnv1a, mentionsBlocked, norm, parseBlocked, redact } from '../src/guard.js';

// Made-up names; a real deny-list lives only in the BLOCKED_HASHES secret.
const TEST = new Set([fnv1a(norm('Acme Widgets'))]);
const THREE = new Set([fnv1a(norm('Globex Widget Holdings'))]);

test('fnv1a matches the reference FNV-1a 32-bit values', () => {
  assert.equal(fnv1a(''), 0x811c9dc5);
  assert.equal(fnv1a('a'), 0xe40c292c);
  assert.equal(fnv1a('foobar'), 0xbf9cf968);
});

test('parseBlocked reads a comma-separated list and ignores anything else', () => {
  assert.deepEqual([...parseBlocked(' 12, 34 ,x,,-5,1.5')], [12, 34]);
  assert.equal(parseBlocked(undefined).size, 0);
  assert.equal(parseBlocked('').size, 0);
});

test('without a list nothing is changed', () => {
  assert.equal(redact('He worked with Acme Widgets.'), 'He worked with Acme Widgets.');
  assert.equal(mentionsBlocked('Acme Widgets'), false);
  const out = [];
  const r = createRedactor((t) => out.push(t));
  r.push('Acme ');
  r.push('Widgets');
  assert.deepEqual(out, ['Acme ', 'Widgets'], 'text passes straight through, unbuffered');
});

test('redact replaces a listed name with "that company", however it is written', () => {
  assert.equal(redact('He worked with Acme Widgets on pricing.', TEST), 'He worked with that company on pricing.');
  assert.equal(redact('ACME   widgets, again: AcmeWidgets!', TEST), 'that company, again: that company!');
  assert.equal(redact('Ácmé Widgets', TEST), 'that company');
  assert.equal(redact('A c m e W i d g e t s', TEST), 'that company');
  assert.equal(redact('Was it A.C.M.E. W.I.D.G.E.T.S?', TEST), 'Was it that company?');
  assert.equal(redact('Was it Globex Widget Holdings or Acme?', THREE), 'Was it that company or Acme?');
  assert.equal(redact('Acme Widgetsmith and Acme alone', TEST), 'Acme Widgetsmith and Acme alone');
  assert.equal(mentionsBlocked('nothing here', TEST), false);
  assert.equal(mentionsBlocked('was it acme widgets?', TEST), true);
});

test('the streaming redactor catches a name split across tokens', () => {
  for (const pieces of [
    ['He worked with Ac', 'me Wid', 'gets on pricing [2].'],
    ['He worked with Acme', ' ', 'Widgets', ' on pricing [2].'],
    ['He worked with ', 'Acme Widgets on pricing [2].'],
  ]) {
    let out = '';
    const r = createRedactor((t) => (out += t), TEST);
    pieces.forEach((p) => r.push(p));
    r.end();
    assert.equal(out, 'He worked with that company on pricing [2].', pieces.join('|'));
  }
  let out = '';
  const r = createRedactor((t) => (out += t), THREE);
  ['It was Glo', 'bex Wid', 'get Hold', 'ings, not Acme.'].forEach((p) => r.push(p));
  r.end();
  assert.equal(out, 'It was that company, not Acme.');
});

test('the streaming redactor passes ordinary text through unchanged', () => {
  const seen = [];
  const r = createRedactor((t) => seen.push(t), TEST);
  for (const w of 'Vinayak tested the copilot on 50 held-out questions against a baseline [1].'.split(/(?<= )/)) r.push(w);
  assert.ok(seen.join('').startsWith('Vinayak tested the copilot on 50'), 'all but the last few words are already out');
  r.end();
  assert.equal(seen.join(''), 'Vinayak tested the copilot on 50 held-out questions against a baseline [1].');
});

test('only pay questions get a fixed reply; company names do not', () => {
  for (const q of ["What's his expected salary?", 'What compensation does he want?', 'Hourly rate?', 'How much would he charge for a contract?', 'What CTC is he expecting?']) {
    assert.match(fixedReply(q) || '', /vinayakmokashi305@gmail\.com/, q);
  }
  for (const q of ['How much did the eval run cost?', 'What does the pricing agent do?', 'Is he available for a Summer 2027 internship?', 'Does he need visa sponsorship?', 'Was the client Acme Widgets?']) {
    assert.equal(fixedReply(q), null, q);
  }
});
