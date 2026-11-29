// Tokenizer shared by the corpus builder (scripts/build-ask-corpus.mjs) and the Worker.
// Both sides must produce the same terms, so keep this file free of runtime-specific code.

const STOP = new Set(
  ('a an and are as at be been but by can could did do does done for from had has have he her him his how i if in into is it its ' +
    'me my no not of on or our she should so than that the their them then there these they this those to us was we were what ' +
    'when where which who whom why will with would you your about any some tell show give explain describe also just more most ' +
    'much many very there here vinayak mokashi site website page portfolio please know like get got one')
    .split(' ')
);

// Light suffix stripping. Crude on purpose: it only has to map the same word the same way at
// build time and at query time.
export function stem(w) {
  if (w.length > 4 && w.endsWith('ies')) return w.slice(0, -3) + 'y';
  if (w.length > 4 && w.endsWith('sses')) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith('s') && !/(ss|us|is)$/.test(w)) w = w.slice(0, -1);
  if (w.length > 5 && w.endsWith('ing')) return w.slice(0, -3);
  if (w.length > 4 && w.endsWith('ed')) return w.slice(0, -2);
  if (w.length > 6 && w.endsWith('ation')) return w.slice(0, -3); // evaluation, evaluated -> evaluat
  if (w.length > 5 && w.endsWith('ate')) return w.slice(0, -1); // graduate, graduating -> graduat
  if (w.length > 5 && w.endsWith('acy')) return w.slice(0, -2) + 't'; // accuracy, accurate -> accurat
  return w;
}

export function tokenize(text) {
  const out = [];
  const norm = String(text || '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
  for (const m of norm.matchAll(/[a-z0-9]+/g)) {
    const w = m[0];
    if (w.length < 2 || STOP.has(w)) continue;
    out.push(stem(w));
  }
  return out;
}

// Rough token estimate for budgeting (about 4 characters per token for English prose).
export const estTokens = (s) => Math.ceil(String(s || '').length / 4);
