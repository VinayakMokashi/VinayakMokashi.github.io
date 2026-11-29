// Claims registry access. Every number on the site comes from src/data/claims.json,
// which is exported from the private workspace (one-way).
import fs from 'node:fs';
import path from 'node:path';

let cache = null;

export function loadClaims() {
  if (cache) return cache;
  const file = path.resolve(process.cwd(), 'src/data/claims.json');
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  cache = new Map(data.claims.map((c) => [c.id, c]));
  return cache;
}

export function getClaim(id) {
  const c = loadClaims().get(id);
  if (!c) throw new Error(`Unknown claim id: ${id}`);
  return c;
}

const STATUS_LABEL = {
  verified: 'Checked against the source',
  'pending-rerun': 'Pending re-run: from the original run, being re-run after a data fix',
  'self-reported': 'Self-reported',
};

const GRADE_LABEL = {
  'logged-output': 'Logged output',
  'committed-file': 'Committed file',
  'derived': 'Derived from committed files',
  'readme-only': 'README only',
  'self-reported': 'Self-reported',
};

export function statusLabel(s) {
  return STATUS_LABEL[s] || s;
}

export function gradeLabel(g) {
  if (!g) return '';
  return GRADE_LABEL[g] || g.replace(/-/g, ' ').replace(/^./, (m) => m.toUpperCase());
}

// GitHub link for a "branch:path:line" source path when the export did not provide one.
export function sourceLinks(c) {
  const src = c.source || {};
  if (src.links && src.links.length) return src.links;
  const repo = (src.repo || '').replace(/^github\.com\//, '');
  if (!repo) return [];
  return (src.paths || []).map((p) => {
    const m = /^([^:]+):([^:]+?)(?::(\d+))?$/.exec(p);
    if (!m) return `https://github.com/${repo}`;
    const [, branch, file, line] = m;
    return `https://github.com/${repo}/blob/${branch}/${file}${line ? `#L${line}` : ''}`;
  });
}

// Public fields only, for the evidence-card JSON embedded in a page.
export function cardData(ids) {
  const out = {};
  for (const id of ids) {
    const c = getClaim(id);
    const src = c.source || {};
    out[id] = {
      statement: c.statement,
      value: c.value,
      details: c.details || [],
      caveats: c.caveats || [],
      repo: (src.repo || '').replace(/^github\.com\//, ''),
      commit: src.commit || '',
      paths: src.paths || [],
      links: sourceLinks(c),
      grade: gradeLabel(c.evidence_grade),
      status: c.status,
      statusLabel: statusLabel(c.status),
      checked: c.checked || '',
    };
  }
  return out;
}
