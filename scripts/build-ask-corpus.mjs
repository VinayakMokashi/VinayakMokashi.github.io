#!/usr/bin/env node
// Builds ask/src/corpus.json for the Ask Worker from the built site and the claims registry.
//
//   npm run build && node scripts/build-ask-corpus.mjs
//   node scripts/build-ask-corpus.mjs --dist <dir> --claims <file> --out <file>
//
// Pages: the text of each page's <main>, split at h2/h3 headings into sections and chunked to
// about 350 tokens. A chunk links to its heading's id (or the nearest enclosing id). Pages that
// cite a pending-rerun claim get a note on every chunk.
// Skipped: [data-ask-skip], [hidden], [aria-hidden="true"], citation markers (a.cite) and
// script, style, template, noscript, svg and dialog elements.
// Claims: one chunk per claim, linked to the section of the page that cites it (data-claim).
// Claims that no page cites are left out, except profile claims.
// Profile: the text of [data-ask-profile] elements on any page; without them, a short profile
// composed from the home page's title, description and contact links plus the profile claims.
// The BM25 index is computed here so the Worker only scores query terms.
// Optional deny-list: ASK_BLOCKED_HASHES, else BLOCKED_HASHES in ask/.dev.vars (never committed).
// The build fails if a chunk matches it, and warns when no list is configured.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tokenize, estTokens } from '../ask/src/text.js';
import { mentionsBlocked, parseBlocked } from '../ask/src/guard.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MAX_CHARS = 1400; // about 350 tokens
const SITE_SUFFIX = / · Vinayak Mokashi$/;

