// Site chrome and motion: the theme toggle, the header's scrolled state and current-section
// underline, scroll reveals with count-ups, the Sources list opening for #src-n links, the
// case-study outline's current section, the fade on tables that scroll sideways, and the shared
// title of the view transitions.
// Everything is progressive. Without this script, or with reduced motion, all content is visible
// and every value is final; the head script alone sets the theme and the `motion` class.
const doc = document.documentElement;
const rm = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
export const motionOK = () => !rm.matches;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const loadedAt = performance.now();

// If anything throws, drop the motion layer so nothing stays hidden.
function failOpen(err) {
  if (err) console.error(err);
  doc.classList.remove('motion');
  $$('[data-reveal]').forEach((el) => el.classList.add('is-in'));
}
const safe = (fn) => {
  try { fn(); } catch (err) { failOpen(err); }
};

// Theme: dark by default; the light choice is remembered. The head script applied it before paint.
function initTheme() {
  const btn = $('[data-theme-toggle]');
  if (!btn) return;
  const meta = $('meta[name="theme-color"]');
  const current = () => (doc.getAttribute('data-theme') === 'light' ? 'light' : 'dark');
  const apply = (t) => {
    doc.setAttribute('data-theme', t);
    btn.setAttribute('aria-pressed', String(t === 'light'));
    if (meta) meta.setAttribute('content', t === 'light' ? '#FAF8F3' : '#100F0D');
  };
  apply(current());
  let latest = null;
  btn.addEventListener('click', () => {
    const next = current() === 'light' ? 'dark' : 'light';
    try { localStorage.setItem('vm-theme', next); } catch { /* private mode: not remembered */ }
    if (document.startViewTransition && motionOK()) {
      // .theme-vt drops the shared title name for this switch (global.css), so the whole page
      // cross-fades as one and no heading is lifted above the sticky header.
      doc.classList.add('theme-vt');
      const vt = document.startViewTransition(() => apply(next));
      latest = vt;
      const done = () => { if (latest === vt) doc.classList.remove('theme-vt'); }; // a quick second click keeps it
      vt.finished.then(done, done);
    } else apply(next);
  });
}

// The case-study title glides only from a home-page card. Leaving a case study, its own title
// gives up the shared name, so case study to case study (Next, Back, Forward) just cross-fades.
function initTitleGlide() {
  window.addEventListener('pageswap', () => {
    const t = $('.cs-title');
    if (t) t.style.viewTransitionName = 'none';
  });
  // A page restored from the back-forward cache gets its name back.
  window.addEventListener('pageshow', () => $('.cs-title')?.style.removeProperty('view-transition-name'));
}

// Header: a blurred backdrop once the page scrolls; on the home page, the section in view
// gets the amber underline in the nav.
function initHeader() {
  if (!('IntersectionObserver' in window)) return;
  const header = $('.site-header');
  const sentinel = $('[data-top-sentinel]');
  if (header && sentinel) {
    new IntersectionObserver((es) => header.classList.toggle('is-scrolled', !es[0].isIntersecting)).observe(sentinel);
  }
  const links = {};
  $$('.nav a[href^="#"]').forEach((a) => (links[a.getAttribute('href').slice(1)] = a));
  if (!Object.keys(links).length) return;
  const owner = { work: 'work', run: 'work', more: 'work', experience: 'experience', education: 'experience', about: 'about' };
  const spy = new IntersectionObserver((es) => {
    es.forEach((en) => {
      if (!en.isIntersecting) return;
      const key = owner[en.target.id];
      for (const [id, a] of Object.entries(links)) {
        if (id === key) a.setAttribute('aria-current', 'true');
        else a.removeAttribute('aria-current');
      }
    });
  }, { rootMargin: '-42% 0px -52% 0px' });
  ['hero', 'highlights', 'work', 'run', 'more', 'experience', 'education', 'about', 'sources'].forEach((id) => {
    const s = document.getElementById(id);
    if (s) spy.observe(s);
  });
}

// Home page: the hero has its own Ask button, so the header's shows only once that one has
// scrolled away (or under the sticky header). The nav slides over to make room (transform only)
// instead of jumping.
function initHeadAsk() {
  const header = $('.site-header');
  const cta = $('.hero .cta');
  const nav = $('.site-header .nav');
  if (!header || !cta || !nav || !$('.head-ask.is-home') || !('IntersectionObserver' in window)) return;
  let gone = false;
  let first = true;
  new IntersectionObserver((es) => {
    const now = !es[es.length - 1].isIntersecting;
    const animate = !first && motionOK();
    first = false;
    if (now === gone) return;
    gone = now;
    const before = nav.getBoundingClientRect().left;
    header.classList.toggle('cta-gone', now);
    const dx = before - nav.getBoundingClientRect().left;
    if (!animate || Math.abs(dx) < 1) return;
    nav.style.transition = 'none';
    nav.style.transform = `translate3d(${dx}px,0,0)`;
    void nav.offsetWidth;
    nav.style.transition = 'transform var(--t-base) var(--ease-snap)';
    nav.style.transform = '';
  }, { rootMargin: '-72px 0px 0px 0px' }).observe(cta);
}

