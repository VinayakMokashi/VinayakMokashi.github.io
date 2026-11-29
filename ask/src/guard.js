// Cheap checks that run before and after the model, at no cost in neurons.
import { EMAIL } from './prompt.js';

// Optional deny-list, read at runtime from the BLOCKED_HASHES secret: comma-separated FNV-1a
// hashes of normalised names (scripts/hash-names.mjs prints them). Matches in questions, history
// and answers are replaced with "that company". The list is never stored in this repo.
export const parseBlocked = (s) =>
  new Set(
    String(s || '')
      .split(',')
      .map((x) => Number(x.trim()))
      .filter((n) => Number.isInteger(n) && n > 0)
  );
const NONE = new Set();
const MAXN = 4; // a name can span up to four words

export function fnv1a(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
  return h >>> 0;
}

export const norm = (s) => String(s).normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '').toLowerCase();

// Words with their positions. A run of single letters ("A c m e", "A.C.M.E") counts as one word.
function words(text) {
  const out = [];
  for (const m of text.matchAll(/[\p{L}\p{N}]+/gu)) {
    const w = { s: m.index, e: m.index + m[0].length, w: norm(m[0]) };
    const prev = out[out.length - 1];
    if (prev && prev.single && w.w.length === 1 && /^[\s.]{0,2}$/.test(text.slice(prev.e, w.s))) {
      prev.e = w.e;
      prev.w += w.w;
    } else out.push(Object.assign(w, { single: w.w.length === 1 }));
  }
  return out;
}

// Replaces any listed name (one to four adjacent words) with `repl`.
export function redact(text, blocked = NONE, repl = 'that company') {
  if (!blocked.size || !text) return text;
  const ws = words(text);
  let out = '';
  let at = 0;
  for (let i = 0; i < ws.length; i++) {
    let end = -1;
    for (let n = Math.min(MAXN, ws.length - i); n >= 1 && end < 0; n--) {
      let joined = '';
      for (let k = i; k < i + n; k++) joined += ws[k].w;
      if (blocked.has(fnv1a(joined))) end = i + n - 1;
    }
    if (end < 0) continue;
    out += text.slice(at, ws[i].s) + repl;
    at = ws[end].e;
    i = end;
  }
  return at ? out + text.slice(at) : text;
}

export const mentionsBlocked = (text, blocked = NONE) => redact(text, blocked) !== text;

// Streams text through redact(). The last few words stay buffered until more text arrives,
// because a name may be split across model tokens. Without a list, text passes straight through.
export function createRedactor(emit, blocked = NONE, repl = 'that company') {
  let pending = '';
  return {
    push(t) {
      if (!blocked.size) return t && emit(t);
      pending = redact(pending + t, blocked, repl);
      const ws = words(pending);
      const cut = ws.length >= MAXN ? ws[ws.length - MAXN].s : 0;
      if (cut > 0) {
        emit(pending.slice(0, cut));
        pending = pending.slice(cut);
      }
    },
    end() {
      const rest = redact(pending, blocked, repl);
      pending = '';
      if (rest) emit(rest);
    },
  };
}

const PAY =
  /\b(salary|salaries|compensation|stipend|wages?|ctc|hourly rate|pay (range|rate|expectations?)|expected (pay|ctc)|how much (does|did|would|will|should) he (make|earn|charge|want|expect|ask))\b/i;

// Pay questions get a fixed reply, without calling the model.
export function fixedReply(question) {
  return PAY.test(question) ? `Pay is best discussed with Vinayak directly. You can email him at ${EMAIL}.` : null;
}
