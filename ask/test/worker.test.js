import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildCorpus } from '../../scripts/build-ask-corpus.mjs';
import { makeWorker, MESSAGES, DEFAULT_MODEL, classifyError, subject } from '../src/handler.js';
import { SYSTEM } from '../src/prompt.js';
import { fnv1a, norm } from '../src/guard.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const corpus = buildCorpus({ distDir: path.join(here, 'fixtures/dist'), claimsFile: path.join(here, 'fixtures/claims.json') });
// The deployed Worker requires Turnstile; most tests run it the way `wrangler dev` does, with
// ALLOW_NO_TURNSTILE=1 from ask/.dev.vars.
const strict = makeWorker(corpus);
const worker = { fetch: (r, env = {}, ctx) => strict.fetch(r, { ALLOW_NO_TURNSTILE: '1', ...env }, ctx) };
const ORIGIN = 'https://vinayakmokashi.github.io';
const enc = new TextEncoder();
const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

const sseStream = (text, onCancel) =>
  new ReadableStream({
    start(c) {
      c.enqueue(enc.encode(text));
      c.close();
    },
    cancel: onCancel,
  });
const classic = (...pieces) => pieces.map((p) => `data: ${JSON.stringify({ response: p })}\n\n`).join('') + 'data: [DONE]\n\n';

function mockAI(reply) {
  const calls = [];
  return {
    calls,
    async run(model, input) {
      calls.push({ model, input });
      return typeof reply === 'function' ? reply(calls.length, input) : sseStream(reply);
    },
  };
}
const limiter = (success = true) => {
  const keys = [];
  return { keys, async limit({ key }) { keys.push(key); return { success }; } };
};

function req(body, { origin = ORIGIN, method = 'POST', url = 'https://ask.example.workers.dev/ask', ip = '203.0.113.9' } = {}) {
  const headers = { 'Content-Type': 'application/json', 'CF-Connecting-IP': ip };
  if (origin) headers.Origin = origin;
  return new Request(url, { method, headers, body: method === 'POST' ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined });
}

async function events(res) {
  const text = await res.text();
  return text
    .split('\n\n')
    .filter(Boolean)
    .map((block) => {
      const ev = /^event: (.*)$/m.exec(block)[1];
      return { event: ev, data: JSON.parse(/^data: (.*)$/m.exec(block)[1]) };
    });
}
const answerOf = (evs) => evs.filter((e) => e.event === 'token').map((e) => e.data.t).join('');

test('GET /health reports the model; other routes are 404', async () => {
  let res = await worker.fetch(new Request('https://x.dev/health'), {});
  assert.deepEqual(await res.json(), { ok: true, model: DEFAULT_MODEL });
  res = await worker.fetch(new Request('https://x.dev/health'), { MODEL: '@cf/meta/llama-4-scout-17b-16e-instruct' });
  assert.equal((await res.json()).model, '@cf/meta/llama-4-scout-17b-16e-instruct');
  for (const [url, method] of [['https://x.dev/', 'GET'], ['https://x.dev/ask', 'GET'], ['https://x.dev/other', 'POST']]) {
    res = await worker.fetch(new Request(url, { method, body: method === 'POST' ? '{}' : undefined }), {});
    assert.equal(res.status, 404, `${method} ${url}`);
  }
});

test('CORS: preflight and requests only from the three allowed origins', async () => {
  for (const origin of ['https://vinayakmokashi.github.io', 'http://localhost:4321', 'http://127.0.0.1:4321']) {
    const res = await worker.fetch(req(null, { origin, method: 'OPTIONS' }), {});
    assert.equal(res.status, 204);
    assert.equal(res.headers.get('Access-Control-Allow-Origin'), origin);
    assert.match(res.headers.get('Access-Control-Allow-Methods'), /POST/);
    assert.equal(res.headers.get('Access-Control-Allow-Headers'), 'Content-Type');
  }
  let res = await worker.fetch(req(null, { origin: 'https://evil.example', method: 'OPTIONS' }), {});
  assert.equal(res.status, 403);
  const env = { AI: mockAI(classic('x')) };
  for (const origin of ['https://evil.example', null]) {
    res = await worker.fetch(req({ question: 'Hi?' }, { origin }), env);
    assert.equal(res.status, 403);
    assert.equal(res.headers.get('Access-Control-Allow-Origin'), null);
  }
  assert.equal(env.AI.calls.length, 0);
});

