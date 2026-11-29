// POST /ask: checks the request, retrieves sources from the corpus, and streams the model's
// answer back as server-sent events:
//   sources  [{n, title, url}]          the numbered excerpts the model was given
//   token    {t}                        a piece of the answer
//   done     {declined, truncated, fixed}
//   error    {code, message}            code: rate | limit | turnstile | bad_request | upstream
// GET /health returns {ok, model}. Nothing is logged: no IPs, no questions.
// Turnstile is required unless ALLOW_NO_TURNSTILE is "1" (local development and tests only).
import { createCiteNormalizer } from './cites.js';
import { retrieve } from './retrieve.js';
import { buildMessages, EMAIL } from './prompt.js';
import { readModelStream, textFromResult } from './stream.js';
import { createRedactor, fixedReply, parseBlocked, redact } from './guard.js';

export const DEFAULT_MODEL = '@cf/openai/gpt-oss-120b';
const DEFAULT_ORIGINS = 'https://vinayakmokashi.github.io,http://localhost:4321,http://127.0.0.1:4321';
const MAX_QUESTION = 400;
const MAX_TURN = 600;

export const MESSAGES = {
  rate: 'Too many questions in a short time. Please wait a minute and try again.',
  limit: `Ask has used today's free allowance. It resets at 05:30 IST (00:00 UTC). You can email Vinayak at ${EMAIL}.`,
  turnstile: "The automatic bot check didn't pass. Reload the page and try again.",
  bad_request: `Ask couldn't read that question. Questions can be up to ${MAX_QUESTION} characters.`,
  upstream: `Ask couldn't get an answer just now. Try again in a minute, or email Vinayak at ${EMAIL}.`,
  empty: `Ask couldn't finish an answer. Try a shorter or more specific question, or email Vinayak at ${EMAIL}.`,
};

const enc = new TextEncoder();
const sse = (event, data) => enc.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

const modelOf = (env) => (/^@cf\/[\w.\/-]+$/.test(env.MODEL || '') ? env.MODEL : DEFAULT_MODEL);

const origins = (env) => String(env.ALLOWED_ORIGINS || DEFAULT_ORIGINS).split(',').map((s) => s.trim());
const hostsOf = (env) =>
  origins(env).map((o) => {
    try {
      return new URL(o).hostname;
    } catch {
      return '';
    }
  });

function corsFor(request, env) {
  const origin = request.headers.get('Origin');
  return origin && origins(env).includes(origin) ? { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' } : null;
}

function json(body, status, cors) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...(cors || {}) },
  });
}

const SSE_HEADERS = { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };

function errorResponse(code, status, cors, message) {
  return new Response(sse('error', { code, message: message || MESSAGES[code] }), { status, headers: { ...SSE_HEADERS, ...cors } });
}

export function makeWorker(corpus) {
  return {
    async fetch(request, env, ctx) {
      const { pathname } = new URL(request.url);
      const cors = corsFor(request, env);
      if (pathname === '/health' && request.method === 'GET') return json({ ok: true, model: modelOf(env) }, 200, cors);
      if (pathname !== '/ask') return json({ error: 'not_found' }, 404, cors);
      if (request.method === 'OPTIONS') {
        if (!cors) return new Response(null, { status: 403 });
        return new Response(null, {
          status: 204,
          headers: { ...cors, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400' },
        });
      }
      if (request.method !== 'POST') return json({ error: 'not_found' }, 404, cors);
      if (!cors) return json({ error: 'origin_not_allowed' }, 403, null);
      return ask(request, env, ctx, corpus, cors);
    },
  };
}

// Invisible characters (soft hyphens, zero-width spaces) have no use in a question.
const visible = (s) => s.replace(/\p{Cf}/gu, '');

// Listed names become "that company" before retrieval and the model, so a question naming any
// unnamed company takes the same path and gets the same kind of answer.
async function readBody(request, blocked) {
  const raw = await request.text();
  if (raw.length > 8192) return null;
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!body || typeof body !== 'object') return null;
  const question = typeof body.question === 'string' ? visible(body.question).trim() : '';
  if (!question || question.length > MAX_QUESTION) return null;
  if (body.history != null && !Array.isArray(body.history)) return null;
  const history = (body.history || [])
    .slice(-2)
    .map((h) => ({
      q: redact(visible(String((h && h.q) || '').slice(0, MAX_QUESTION)), blocked),
      a: redact(visible(String((h && h.a) || '').slice(0, MAX_TURN)), blocked),
    }))
    .filter((h) => h.q || h.a);
  const token = typeof body.turnstileToken === 'string' ? body.turnstileToken.slice(0, 2048) : '';
  return { question: redact(question, blocked), history, token };
}

// Rate-limit subject: the IPv4 address, or the /64 of an IPv6 address (one network, one bucket).
export function subject(ip) {
  if (!ip.includes(':') || ip.includes('.')) return ip;
  const [h, t = ''] = ip.split('::');
  const a = h ? h.split(':') : [];
  const b = t ? t.split(':') : [];
  const full = [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill('0'), ...b];
  return `${full.slice(0, 4).map((g) => g.padStart(4, '0').toLowerCase()).join(':')}::/64`;
}

