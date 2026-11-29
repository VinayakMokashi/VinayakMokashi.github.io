// Some models cite in their own format while streaming, e.g. 【2】, 【2†L1-L4】 or [2†L1-L4].
// This turns those into the plain [2] the drawer links, holding back only the few characters of a
// marker that is still being streamed.
const FULL = /【\s*(\d{1,2})(?:†[^】]*)?】/g;
const DAGGER = /\[(\d{1,2})†[^\]]*\]/g;

export function normalizeCites(s) {
  return String(s).replace(FULL, '[$1]').replace(DAGGER, '[$1]');
}

export function createCiteNormalizer(push) {
  let buf = '';
  const out = (s) => {
    if (s) push(normalizeCites(s));
  };
  return {
    push(t) {
      buf += t;
      let hold = -1;
      const a = buf.lastIndexOf('【');
      if (a !== -1 && buf.indexOf('】', a) === -1 && buf.length - a < 40) hold = a;
      const b = buf.lastIndexOf('[');
      if (b !== -1 && buf.indexOf(']', b) === -1 && buf.length - b < 40 && /^\[\d{0,2}(?:†[^\]]*)?$/.test(buf.slice(b))) {
        hold = hold === -1 ? b : Math.min(hold, b);
      }
      if (hold === -1) {
        out(buf);
        buf = '';
      } else {
        out(buf.slice(0, hold));
        buf = buf.slice(hold);
      }
    },
    end() {
      out(buf);
      buf = '';
    },
  };
}
