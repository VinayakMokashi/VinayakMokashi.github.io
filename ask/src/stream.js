// Parses the model's server-sent events from Workers AI. Two payload shapes occur:
//   classic Workers AI:  data: {"response":"Hel","p":"..."}
//   OpenAI-style chunk:  data: {"choices":[{"delta":{"content":"Hel"}}]}
// Reasoning fields (delta.reasoning_content, delta.reasoning, reasoning events) are ignored.
// "data: [DONE]" ends the stream.

// Splits a byte stream into SSE events. push() takes decoded text; onData gets each event's
// data (multi-line data joined with "\n").
export function createSSEParser(onData) {
  let buf = '';
  let data = [];
  const line = (l) => {
    if (l === '') {
      if (data.length) onData(data.join('\n'));
      data = [];
    } else if (l.startsWith('data:')) {
      data.push(l.slice(l[5] === ' ' ? 6 : 5));
    }
    // comments (":") and the event/id/retry fields are not needed here
  };
  return {
    push(text) {
      buf += text;
      let i;
      while ((i = buf.search(/\r\n|\r|\n/)) >= 0) {
        if (buf[i] === '\r' && i === buf.length - 1) break; // wait: "\r" may be half of "\r\n"
        const n = buf[i] === '\r' && buf[i + 1] === '\n' ? 2 : 1;
        line(buf.slice(0, i));
        buf = buf.slice(i + n);
      }
    },
    end() {
      if (buf) line(buf.replace(/\r$/, ''));
      buf = '';
      line('');
    },
  };
}

// Reads one event's data. Returns { done } for [DONE], { error } for an in-stream error,
// otherwise { text, finish } where text is the visible answer text (possibly '').
export function readEvent(raw) {
  const s = raw.trim();
  if (s === '[DONE]') return { done: true };
  let o;
  try {
    o = JSON.parse(s);
  } catch {
    return { text: '' };
  }
  if (!o || typeof o !== 'object') return { text: '' };
  if (o.error || (Array.isArray(o.errors) && o.errors.length)) return { error: o.error || o.errors[0] };
  if (typeof o.response === 'string') return { text: o.response };
  const c = Array.isArray(o.choices) ? o.choices[0] : null;
  if (c) {
    const d = c.delta || {};
    const text = typeof d.content === 'string' ? d.content : typeof c.text === 'string' ? c.text : '';
    return { text, finish: c.finish_reason || null };
  }
  if (o.type === 'response.output_text.delta' && typeof o.delta === 'string') return { text: o.delta };
  if (o.type === 'response.completed' || o.type === 'response.incomplete') {
    const reason = o.response && o.response.incomplete_details && o.response.incomplete_details.reason;
    return { text: '', finish: reason === 'max_output_tokens' ? 'length' : 'stop' };
  }
  return { text: '' };
}

// Reads a Workers AI streaming result and calls onText for each piece of answer text.
// Resolves to { finish } when the stream ends or [DONE] arrives.
export async function readModelStream(stream, onText) {
  const reader = stream.getReader();
  const dec = new TextDecoder();
  let finish = null;
  let done = false;
  let failure = null;
  const parser = createSSEParser((raw) => {
    if (done || failure) return;
    const ev = readEvent(raw);
    if (ev.done) done = true;
    else if (ev.error) failure = ev.error;
    else {
      if (ev.finish) finish = ev.finish;
      if (ev.text) onText(ev.text);
    }
  });
  try {
    while (!done && !failure) {
      const { value, done: eof } = await reader.read();
      if (eof) break;
      parser.push(typeof value === 'string' ? value : dec.decode(value, { stream: true }));
    }
    if (!done && !failure) {
      parser.push(dec.decode());
      parser.end();
    }
  } catch (e) {
    // onText throws when the visitor has gone (Stop or a closed tab): stop the model too.
    reader.cancel().catch(() => {});
    throw e;
  }
  if (done || failure) reader.cancel().catch(() => {});
  if (failure) {
    const msg = typeof failure === 'string' ? failure : failure.message || JSON.stringify(failure);
    throw Object.assign(new Error(msg), { upstream: failure });
  }
  return { finish };
}

// Non-streaming results (if a model ignores stream: true) come back as an object.
export function textFromResult(r) {
  if (!r || typeof r !== 'object') return '';
  if (typeof r.response === 'string') return r.response;
  const m = r.choices && r.choices[0] && r.choices[0].message;
  return m && typeof m.content === 'string' ? m.content : '';
}