test('bad requests get a bad_request error event', async () => {
  const env = { AI: mockAI(classic('x')) };
  for (const body of ['not json', { question: '' }, { question: '   ' }, { question: 'x'.repeat(401) }, { question: 'ok?', history: 'nope' }, { nothing: 1 }]) {
    const res = await worker.fetch(req(body), env);
    assert.equal(res.status, 400, JSON.stringify(body));
    assert.equal(res.headers.get('Access-Control-Allow-Origin'), ORIGIN);
    const [ev] = await events(res);
    assert.deepEqual(ev, { event: 'error', data: { code: 'bad_request', message: MESSAGES.bad_request } });
  }
  assert.equal(env.AI.calls.length, 0);
});

test('rate limit: keyed by a hash of the IPv4 address or IPv6 /64, never the IP itself', async () => {
  const env = { AI: mockAI(classic('x')), ASK_LIMITER: limiter(false) };
  const res = await worker.fetch(req({ question: 'Is he available?' }), env);
  assert.equal(res.status, 429);
  assert.deepEqual((await events(res))[0].data, { code: 'rate', message: MESSAGES.rate });
  assert.match(env.ASK_LIMITER.keys[0], /^[0-9a-f]{24}$/);
  assert.ok(!env.ASK_LIMITER.keys[0].includes('203.0.113.9'));
  assert.equal(env.AI.calls.length, 0);

  for (const ip of ['2001:db8:1:2::1', '2001:db8:1:2:ffff:1:2:3', '2001:db8:1:3::1', '198.51.100.4']) await worker.fetch(req({ question: 'Hi?' }, { ip }), env);
  const [a, b, c, d] = env.ASK_LIMITER.keys.slice(1);
  assert.equal(a, b, 'two addresses in one /64 share a bucket');
  assert.notEqual(a, c, 'another /64 gets its own');
  assert.notEqual(c, d);
  assert.equal(subject('2001:DB8:1:2::abcd'), '2001:0db8:0001:0002::/64');
  assert.equal(subject('203.0.113.9'), '203.0.113.9');
  assert.equal(subject('::ffff:192.0.2.1'), '::ffff:192.0.2.1');
});

test('Turnstile is required unless ALLOW_NO_TURNSTILE is "1"; tokens must be for this site', async () => {
  let res = await strict.fetch(req({ question: 'Is he available?' }), { AI: mockAI(classic('Yes [1].')) });
  assert.equal(res.status, 403, 'no secret configured: fail closed');
  assert.equal((await events(res))[0].data.code, 'turnstile');
  res = await strict.fetch(req({ question: 'Is he available?' }), { AI: mockAI(classic('Yes [1].')), ALLOW_NO_TURNSTILE: '1' });
  assert.equal(res.status, 200, 'local development may skip it explicitly');

  const env = { AI: mockAI(classic('Yes [1].')), TURNSTILE_SECRET: 'secret-x' };
  res = await worker.fetch(req({ question: 'Is he available?' }), env);
  assert.equal(res.status, 403, 'with a secret, a token is required even when skipping is allowed');
  assert.equal((await events(res))[0].data.code, 'turnstile');

  globalThis.fetch = async () => new Response(JSON.stringify({ success: true, action: 'ask', hostname: 'evil.example' }));
  res = await strict.fetch(req({ question: 'Is he available?', turnstileToken: 'tok-0' }), env);
  assert.equal(res.status, 403, 'a token minted on another hostname is rejected');

  const posted = [];
  globalThis.fetch = async (url, init) => {
    posted.push({ url, body: JSON.parse(init.body) });
    return new Response(JSON.stringify({ success: true, action: 'ask', hostname: 'vinayakmokashi.github.io' }));
  };
  res = await worker.fetch(req({ question: 'Is he available?', turnstileToken: 'tok-1' }), env);
  assert.equal(res.status, 200);
  assert.equal(answerOf(await events(res)), 'Yes [1].');
  assert.equal(posted[0].url, 'https://challenges.cloudflare.com/turnstile/v0/siteverify');
  assert.deepEqual(posted[0].body, { secret: 'secret-x', response: 'tok-1', remoteip: '203.0.113.9' });

  globalThis.fetch = async () => new Response(JSON.stringify({ success: true, action: 'login' }));
  res = await worker.fetch(req({ question: 'Is he available?', turnstileToken: 'tok-2' }), env);
  assert.equal(res.status, 403, 'a token minted for another action is rejected');
  globalThis.fetch = async () => new Response(JSON.stringify({ success: false, 'error-codes': ['timeout-or-duplicate'] }));
  res = await worker.fetch(req({ question: 'Is he available?', turnstileToken: 'tok-3' }), env);
  assert.equal(res.status, 403);
});

