---
title: "Filings Research Copilot"
slug: "filings-research-copilot"
one_line: "A deployed LangGraph copilot for questions about public companies. Annual figures come from SQL over XBRL facts; explanations come from filing pages, each sentence checked against the page it cites."
status: "Deployed · Cloud Run"
dates: "Oct – Nov 2026"
stack: ["Python", "LangGraph", "Qdrant", "bge-small embeddings", "Text-to-SQL over XBRL facts (text2sql-analyst)", "LiteLLM", "gpt-oss-120b, Qwen3.8 27B and gpt-oss-20b on Groq and Cerebras", "FastAPI", "Streamlit", "MCP server", "Terraform", "Cloud Run", "GitHub Actions"]
links: { demo: "https://ui-499690143794.asia-south1.run.app", project_page: "https://vinayakmokashi.github.io/filings-research-copilot/", code: "https://github.com/VinayakMokashi/filings-research-copilot" }
headline_claims: ["filings.heldout-correctness", "filings.heldout-baseline", "filings.heldout-paired", "filings.heldout-figure-questions", "filings.heldout-faithfulness", "filings.regression-run-cost"]
order: 1
home_metric: "filings.heldout-correctness"
home_metric_value: "0.68"
home_metric_label: "correct on 50 held-out FinanceBench questions (95% interval 0.56–0.80); level with the doc agent alone at 0.66"
---

<figure class="cs-video">
<video controls muted playsinline preload="none" poster="/media/filings-demo-2026-11-25-poster.webp" width="1280" height="800" aria-label="Demo video: one question on the live service, 66 seconds, no sound">
<source src="/media/filings-demo-2026-11-25.mp4" type="video/mp4">
<p data-ask-skip>This browser can’t play the video: <a href="/media/filings-demo-2026-11-25.mp4">download it (MP4, 1 MB)</a>.</p>
</video>
<figcaption>One question on the live service, recorded on 25 Nov 2026 without sound: each step is named as it runs, then the answer arrives after about 25 s (the wait is sped up here) with its citations, a chart of the query’s rows, the SQL and a cited 10-K page opened in place; it ends on the web UI’s results page as it read that day [[filings.demo-video]]. The question and the answer, in text, are in the home page’s <a href="/#run">recorded run</a>.</figcaption>
</figure>

## TL;DR

- **Problem:** Questions about public companies mix reported figures with explanations in long filings, and a wrong number or uncited claim is worse than no answer.
- **What I built:** A LangGraph copilot. A router sends each question to a data agent (read-only Text-to-SQL over XBRL facts), a doc agent (search over filing pages) or both; a validator checks each sentence of a text answer against the sources it cites (a sentence of fact that cites nothing fails), sending failures back at most twice [[filings.validator-design]].
- **Result vs baseline:** On 50 held-out FinanceBench questions [[filings.heldout-split]], 0.68 [0.56–0.80] correct [[filings.heldout-correctness]] against 0.66 [0.52–0.78] for the doc agent alone [[filings.heldout-baseline]]. Paired difference +0.02 [−0.08, +0.12], p = 1.00 [[filings.heldout-paired]]: level, not better.
- **Where it leads (not significant):** figure questions, 16 of 17 right against 13 of 17 (p = 0.38) [[filings.heldout-figure-questions]]; text answers fully supported by their citations, 0.74 against 0.56 (n = 27, p = 0.06) [[filings.heldout-faithfulness]].
- **Cost:** $0.0047 a held-out question at list prices [[filings.cost-per-question]]. A full 100-question regression run cost $0.76 on 22 Nov 2026, under a hard $1.20 cap [[filings.regression-run-cost]], and is now scheduled weekly [[filings.regression-schedule]]; the first weekly run, on 29 Nov, also cost $0.76 [[filings.nov29-run-cost]].
- **Dates · stack:** Oct – Nov 2026 [[filings.dates]]. LangGraph · Qdrant · Text-to-SQL · MCP · LiteLLM · FastAPI · Terraform · Cloud Run · GitHub Actions [[filings.stack]]

## What this is, and what it isn't

**It is**

- Deployed: a public web UI and MCP server on Cloud Run, with quotas and a monthly spend cap [[filings.deployed-status]]
- Grounded in two sources: XBRL figures for 40 public companies [[filings.company-coverage]] and the text of 84 SEC filings from 32 of them [[filings.doc-corpus]]
- Tested once on held-out questions [[filings.heldout-split]], with a dev-set regression run scheduled weekly [[filings.regression-schedule]]

