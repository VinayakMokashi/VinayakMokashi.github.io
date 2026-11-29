// Evidence cards: one open at a time; Esc or the close button returns focus to the citation.
export function initEvidence() {
  const dataEl = document.getElementById('evidence-data');
  if (!dataEl) return;
  let data;
  try { data = JSON.parse(dataEl.textContent || '{}'); } catch { return; }

  let card = null;
  let opener = null;

  const el = (tag, attrs = {}, text) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    if (text != null) n.textContent = text;
    return n;
  };

  function close(restore = true) {
    if (!card) return;
    card.remove();
    card = null;
    if (opener) {
      opener.setAttribute('aria-expanded', 'false');
      if (restore) opener.focus();
    }
    opener = null;
  }

  function row(dl, k, v) {
    if (v == null || v === '' || (Array.isArray(v) && !v.length)) return;
    dl.append(el('dt', {}, k));
    const dd = el('dd');
    if (v instanceof Node) dd.append(v); else dd.textContent = v;
    dl.append(dd);
  }

  function build(id, n) {
    const c = data[id];
    const box = el('div', { class: 'evidence', role: 'dialog', 'aria-modal': 'false', 'aria-labelledby': 'evidence-title', tabindex: '-1' });
    const head = el('div', { class: 'evidence-head' });
    head.append(el('strong', { id: 'evidence-title' }, `Evidence [${n}] · ${c.value || ''}`));
    const x = el('button', { type: 'button', class: 'evidence-close', 'aria-label': 'Close evidence' }, '✕');
    x.addEventListener('click', () => close(true));
    head.append(x);
    box.append(head);
    box.append(el('p', { class: 'statement' }, c.statement || ''));
    const dl = el('dl');
    for (const d of c.details || []) row(dl, d.k, d.v);
    if (c.caveats && c.caveats.length) {
      const ul = el('ul');
      for (const cv of c.caveats) ul.append(el('li', {}, cv));
      row(dl, c.caveats.length > 1 ? 'Caveats' : 'Caveat', ul);
    }
    if (c.repo) {
      const span = el('span');
      span.append(document.createTextNode(c.repo + (c.commit ? ` · commit ${c.commit}` : '')));
      (c.paths || []).forEach((p, i) => {
        span.append(el('br'));
        const href = (c.links || [])[i];
        if (href) {
          const a = el('a', { href, rel: 'noopener' }, p);
          span.append(a);
        } else {
          span.append(document.createTextNode(p));
        }
      });
      row(dl, 'Source', span);
    }
    row(dl, 'Evidence', c.grade);
    const st = el('span', c.status === 'pending-rerun' ? { class: 'status-pending' } : {}, c.statusLabel || c.status);
    row(dl, 'Status', st);
    box.append(dl);
    box.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); close(true); return; }
      if (e.key !== 'Tab') return;
      // Leaving either end of the card returns to the citation instead of jumping to the footer.
      const f = [...box.querySelectorAll('button, a[href]')];
      const act = document.activeElement;
      if (e.shiftKey ? (act === box || act === f[0]) : act === f[f.length - 1]) { e.preventDefault(); close(true); }
    });
    box.addEventListener('focusout', (e) => {
      const t = e.relatedTarget;
      if (t && !box.contains(t) && t !== opener) close(false);
    });
    return box;
  }

  function place(box, a) {
    document.body.append(box);
    if (window.matchMedia('(max-width: 640px)').matches) return;
    const r = a.getBoundingClientRect();
    const w = box.offsetWidth;
    let left = r.left + window.scrollX;
    const maxLeft = window.scrollX + document.documentElement.clientWidth - w - 12;
    left = Math.max(window.scrollX + 12, Math.min(left, maxLeft));
    box.style.left = `${left}px`;
    box.style.top = `${r.bottom + window.scrollY + 8}px`;
  }

  document.addEventListener('click', (e) => {
    const a = e.target instanceof Element ? e.target.closest('a.cite[data-claim]') : null;
    if (a) {
      const id = a.getAttribute('data-claim');
      if (!data[id]) return;
      e.preventDefault();
      if (opener === a) { close(true); return; }
      close(false);
      const n = (a.textContent || '').replace(/[^\d]/g, '');
      card = build(id, n);
      opener = a;
      a.setAttribute('aria-expanded', 'true');
      place(card, a);
      card.focus({ preventScroll: true });
      return;
    }
    if (card && e.target instanceof Node && !card.contains(e.target)) close(false);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && card) close(true);
  });

  // Phone toolbars resize the viewport while scrolling; close only when the layout width changes.
  let vw = document.documentElement.clientWidth;
  window.addEventListener('resize', () => {
    const w = document.documentElement.clientWidth;
    if (w !== vw) { vw = w; close(true); }
  });

  document.querySelectorAll('a.cite[data-claim]').forEach((a) => {
    a.setAttribute('aria-expanded', 'false');
    a.setAttribute('aria-haspopup', 'dialog');
  });
}