// Count-up: the real value stays in the DOM (and is what screen readers read); an aria-hidden
// overlay counts over it, so nothing reflows and the final text is always the real value.
function countUp(el, delay) {
  if (el.hasAttribute('data-counted')) return;
  el.setAttribute('data-counted', '1');
  if (!motionOK()) return;
  const target = parseFloat(el.getAttribute('data-count'));
  if (!Number.isFinite(target)) return;
  const dec = parseInt(el.getAttribute('data-dec') || '0', 10);
  const pre = el.getAttribute('data-pre') || '';
  const suf = el.getAttribute('data-suf') || '';
  const width = target.toFixed(dec).length;
  const fmt = (v) => {
    let s = v.toFixed(dec);
    while (s.length < width) s = ` ${s}`;
    return pre + s + suf;
  };
  const ov = document.createElement('span');
  ov.className = 'count-ov';
  ov.setAttribute('aria-hidden', 'true');
  ov.textContent = fmt(0);
  el.appendChild(ov);
  el.classList.add('is-counting');
  const start = performance.now() + delay;
  const D = 700;
  const tick = (now) => {
    const p = Math.min(1, Math.max(0, (now - start) / D));
    ov.textContent = fmt(target * (1 - Math.pow(1 - p, 3)));
    if (p < 1) requestAnimationFrame(tick);
    else {
      el.classList.remove('is-counting');
      ov.remove();
    }
  };
  requestAnimationFrame(tick);
}

// Scroll reveals: each [data-reveal] element fades and rises once, when it enters the viewport.
function initReveal() {
  const els = $$('[data-reveal]');
  if (!doc.classList.contains('motion') || !('IntersectionObserver' in window)) {
    els.forEach((el) => el.classList.add('is-in'));
    return;
  }
  let batch = [];
  let raf = 0;
  const flush = () => {
    raf = 0;
    const since = performance.now() - loadedAt;
    const base = since < 700 ? Math.round(700 - since) : 0; // let the hero intro lead on first paint
    batch.sort((a, b) => {
      const ra = a.getBoundingClientRect();
      const rb = b.getBoundingClientRect();
      return ra.top - rb.top || ra.left - rb.left;
    });
    batch.forEach((el, i) => {
      const d = base + Math.min(i, 5) * 85;
      el.style.setProperty('--d', `${d}ms`);
      el.classList.add('is-in');
      $$('.count', el).forEach((c) => countUp(c, d + 140));
    });
    batch = [];
  };
  // threshold 0: any block, however tall (an open Sources list at 400% zoom), is seen once its top
  // passes 94% of the window. A ratio threshold can never be met by a block many windows tall.
  const io = new IntersectionObserver((es) => {
    es.forEach((en) => {
      if (!en.isIntersecting) return;
      io.unobserve(en.target);
      batch.push(en.target);
    });
    if (batch.length && !raf) raf = requestAnimationFrame(flush);
  }, { rootMargin: '0px 0px -6% 0px', threshold: 0 });
  els.forEach((el) => io.observe(el));
  // Focus never sits in a block that is still hidden: a block that receives focus shows at once.
  document.addEventListener('focusin', (e) => {
    const el = e.target instanceof Element ? e.target.closest('[data-reveal]:not(.is-in)') : null;
    if (!el) return;
    io.unobserve(el);
    el.style.setProperty('--d', '0ms');
    el.classList.add('is-in');
    $$('.count', el).forEach((c) => countUp(c, 0));
  });
}

// The Sources list is collapsed (home page and case studies); a #src-n link (or a page loaded with
// one) opens it.
function initSources() {
  const box = $('[data-sources]');
  if (!box) return;
  const check = () => {
    if (!/^#src-\d+$/.test(location.hash) || box.open) return;
    box.open = true;
    const t = document.getElementById(location.hash.slice(1));
    if (t) requestAnimationFrame(() => t.scrollIntoView({ block: 'start' }));
  };
  check();
  window.addEventListener('hashchange', check);
}

// Case-study outline: the section being read gets the amber bar.
function initToc() {
  const toc = $('.toc');
  if (!toc) return;
  const pairs = $$('a[href^="#"]', toc)
    .map((a) => [a, document.getElementById(decodeURIComponent(a.getAttribute('href').slice(1)))])
    .filter(([, t]) => t);
  if (!pairs.length) return;
  let raf = 0;
  let last = -2;
  const update = () => {
    raf = 0;
    const line = window.innerHeight * 0.3;
    let cur = -1;
    pairs.forEach(([, t], i) => {
      if (t.getBoundingClientRect().top <= line) cur = i;
    });
    if (cur === last) return;
    last = cur;
    pairs.forEach(([a], i) => (i === cur ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
  };
  const queue = () => {
    if (!raf) raf = requestAnimationFrame(update);
  };
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue);
  update();
}

// Case-study tables that scroll sideways get a fade on the right edge while there is more to see
// (phone scrollbars are invisible).
function initTables() {
  const boxes = $$('.table-box');
  if (!boxes.length) return;
  const update = (box) => {
    const w = box.firstElementChild;
    if (w) box.toggleAttribute('data-more', w.scrollLeft + w.clientWidth < w.scrollWidth - 1);
  };
  boxes.forEach((box) => {
    box.firstElementChild?.addEventListener('scroll', () => update(box), { passive: true });
    update(box);
  });
  window.addEventListener('resize', () => boxes.forEach(update));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => boxes.forEach(update));
}

export function initSite() {
  safe(initTheme);
  safe(initTitleGlide);
  safe(initHeader);
  safe(initHeadAsk);
  safe(initReveal);
  safe(initSources);
  safe(initToc);
  safe(initTables);
  doc.classList.add('js-ready');
}
