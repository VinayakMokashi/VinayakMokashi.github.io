// Small text helpers shared by the pages. The *Html helpers return escaped HTML for set:html.

export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// A no-break space before each " · ", so a wrapped line never starts with the dot.
export const dots = (s) => String(s).replace(/ · /g, '\u00a0· ');

// Hyphenated words (Change-aware, Text-to-SQL, gpt-oss-120b) never break at the hyphen.
export const keepHyphens = (s) => esc(s).split(' ').map((w) => (w.includes('-') ? `<span class="nw">${w}</span>` : w)).join(' ');

// A status or date line (parts joined by " · "): each short part stays on one line.
export const partsHtml = (s, max = 24) => String(s).split(' · ').map((p) => (p.length <= max ? `<span class="nw">${esc(p)}</span>` : esc(p))).join('\u00a0· ');

// Typographic apostrophes for front-matter text, which the case-study prose already uses:
// dog's → dog’s, can't → can’t, authors' checkpoints → authors’ checkpoints.
export const curly = (s) => String(s).replace(/(\w)'(\w)/g, '$1’$2').replace(/s' /g, 's’ ');
