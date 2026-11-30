// Post-processes rendered case-study HTML:
// - [[claim.id]] markers become numbered citation links (first appearance numbering; unknown ids fail
//   the build). A citation stays on the line of the word it cites, with the punctuation after it.
// - the "TL;DR" section (its h2 up to the next h2) is wrapped in <section class="tldr">
// - tables are wrapped in a scrollable <div class="table-wrap"> inside a .table-box, which shows a
//   fade on the right while there is more to scroll (src/scripts/motion.js). In cells, intervals,
//   ranges, "p = 0.38", "n = 43", "± 0.13" and hyphenated names never break; a table of short
//   figures gets .is-num, so on phones its rows scroll sideways whole instead of wrapping each cell.
// - external links get rel="noopener"
// Code (<pre>, <code>) is left untouched.
import { getClaim } from './claims.mjs';

const NBSP = '\u00a0';
const MARK = /(\s?)\[\[([a-z0-9][a-z0-9._-]*)\]\]([.,;:)]*)/gi;
// In a cell's text: [a–b], [a, b] and (a–b) intervals, bare a–b ranges, "p = ", "n < ", " ± ", and
// hyphenated names (gpt-oss-120b, held-out).
const CELL = /[[(][−+]?\d[\d.,]*(?:–|, ?)[−+]?\d[\d.,]*[\])]|[−+]?\d[\d.,]*–[−+]?\d[\d.,]*|\b[pn] (?:=|&lt;|&gt;) | ± |[^\s[\]()<>]*[A-Za-z0-9]-[A-Za-z0-9][^\s[\]()<>]*/g;
// A table holds figures (.is-num) when every cell after the first column is at most this long.
const NUM_CELL = 40;

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// Only the text between tags changes, never a tag (so citation aria-labels stay as they are).
function keepCell(inner) {
  return inner
    .split(/(<[^>]+>)/)
    .map((part, i) => (i % 2 ? part : part.replace(CELL, (m) => (/^(?:[pn] | ± )/.test(m) ? m.split(' ').join(NBSP) : `<span class="nw">${m}</span>`))))
    .join('');
}

function processTable(t) {
  let num = true;
  const html = t.replace(/<tr\b[^>]*>[\s\S]*?<\/tr>/g, (row) => {
    let col = 0;
    return row.replace(/<(td|th)\b([^>]*)>([\s\S]*?)<\/\1>/g, (_, tag, attrs, inner) => {
      col += 1;
      const text = inner.replace(/<[^>]+>/g, '').replace(/&#?[a-z0-9]+;/gi, 'x').trim();
      if (tag === 'td' && col > 1 && text.length > NUM_CELL) num = false;
      return `<${tag}${attrs}>${keepCell(inner)}</${tag}>`;
    });
  });
  return { html, num };
}

export function processCaseStudyHtml(html) {
  const order = [];
  const num = new Map();

  // Split out code so markers inside code are never touched.
  const parts = html.split(/(<pre[\s\S]*?<\/pre>|<code[\s\S]*?<\/code>)/g);
  const cited = parts.map((part, i) => {
    if (i % 2 === 1) return part;
    return part.replace(MARK, (_, sp, id, punct) => {
      const claim = getClaim(id);
      if (!num.has(id)) {
        order.push(id);
        num.set(id, order.length);
      }
      const n = num.get(id);
      const link = `<a class="cite" href="#src-${n}" data-claim="${esc(id)}" aria-label="Evidence ${n}: ${esc(claim.value || '')}">[${n}]</a>`;
      // The no-break space goes inside the nowrap span: Chrome breaks between a no-break space and
      // an inline-flex citation when the space sits outside it.
      return `<span class="nw">${sp ? NBSP : ''}${link}${punct}</span>`;
    });
  }).join('');

  let out = cited;

  // TL;DR box.
  out = out.replace(/(<h2[^>]*>\s*TL;?DR\s*<\/h2>)([\s\S]*?)(?=<h2[\s>]|$)/i, (_, h, body) => `<section class="tldr" aria-label="TL;DR">${h}${body}</section>`);

  // Scrollable tables.
  let ti = 0;
  out = out.replace(/<table[\s\S]*?<\/table>/g, (t) => {
    const { html: table, num: isNum } = processTable(t);
    return `<div class="table-box"><div class="${isNum ? 'table-wrap is-num' : 'table-wrap'}" role="region" tabindex="0" aria-label="Table ${++ti}">${table}</div></div>`;
  });

  // rel=noopener on external links that don't have a rel yet.
  out = out.replace(/<a href="(https?:[^"]+)"(?![^>]*\brel=)/g, '<a href="$1" rel="noopener"');

  return { html: out, citations: order };
}
