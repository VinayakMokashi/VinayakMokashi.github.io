import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSSEParser, readEvent, readModelStream, textFromResult } from '../src/stream.js';

const enc = new TextEncoder();

// A ReadableStream that delivers the given strings as UTF-8 byte chunks.
function byteStream(parts, onCancel) {
  let i = 0;
  return new ReadableStream({
    pull(c) {
      if (i < parts.length) c.enqueue(enc.encode(parts[i++]));
      else c.close();
    },
    cancel() {
      if (onCancel) onCancel();
    },
  });
}

// Splits a string into pieces of the given size, in bytes, cutting through multi-byte characters.
function byteChunks(s, size) {
  const bytes = enc.encode(s);
  const out = [];
  for (let i = 0; i < bytes.length; i += size) out.push(bytes.slice(i, i + size));
  return out;
}

async function collect(stream) {
  let text = '';
  const r = await readModelStream(stream, (t) => (text += t));
  return { text, ...r };
}

test('classic Workers AI events: data: {"response": ...}', async () => {
  const sse = 'data: {"response":"Vinayak "}\n\ndata: {"response":"built it [2]."}\n\ndata: {"response":"","usage":{"prompt_tokens":10}}\n\ndata: [DONE]\n\n';
  const { text, finish } = await collect(byteStream([sse]));
  assert.equal(text, 'Vinayak built it [2].');
  assert.equal(finish, null);
});

test('OpenAI-style chunks: choices[0].delta.content, with reasoning ignored', async () => {
  const ev = (o) => `data: ${JSON.stringify(o)}\n\n`;
  const sse =
    ev({ choices: [{ index: 0, delta: { role: 'assistant', reasoning_content: 'Let me think about sources.' } }] }) +
    ev({ choices: [{ index: 0, delta: { reasoning: 'more private reasoning' } }] }) +
    ev({ choices: [{ index: 0, delta: { content: 'He scored ' } }] }) +
    ev({ choices: [{ index: 0, delta: { content: '0.68 [1].', reasoning_content: null } }] }) +
    ev({ choices: [{ index: 0, delta: {}, finish_reason: 'length' }], usage: { completion_tokens: 500 } }) +
    'data: [DONE]\n\n';
  const { text, finish } = await collect(byteStream([sse]));
  assert.equal(text, 'He scored 0.68 [1].');
  assert.equal(finish, 'length');
});

test('stops at [DONE] and cancels the upstream stream', async () => {
  let cancelled = false;
  const sse = 'data: {"response":"kept"}\n\ndata: [DONE]\n\ndata: {"response":" never shown"}\n\n';
  const { text } = await collect(byteStream([sse, 'data: {"response":"late"}\n\n'], () => (cancelled = true)));
  assert.equal(text, 'kept');
  assert.equal(cancelled, true);
});

test('handles events split at any byte, CRLF line ends, comments and multi-line data', async () => {
  const sse =
    ': keep-alive comment\r\n\r\n' +
    'event: message\r\ndata: {"response":"Café – naïve résumé ✓ "}\r\n\r\n' +
    'data: {"choices":[{"delta":\ndata: {"content":"two-line event"}}]}\n\n' +
    'data: {"response":" end"}\r\r' +
    'data: [DONE]\n\n';
  for (const size of [1, 2, 3, 7, 64]) {
    let i = 0;
    const parts = byteChunks(sse, size);
    const stream = new ReadableStream({
      pull(c) {
        if (i < parts.length) c.enqueue(parts[i++]);
        else c.close();
      },
    });
    const { text } = await collect(stream);
    assert.equal(text, 'Café – naïve résumé ✓ two-line event end', `chunk size ${size}`);
  }
});

test('a stream without [DONE] still flushes its last event', async () => {
  const { text } = await collect(byteStream(['data: {"response":"a"}\n\n', 'data: {"response":"b"}']));
  assert.equal(text, 'ab');
});

test('Responses-style deltas are read; reasoning events are not', async () => {
  const ev = (o) => `data: ${JSON.stringify(o)}\n\n`;
  const sse =
    ev({ type: 'response.reasoning_text.delta', delta: 'hidden' }) +
    ev({ type: 'response.output_text.delta', delta: 'Visible' }) +
    ev({ type: 'response.completed', response: {} });
  const { text, finish } = await collect(byteStream([sse]));
  assert.equal(text, 'Visible');
  assert.equal(finish, 'stop');
});

test('an error inside the stream is thrown, keeping its payload', async () => {
  const sse = 'data: {"response":"partial"}\n\ndata: {"error":"3036: You have used up your daily free allocation of 10,000 neurons."}\n\n';
  let text = '';
  await assert.rejects(readModelStream(byteStream([sse]), (t) => (text += t)), /daily free allocation/);
  assert.equal(text, 'partial');
});

test('an exception from the consumer (visitor gone) cancels the model stream', async () => {
  let cancelled = false;
  const stream = byteStream(['data: {"response":"a"}\n\n', 'data: {"response":"b"}\n\n'], () => (cancelled = true));
  await assert.rejects(
    readModelStream(stream, () => {
      throw new Error('client closed');
    }),
    /client closed/
  );
  assert.equal(cancelled, true);
});

test('readEvent ignores junk and parser handles a bare data line at the end', () => {
  assert.deepEqual(readEvent('not json'), { text: '' });
  assert.deepEqual(readEvent('[DONE]'), { done: true });
  assert.deepEqual(readEvent('{"response":null,"tool_calls":[]}'), { text: '' });
  const got = [];
  const p = createSSEParser((d) => got.push(d));
  p.push('data:no-space\n\ndata: x');
  p.end();
  assert.deepEqual(got, ['no-space', 'x']);
});

test('textFromResult reads non-streamed results in both shapes', () => {
  assert.equal(textFromResult({ response: 'classic' }), 'classic');
  assert.equal(textFromResult({ choices: [{ message: { content: 'openai' } }] }), 'openai');
  assert.equal(textFromResult(null), '');
});
