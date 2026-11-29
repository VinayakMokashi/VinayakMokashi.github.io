// Pre-publish guard for the built site and the repo tree.
// Fails (exit 1) on local file paths, unresolved claim statuses, unknown claim ids,
// unprocessed citation markers and broken internal links.
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');
const problems = [];

function walk(dir, exts, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name === '.git' || e.name === '.astro' || e.name === '.wrangler') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, exts, out);
    else if (exts.some((x) => e.name.endsWith(x))) out.push(p);
  }
  return out;
}

// Generic checks only. The list of sensitive names and internal terms is kept
// outside this repo and run before every push.
const RULES = [
  [/[A-Z]:\\Users\\|\/c\/Users\/|AppData[\\/]/i, 'local file path'],
];

function scan(file, text) {
  const rel = path.relative(ROOT, file);
  for (const [re, why] of RULES) {
    const m = re.exec(text);
    if (m) problems.push(`${rel}: ${why}: "${text.slice(Math.max(0, m.index - 40), m.index + 60).replace(/\s+/g, ' ')}"`);
  }
}

// 1. Built output.
if (!fs.existsSync(DIST)) {
  console.error('dist/ is missing: run the build first.');
  process.exit(1);
}
const built = walk(DIST, ['.html', '.xml', '.txt', '.json', '.js', '.css', '.webmanifest']);
for (const f of built) scan(f, fs.readFileSync(f, 'utf8'));

// 2. Repo tree (source files that will be public).
const tree = [
  ...walk(path.join(ROOT, 'src'), ['.astro', '.mjs', '.js', '.ts', '.md', '.json', '.css']),
  ...walk(path.join(ROOT, 'public'), ['.txt', '.svg', '.html', '.json', '.xml']),
  ...walk(path.join(ROOT, 'scripts'), ['.mjs', '.js']).filter((f) => !f.endsWith('check-site.mjs')),
  ...walk(path.join(ROOT, 'ask'), ['.js', '.mjs', '.ts', '.json', '.jsonc', '.md', '.toml']).filter((f) => !/node_modules|\.wrangler|package-lock/.test(f)),
  ...walk(path.join(ROOT, '.github'), ['.yml', '.yaml']),
  ...['README.md', 'astro.config.mjs', 'package.json', 'LICENSE'].map((f) => path.join(ROOT, f)).filter((f) => fs.existsSync(f)),
];
for (const f of tree) scan(f, fs.readFileSync(f, 'utf8'));

// 3. Claims: every data-claim in the built pages must exist; no unresolved statuses.
const claims = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/claims.json'), 'utf8')).claims;
const ids = new Set(claims.map((c) => c.id));
for (const c of claims) {
  if (!['verified', 'pending-rerun', 'self-reported'].includes(c.status)) problems.push(`claims.json: ${c.id} has status "${c.status}"`);
}
const htmlFiles = built.filter((f) => f.endsWith('.html'));
for (const f of htmlFiles) {
  const t = fs.readFileSync(f, 'utf8');
  for (const m of t.matchAll(/data-claim="([^"]+)"/g)) {
    if (!ids.has(m[1])) problems.push(`${path.relative(ROOT, f)}: unknown claim ${m[1]}`);
  }
  if (/\[\[[a-z0-9]/i.test(t.replace(/<pre[\s\S]*?<\/pre>|<code[\s\S]*?<\/code>/g, ''))) problems.push(`${path.relative(ROOT, f)}: unprocessed [[claim]] marker`);
}

// 4. Internal links resolve to built files (anchors on the same page must exist).
for (const f of htmlFiles) {
  const t = fs.readFileSync(f, 'utf8');
  const idsOnPage = new Set([...t.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  for (const m of t.matchAll(/href="([^"]+)"/g)) {
    const href = m[1];
    if (/^(https?:|mailto:|tel:|data:)/.test(href) || href.startsWith('//')) continue;
    if (href.startsWith('#')) {
      if (href.length > 1 && !idsOnPage.has(href.slice(1))) problems.push(`${path.relative(ROOT, f)}: missing anchor ${href}`);
      continue;
    }
    const clean = href.split('#')[0].split('?')[0];
    if (!clean.startsWith('/')) continue;
    // Project sites served from their own repos under this domain.
    if (/^\/(filings-research-copilot|lug-to-lug)\//.test(clean)) continue;
    const target = path.join(DIST, clean);
    const ok = fs.existsSync(target) && (fs.statSync(target).isFile() || fs.existsSync(path.join(target, 'index.html')));
    if (!ok && !fs.existsSync(target + '.html')) problems.push(`${path.relative(ROOT, f)}: broken internal link ${href}`);
  }
}

if (problems.length) {
  console.error(`check-site: ${problems.length} problem(s)`);
  for (const p of problems) console.error(' - ' + p);
  process.exit(1);
}
console.log(`check-site: OK (${built.length} built files, ${tree.length} source files, ${ids.size} claims)`);