test('streams sources, tokens and done; sends the documented model input', async () => {
  const env = { AI: mockAI(classic('Vinayak ', 'compares each sentence ', 'with its page [2].')), ASK_LIMITER: limiter() };
  const res = await worker.fetch(req({ question: 'What does the validator compare?' }), env);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('Content-Type'), /^text\/event-stream/);
  assert.equal(res.headers.get('Access-Control-Allow-Origin'), ORIGIN);
  assert.equal(res.headers.get('Vary'), 'Origin');
  const evs = await events(res);
  assert.equal(evs[0].event, 'sources');
  assert.deepEqual(evs[0].data[0], { n: 1, title: 'Home — Profile', url: '/#top' });
  assert.equal(evs[0].data[1].title, 'Example Agent — The validator');
  assert.equal(answerOf(evs), 'Vinayak compares each sentence with its page [2].');
  assert.deepEqual(evs.at(-1), { event: 'done', data: { declined: false, truncated: false, fixed: false } });

  const { model, input } = env.AI.calls[0];
  assert.equal(model, '@cf/openai/gpt-oss-120b');
  assert.equal(input.stream, true);
  assert.equal(input.max_tokens, 500);
  assert.equal(input.temperature, 0.2);
  assert.equal(input.reasoning_effort, 'low');
  assert.deepEqual(input.messages.map((m) => m.role), ['system', 'user']);
  assert.equal(input.messages[0].content, SYSTEM);
  const user = input.messages[1].content;
  assert.match(user, /^Sources \(excerpts from Vinayak's site\):\n\n\[1\] Home — Profile\n/);
  assert.match(user, /\[2\] Example Agent — The validator\nThe validator compares/);
  assert.match(user, /Visitor's question: What does the validator compare\?$/);
  assert.ok(user.length / 4 < 4000, 'prompt stays within the input budget');
});

test('OpenAI-style streams: reasoning is dropped and a length stop marks the answer truncated', async () => {
  const ev = (o) => `data: ${JSON.stringify(o)}\n\n`;
  const body =
    ev({ choices: [{ delta: { reasoning_content: 'thinking...' } }] }) +
    ev({ choices: [{ delta: { content: 'It routes questions [2]' } }] }) +
    ev({ choices: [{ delta: {}, finish_reason: 'length' }] }) +
    'data: [DONE]\n\n';
  const env = { AI: mockAI(body) };
  const evs = await events(await worker.fetch(req({ question: 'How does the router work?' }), env));
  assert.equal(answerOf(evs), 'It routes questions [2]');
  assert.deepEqual(evs.at(-1).data, { declined: false, truncated: true, fixed: false });
});

test('history: at most two turns, sent as context and marked as not a source', async () => {
  const env = { AI: mockAI(classic('Yes [1].')) };
  const history = [
    { q: 'first question, dropped', a: 'first answer' },
    { q: 'Tell me about the validator', a: 'It checks sentences [2].' },
    { q: 'And the router?', a: 'x'.repeat(900) },
  ];
  await events(await worker.fetch(req({ question: 'What was its accuracy?', history }), env));
  const user = env.AI.calls[0].input.messages[1].content;
  assert.match(user, /Earlier in this conversation \(context for follow-up questions only; not a source\):\nVisitor: Tell me about the validator\nAnswer: It checks sentences\.\nVisitor: And the router\?\nAnswer: x+\n\nVisitor's question/);
  assert.ok(!user.includes('first question, dropped'));
  assert.ok(!user.includes('x'.repeat(601)), 'answers are clipped to 600 characters');
});

test('deny-list: names become "that company" in the question, history and answer; same path as any company', async () => {
  const shy = String.fromCharCode(0xad); // a soft hyphen hidden inside a word
  const env = {
    BLOCKED_HASHES: `${fnv1a(norm('Acme Widgets'))},12345`,
    AI: mockAI(classic('This site doesn', "'t name it; perhaps Acme Wid", 'gets? Email Vinayak [1].')),
  };
  const history = [{ q: 'Did he work with Acme Widgets?', a: 'This site does not say.' }];
  const evs = await events(await worker.fetch(req({ question: `Was the retailer Ac${shy}me Widgets?`, history }), env));
  assert.equal(env.AI.calls.length, 1, 'the model is called, as for any other company');
  const user = env.AI.calls[0].input.messages[1].content;
  assert.match(user, /Visitor's question: Was the retailer that company\?$/);
  assert.match(user, /Visitor: Did he work with that company\?/);
  assert.doesNotMatch(user, /Acme/);
  assert.ok(evs[0].data.length > 1, 'sources are sent as usual');
  assert.equal(answerOf(evs), "This site doesn't name it; perhaps that company? Email Vinayak [1].");
  assert.equal(evs.at(-1).data.fixed, false);

  const other = { AI: mockAI(classic('This site doesn', "'t name it [1].")) };
  const evs2 = await events(await worker.fetch(req({ question: 'Was the retailer Initech?' }), other));
  assert.equal(other.AI.calls.length, 1);
  assert.equal(evs2.at(-1).data.fixed, evs.at(-1).data.fixed, 'no difference by company');
});

test('an answer without citations, or one that says the site does not say, is marked declined', async () => {
  const env = { AI: mockAI(classic("This site doesn't say. ", 'You can email Vinayak at vinayakmokashi305@gmail.com.')) };
  let evs = await events(await worker.fetch(req({ question: 'What is his favourite film?' }), env));
  assert.equal(evs.at(-1).data.declined, true);
  env.AI = mockAI(classic("This site doesn't say [1]."));
  evs = await events(await worker.fetch(req({ question: 'What is his favourite film?' }), env));
  assert.equal(evs.at(-1).data.declined, true);
  env.AI = mockAI(classic('He scored 0.90 [9].'));
  evs = await events(await worker.fetch(req({ question: 'Router accuracy?' }), env));
  assert.equal(evs.at(-1).data.declined, true, 'a citation outside the source list does not count');
  env.AI = mockAI(classic('He scored 0.90 [2, 3].'));
  evs = await events(await worker.fetch(req({ question: 'Router accuracy?' }), env));
  assert.equal(evs.at(-1).data.declined, false, 'a list of citations counts');
});

test('pay questions get a fixed reply without calling the model', async () => {
  const env = { AI: mockAI(classic('should not run')) };
  const evs = await events(await worker.fetch(req({ question: 'What salary does he expect?' }), env));
  assert.equal(env.AI.calls.length, 0);
  assert.deepEqual(evs[0], { event: 'sources', data: [] });
  assert.match(answerOf(evs), /vinayakmokashi305@gmail\.com/);
  assert.deepEqual(evs.at(-1).data, { declined: true, truncated: false, fixed: true });
});

test('Workers AI errors: the daily allocation maps to limit, anything else to upstream', async () => {
  const thrower = (msg) => ({ calls: [], async run() { throw new Error(msg); } });
  const cases = [
    ['3036: You have used up your daily free allocation of 10,000 neurons. Please upgrade to Cloudflare\'s Workers Paid plan if you would like to continue usage.', 'limit'],
    ['AiError: 4006: you have used up your daily free allocation of 10,000 neurons', 'limit'],
    ['3040: Capacity temporarily exceeded, please try again.', 'upstream'],
    ['network connection lost', 'upstream'],
  ];
  for (const [msg, code] of cases) {
    const evs = await events(await worker.fetch(req({ question: 'Is he available?' }), { AI: thrower(msg) }));
    assert.deepEqual(evs.at(-1), { event: 'error', data: { code, message: MESSAGES[code] } }, msg);
  }
  assert.equal(MESSAGES.limit, "Ask has used today's free allowance. It resets at 05:30 IST (00:00 UTC). You can email Vinayak at vinayakmokashi305@gmail.com.");
  assert.equal(classifyError({ message: 'x', upstream: { code: 3036 } }), 'limit');
});

test('if the model rejects an optional field, the Worker retries once without it', async () => {
  const env = {
    AI: mockAI((n, input) => {
      if (n === 1) {
        assert.equal(input.reasoning_effort, 'low');
        throw new Error('5006: Error: unknown property reasoning_effort');
      }
      assert.equal(input.reasoning_effort, undefined);
      return sseStream(classic('Fine [1].'));
    }),
  };
  const evs = await events(await worker.fetch(req({ question: 'Is he available?' }), env));
  assert.equal(answerOf(evs), 'Fine [1].');
  assert.equal(env.AI.calls.length, 2);

  const limited = { AI: mockAI(() => { throw new Error('3036: daily free allocation of 10,000 neurons'); }) };
  await events(await worker.fetch(req({ question: 'Is he available?' }), limited));
  assert.equal(limited.AI.calls.length, 1, 'no retry when the allowance is used up');
});

test('model-specific options: none for Llama 4, thinking off for Gemma 4, effort configurable for gpt-oss', async () => {
  const run = async (env) => {
    env.AI = mockAI(classic('ok [1].'));
    await events(await worker.fetch(req({ question: 'Is he available?' }), env));
    return env.AI.calls[0];
  };
  let c = await run({ MODEL: '@cf/meta/llama-4-scout-17b-16e-instruct' });
  assert.equal(c.model, '@cf/meta/llama-4-scout-17b-16e-instruct');
  assert.equal(c.input.reasoning_effort, undefined);
  assert.equal(c.input.chat_template_kwargs, undefined);
  c = await run({ MODEL: '@cf/google/gemma-4-26b-a4b-it' });
  assert.deepEqual(c.input.chat_template_kwargs, { enable_thinking: false });
  c = await run({ REASONING_EFFORT: '' });
  assert.equal(c.input.reasoning_effort, undefined, 'empty REASONING_EFFORT turns it off');
  c = await run({ REASONING_EFFORT: 'medium', MAX_TOKENS: '700' });
  assert.equal(c.input.reasoning_effort, 'medium');
  assert.equal(c.input.max_tokens, 700);
  c = await run({ MODEL: 'not a model id', MAX_TOKENS: '99999' });
  assert.equal(c.model, DEFAULT_MODEL);
  assert.equal(c.input.max_tokens, 500);
});

test('an empty answer is reported, and a non-streamed result still arrives', async () => {
  let evs = await events(await worker.fetch(req({ question: 'Is he available?' }), { AI: mockAI(classic('', '')) }));
  assert.deepEqual(evs.at(-1), { event: 'error', data: { code: 'upstream', message: MESSAGES.empty } });
  evs = await events(await worker.fetch(req({ question: 'Is he available?' }), { AI: mockAI(() => ({ response: 'Whole answer [1].' })) }));
  assert.equal(answerOf(evs), 'Whole answer [1].');
  assert.equal(evs.at(-1).event, 'done');
});

test('when the visitor stops, the Worker stops reading the model', async () => {
  let cancelled = false;
  let pulls = 0;
  const env = {
    AI: mockAI(
      () =>
        new ReadableStream({
          async pull(c) {
            pulls++;
            await new Promise((r) => setTimeout(r, 5));
            c.enqueue(enc.encode(`data: {"response":"word${pulls} "}\n\n`));
          },
          cancel() {
            cancelled = true;
          },
        })
    ),
  };
  const waits = [];
  const res = await worker.fetch(req({ question: 'Is he available?' }), env, { waitUntil: (p) => waits.push(p) });
  const reader = res.body.getReader();
  await reader.read();
  await reader.read();
  await reader.cancel();
  await Promise.all(waits);
  assert.equal(cancelled, true);
  assert.ok(pulls < 50);
});
