// Request-time retrieval. The BM25 index is precomputed by scripts/build-ask-corpus.mjs, so
// this only scores the query's terms (the Free plan allows 10 ms of CPU per request).
import { tokenize } from './text.js';

export const MAX_CHUNKS = 6;
export const TOKEN_BUDGET = 2400;

// Visitors' words that the site never uses, mapped to words it does (at a lower weight).
// The patterns match stemmed terms (immigration -> immigrat, teammates -> teammat).
const EXPAND = [
  [/^(visa|sponsor|sponsorship|h1b|citizen|immigrat|authorizat|permit)$/, 'cpt opt stem relocation'],
  [/^(teammat|team|collaborator|partner|member)$/, 'team group project'],
  [/^(skill|technology|tech|framework|language)$/, 'stack python'],
];

// Query terms with weights: the question counts fully, earlier questions a little, so a
// follow-up such as "and its baseline?" still finds the project being discussed.
export function queryTerms(question, history = []) {
  const w = new Map();
  const set = (t, weight) => w.set(t, Math.max(w.get(t) || 0, weight));
  const add = (text, weight) => {
    for (const t of tokenize(text)) {
      set(t, weight);
      for (const [re, more] of EXPAND) if (re.test(t)) for (const e of tokenize(more)) set(e, weight * 0.6);
    }
  };
  history.forEach((h) => add(h && h.q, 0.3));
  add(question, 1);
  return w;
}

export function score(index, terms) {
  const { N, avgdl, k1, b, dl, idf, postings } = index;
  const scores = new Float64Array(N);
  for (const [term, weight] of terms) {
    const p = postings[term];
    if (!p) continue;
    const w = idf[term] * weight;
    for (let i = 0; i < p.length; i += 2) {
      const d = p[i];
      const tf = p[i + 1];
      scores[d] += (w * tf * (k1 + 1)) / (tf + k1 * (1 - b + (b * dl[d]) / avgdl));
    }
  }
  return scores;
}

// Picks the profile plus the best chunks that fit the budget. If fewer than two chunks match,
// the corpus's fallback chunks (the home page overview) fill in, so vague questions still work.
export function retrieve(corpus, question, history = [], opts = {}) {
  const max = opts.maxChunks || MAX_CHUNKS;
  let budget = opts.budget || TOKEN_BUDGET;
  const scores = score(corpus.index, queryTerms(question, history));
  const ranked = [];
  for (let d = 0; d < scores.length; d++) if (scores[d] > 0) ranked.push(d);
  ranked.sort((x, y) => scores[y] - scores[x] || x - y);

  const picked = [];
  const take = (d) => {
    const c = corpus.chunks[d];
    if (!c || picked.includes(d) || c.tok > budget || picked.length >= max) return;
    picked.push(d);
    budget -= c.tok;
  };
  ranked.forEach(take);
  const matched = picked.length;
  if (matched < 2) (corpus.fallback || []).forEach(take);
  return { chunks: [corpus.profile, ...picked.map((d) => corpus.chunks[d])], matched };
}
