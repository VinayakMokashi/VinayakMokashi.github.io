# Ask this site

A Cloudflare Worker that answers visitors' questions about this site from the site's own pages and claims registry, citing them as [1], [2]. It runs on the **Workers Free plan** with **Workers AI's free allocation** (10,000 neurons a day, reset at 00:00 UTC). On the Free plan, requests past the allocation fail with an error instead of being billed, so it costs nothing. The drawer then says Ask has used today's allowance and gives Vinayak's email.

## How it works

1. `../scripts/build-ask-corpus.mjs` reads the built site (`../dist/**/*.html`) and `../src/data/claims.json`. It writes `src/corpus.json`:
   - page sections from each `<main>`, split at h2/h3 and chunked to about 350 tokens;
   - one chunk per claim that a page cites, linked to that section (claims no page cites are left out, except profile claims);
   - a short profile;
   - a precomputed BM25 index.
   Elements marked `data-ask-skip`, `hidden` or `aria-hidden="true"` are left out, as are citation markers. `data-ask-profile` marks the profile text; without it, the profile is composed from the home page and the profile claims. Pages that cite a pending re-run figure carry that note on every chunk.
2. `POST /ask` checks the origin, size, rate limit and Turnstile token. It then scores the question's terms against the index, which takes well under a millisecond of CPU (the Free plan allows 10 ms). The model gets the profile plus the best 6 chunks (at most 2,400 tokens) and the rules in `src/prompt.js`.
3. The answer streams back as server-sent events. The drawer (`../src/components/AskDrawer.astro`, `../src/scripts/ask.js`) renders it as text only and links each [n] to its source.

| Endpoint | Body / reply |
| --- | --- |
| `POST /ask` | `{question, history?, turnstileToken?}`. `question` is at most 400 characters. `history` is at most 2 earlier `{q, a}` turns, used as context and never as a source. |
| | Events: `sources` `[{n, title, url}]`, `token` `{t}`, `done` `{declined, truncated, fixed}`, `error` `{code, message}` |
| `GET /health` | `{ok, model}` |
| anything else | 404 |

**Error codes:**

| Code | When |
| --- | --- |
| `rate` | More than about 5 questions in 60 s from one IPv4 address or IPv6 /64 |
| `limit` | The daily allocation is used up (Workers AI error 3036, formerly 4006) |
| `turnstile` | The bot check failed, or no Turnstile secret is configured |
| `bad_request` | The request couldn't be read |
| `upstream` | Any other model error |

Questions about pay get a fixed reply without calling the model.

**Optional deny-list, kept in a Worker secret.** `BLOCKED_HASHES` holds comma-separated hashes of names that should never appear in a question sent to the model or in an answer; matches are replaced with "that company". The list is never stored in this repo.
- `node scripts/hash-names.mjs` reads names from standard input (end with Ctrl+D, or Ctrl+Z then Enter on Windows) and prints the hashes, so the names are never written to a file.
- The corpus build reads the same list from `ASK_BLOCKED_HASHES` or `ask/.dev.vars`, fails if any chunk matches, and warns when no list is configured.

## Model

`MODEL` in `wrangler.jsonc` defaults to `@cf/openai/gpt-oss-120b`.
- Its model page documents a `messages` input with `stream: true` and `max_tokens`. The Workers AI changelog (17 Feb 2026) says it accepts Chat Completions input, alongside `prompt` and Responses-style `input`.
- It reasons before answering, and reasoning counts as output tokens. So the Worker sends `reasoning_effort: "low"` (`REASONING_EFFORT`). If the model rejects that field, the Worker retries once without it.
- The stream parser reads both shapes Workers AI uses: classic `data: {"response": …}` and OpenAI-style `choices[0].delta.content`. It ignores reasoning fields and stops at `[DONE]`.

Prompts measured on the real corpus run about 1,400–2,900 tokens. `max_tokens` is 500.