**It isn't**

- A product with real users: online signals come from my own canary questions [[filings.no-real-users]]
- More accurate than a simpler single-agent baseline (the doc agent alone): on correctness the two are level [[filings.heldout-paired]]
- A database of quarterly or segment figures: the facts are annual, whole-company values, so those questions go to the filings' text [[filings.company-coverage]]
- Financial advice: the router declines it [[filings.router-design]]

## How it works

1. **Read the question.** A follow-up is rewritten to stand alone; the company, period and form are resolved to filings.
2. **Route it.** An LLM router (gpt-oss-120b) picks the data agent, the doc agent, both, a brief-writing crew, a small-talk reply, or a decline (advice, off-topic).
3. **Figures from SQL.** The data agent (my text2sql-analyst project) runs one read-only SELECT over XBRL facts, so the database does the arithmetic, and returns the SQL, rows and a chart; if it finds nothing, the doc agent takes over.
4. **Reasons from pages.** The doc agent rewrites the question three ways (multi-query, HyDE, decomposition), searches page-sized chunks in Qdrant and answers from numbered sources. The rewrites lifted dev recall@10 of evidence pages from 0.570 to 0.722 [0.63–0.81] [[filings.retrieval-rewrites]].
5. **Check before showing.** A third model (gpt-oss-20b) checks each sentence of a doc or hybrid answer against the sources it cites, filing pages or the hybrid's query result; a sentence of fact that cites nothing fails. A failing answer is revised at most twice, then cut to what holds or declined [[filings.validator-design]].
6. **Serve and watch.** FastAPI streams each step to a Streamlit UI and an MCP server. LiteLLM tries Groq's free tier, then a capped paid provider. Terraform defines four Cloud Run services that scale to zero [[filings.deployed-status]]; GitHub Actions is scheduled to re-run the dev-set evaluation weekly, and a daily canary queries the live API [[filings.regression-schedule]].

## Results

**Held-out test:** 50 FinanceBench questions from 12 companies never used in tuning, used once, at the end [[filings.heldout-split]]. Qwen3.8 27B judges correctness with a rubric that counts figures as equal within 1% or at the reference's precision, reading figure distances computed in code; brackets are 95% bootstrap intervals [[filings.eval-method]].

| Measure | n | Copilot | Doc agent alone | Paired difference |
|---|---|---|---|---|
| Correct | 50 | 0.68 [0.56–0.80] [[filings.heldout-correctness]] | 0.66 [0.52–0.78] [[filings.heldout-baseline]] | +0.02 [−0.08, +0.12], p = 1.00 [[filings.heldout-paired]] |
| Figure questions correct | 17 | 16 | 13 | +0.18 [−0.06, +0.41], p = 0.38 [[filings.heldout-figure-questions]] |
| Text answers fully supported by their citations | 27 | 0.74 [0.56–0.89] | 0.56 [0.37–0.74] | +0.19 [+0.04, +0.33], p = 0.06 [[filings.heldout-faithfulness]] |

The copilot gained 4 questions and lost 3; all 4 gains were figure questions answered through SQL [[filings.heldout-paired]]. On faithfulness, 5 questions moved its way and none the other, too few for p < 0.05 [[filings.heldout-faithfulness]]. On dev, counting the answers the data agent handed on, the gap was 0.82 against 0.49 (n = 55) [[filings.dev-faithfulness]]; counted that way, test's was 0.75 against 0.57 (n = 28, p = 0.067) [[filings.heldout-faithfulness]], so it shrank on new companies.

**Scheduled regression:** a GitHub Actions run of the copilot's code on the 100 dev questions, with both judges and the routing and SQL sets; it does not call the live service. The first complete full run (22 Nov 2026) scored 0.66 [0.57–0.75] [[filings.regression-run-score]] and spent $0.76 of its $1.20 cap [[filings.regression-run-cost]], and it became the first regression baseline; each complete weekly run becomes the next. After 25 Nov the schedule moved to one full run a week [[filings.regression-schedule]]. The first weekly run (29 Nov) scored 0.65 [0.56–0.74], level with 22 Nov question by question (−0.01, p = 1.00; no regression flagged) [[filings.nov29-run-score]], and also spent $0.76 [[filings.nov29-run-cost]].

