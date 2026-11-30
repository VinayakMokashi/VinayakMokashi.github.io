// Evidence cards: one open at a time, as a non-modal dialog.
// Opening moves focus into the card. Esc, the close button, or tabbing past either end closes it
// and returns focus to the citation. A click outside closes it and leaves focus where the click
// landed, except a tap on the phone backdrop, which returns focus to the citation.
// Wide screens get a popover under the citation (above it when there is no room below);
// phones (640px and less) get a bottom sheet over a dimmed backdrop.
export function initEvidence() {
  const dataEl = document.getElementById('evidence-data');
  if (!dataEl) return;
  let data;
  try { data = JSON.parse(dataEl.textContent || '{}'); } catch { return; }

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const sheetMQ = window.matchMedia('(max-width: 640px)');
  let card = null;
  let owner = null;
  let backdrop = null;
  let seq = 0;

  const el = (tag, attrs = {}, text) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    if (text != null) n.textContent = text;
    return n;
  };
  const icon = (id) => {
    const NS = 'http://www.w3.org/2000/svg';
    const s = document.createElementNS(NS, 'svg');
    s.setAttribute('class', 'i');
    s.setAttribute('aria-hidden', 'true');
    const u = document.createElementNS(NS, 'use');
    u.setAttribute('href', `#${id}`);
    s.append(u);
    return s;
  };

  function close(restore) {
    if (!card) return;
    const c = card;
    const b = backdrop;
    const o = owner;
    card = null;
    backdrop = null;
    owner = null;
    o.setAttribute('aria-expanded', 'false');
    if (restore) o.focus();
    // The leaving card stays in the DOM for its exit animation: keep it out of the tab order
    // and the accessibility tree meanwhile.
    c.setAttribute('aria-hidden', 'true');
    c.inert = true;
    const done = () => {
      c.remove();
      if (b) b.remove();
    };
    if (reduce.matches) { done(); return; }
    c.classList.add('is-leaving');
    if (b) b.classList.add('is-leaving');
    setTimeout(done, 260);
  }

  function build(id, n) {
    const s = data[id];
    const tid = `ev-title-${++seq}`; // unique, so a closing card and an opening one never share an id
    const c = el('div', { class: 'evidence', role: 'dialog', 'aria-modal': 'false', 'aria-labelledby': tid, tabindex: '-1' });
    const head = el('div', { class: 'ev-head' });
    const title = el('p', { class: 'ev-title', id: tid });
    title.append(el('span', { class: 'ev-kicker' }, `Evidence [${n}]`), el('span', { class: 'ev-value' }, s.value || ''));
    const x = el('button', { type: 'button', class: 'ev-close', 'aria-label': 'Close evidence' });
    x.append(icon('i-close'));
    x.addEventListener('click', () => close(true));
    head.append(title, x);
    c.append(head, el('p', { class: 'ev-statement' }, s.statement || ''));

    if (s.details && s.details.length) {
      const dl = el('dl', { class: 'ev-dl' });
      for (const d of s.details) {
        if (d && d.k && d.v != null && d.v !== '') dl.append(el('dt', {}, d.k), el('dd', {}, d.v));
      }
      if (dl.childNodes.length) c.append(dl);
    }
    if (s.caveats && s.caveats.length) {
      const block = el('div', { class: 'ev-block' });
      const ul = el('ul', { class: 'ev-caveats' });
      for (const t of s.caveats) ul.append(el('li', {}, t));
      block.append(el('p', { class: 'ev-label' }, s.caveats.length > 1 ? 'Caveats' : 'Caveat'), ul);
      c.append(block);
    }
    if (s.repo) {
      const block = el('div', { class: 'ev-block' });
      block.append(el('p', { class: 'ev-label' }, 'Source'), el('p', { class: 'ev-repo' }, s.repo + (s.commit ? ` · commit ${s.commit}` : '')));
      const ul = el('ul', { class: 'ev-paths' });
      (s.paths || []).forEach((p, i) => {
        const li = el('li');
        const href = (s.links || [])[i];
        li.append(href ? el('a', { href, rel: 'noopener' }, p) : document.createTextNode(p));
        ul.append(li);
      });
      if (ul.childNodes.length) block.append(ul);
      c.append(block);
    }

    const foot = el('p', { class: 'ev-foot' });
    const pending = s.status === 'pending-rerun';
    // The grade pill would repeat the status when both say "pending".
    if (s.grade && !(pending && /^pending/i.test(s.grade))) foot.append(el('span', { class: 'ev-pill' }, s.grade));
    const st = el('span', { class: `ev-pill ${pending ? 'is-pending' : 'is-ok'}` });
    if (s.status === 'verified') st.append(icon('i-check'));
    st.append(document.createTextNode(s.statusLabel || s.status || ''));
    foot.append(st);
    if (s.checked) foot.append(el('span', { class: 'ev-checked' }, `checked ${s.checked}`));
    c.append(foot);

    // Both handlers act only while this card is the open one: close() works on the current card,
    // so a card that is already closing must never close the card that replaced it.
    c.addEventListener('keydown', (e) => {
      if (card !== c) return;
      if (e.key === 'Escape') { e.preventDefault(); close(true); return; }
      if (e.key !== 'Tab') return;
      // Leaving either end of the card returns to the citation instead of jumping elsewhere.
      const f = [...c.querySelectorAll('button, a[href]')];
      const act = document.activeElement;
      if (e.shiftKey ? act === c || act === f[0] : act === f[f.length - 1]) { e.preventDefault(); close(true); }
    });
    c.addEventListener('focusout', (e) => {
      if (card !== c) return;
      const t = e.relatedTarget;
      if (t && !c.contains(t) && t !== owner) close(false);
    });
    return c;
  }

  function place(c, a) {
    if (sheetMQ.matches) {
      c.classList.add('is-sheet');
      backdrop = el('div', { class: 'ev-backdrop', 'aria-hidden': 'true' });
      if (!reduce.matches) backdrop.classList.add('is-entering');
      document.body.append(backdrop, c);
      return;
    }
    document.body.append(c);
    const r = a.getBoundingClientRect();
    const w = c.offsetWidth;
    const h = c.offsetHeight;
    const vw = document.documentElement.clientWidth;
    const left = Math.max(window.scrollX + 16, Math.min(r.left + window.scrollX - 14, window.scrollX + vw - w - 16));
    const above = r.bottom + 12 + h > window.innerHeight && r.top - 12 - h > 72;
    const top = above ? r.top + window.scrollY - 12 - h : r.bottom + window.scrollY + 12;
    c.style.left = `${left}px`;
    c.style.top = `${top}px`;
    c.classList.toggle('is-above', above);
    // If the card would run past the bottom of the window, scroll just enough to show it,
    // never so far that the citation slides under the header.
    const overflow = r.bottom + 12 + h + 16 - window.innerHeight;
    if (!above && overflow > 0) {
      const room = Math.max(0, r.top - 92);
      if (room > 0) window.scrollBy({ top: Math.min(overflow, room), behavior: reduce.matches ? 'auto' : 'smooth' });
    }
  }

  document.addEventListener('click', (e) => {
    const a = e.target instanceof Element ? e.target.closest('a.cite[data-claim]') : null;
    if (a) {
      const id = a.getAttribute('data-claim');
      if (!data[id]) return;
      e.preventDefault();
      if (owner === a) { close(true); return; }
      close(false);
      const n = (a.textContent || '').replace(/[^\d]/g, '');
      const c = build(id, n);
      if (!reduce.matches) c.classList.add('is-entering');
      card = c;
      owner = a;
      a.setAttribute('aria-expanded', 'true');
      place(c, a);
      if (!reduce.matches) {
        void c.offsetWidth;
        requestAnimationFrame(() => {
          c.classList.remove('is-entering');
          if (backdrop) backdrop.classList.remove('is-entering');
        });
      }
      c.focus({ preventScroll: true });
      return;
    }
    if (card && e.target instanceof Node && !card.contains(e.target)) {
      // A tap on the phone backdrop returns focus to the citation; a click elsewhere leaves it where it landed.
      close(e.target === backdrop);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && card) { e.preventDefault(); close(true); }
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