export async function rateKey(request) {
  const ip = subject(request.headers.get('CF-Connecting-IP') || 'unknown');
  const digest = await crypto.subtle.digest('SHA-256', enc.encode(`ask:${ip}`));
  return Array.from(new Uint8Array(digest).slice(0, 12), (b) => b.toString(16).padStart(2, '0')).join('');
}

async function verifyTurnstile(secret, token, ip, hosts) {
  if (!token) return false;
  try {
    const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret, response: token, remoteip: ip || undefined }),
    });
    const out = await r.json();
    return out.success === true && (!out.action || out.action === 'ask') && hosts.includes(out.hostname);
  } catch {
    return false;
  }
}

export function classifyError(e) {
  const s = `${(e && e.message) || e} ${JSON.stringify((e && e.upstream) || '')}`;
  return /\b(3036|4006)\b|daily free allocation|neurons/i.test(s) ? 'limit' : 'upstream';
}

// Model-specific options. gpt-oss reasons before answering, and its reasoning counts as output
// tokens, so effort is kept low. Gemma 4 thinks by default; it is turned off.
function modelInput(model, env, messages) {
  const n = parseInt(env.MAX_TOKENS, 10);
  const base = { messages, stream: true, max_tokens: n >= 64 && n <= 2048 ? n : 500, temperature: 0.2 };
  const extra = {};
  const effort = env.REASONING_EFFORT == null ? 'low' : String(env.REASONING_EFFORT);
  if (/gpt-oss/.test(model) && /^(low|medium|high)$/.test(effort)) extra.reasoning_effort = effort;
  if (/gemma-4/.test(model)) extra.chat_template_kwargs = { enable_thinking: false };
  return { base, extra };
}

async function runModel(env, model, messages) {
  if (!env.AI || typeof env.AI.run !== 'function') throw new Error('AI binding missing');
  const { base, extra } = modelInput(model, env, messages);
  if (!Object.keys(extra).length) return env.AI.run(model, base);
  try {
    return await env.AI.run(model, { ...base, ...extra });
  } catch (e) {
    // If the model rejects an optional field, ask once more without it.
    if (classifyError(e) === 'limit' || /\b3040\b|capacity/i.test(String(e && e.message))) throw e;
    return env.AI.run(model, base);
  }
}

async function ask(request, env, ctx, corpus, cors) {
  const blocked = parseBlocked(env.BLOCKED_HASHES);
  const input = await readBody(request, blocked);
  if (!input) return errorResponse('bad_request', 400, cors);
  const ip = request.headers.get('CF-Connecting-IP') || '';

  if (env.ASK_LIMITER) {
    const { success } = await env.ASK_LIMITER.limit({ key: await rateKey(request) });
    if (!success) return errorResponse('rate', 429, cors);
  }
  if (env.TURNSTILE_SECRET) {
    if (!(await verifyTurnstile(env.TURNSTILE_SECRET, input.token, ip, hostsOf(env)))) return errorResponse('turnstile', 403, cors);
  } else if (env.ALLOW_NO_TURNSTILE !== '1') {
    return errorResponse('turnstile', 403, cors); // fail closed: no secret configured
  }

  const { readable, writable } = new TransformStream();
  const writer = writable.getWriter();
  let gone = false;
  const send = (event, data) => {
    if (!gone) writer.write(sse(event, data)).catch(() => (gone = true));
  };

  const fixed = fixedReply(input.question);
  const { chunks } = fixed ? { chunks: [] } : retrieve(corpus, input.question, input.history);
  const sources = chunks.map((c, i) => ({ n: i + 1, title: c.title, url: c.url }));

  const work = (async () => {
    send('sources', sources);
    if (fixed) {
      send('token', { t: fixed });
      send('done', { declined: true, truncated: false, fixed: true });
      return;
    }
    let answer = '';
    const out = createRedactor((t) => {
      answer += t;
      send('token', { t });
    }, blocked);
    const cites = createCiteNormalizer((t) => out.push(t));
    try {
      const model = modelOf(env);
      const result = await runModel(env, model, buildMessages(chunks, input.question, input.history));
      let finish = null;
      if (result && typeof result.getReader === 'function') {
        ({ finish } = await readModelStream(result, (t) => {
          if (gone) throw new Error('client closed');
          cites.push(t);
        }));
      } else {
        cites.push(textFromResult(result));
      }
      cites.end();
      out.end();
      if (gone) return;
      if (!answer.trim()) {
        send('error', { code: 'upstream', message: MESSAGES.empty });
        return;
      }
      const cited = Array.from(answer.matchAll(/\[(\d{1,2}(?:\s*,\s*\d{1,2})*)\]/g), (m) => m[1].split(',').map(Number))
        .flat()
        .filter((n) => n >= 1 && n <= sources.length);
      const declined = !cited.length || /^this site doesn['’]t say/i.test(answer.trim());
      send('done', { declined, truncated: finish === 'length', fixed: false });
    } catch (e) {
      if (gone) return;
      cites.end();
      out.end();
      const code = classifyError(e);
      send('error', { code, message: MESSAGES[code] });
    }
  })().finally(() => writer.close().catch(() => {}));

  if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(work);
  return new Response(readable, { status: 200, headers: { ...SSE_HEADERS, ...cors } });
}