## What didn't work

**The first copilot lost to its own component.** On the 100 dev questions:

| System | Correct | vs doc agent alone |
|---|---|---|
| Doc agent alone | 0.65 [0.55–0.74] [[filings.dev-doc-agent]] | |
| Copilot v1 | 0.49 [0.39–0.59] [[filings.dev-v1-correctness]] | −0.16 [−0.25, −0.08], p < 0.001 [[filings.dev-v1-vs-doc]] |
| Copilot v2 | 0.65 [0.56–0.74] [[filings.dev-v2-correctness]] | +0.00 [−0.05, +0.06], p = 1.00 [[filings.dev-v2-vs-doc]] |

Of the 19 questions v1 lost, 10 were analyst questions routed to the data agent, which declined them or computed the wrong figure; 6 were right drafts broken by the validator's revisions [[filings.dev-v1-loss-causes]]. Version 2 changed only what those losses pointed at: a data-to-doc handoff, a router prompt that knows the database's annual, whole-company grain, labelled assessments, and no revision that turns an answer into a refusal. It gained 0.16 over v1 (p < 0.001) [[filings.dev-v2-vs-v1]]. Those rules came from dev losses; only the held-out test shows whether they generalise.

**Standard RAG upgrades didn't help here.** On top of the rewrites, BM25 hybrid search (recall@10 0.697) and a cross-encoder reranker (0.650, 0.692) scored below dense search alone (0.722), none significantly [[filings.retrieval-no-gain]]. The questions name their filing, so finding it mattered more than reranking.

## Limits

- 50 held-out questions give intervals of about ±0.13; an exact binomial interval for 34 of 50 is slightly wider, 0.53–0.80 [[filings.exact-interval]].
- The judge agreed with all 41 reference labels: labels from a Claude model, not a person [[filings.judge-agreement]]. A human check is pending.
- Every correctness and faithfulness result here was judged before 3 Dec 2026, when the project fixed how its judge compares figures and how its faithfulness check splits sentences; the held-out split is spent and was not judged again, and the weekly run of 6 Dec is the first planned under the fixes [[filings.repo-state]].
- Faithfulness covers text answers only: the check can't read the data agent's answers, which cite the database as a whole. On the live service, an answer whose check gives no verdict (an unreadable reply, a failed call, or no quota left, the paid fallback's included) goes out marked as unchecked [[filings.unchecked-on-parse-failure]].
- The check is a model and can miss: run over the doc agent's 100 stored dev answers in Oct 2026, before later changes to its prompt, it passed 10 of the 35 the judge found unfaithful [[filings.validator-design]].
- FinanceBench is public (since 2023) and templated [[filings.benchmark-limits]]: memorisation can't be ruled out, and the test shows transfer to new companies, not to every question.
- Answers take about 15–25 s: document questions averaged 14.6 s on the live API (daily canary, 20 questions) [[filings.canary-latency]]; in the recorded hybrid run, the data-and-doc step took 17.5 s of the 19.6 s its eight steps logged, and the answer reached the browser after about 25 s [[filings.demo-step-times]].

## Reproduce

- **Code:** https://github.com/VinayakMokashi/filings-research-copilot (MIT), verified at commit `1ec4d87` (4 Dec 2026); the held-out systems were built at `fb4158f`, the 22 Nov regression run evaluated `0aa056f` and the 29 Nov run `4640f6d` [[filings.repo-state]].
- **Data:** the FinanceBench open-source sample (patronus-ai/financebench at `cc39aeb`, CC BY-NC 4.0), split by company and checksummed; SEC EDGAR XBRL facts for the 40 companies [[filings.data-sources]]. The licence keeps answers out of the repo; ids, verdicts and metrics are committed (`eval/results/`, `eval-history` branch).
- **Check the held-out comparison** from committed per-question files, without model calls:

```bash
uv sync
uv run poe compare-runs eval/results/correctness/doc-agent-v4-cerebras--qwen-3.8-27b-p2/test eval/results/correctness/copilot-v2--qwen-3.8-27b-p2/test --metric correct
```

- **Re-run the copilot:** uv, Docker, Groq and Cerebras keys; steps in `docs/runbooks/running-evaluations.md`.
