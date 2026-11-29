import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { buildCorpus, chunkText, claimText, decode, extractPage } from '../../scripts/build-ask-corpus.mjs';
import { fnv1a, norm } from '../src/guard.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(here, 'fixtures/dist');
const claimsFile = path.join(here, 'fixtures/claims.json');
const script = path.resolve(here, '../../scripts/build-ask-corpus.mjs');
const logs = [];
const corpus = buildCorpus({ distDir: dist, claimsFile, log: (s) => logs.push(s) });
const all = corpus.chunks.map((c) => c.text).join('\n');
const byId = (id) => corpus.chunks.find((c) => c.id === id);
const NOTE = 'Note: figures on this page come from the original run and are pending a re-run.\n';

test('splits pages at h2/h3 headings and links each chunk to its section', () => {
  const how = byId('/work/example-agent/#how-it-works~0');
  assert.equal(how.title, 'Example Agent — How it works');
  assert.match(how.text, /A router reads the question/);
  assert.ok(byId('/work/example-agent/#the-validator~0'), 'h3 with an id starts its own section');
  const intro = byId('/work/example-agent/~0');
  assert.equal(intro.title, 'Example Agent', 'text before the first heading uses the page title');
});

test('headings without ids link to the nearest enclosing id, with unique chunk ids', () => {
  const rows = corpus.chunks.filter((c) => c.url === '/#work');
  assert.deepEqual(rows.map((c) => c.title), ['Home — Example Agent', 'Home — Shelter Forecast']);
  assert.equal(new Set(corpus.chunks.map((c) => c.id)).size, corpus.chunks.length);
  assert.ok(corpus.chunks.some((c) => c.url === '/#education' && c.title === 'Home — Education'));
});

test('text before the first heading links to the first id in <main>', () => {
  assert.ok(byId('/#top~0'), 'the home intro links to the hero (#top), not the bare page');
  assert.match(byId('/#top~0').text, /routing accuracy on held-out questions/);
  assert.ok(byId('/work/example-agent/~0'), 'a page whose first id is a heading keeps the page URL');
});

test('skips data-ask-skip, hidden, aria-hidden, scripts, svg, dialogs and citation markers', () => {
  for (const s of ['Recorded run text', 'routing accuracy statement from the registry', 'Start here', 'Drawer text', 'shouldNotAppear', 'not text', 'decorative', 'Ask this site', 'Skip to content', '0.75 statement']) {
    assert.ok(!all.includes(s) && !corpus.profile.text.includes(s), `should skip: ${s}`);
  }
  assert.doesNotMatch(all, /\[\d\]/, 'citation markers like [1] are removed');
  assert.match(byId('/work/example-agent/#tldr~0').text, /keyword rules\.$/, 'no space left before punctuation');
});

test('decodes entities and keeps tables readable', () => {
  assert.match(all, /right tool & checks/);
  assert.match(all, /cited sentence — failures/);
  assert.equal(byId('/work/example-agent/#what-didnt-work~0').title, 'Example Agent — What didn’t work');
  assert.equal(byId('/work/example-agent/#results~0').text, 'System | Accuracy | n\nExample Agent | 0.90 | 40\nKeyword rules | 0.75 | 40');
  assert.equal(decode('&#x2192; &#8594; &amp;lt; &nearr; &bogus;'), '→ → &lt; ↗ &bogus;');
});

test('chunks long sections to about 350 tokens without losing text', () => {
  const parts = corpus.chunks.filter((c) => c.url === '/work/example-agent/#limits');
  assert.ok(parts.length >= 2);
  for (const p of parts) assert.ok(p.text.length <= 1400 && p.tok <= 360, `${p.id} is ${p.text.length} chars`);
  const joined = parts.map((p) => p.text).join(' ');
  assert.match(joined, /^LIMITSTART/);
  assert.match(joined, /LIMITEND$/);
  for (let i = 1; i <= 24; i++) assert.ok(joined.includes(`Limit ${i}: the fixture agent`), `limit ${i} kept whole`);
  assert.deepEqual(chunkText('a b c', 3), ['a b', 'c']);
});

test('pages that cite a pending-rerun claim carry a note on every chunk; others do not', () => {
  const pending = corpus.chunks.filter((c) => c.url.startsWith('/work/other-project/') && !c.id.startsWith('claim:'));
  assert.ok(pending.length >= 2);
  for (const c of pending) assert.ok(c.text.startsWith(NOTE), c.id);
  for (const c of corpus.chunks.filter((x) => !x.url.startsWith('/work/other-project/') && !x.id.startsWith('claim:'))) {
    assert.ok(!c.text.startsWith('Note:'), c.id);
  }
});

test('one chunk per cited claim, linked to the citing section; uncited claims stay out', () => {
  const routing = byId('claim:example.routing-accuracy');
  assert.equal(routing.url, '/work/example-agent/#tldr', 'prefers the project page over the home page');
  assert.equal(routing.title, 'Example Agent — Evidence: 0.90 [0.80–0.95] (36/40)');
  assert.match(routing.text, /36: 0\.90/);
  assert.match(routing.text, /Caveats: Fixture data, not a real result; One run/);
  assert.match(routing.text, /Source: github\.com\/example\/example-agent at commit abc1234$/);
  const pending = byId('claim:example.occupancy-error');
  assert.equal(pending.url, '/work/other-project/#results');
  assert.match(pending.text, /Status: Pending re-run/);
  assert.equal(byId('claim:example.uncited'), undefined, 'a claim no page cites stays out');
  assert.ok(byId('claim:profile.availability'), 'profile claims stay in even when uncited');
  assert.equal(byId('claim:example.undecided'), undefined, 'needs-decision claims stay out');
  assert.equal(corpus.stats.claimsSkipped, 1);
  assert.equal(corpus.stats.claimsUncited, 1);
});

