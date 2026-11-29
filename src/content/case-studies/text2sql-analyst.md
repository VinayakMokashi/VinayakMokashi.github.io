---
title: "Text2SQL Analyst"
slug: "text2sql-analyst"
one_line: "Ask a SQL database questions in plain English. It answers with read-only SQL on open-weight models, shows its query, and declines what the data can't answer."
status: "Live demo (free tier; may take a minute to wake)"
dates: "Sep – Oct 2026"
stack: ["Python", "sqlglot", "SQLite", "PostgreSQL", "ChromaDB", "FastEmbed (bge-small-en-v1.5)", "Groq (gpt-oss-120b, gpt-oss-20b, Qwen3.8-27B)", "Streamlit", "pytest", "GitHub Actions"]
links: { demo: "https://text2sql-analyst-88gmykwbxbueyfjt6db6px.streamlit.app/", code: "https://github.com/VinayakMokashi/text2sql-analyst" }
headline_claims: ["text2sql.unanswerable-declined", "text2sql.false-refusals", "text2sql.heldout-ex", "text2sql.copilot-data-agent"]
order: 3
home_metric: "text2sql.unanswerable-declined"
home_metric_value: "10/10"
home_metric_label: "unanswerable questions declined before any SQL is written (exact 95% interval 0.69–1.00, n = 10); 0 of 77 answerable questions refused by any of three SQL models"
---

## TL;DR

- **Problem:** People want answers from a database without writing SQL. A model writing SQL can guess a column, run something unsafe or answer what the data can't support; a wrong number is worse than none.
- **What I built:** A retrieval-augmented Text-to-SQL pipeline. It finds the tables a question needs, writes one read-only query, checks it in three layers, and replies with an answer, the rows, a chart when one fits, and the SQL.
- **Result vs baseline:** The default model got all 20 answerable held-out questions right [[text2sql.heldout-ex]], exact 95% interval 0.83–1.00 [[text2sql.heldout-interval]]. The only baselines are its own first runs: on the development set, before three fixes, 41/43, then 43/43, on a set that guided two of them [[text2sql.first-run-baseline]].
- **Main finding:** On these three sets it declined rather than guessed. Unanswerable questions were declined before any SQL was written, 10 of 10 [[text2sql.unanswerable-declined]] (exact 95% interval 0.69–1.00 [[text2sql.decline-interval]]), all at table selection [[text2sql.declines-at-table-selection]]; 0 of 77 answerable questions were refused by any of three SQL models [[text2sql.false-refusals]].
- **Where it's used:** The filings copilot's data agent runs this pipeline, pinned at `d5420f1` [[text2sql.copilot-data-agent]].
- **Cost or scale:** Open-weight models on Groq's free tier [[text2sql.open-weight-models]]; the SQL step averages 1.14–1.17 s with the default model [[text2sql.sql-latency]].
- **Dates · stack:** Sep – Oct 2026 [[text2sql.dates]]. Python · sqlglot · SQLite and PostgreSQL · ChromaDB · Groq · Streamlit · GitHub Actions.

## What this is, and what it isn't

**It is**
- A Text-to-SQL pipeline that answers in plain English, with its SQL one click away [[text2sql.pipeline-design]]
- Read-only by design, in three independent layers [[text2sql.guardrails]]
- Evaluated on 87 self-written questions, with a per-question log behind every number [[text2sql.eval-sets]]

**It isn't**
- A benchmark score: a BIRD harness was removed unfinished, so there is no public-benchmark number [[text2sql.no-public-benchmark]]
- Tested at scale: the schemas have 11 and 15 tables [[text2sql.schema-sizes]]
- Proof on unseen data by itself: both databases are famous, and one model used a table from memory [[text2sql.memorized-join]]
- Evaluated on PostgreSQL: queries run there, but the question sets ran on SQLite only [[text2sql.postgres-support]]

## How it works

1. **Index once.** An LLM describes each table in two or three sentences, since column names alone match questions poorly. Name, columns and description are embedded locally (bge-small) into ChromaDB.
2. **Choose tables.** Vector search returns six candidates. A fast helper model keeps what the question needs, or decides the data can't answer it.
3. **Add join paths.** A shortest-path search over the foreign keys adds bridge tables: revenue per genre needs `Track` between `Genre` and `InvoiceLine`.
4. **Write SQL** from `CREATE TABLE` statements, three sample rows per table and the exact join conditions, or reply `CANNOT_ANSWER`.
5. **Run read-only.** sqlglot accepts a single `SELECT` or `WITH` query that writes nothing. SQLite opens the file read-only behind an authorizer, and limits cap results at 200 rows, values at 1 MB and run time at 10 s [[text2sql.guardrails]]. Errors go back to the model at most twice.
6. **Answer** from the rows plus statistics the app computes itself (totals, shares, first-to-last change), since models are weak at arithmetic over many rows. A conservative rule picks a chart, or none.

Follow-ups are rewritten as standalone questions, and the app shows how [[text2sql.pipeline-design]].

## Results

Final runs, 23 September 2026. One helper model, `qwen3.8-27b`, chose the tables once per question for all three SQL models [[text2sql.shared-table-selection]].

Execution accuracy on answerable questions [[text2sql.dev-ex]] [[text2sql.heldout-ex]] [[text2sql.sakila-ex]]:

