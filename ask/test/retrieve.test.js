import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildCorpus } from '../../scripts/build-ask-corpus.mjs';
import { retrieve, queryTerms, score, MAX_CHUNKS, TOKEN_BUDGET } from '../src/retrieve.js';
import { tokenize, stem } from '../src/text.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const corpus = buildCorpus({ distDir: path.join(here, 'fixtures/dist'), claimsFile: path.join(here, 'fixtures/claims.json') });
const titles = (r) => r.chunks.map((c) => c.title);

test('tokenize lower-cases, drops stopwords and stems the same way for corpus and query', () => {
  assert.deepEqual(tokenize('How does the Router choose Tools?'), ['router', 'choose', 'tool']);
  assert.deepEqual(tokenize('Studies, policies, tested, routing, F2 0.68'), ['study', 'policy', 'test', 'rout', 'f2', '68']);
  assert.equal(stem('status'), 'status');
  assert.deepEqual(tokenize('Café naïve résumé'), ['cafe', 'naive', 'resume']);
});

test('related word forms meet: evaluated/evaluation, accurate/accuracy, graduate/graduating', () => {
  const same = (a, b) => assert.equal(stem(a), stem(b), `${a} vs ${b}`);
  same('evaluated', 'evaluation');
  same('evaluations', 'evaluated');
  same('accurate', 'accuracy');
  same('graduate', 'graduating');
});

test('visitor words the site never uses are expanded to words it does, at a lower weight', () => {
  const w = queryTerms('Does he need visa sponsorship?');
  assert.equal(w.get('visa'), 1);
  for (const t of ['cpt', 'opt', 'stem']) assert.equal(w.get(t), 0.6, t);
  const team = queryTerms('Who were his teammates?');
  assert.equal(team.get('group'), 0.6);
  assert.equal(queryTerms('Immigration status?').get('cpt'), 0.6);
  assert.equal(queryTerms('Work authorization?').get('opt'), 0.6);
  assert.equal(queryTerms('What are his skills?').get('stack'), 0.6);
});

test('heading aliases find sections whose titles share no words with the question', () => {
  const r = retrieve(corpus, 'What mistakes or failures did it have?');
  assert.equal(r.chunks[1].title, 'Example Agent — What didn’t work');
});

test('the profile always comes first, then the best-matching chunks', () => {
  const r = retrieve(corpus, 'What does the validator compare, and what does it reject?');
  assert.equal(r.chunks[0], corpus.profile);
  assert.equal(r.chunks[1].title, 'Example Agent — The validator');
  assert.ok(r.matched >= 2);
});

test('a project-specific question ranks that project above others', () => {
  const r = retrieve(corpus, 'What does the kennel occupancy forecast predict?');
  assert.match(r.chunks[1].title, /Shelter Forecast/);
  assert.ok(!r.chunks.slice(1, 3).some((c) => /Example Agent/.test(c.title)));
});

test('claims are retrievable by their numbers and wording', () => {
  const r = retrieve(corpus, 'How often did the router pick the right tool, and how did keyword rules do?');
  const t = titles(r);
  assert.ok(t.includes('Example Agent — Evidence: 0.75 (30/40)'), t.join(' | '));
  assert.ok(t.some((x) => x.startsWith('Example Agent — Evidence: 0.90')), t.join(' | '));
});

test('respects the chunk cap and the token budget', () => {
  const r = retrieve(corpus, 'fixture agent invoice format limit result router validator keyword tool');
  assert.ok(r.chunks.length <= MAX_CHUNKS + 1);
  const used = r.chunks.slice(1).reduce((a, c) => a + c.tok, 0);
  assert.ok(used <= TOKEN_BUDGET);
  const tight = retrieve(corpus, 'fixture agent invoice format limit', [], { budget: 400 });
  assert.ok(tight.chunks.slice(1).reduce((a, c) => a + c.tok, 0) <= 400);
});

test('vague questions fall back to the home page overview', () => {
  const r = retrieve(corpus, 'What does he do?');
  assert.equal(r.matched, 0);
  assert.deepEqual(r.chunks.slice(1).map((c) => c.url.startsWith('/')), Array(r.chunks.length - 1).fill(true));
  assert.ok(r.chunks.length > 2);
  assert.ok(r.chunks.slice(1).every((c) => c.url === '/' || c.url.startsWith('/#')));
});

test('earlier questions steer follow-ups, at a lower weight', () => {
  const w = queryTerms('And its baseline?', [{ q: 'Tell me about the validator', a: 'ignored answer text' }]);
  assert.equal(w.get('baseline'), 1);
  assert.equal(w.get('validator'), 0.3);
  assert.equal(w.get('ignor'), undefined, 'answers are not used for retrieval');
  const r = retrieve(corpus, 'How does it reject sentences?', [{ q: 'Tell me about the validator', a: '' }]);
  assert.equal(r.chunks[1].title, 'Example Agent — The validator');
});

test('scoring stays far below the 10 ms CPU limit on a corpus 20 times larger', () => {
  const big = { ...corpus, chunks: [], index: { ...corpus.index, postings: {}, dl: [] } };
  const reps = 20;
  for (let r = 0; r < reps; r++) {
    corpus.chunks.forEach((c) => big.chunks.push(c));
    corpus.index.dl.forEach((d) => big.index.dl.push(d));
  }
  const n = corpus.index.N;
  for (const [t, p] of Object.entries(corpus.index.postings)) {
    const out = [];
    for (let r = 0; r < reps; r++) for (let i = 0; i < p.length; i += 2) out.push(p[i] + r * n, p[i + 1]);
    big.index.postings[t] = out;
  }
  big.index.N = n * reps;
  const q = 'How does the fixture agent router validator handle invoice format limits and keyword baseline results?';
  retrieve(big, q);
  const t0 = performance.now();
  for (let i = 0; i < 50; i++) retrieve(big, q, [{ q: 'previous question about the agent', a: '' }]);
  const per = (performance.now() - t0) / 50;
  assert.ok(per < 2, `retrieve took ${per.toFixed(3)} ms per question`);
  assert.equal(score(big.index, queryTerms(q)).length, n * reps);
});