test('claimText keeps status, caveats and the source line, and drops [n] markers', () => {
  assert.match(claimText({ statement: 'S', status: 'pending-rerun' }), /Status: Pending re-run/);
  const long = claimText({
    statement: 'The copilot answered it [1] and cited [9].',
    value: '0.68',
    status: 'pending-rerun',
    details: [{ k: 'Log', v: 'x'.repeat(3000) }],
    caveats: ['One run'],
    source: { repo: 'github.com/example/repo', commit: 'abc1234' },
  });
  assert.ok(long.length <= 1400, `${long.length} chars`);
  assert.match(long, /^The copilot answered it and cited\.\nValue: 0\.68\nStatus: Pending re-run[^\n]*\nCaveats: One run\nLog: x+…\nSource: github\.com\/example\/repo at commit abc1234$/);
});

test('profile comes from [data-ask-profile] and stays out of the page chunks', () => {
  assert.equal(corpus.profile.url, '/#top');
  assert.equal(corpus.profile.title, 'Home — Profile');
  assert.match(corpus.profile.text, /Open to Summer 2027 internships/);
  assert.ok(!all.includes('I build test systems that show their work'));
  assert.ok(corpus.profile.tok > 0);
});

test('without [data-ask-profile], composes a profile from the home page and profile claims', () => {
  const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8').replace(' data-ask-profile', '');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ask-corpus-'));
  fs.writeFileSync(path.join(tmp, 'index.html'), html);
  const c = buildCorpus({ distDir: tmp, claimsFile });
  assert.equal(c.profile.from, 'home page and profile claims');
  assert.equal(c.profile.url, '/#top');
  assert.match(c.profile.text, /^Fixture Person · AI engineer\nFixture: builds small test systems/);
  assert.match(c.profile.text, /Availability: Open to Summer 2027 internships/);
  assert.match(c.profile.text, /Contact: fixture\.person@example\.com/);
  fs.rmSync(tmp, { recursive: true, force: true });
});

test('index holds BM25 statistics that match the chunks; heading aliases are index-only', () => {
  const { N, dl, avgdl, idf, postings } = corpus.index;
  assert.equal(N, corpus.chunks.length);
  assert.equal(dl.length, N);
  assert.ok(Math.abs(avgdl - dl.reduce((a, b) => a + b, 0) / N) < 0.01);
  assert.ok(idf.router > idf.fixture, 'rarer terms weigh more');
  for (const p of Object.values(postings)) assert.equal(p.length % 2, 0);
  const didnt = corpus.chunks.findIndex((c) => c.id === '/work/example-agent/#what-didnt-work~0');
  assert.ok(postings.mistake.includes(didnt), '"What didn’t work" is indexed under "mistake"');
  assert.ok(!all.includes('mistake'), 'aliases never appear in the text');
});

test('fallback: the home sections, experience/education/honors/interests first, then case-study rows', () => {
  const ids = corpus.fallback.map((i) => corpus.chunks[i].id);
  assert.deepEqual(ids, ['/#education~0', '/#work~0', '/#work~1', '/#top~0', '/#work-h~0']);
});

test('deny-list: a chunk that matches fails the build; without a list the build warns', () => {
  assert.ok(logs.some((s) => /no deny-list configured/.test(s)));
  const blocked = new Set([fnv1a(norm('invoice'))]);
  assert.throws(() => buildCorpus({ distDir: dist, claimsFile, blocked }), /matches the deny-list/);
  const other = new Set([fnv1a(norm('Acme Widgets'))]);
  assert.doesNotThrow(() => buildCorpus({ distDir: dist, claimsFile, blocked: other }));
});

test('extractPage reads titles and claim locations', () => {
  const p = extractPage(fs.readFileSync(path.join(dist, 'work/example-agent/index.html'), 'utf8'), '/work/example-agent/');
  assert.equal(p.title, 'Example Agent');
  assert.equal(p.claims.get('example.keyword-baseline'), 'tldr');
  assert.deepEqual(p.emails, ['fixture.person@example.com']);
});

test('the CLI writes the corpus only when it changes, and fails clearly when the site is not built', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ask-cli-'));
  const out = path.join(tmp, 'corpus.json');
  const run = (extra, list) =>
    spawnSync(process.execPath, [script, '--dist', dist, '--claims', claimsFile, '--out', out, ...extra], {
      encoding: 'utf8',
      env: { ...process.env, ASK_BLOCKED_HASHES: list },
    });
  const ok = run([], String(fnv1a(norm('Acme Widgets'))));
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(ok.stdout, /Ask corpus: 3 pages, \d+ chunks \(\d+ claims; left out: 1 needs-decision, 1 uncited\)/);
  assert.doesNotMatch(ok.stderr, /deny-list/);
  assert.equal(JSON.parse(fs.readFileSync(out, 'utf8')).index.N, corpus.index.N);
  const before = fs.statSync(out).mtimeMs;
  const again = run([], '');
  assert.equal(again.status, 0);
  assert.match(again.stderr, /no deny-list configured/);
  assert.equal(fs.statSync(out).mtimeMs, before, 'unchanged output is not rewritten');

  const hit = run([], String(fnv1a(norm('invoice'))));
  assert.equal(hit.status, 1);
  assert.match(hit.stderr, /matches the deny-list/);

  const bad = spawnSync(process.execPath, [script, '--dist', path.join(tmp, 'nope'), '--out', out], { encoding: 'utf8' });
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /No built site at .*nope.*Run "npm run build" first/);
  fs.rmSync(tmp, { recursive: true, force: true });
});
