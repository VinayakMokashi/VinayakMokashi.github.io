// "Ask this site" drawer. Does nothing unless PUBLIC_ASK_URL is set at build time.
const BASE = import.meta.env.PUBLIC_ASK_URL || '';
const SITEKEY = import.meta.env.PUBLIC_TURNSTILE_SITE_KEY || '';
const EMAIL = 'vinayakmokashi305@gmail.com';
const MAX = 400;
const CITE = /\[(\d{1,2}(?:\s*,\s*\d{1,2})*)\]/g;
const MSG = {
  offline: "You're offline. Check your connection and try again.",
  network: `Ask couldn't reach its server. Try again in a minute, or email Vinayak at ${EMAIL}.`,
  turnstile: "The automatic bot check didn't pass. Reload the page and try again.",
};

export function initAsk() {
  const dlg = document.querySelector('dialog[data-ask]');
  if (!BASE || !dlg || dlg.dataset.ready) return;
  dlg.dataset.ready = '1';
  const url = `${BASE.replace(/\/+$/, '').replace(/\/ask$/, '')}/ask`;
  const $ = (s) => dlg.querySelector(s);
  const [log, ta, go, stop, count] = ['[data-ask-log]', '#ask-q', '[data-ask-go]', '[data-ask-stop]', '[data-ask-count]'].map($);
  const all = [...dlg.querySelectorAll('[data-q]')].map((b) => b.dataset.q);
  const asked = new Set();
  const history = [];
  let opener, ctrl, ts, wid, pend, sayT;
  let restore = true;
  let full = false;
  let downOut = false;

  const el = (tag, cls, text) => Object.assign(document.createElement(tag), cls && { className: cls }, text != null && { textContent: text });
  const link = (cls, text, href) => Object.assign(el('a', cls, text), { href });
  const local = (u) => /^\/(?!\/)/.test(u || '');
  const mail = () => el('p', 'ask-meta').appendChild(link('', 'Email Vinayak', `mailto:${EMAIL}`)).parentNode;
  const nums = (t) => [...new Set([...t.matchAll(CITE)].flatMap((m) => m[1].split(',').map(Number)))];
  const outside = (e) => {
    const r = dlg.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  // Status for screen readers; cleared after a while so it doesn't linger as a second copy.
  const say = (t) => {
    const n = $('[data-ask-status]');
    n.textContent = t;
    clearTimeout(sayT);
    sayT = setTimeout(() => (n.textContent = ''), 5000);
  };
  const counted = () => {
    const n = ta.value.length;
    count.textContent = n;
    count.parentNode.classList.toggle('ask-full', n >= MAX);
    if (n >= MAX && !full) say(`Questions can be up to ${MAX} characters; the rest was cut off.`);
    full = n >= MAX;
  };
  const loadTs = () => {
    ts = loadTurnstile();
    ts.catch(() => (ts = null)); // a failed load is retried on the next question
  };

  function open(from) {
    if (dlg.open) return;
    opener = from || document.activeElement;
    // The width of a classic scrollbar, which the open drawer hides (see AskDrawer.astro).
    document.documentElement.style.setProperty('--sbw', `${Math.max(0, window.innerWidth - document.documentElement.clientWidth)}px`);
    dlg.showModal();
    ta.focus();
    if (SITEKEY && !ts) loadTs();
  }
  dlg.addEventListener('close', () => {
    const back = opener && opener.isConnected ? opener : document.querySelector('[data-ask-open]');
    if (restore && back) back.focus();
    restore = true;
  });
  document.querySelectorAll('[data-ask-open]').forEach((b) => b.addEventListener('click', () => open(b)));
  // Tab stays inside the drawer (the page behind is inert while it is open); Esc closes it natively.
  dlg.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    const f = [...dlg.querySelectorAll('a[href], button, textarea, iframe')].filter((n) => !n.disabled && n.getClientRects().length);
    if (document.activeElement !== (e.shiftKey ? f[0] : f[f.length - 1])) return;
    e.preventDefault();
    (e.shiftKey ? f[f.length - 1] : f[0]).focus();
  });
  // The backdrop closes the drawer only when the press and the release are both outside it.
  dlg.addEventListener('pointerdown', (e) => (downOut = e.target === dlg && outside(e)));
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) {
      if (downOut && outside(e)) dlg.close();
      return;
    }
    const t = e.target.closest('[data-q], [data-ask-close], a[href]');
    if (!t) return;
    if (t.dataset.q) ask(t.dataset.q);
    else if ('askClose' in t.dataset) dlg.close();
    else if (local(t.getAttribute('href'))) {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; // a new tab or window: keep the drawer
      restore = false; // the link takes the visitor to the source
      dlg.close();
      const u = new URL(t.href);
      const trim = (p) => p.replace(/\/+$/, '');
      if (!u.hash && trim(u.pathname) === trim(location.pathname)) {
        e.preventDefault(); // this page, no fragment: following it would reload and lose the conversation
        scrollTo(0, 0);
      }
    }
  });
  $('[data-ask-form]').addEventListener('submit', (e) => (e.preventDefault(), ask(ta.value, true)));
  ta.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) e.preventDefault(), ask(ta.value, true);
  });
  ta.addEventListener('input', counted);
  stop.addEventListener('click', () => ctrl && ctrl.abort());

  // Answer text with [n] as links to that source. Text nodes only, never HTML from the model.
  function render(box, text, sources) {
    box.textContent = '';
    // Some models cite as 【2】 or [2†L1-L4]; show those as [2] too.
    text = text.replace(/【\s*(\d{1,2})(?:†[^】]*)?】/g, '[$1]').replace(/\[(\d{1,2})†[^\]]*\]/g, '[$1]');
    for (const para of text.replace(/\*\*/g, '').split(/\n{2,}/)) {
      if (!para.trim()) continue;
      const p = box.appendChild(el('p'));
      let at = 0;
      for (const m of para.matchAll(CITE)) {
        p.append(para.slice(at, m.index));
        for (const n of m[1].split(',').map(Number)) {
          const s = sources.find((x) => x.n === n);
          if (s && local(s.url)) p.appendChild(link('cite', `[${n}]`, s.url)).setAttribute('aria-label', `Source ${n}: ${s.title}`);
          else p.append(`[${n}]`);
        }
        at = m.index + m[0].length;
      }
      p.append(para.slice(at));
    }
  }

  function busy(on, force) {
    const had = force || document.activeElement === (on ? go : stop);
    go.hidden = on;
    stop.hidden = !on;
    if (had) (on ? stop : ta).focus();
  }

  async function ask(q, typed) {
    q = String(q || '').trim().slice(0, MAX);
    if (!q || ctrl) return;
    asked.add(q);
    if (typed || ta.value.trim() === q) (ta.value = ''), counted(); // a chip keeps an unrelated draft
    const fromChip = !!document.activeElement.closest('.ask-next');
    log.querySelectorAll('.ask-next').forEach((n) => n.remove());
    const turn = log.appendChild(el('div', 'ask-turn'));
    const qp = el('p', 'ask-q');
    qp.append(el('span', 'visually-hidden', 'You asked: '), q);
    const meta = el('p', 'ask-meta', SITEKEY ? 'Checking…' : 'Reading…');
    const box = el('div', 'ask-a');
    turn.append(qp, meta, box);
    turn.scrollIntoView({ block: 'nearest' });
    say(meta.textContent);
    ctrl = new AbortController();
    busy(true, fromChip);
    let text = '', sources = [], pages = [], end, err, raf = 0;
    try {
      let turnstileToken;
      if (SITEKEY) {
        const stopped = new Promise((_, no) => ctrl.signal.addEventListener('abort', () => no(new DOMException('Stopped', 'AbortError')), { once: true }));
        turnstileToken = await Promise.race([getToken(), stopped]);
      }
      meta.textContent = 'Reading…';
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: q, history: history.slice(-2), turnstileToken }),
        signal: ctrl.signal,
      });
      await readEvents(res.body, (ev, d) => {
        if (ev === 'sources') {
          sources = d;
          pages = [...new Set(d.slice(1).map((s) => s.title.split(' — ')[0]))];
          meta.textContent = pages.length ? `Reading: ${pages.join(' · ')}` : '';
        } else if (ev === 'token') {
          text += d.t;
          // One redraw per frame, as plain text: links are added once the answer is complete.
          raf = raf || requestAnimationFrame(() => {
            raf = 0;
            const near = log.scrollHeight - log.scrollTop - log.clientHeight < 60;
            render(box, text, []);
            if (near) log.scrollTop = log.scrollHeight;
          });
        } else if (ev === 'done') end = d;
        else if (ev === 'error') err = d;
      });
      if (!end && !err) err = { code: 'network' };
    } catch (e) {
      err = { code: e.name === 'AbortError' ? 'stopped' : !navigator.onLine ? 'offline' : e.message === 'turnstile' ? 'turnstile' : 'network' };
      if (err.code === 'stopped' && window.turnstile && wid != null) window.turnstile.reset(wid);
    }
    cancelAnimationFrame(raf);
    ctrl = null;
    busy(false);
    const near = log.scrollHeight - log.scrollTop - log.clientHeight < 80;
    if (pages.length && text) meta.textContent = `Read: ${pages.join(' · ')}`;
    else meta.remove();

    if (text) {
      render(box, text, sources);
      if (end && end.truncated) turn.append(el('p', 'ask-meta', 'Answer cut short. Ask a narrower question for the rest.'));
      if (!(end && end.fixed)) turn.append(el('p', 'ask-label', "AI answer from this site's pages; can be wrong."));
      const cited = nums(text).map((n) => sources.find((s) => s.n === n)).filter((s) => s && local(s.url));
      if (cited.length && !(end && end.declined)) {
        const ol = turn.appendChild(el('ol', 'ask-srcs'));
        for (const s of cited) {
          const kind = s.url.startsWith('/work/') ? 'Case study' : 'This site';
          ol.appendChild(el('li')).append(el('span', 'ask-meta', `[${s.n}] ${kind}`), link('', `${s.title.replace(' — ', ' · ')} →`, s.url));
        }
      }
    }
    const again = err && !/stopped|limit/.test(err.code);
    if (err) {
      const m = err.code === 'stopped' ? 'Stopped.' : err.message || MSG[err.code] || MSG.network;
      turn.append(el('p', err.code === 'stopped' ? 'ask-meta' : 'ask-msg', m));
      if (!/stopped|rate/.test(err.code)) turn.append(mail());
      say(m);
      if (again && !ta.value.trim()) (ta.value = q), counted(); // Enter, or the chip below, tries again
    } else {
      if (end.declined) turn.append(mail());
      history.push({ q, a: text.slice(0, 600) });
      say(`Answer: ${text.replace(CITE, '')}${end.truncated ? ' Answer cut short.' : ''}`);
    }
    const next = all.filter((x) => !asked.has(x)).slice(0, 3);
    if (again) log.appendChild(el('div', 'ask-next')).appendChild(el('button', 'ask-chip', 'Try again')).dataset.q = q;
    else if (next.length && (!err || err.code === 'stopped')) {
      const row = el('div', 'ask-chips');
      log.appendChild(el('div', 'ask-next')).append(el('p', 'ask-meta', 'Try next'), row);
      for (const x of next) row.appendChild(el('button', 'ask-chip', x)).dataset.q = x;
    }
    if (near) log.scrollTop = log.scrollHeight;
  }

  async function readEvents(body, on) {
    const reader = body.getReader();
    const dec = new TextDecoder();
    let buf = '';
    for (let r; !(r = await reader.read()).done; ) {
      buf += dec.decode(r.value, { stream: true });
      for (let i; (i = buf.indexOf('\n\n')) >= 0; buf = buf.slice(i + 2)) {
        const m = /^event: (.+)\ndata: (.*)$/m.exec(buf.slice(0, i));
        if (m) on(m[1], JSON.parse(m[2]));
      }
    }
  }

  // Turnstile loads on first open; each question gets a fresh, normally invisible token. One
  // 30-second timeout covers loading the script and the check.
  function loadTurnstile() {
    return new Promise((ok, no) =>
      document.head.append(Object.assign(el('script'), {
        async: true,
        src: 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit',
        onload: () => (window.turnstile ? ok(window.turnstile) : no(Error('turnstile'))),
        onerror: () => no(Error('turnstile')),
      }))
    );
  }
  function getToken() {
    if (!ts) loadTs();
    const run = (async () => {
      const t = await ts.catch(() => Promise.reject(Error('turnstile')));
      const p = new Promise((ok, no) => (pend = { ok, no }));
      if (wid == null) {
        wid = t.render($('[data-ask-ts]'), {
          sitekey: SITEKEY, action: 'ask', execution: 'execute', appearance: 'interaction-only',
          callback: (k) => pend.ok(k), 'error-callback': () => pend.no(Error('turnstile')),
        });
      } else t.reset(wid);
      t.execute(wid);
      return p;
    })();
    return Promise.race([run, new Promise((_, no) => setTimeout(() => no(Error('turnstile')), 30000))]);
  }
}