| SQL model | Chinook dev (n = 43) | Chinook held-out (n = 20) | Sakila (n = 14) | Avg SQL step |
|---|---|---|---|---|
| gpt-oss-120b (default) | 43/43 | 20/20 | 14/14 | 1.14–1.17 s |
| gpt-oss-20b | 42/43 | 19/20 | 14/14 | 0.76–0.86 s |
| qwen3.8-27b | 43/43 | 20/20 | 14/14 | 0.33–0.35 s |

Latency is model response plus execution, without rate-limit waits [[text2sql.sql-latency]].

- Dev was used for tuning, so it is optimistic; the held-out set was committed to git before its first results [[text2sql.heldout-committed-first]]; Sakila exposed one bug, so it isn't untouched.
- 20/20 has an exact 95% interval of 0.83–1.00 [[text2sql.heldout-interval]]: enough to catch large regressions, too small to separate models near 100%.
- gpt-oss-20b missed a name written last name first and an integer division (below) [[text2sql.gpt-oss-20b-misses]].

Declining and refusing [[text2sql.unanswerable-declined]] [[text2sql.false-refusals]]:

| Questions | Dev | Held-out | Sakila | Total |
|---|---|---|---|---|
| Unanswerable questions declined, before any SQL | 4/4 | 4/4 | 2/2 | 10/10 |
| Answerable questions refused, per SQL model | 0/43 | 0/20 | 0/14 | 0/77 |

All ten declines happened at table selection, so the SQL models never saw those questions: 10/10 measures one helper model's judgment, exact 95% interval 0.69–1.00 [[text2sql.decline-interval]]. No query needed self-correction [[text2sql.no-self-correction]].

## What didn't work

**The first run failed mostly on table choice and prompt wording, not on writing SQL.** On dev, gpt-oss-120b scored 41/43 and gpt-oss-20b 40/43, with two false refusals each [[text2sql.first-run-baseline]]. A table needed for "tracks sold" fell outside the top six, so the selector saw no sales data. gpt-oss-120b refused a customer-country question that `Invoice.BillingCountry` answers. On Sakila, a four-table cap dropped `category`. The fixes: the selector sees every table name, the prompt allows a close proxy column, and the cap is six, with any trimming shown [[text2sql.three-fixes]]. After them, Sakila rose from 13/14 to 14/14 for both gpt-oss models [[text2sql.first-run-baseline]].

**Temperature 0 did not make runs repeatable.** With a byte-identical prompt, gpt-oss-20b got "average tracks per invoice" right on 22 September and, a day later, dropped a `* 1.0`. Integer division returned 5, not 5.44, and its held-out score fell to 19/20 [[text2sql.nondeterminism]].

**A model answered from memory.** In the first Sakila run, Qwen joined a `category` table missing from its prompt, and was scored correct [[text2sql.memorized-join]].

**On a schema of my own, it guessed values.** In the filings copilot, over a seven-table database of XBRL facts, the first run got 17 of 28 dev questions right, 0.61 (95% bootstrap interval 0.43–0.79) [[text2sql.copilot-first-run]]. Seven of the nine wrong answers to answerable questions guessed metric names [[text2sql.copilot-guessed-values]]. That led to value linking (hints listing a column's real values), whose general parts became `text2sql.linking` in 0.3.0 [[text2sql.value-linking-upstream]]. With the copilot's hints, the data agent got all 14 questions right on a held-out split opened once (11 answered, 3 declined), exact 95% interval 0.77–1.00 [[text2sql.copilot-heldout]].

## Limits

- 87 self-written questions, and two of three models score 100% on every set [[text2sql.eval-sets]].
- Lenient scoring: extra columns allowed, row and column order ignored, numbers compared at two decimals, two accepted forms for names [[text2sql.lenient-ex]].
- Leakage: the prompt's proxy-column example came from a dev failure, and before the cap was raised all three models answered one held-out question through it [[text2sql.proxy-leak]].
- Published runs used version 0.1.0. Later versions added hints, value linking and PostgreSQL; without hints the prompts are unchanged, but the sets haven't been re-run [[text2sql.eval-version]].
- The free-tier demo has a daily question cap, and its first load after a sleep may take about a minute: the README's estimate, not measured [[text2sql.demo-wake]].

## Reproduce

- **Code:** [text2sql-analyst](https://github.com/VinayakMokashi/text2sql-analyst) at `66b48dd`, the same code as `d5420f1`, the copilot's pin (only the README changed). The final-run logs in `eval/results/` date from `b11722b` (23 September 2026) and the first-run logs in its `baseline/` folders from 21–22 September; none has changed since.
- **Data:** Chinook (MIT) and Sakila (BSD 2-Clause), fetched by a script; question sets in `eval/`.
- **Run:** Python 3.11+ and a free Groq API key, or a local model through Ollama.

```bash
pip install -e ".[all,dev]"
python scripts/download_sample_db.py && python scripts/download_sample_db.py sakila
python -m text2sql index
python eval/run_eval.py --questions eval/heldout.jsonl \
  --models openai/gpt-oss-120b openai/gpt-oss-20b qwen/qwen3.8-27b   # -> eval/results/heldout/
pytest                                                                # offline: fake LLM, hashing embedder
```
