// Post-processes rendered case-study HTML:
// - [[claim.id]] markers become numbered citation links (first appearance numbering; unknown ids fail the build)
// - the "TL;DR" section (its h2 up to the next h2) is wrapped in <section class="tldr">
// - tables are wrapped in a scrollable <div class="table-wrap">
// - external links get rel="noopener"
// Code (<pre>, <code>) is left untouched.
import { getClaim } from './claims.mjs';

const MARK = /\[\[([a-z0-9][a-z0-9._-]*)\]\]/gi;

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function processCaseStudyHtml(html) {
  const order = [];
  const num = new Map();

  // Split out code so markers inside code are never touched.
  const parts = html.split(/(<pre[\s\S]*?<\/pre>|<code[\s\S]*?<\/code>)/g);
  const cited = parts.map((part, i) => {
    if (i % 2 === 1) return part;
    return part.replace(MARK, (_, id) => {
      const claim = getClaim(id);
      if (!num.has(id)) {
        order.push(id);
        num.set(id, order.length);
      }
      const n = num.get(id);
      return `<a class="cite" href="#src-${n}" data-claim="${esc(id)}" aria-label="Evidence ${n}: ${esc(claim.value || '')}">[${n}]</a>`;
    });
  }).join('');

  let out = cited;

  // TL;DR box.
  out = out.replace(/(<h2[^>]*>\s*TL;?DR\s*<\/h2>)([\s\S]*?)(?=<h2[\s>]|$)/i, (_, h, body) => `<section class="tldr" aria-label="TL;DR">${h}${body}</section>`);

  // Scrollable tables.
  let ti = 0;
  out = out.replace(/<table[\s\S]*?<\/table>/g, (t) => `<div class="table-wrap" role="region" tabindex="0" aria-label="Table ${++ti}">${t}</div>`);

  // rel=noopener on external links that don't have a rel yet.
  out = out.replace(/<a href="(https?:[^"]+)"(?![^>]*\brel=)/g, '<a href="$1" rel="noopener"');

  return { html: out, citations: order };
}