const ENTITIES = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…',
  lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', middot: '·', bull: '•', times: '×', minus: '−',
  plusmn: '±', le: '≤', ge: '≥', ne: '≠', asymp: '≈', deg: '°', rarr: '→', larr: '←', nearr: '↗',
  copy: '©', reg: '®', trade: '™', eacute: 'é', egrave: 'è', uuml: 'ü', ouml: 'ö', auml: 'ä', thinsp: ' ',
};
export function decode(s) {
  return s.replace(/&(#\d+|#x[0-9a-f]+|[a-z][a-z0-9]*);/gi, (m, e) => {
    if (e[0] === '#') {
      const cp = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(cp) && cp > 0 && cp < 0x110000 ? String.fromCodePoint(cp) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

const VOID = new Set('area base br col embed hr img input link meta source track wbr'.split(' '));
const RAW = new Set(['script', 'style', 'textarea', 'title']);
const SKIP_TAGS = new Set(['script', 'style', 'template', 'noscript', 'svg', 'dialog', 'head']);
const BLOCK = new Set(
  'address article aside blockquote body br dd details div dl dt figcaption figure footer form h1 h2 h3 h4 h5 h6 header hr li main nav ol p pre section summary table tbody thead tfoot tr ul'.split(' ')
);
// Inline elements whose edges separate words in the rendered page (e.g. <span>1 ms</span><span>Next</span>).
const SPACED = new Set('button kbd label output small span sub sup time'.split(' '));

function attrsOf(s) {
  const out = {};
  for (const m of s.matchAll(/([^\s"'>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g)) {
    out[m[1].toLowerCase()] = decode(m[2] ?? m[3] ?? m[4] ?? '');
  }
  return out;
}

const clean = (s) =>
  s
    .replace(/[ \t\f\v\xa0]+/g, ' ')
    .split('\n')
    .map((l) => l.trim().replace(/^\|\s*/, ''))
    .filter((l) => l && l !== '-')
    .join('\n')
    .replace(/\s?\[\d{1,3}\]/g, '')
    .replace(/ +([.,;:!?)\]])/g, '$1')
    .replace(/([([]) +/g, '$1');

// Walks one page's HTML. Returns its title, sections inside <main>, claim locations, profile
// text and mailto addresses.
export function extractPage(html, urlPath) {
  const titleTag = decode((/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html) || [])[1] || '').trim();
  const description = decode((/<meta\s+name="description"\s+content="([^"]*)"/i.exec(html) || [])[1] || '').trim();
  const bodyStart = html.search(/<body[\s>]/i);
  const src = bodyStart >= 0 ? html.slice(bodyStart) : html;

  const stack = [];
  const sections = [];
  let cur = null;
  let inMain = 0;
  let skip = 0;
  let h1 = null;
  let heading = null; // {tag, text} while inside an h2/h3 inside main
  const claims = new Map();
  const profile = [];
  let prof = null; // {depth, text, id}
  const emails = new Set();

  const ancestorId = () => {
    for (let i = stack.length - 1; i >= 0; i--) if (stack[i].id) return stack[i].id;
    return '';
  };
  // Profile text goes only to the profile, which is sent with every question anyway.
  const emit = (t) => {
    if (skip) return;
    const inH1 = h1 && h1.open;
    if (inH1) h1.text += t;
    if (prof) prof.text += t;
    else if (heading) heading.text += t;
    else if (!inH1 && inMain && cur) cur.text += t;
  };

  const re = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][a-zA-Z0-9-]*)((?:\s+[^\s"'>/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*)\s*(\/?)>/g;
  let last = 0;
  let m;
  while ((m = re.exec(src))) {
    if (m.index > last) emit(decode(src.slice(last, m.index)).replace(/\s+/g, ' '));
    last = re.lastIndex;
    if (m[0].startsWith('<!--')) continue;
    const closing = m[1] === '/';
    const tag = m[2].toLowerCase();
    if (!closing) {
      const a = attrsOf(m[3] || '');
      if (tag === 'a' && a.href && a.href.startsWith('mailto:')) emails.add(a.href.slice(7).split('?')[0]);
      if (inMain && a['data-claim'] && !claims.has(a['data-claim'])) claims.set(a['data-claim'], cur ? cur.anchor : '');
      const skipThis =
        SKIP_TAGS.has(tag) || 'data-ask-skip' in a || 'hidden' in a || a['aria-hidden'] === 'true' || (tag === 'a' && /(^|\s)cite(\s|$)/.test(a.class || ''));
      if (RAW.has(tag) && !m[4]) {
        // Skip raw-text content up to the matching close tag.
        const end = src.toLowerCase().indexOf(`</${tag}`, last);
        const close = end < 0 ? src.length : src.indexOf('>', end) + 1 || src.length;
        if (!skipThis && !skip && tag === 'textarea') emit(' ');
        re.lastIndex = last = close;
        continue;
      }
      if (VOID.has(tag) || m[4]) {
        if (tag === 'br' || tag === 'hr') emit('\n');
        continue;
      }
      const entry = { tag, id: a.id || '', skip: skipThis, main: tag === 'main', profile: 'data-ask-profile' in a };
      stack.push(entry);
      if (entry.main) {
        inMain++;
        if (!cur) sections.push((cur = { anchor: '', title: '', text: '' }));
      } else if (inMain && a.id && sections.length === 1 && !cur.anchor && !cur.text.trim() && !/^h[1-6]$/.test(tag)) {
        cur.anchor = a.id; // text before the first heading links to the first id in <main> (the home hero: #top)
      }
      if (skipThis) skip++;
      if (entry.profile && !prof && !skip) prof = { depth: stack.length, text: '', id: a.id || ancestorId() };
      if (!skip && !prof && inMain && (tag === 'h2' || tag === 'h3')) {
        heading = { tag, text: '', anchor: a.id || ancestorId() };
      } else if (!skip && inMain && tag === 'h1' && !h1) {
        h1 = { open: true, text: '' };
      }
      if (BLOCK.has(tag)) emit('\n');
      else if (SPACED.has(tag)) emit(' ');
      if (tag === 'li') emit('- ');
      if (tag === 'td' || tag === 'th') emit(' | ');
    } else {
      let i = stack.length - 1;
      while (i >= 0 && stack[i].tag !== tag) i--;
      if (i < 0) continue; // stray close tag
      while (stack.length > i) {
        const e = stack.pop();
        if (BLOCK.has(e.tag)) emit('\n');
        else if (SPACED.has(e.tag)) emit(' ');
        if (heading && e.tag === heading.tag) {
          sections.push((cur = { anchor: heading.anchor, title: heading.text.replace(/\s+/g, ' ').trim(), text: '' }));
          heading = null;
        }
        if (h1 && h1.open && e.tag === 'h1') h1.open = false;
        if (prof && stack.length + 1 === prof.depth) {
          profile.push({ text: clean(prof.text), id: prof.id });
          prof = null;
        }
        if (e.skip) skip--;
        if (e.main) inMain--;
      }
    }
  }

  const pageTitle = urlPath === '/' ? 'Home' : (h1 && h1.text.replace(/\s+/g, ' ').trim()) || titleTag.replace(SITE_SUFFIX, '') || urlPath;
  return {
    url: urlPath,
    title: pageTitle,
    titleTag,
    description,
    hasMain: sections.length > 0,
    sections: sections.map((s) => ({ ...s, text: clean(s.text) })).filter((s) => s.text),
    claims,
    profile,
    emails: [...emails],
  };
}

// Packs text into pieces of at most `max` characters, splitting at lines, then sentences,
// then words. Pieces of one long line are rejoined with spaces, separate lines with newlines.
export function chunkText(text, max = MAX_CHARS) {
  const parts = []; // [text, startsLine]
  for (const line of text.split('\n')) {
    if (line.length <= max) {
      parts.push([line, true]);
      continue;
    }
    let first = true;
    const push = (t) => {
      parts.push([t, first]);
      first = false;
    };
    for (const s of line.split(/(?<=[.!?])\s+/)) {
      if (s.length <= max) push(s);
      else {
        let piece = '';
        for (const w of s.split(' ')) {
          if (piece && piece.length + 1 + w.length > max) {
            push(piece);
            piece = '';
          }
          piece = piece ? `${piece} ${w}` : w.slice(0, max);
        }
        if (piece) push(piece);
      }
    }
  }
  const out = [];
  let buf = '';
  for (const [p, startsLine] of parts) {
    if (buf && buf.length + 1 + p.length > max) {
      out.push(buf);
      buf = '';
    }
    buf = buf ? `${buf}${startsLine ? '\n' : ' '}${p}` : p;
  }
  if (buf) out.push(buf);
  return out;
}

function listPages(dist) {
  const out = [];
  const walk = (dir) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(p);
      else if (ent.name.endsWith('.html')) out.push(p);
    }
  };
  walk(dist);
  const urlOf = (file) => {
    const rel = path.relative(dist, file).split(path.sep).join('/');
    if (rel === 'index.html') return '/';
    return rel.endsWith('/index.html') ? `/${rel.slice(0, -'index.html'.length)}` : `/${rel}`;
  };
  return out
    .map((file) => ({ file, url: urlOf(file) }))
    .filter((p) => !/^\/(404|500)(\.html|\/)$/.test(p.url))
    .sort((a, b) => (a.url === '/' ? -1 : b.url === '/' ? 1 : a.url.localeCompare(b.url)));
}

const STATUS = {
  'pending-rerun': 'Pending re-run: from the original run, being re-run after a data fix',
  'self-reported': 'Self-reported',
};

// Statement, value, status and caveats first, then details; the source line always fits.
// The claims' own [n] markers are dropped, as on pages.
export function claimText(c) {
  const plain = (s) => String(s).replace(/\s?\[\d{1,3}\]/g, '');
  const det = (c.details || []).filter((d) => d && d.k && d.v).map((d) => plain(`${d.k}: ${d.v}`)).join('; ');
  const src = c.source || {};
  const head = [
    plain(c.statement),
    c.value && `Value: ${plain(c.value)}`,
    c.status && c.status !== 'verified' && `Status: ${STATUS[c.status] || c.status}`,
    (c.caveats || []).length && `Caveats: ${plain(c.caveats.join('; '))}`,
  ]
    .filter(Boolean)
    .join('\n');
  const tail = src.repo ? `\nSource: ${src.repo}${src.commit ? ` at commit ${src.commit}` : ''}` : '';
  const max = MAX_CHARS - tail.length;
  const room = max - head.length - 1;
  const body = det && room > 40 ? `${head}\n${det.length > room ? `${det.slice(0, room - 1)}…` : det}` : head;
  return (body.length > max ? `${body.slice(0, max - 1)}…` : body) + tail;
}

const short = (s, n) => (s.length > n ? `${s.slice(0, n - 1).replace(/\s+\S*$/, '')}…` : s);

// Extra index terms for section headings that share no words with common questions. They are
// used for retrieval only and never shown.
const SECTION_ALIASES = [
  [/What didn.t work$/, 'wrong failed failure mistake lesson learned problem setback'],
  [/Limits$/, 'limitation weakness caveat'],
  [/Correction$/, 'bug mistake error fix wrong'],
  [/Results$/, 'evaluation evaluated accuracy accurate score performance baseline compared comparison'],
  [/Beyond work$/, 'hobby hobbies interests sport outside fun music musical musician instrument singer guitarist'],
  [/Honors$/, 'award awards prize achievement won win'],
  [/Education(?: and honors)?$/, 'study studied degree university school college graduate'],
  [/Experience$/, 'job jobs employer career company worked'],
];
const aliasOf = (title) => (SECTION_ALIASES.find(([re]) => re.test(title)) || [null, ''])[1];
const PENDING_NOTE = 'Note: figures on this page come from the original run and are pending a re-run.\n';

export function buildCorpus({ distDir, claimsFile, blocked = new Set(), log = () => {} }) {
  if (!fs.existsSync(path.join(distDir, 'index.html'))) {
    throw new Error(`No built site at ${distDir} (index.html missing). Run "npm run build" first, then this script.`);
  }
  const pages = listPages(distDir).map((p) => extractPage(fs.readFileSync(p.file, 'utf8'), p.url));
  const withMain = pages.filter((p) => p.hasMain);
  if (!withMain.length) throw new Error(`No page in ${distDir} has a <main> element with text.`);
  const home = pages.find((p) => p.url === '/') || withMain[0];
  const intro = home.sections[0] && !home.sections[0].title ? home.sections[0] : null;
  const homeIntroUrl = intro && intro.anchor ? `${home.url}#${intro.anchor}` : home.url;

  let claims = [];
  if (claimsFile && fs.existsSync(claimsFile)) {
    claims = (JSON.parse(fs.readFileSync(claimsFile, 'utf8')).claims || []).filter((c) => c && c.id && c.statement);
  } else {
    log(`warning: no claims file at ${claimsFile}; building from pages only`);
  }
  const pendingIds = new Set(claims.filter((c) => c.status === 'pending-rerun').map((c) => c.id));

  const chunks = [];
  const seen = new Map();
  for (const p of withMain) {
    const note = p.url !== home.url && [...p.claims.keys()].some((id) => pendingIds.has(id)) ? PENDING_NOTE : '';
    for (const s of p.sections) {
      const url = s.anchor ? `${p.url}#${s.anchor}` : p.url;
      const title = s.title ? `${p.title} — ${s.title}` : p.title;
      for (const text of chunkText(s.text, MAX_CHARS - note.length)) {
        const k = seen.get(url) || 0;
        seen.set(url, k + 1);
        chunks.push({ id: `${url}~${k}`, url, title, text: note + text });
      }
    }
  }
  // For questions that match almost nothing: the home overview, with the sections a vague
  // question most often needs (experience, education, honors, interests) first.
  const prio = (c) => (/— (Experience|Education(?: and honors)?|Honors|Beyond work)$/.test(c.title) ? 0 : c.url === `${home.url}#work` ? 1 : c.url === homeIntroUrl ? 2 : 3);
  const fallback = chunks
    .map((c, i) => (c.url === home.url || c.url.startsWith(`${home.url}#`) ? i : -1))
    .filter((i) => i >= 0)
    .sort((a, b) => prio(chunks[a]) - prio(chunks[b]) || a - b);

  let skipped = 0;
  let uncited = 0;
  for (const c of claims) {
    if (c.status === 'needs-decision') {
      skipped++;
      continue;
    }
    const citing = withMain.filter((p) => p.claims.has(c.id));
    if (!citing.length && c.project !== 'profile') {
      uncited++; // not on the site: its figures could not be checked at the link
      continue;
    }
    const page = citing.find((p) => c.project && p.url.includes(`/${c.project}/`)) || citing[0] || home;
    const anchor = page.claims.get(c.id) || '';
    const url = anchor ? `${page.url}#${anchor}` : page.url;
    chunks.push({ id: `claim:${c.id}`, url, title: `${page.title} — Evidence: ${short(String(c.value || c.statement), 60)}`, text: claimText(c) });
  }

  // Profile
  const marked = pages.flatMap((p) => p.profile.filter((x) => x.text).map((x) => ({ ...x, page: p })));
  let profile;
  if (marked.length) {
    const first = marked[0];
    profile = {
      id: 'profile',
      url: first.id ? `${first.page.url}#${first.id}` : first.page.url,
      title: `${first.page.title} — Profile`,
      text: marked.map((x) => x.text).join('\n'),
      from: 'data-ask-profile',
    };
  } else {
    const byId = (re) => claims.filter((c) => c.project === 'profile' && re.test(c.id)).map((c) => c.statement);
    const lines = [
      home.titleTag,
      home.description,
      ...byId(/availability/).map((s) => `Availability: ${s}`),
      ...byId(/logistics/).map((s) => `Location and work authorization: ${s}`),
      ...byId(/brown|nmims|mumbai/).map((s) => `Education: ${s}`),
      ...byId(/accenture/).map((s) => `Experience: ${s}`),
      home.emails.length ? `Contact: ${home.emails.join(', ')}` : '',
    ].filter(Boolean);
    profile = { id: 'profile', url: homeIntroUrl, title: `${home.title} — Profile`, text: lines.join('\n'), from: 'home page and profile claims' };
    log('note: no [data-ask-profile] element found; composed the profile from the home page and profile claims');
  }
  profile.tok = estTokens(profile.title) + estTokens(profile.text);

  if (!blocked.size) log('warning: no deny-list configured (ASK_BLOCKED_HASHES, or BLOCKED_HASHES in ask/.dev.vars); skipped that check');
  for (const c of [profile, ...chunks]) {
    if (mentionsBlocked(`${c.title}\n${c.text}`, blocked)) throw new Error(`Chunk ${c.id} matches the deny-list. Fix the page or claim first.`);
  }

  // BM25 index over the chunks (title terms count twice; heading aliases are index-only).
  const dl = [];
  const df = new Map();
  const tfs = chunks.map((c) => {
    c.tok = estTokens(c.title) + estTokens(c.text);
    const terms = [...tokenize(c.title), ...tokenize(c.title), ...tokenize(c.text), ...tokenize(aliasOf(c.title))];
    dl.push(terms.length);
    const tf = new Map();
    for (const t of terms) tf.set(t, (tf.get(t) || 0) + 1);
    for (const t of tf.keys()) df.set(t, (df.get(t) || 0) + 1);
    return tf;
  });
  const N = chunks.length;
  const idf = {};
  const postings = {};
  for (const [t, n] of [...df].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    idf[t] = Math.round(Math.log(1 + (N - n + 0.5) / (n + 0.5)) * 1e4) / 1e4;
    postings[t] = [];
  }
  tfs.forEach((tf, d) => {
    for (const [t, n] of tf) postings[t].push(d, n);
  });
  const avgdl = Math.round((dl.reduce((a, b) => a + b, 0) / Math.max(N, 1)) * 100) / 100;

  return {
    version: 1,
    stats: { pages: withMain.length, chunks: N, claims: claims.length - skipped - uncited, claimsSkipped: skipped, claimsUncited: uncited, profile: profile.from },
    profile,
    chunks: chunks.map(({ id, url, title, text, tok }) => ({ id, url, title, text, tok })),
    fallback,
    index: { N, avgdl, k1: 1.2, b: 0.75, dl, idf, postings },
  };
}

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (k === '--dist' || k === '--claims' || k === '--out') out[k.slice(2)] = path.resolve(argv[++i] || '');
    else throw new Error(`Unknown option ${k}. Options: --dist <dir> --claims <file> --out <file>`);
  }
  return out;
}

// The deny-list: ASK_BLOCKED_HASHES if set (even empty), else BLOCKED_HASHES in ask/.dev.vars.
function denyList() {
  if (process.env.ASK_BLOCKED_HASHES != null) return process.env.ASK_BLOCKED_HASHES;
  const file = path.join(ROOT, 'ask/.dev.vars');
  if (!fs.existsSync(file)) return '';
  const m = /^\s*BLOCKED_HASHES\s*=\s*"?([^"\r\n]*)"?\s*$/m.exec(fs.readFileSync(file, 'utf8'));
  return m ? m[1] : '';
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    const args = parseArgs(process.argv.slice(2));
    const distDir = args.dist || path.join(ROOT, 'dist');
    const claimsFile = args.claims || path.join(ROOT, 'src/data/claims.json');
    const out = args.out || path.join(ROOT, 'ask/src/corpus.json');
    const corpus = buildCorpus({ distDir, claimsFile, blocked: parseBlocked(denyList()), log: (s) => console.warn(s) });
    fs.mkdirSync(path.dirname(out), { recursive: true });
    const json = JSON.stringify(corpus);
    // Unchanged output is not rewritten, so `wrangler dev` (watching src/) doesn't rebuild in a loop.
    if (!fs.existsSync(out) || fs.readFileSync(out, 'utf8') !== json) fs.writeFileSync(out, json);
    const tok = corpus.chunks.reduce((a, c) => a + c.tok, 0);
    const s = corpus.stats;
    const left = [s.claimsSkipped && `${s.claimsSkipped} needs-decision`, s.claimsUncited && `${s.claimsUncited} uncited`].filter(Boolean).join(', ');
    console.log(
      `Ask corpus: ${s.pages} pages, ${s.chunks} chunks (${s.claims} claims${left ? `; left out: ${left}` : ''}), ` +
        `about ${tok.toLocaleString('en-US')} tokens, profile from ${s.profile}; ${(json.length / 1024).toFixed(0)} KB -> ${path.relative(ROOT, out)}`
    );
  } catch (e) {
    console.error(`build-ask-corpus: ${e.message}`);
    process.exit(1);
  }
}