| Model (`MODEL`) | Neurons per M tokens (in / out) | Neurons per question | Questions a day |
| --- | --- | --- | --- |
| `@cf/openai/gpt-oss-120b` (default) | 31,818 / 68,182 | about 100–145 | about 70–100 |
| `@cf/meta/llama-4-scout-17b-16e-instruct` | 24,545 / 77,273 | about 80–105 | about 95–120 |
| `@cf/google/gemma-4-26b-a4b-it` (thinking turned off by the Worker) | 9,091 / 27,273 | about 30–40 | about 250–330 |

To switch models, change `MODEL` and redeploy.

## Commands (run in `ask/`)

| Command | What it does |
| --- | --- |
| `npm install` | Installs Wrangler 4.169.1 (the only dependency) |
| `npm test` | Unit and end-to-end tests with `node --test`, no other packages |
| `npm run corpus` | Rebuilds `src/corpus.json` from `../dist` (run `npm run build` at the repo root first) |
| `npm run check` | Bundles without deploying (`wrangler deploy --dry-run --outdir .wrangler/dry`); rebuilds the corpus first |
| `npm run deploy` | `wrangler deploy` (needs `wrangler login`); rebuilds the corpus first |

For `npx wrangler dev`, put `ALLOW_NO_TURNSTILE=1` (and, if you use one, `BLOCKED_HASHES=…`) in `ask/.dev.vars`. That file is gitignored; never set `ALLOW_NO_TURNSTILE` on the deployed Worker.

## One-time Cloudflare setup

1. **Create a free Cloudflare account** at dash.cloudflare.com. Stay on the Workers Free plan; no payment method is needed.
2. **Log in from Wrangler.** In `ask/`, run `npx wrangler login` and approve the browser prompt.
3. **Choose a workers.dev subdomain.** In the dashboard, go to Workers & Pages and select **Change** next to **Your subdomain**. The Worker's address becomes `https://ask.<subdomain>.workers.dev`.
4. **Add Turnstile (required).** In the dashboard, go to Turnstile > Add widget. Set the hostname to `vinayakmokashi.github.io` and the mode to Invisible. Then, in `ask/`, run `npx wrangler secret put TURNSTILE_SECRET` and paste the secret key. Without this secret the Worker refuses every question.
5. **Optional deny-list.** In `ask/`, run `node scripts/hash-names.mjs`, type the names, end the input, then run `npx wrangler secret put BLOCKED_HASHES` and paste the printed line.
6. **Deploy** (next section).
7. **Set the site's build variables and rebuild the site.** Set `PUBLIC_TURNSTILE_SITE_KEY=<site key>` and `PUBLIC_ASK_URL=https://ask.<subdomain>.workers.dev`. Without `PUBLIC_ASK_URL`, the site has no Ask buttons.

## Deploy

From the repo root:

```
npm run build
cd ask
npx wrangler deploy
```

The deploy rebuilds `src/corpus.json` from `../dist` (the `build` command in `wrangler.jsonc`), so build the site first. Redeploy whenever the site's content changes.

After the first deploy:
- `GET https://ask.<subdomain>.workers.dev/health` should return `{"ok":true,"model":"@cf/openai/gpt-oss-120b"}`.
- Ask two or three starter questions on the live site.
  - If answers come back cut short or empty, raise `MAX_TOKENS` (for example to 700) or set `REASONING_EFFORT` to `""`.
  - If an answer shows the model's reasoning, switch `MODEL` to Llama 4 Scout.
- Neuron use is under Dashboard > AI > Workers AI.

## Privacy

- `observability` is off, so Cloudflare keeps no request logs for this Worker. The code logs nothing: no IPs, no questions.
- The visitor's IP is used only as the rate-limit key, after hashing (an IPv6 address by its /64), and is sent to Cloudflare's Turnstile siteverify check.
- Questions and history are sent to Workers AI to be answered and are not stored here. The gpt-oss-120b model page lists zero data retention.
- Wrangler itself sends anonymous usage telemetry. `npx wrangler telemetry disable` turns it off.
