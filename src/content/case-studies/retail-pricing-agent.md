---
title: "Retail Pricing Agent"
slug: "retail-pricing-agent"
one_line: "An LLM pricing agent built in six measured stages; in the final one, the model picks a price from a list code computes, and code enforces the hard pricing rules."
status: "Fictional data · offline eval"
dates: "Oct – Nov 2026"
stack: ["Python", "LangGraph", "LangChain", "Pydantic structured output", "Chroma", "sentence-transformers (all-MiniLM-L6-v2)", "rank-bm25", "pandas", "gpt-oss-120b and gpt-oss-20b on Groq and Cerebras"]
links: { code: "https://github.com/VinayakMokashi/retail-pricing-agent" }
headline_claims: ["pricing.stage6-attempts", "pricing.stage6-judge-scores", "pricing.rule-breaks-stage3-vs-stage6", "pricing.zero-by-construction", "pricing.stage6-cost-per-answer", "pricing.judge-vs-code"]
order: 2
home_metric: "pricing.stage6-attempts"
home_metric_value: "12/14"
home_metric_label: "stage 6 answers accepted on the first try (7 test cases × 2 runs); the grounding check sent the other 2 back once"
---

## TL;DR

- **Problem:** How far can an LLM be trusted to set a retail price, and which parts must move from the prompt into code?
- **What I built:** Six stages, each compared with its own baseline [[pricing.six-stages]], ending in a LangGraph agent where code calculates the allowed prices and enforces the hard pricing rules, and the model chooses a price and explains it.
- **Result:** In the final agent's live evaluation (7 test cases × 2 runs), 12 of 14 answers were accepted on the first attempt; the grounding check sent the other 2 back once, and none fell back to the rule-based price [[pricing.stage6-attempts]]. The LLM judge found that 12 of 14 followed the evidence [[pricing.stage6-judge-scores]].
- **Against the stage 3 agent:** On the same 7 test cases (6 products, one stage 3 run each), scored by the final agent's code checks, the stage 3 knowledge-base agent (rules only as text: the margin floor in its prompt, the guidelines only when retrieved) broke a rule or misstated its margin on 4 of 7; the final agent did so on 0 of 7 [[pricing.rule-breaks-stage3-vs-stage6]]. That zero holds by construction: a rule-breaking price cannot leave the agent, and code writes the margin [[pricing.zero-by-construction]].
- **Main finding:** Citing a rule is not following it. Rules that must always hold belong in code.
- **Cost per answer:** 6.3 model calls, 6,998 tokens and 2.6 s, plus one judge call [[pricing.stage6-cost-per-answer]].
- **Dates · stack:** Oct – Nov 2026 [[pricing.dates]]. LangGraph · LangChain · Pydantic · Chroma · gpt-oss-120b on Groq and Cerebras [[pricing.models-providers]]

## What this is, and what it isn't

**It is**

- Six notebooks with saved outputs and a baseline at every step [[pricing.six-stages]]
- An agent where code enforces the hard pricing rules and the model picks an allowed price [[pricing.rules-in-code]]
- Evaluated by an LLM judge that stage 4 checked against hand labels [[pricing.judge-hand-labels]] and a code price check [[pricing.judge-vs-code]]

**It isn't**

- Tested on real sales data: all data is small, fictional and self-written [[pricing.status-fictional-offline]]
- A gain in model accuracy: the zero rule breaks hold by design [[pricing.zero-by-construction]]
- Deployed: there is no hosted demo, test suite or CI [[pricing.status-fictional-offline]]

## How it works

The final agent is a LangGraph graph:

1. **Retrieve.** Filtered searches fetch benchmarks, margins, competitor trends, similar past decisions and guidelines from a fictional knowledge base of 52 documents [[pricing.kb-size]]; a model grades only what similarity picked.
2. **Calculate in code.** Margin floor: cost / (1 − target margin). Elasticity band: within 3% of the competitor for High, 5% for Medium, 0 to 10% above for Low. Allowed prices end in 49 or 99, or are round for luxury goods [[pricing.rules-in-code]].
3. **Decide.** The model returns one allowed price as a Pydantic object, citing its evidence. Code writes the answer's margin, competitor gap and band; the model's explanation is checked in step 4.
4. **Check.** Code checks the hard rules; a second model call checks the explanation against the evidence. Failures go back with the reason, up to 3 attempts [[pricing.rules-in-code]], and then the agent fails closed: the lowest allowed price, labelled rule-based, or a LOW CONFIDENCE flag if only the explanation failed.
5. **Score live.** Code re-runs its checks, an LLM judge rates the answer, and both are logged to JSONL.

## Results

**Stage 6 live evaluation:** 14 answers, 7 test cases × 2 runs [[pricing.stage6-test-set]].

| Measure | Result |
|---|---|
| Accepted on the first attempt | 12 of 14; 2 sent back by the grounding check; 0 rule-based fallbacks [[pricing.stage6-attempts]] |
| Code checks passed (floor, band, price point, margin, citations) | 14 of 14, by construction [[pricing.code-checks-pass-rate]] |
| Judge: follows the evidence / complete / clear | 12 of 14 (86%) / 14 of 14 / 14 of 14 [[pricing.stage6-judge-scores]] |

**Stage 3 agent vs stage 6, same 7 test cases (6 products).** The baseline here is the stage 3 knowledge-base agent, not the prompt-only stage. Stage 3 ran once per test case; a model call extracted its price and stated margin, and stage 6's code checks scored both.

| Measure | Stage 3 agent: rules as text | Stage 6: rules in code |
|---|---|---|
| Test cases with a pricing rule broken or the margin misstated | 4 of 7 [[pricing.rule-breaks-stage3-vs-stage6]] | 0 of 7, by construction [[pricing.zero-by-construction]] |
| What broke | ₹2,599, outside the 3% band; ₹3,200 and ₹2,420, not price points; margins misstated (30.8% for 30.74%, 32.4% for 34.22%) [[pricing.rule-breaks-stage3-vs-stage6]] | none |

Only the sneakers broke a guideline that stage 3 had in its context. Stage 3 never retrieved the price-point guideline for the speaker or the pressure cooker, and the exercise bike's only miss is a stated margin, read by a model call from an answer the notebook does not save [[pricing.rule-breaks-stage3-vs-stage6]].

**Earlier stages,** on small self-written sets: directions, not benchmarks.

| Stage | Measured result |
|---|---|
| 1. Prompt-only, 2 runs per prompt | Basic prompt: $575, then $549 on the same input; persona agent: $585 twice [[pricing.stage1-prompt-variance]] |
| 2. RAG, 7 chunkers on 13 questions | Best chunker attributed 18 of 18 facts at 1,128 characters per question; 300-character recursive chunks attributed 10 [[pricing.chunking-best]] |
| 3. Knowledge-base recommender | ₹2,599 citing 5 of 10 retrieved records, vs ₹2,600 without retrieval, resting on an invented market range [[pricing.stage3-vs-prompt-only]] |
| 4. Tools and evaluation, 108 runs | Overall 0.957 to 0.991, near the ceiling [[pricing.stage4-scores-near-ceiling]]; judge and code price check agreed on 104 of 108 runs, and in all 4 disagreements the code had read the wrong number [[pricing.judge-vs-code]] |
| 5. Self-RAG loop, after LangGraph's example; 12 runs each | 9.3 vs 1.0 model calls and 5.2 s vs 0.7 s per question, against plain RAG [[pricing.selfrag-cost]] |

## What didn't work

**Rules in the prompt held only when the model remembered them.** Stage 3 cited the Low elasticity guideline (price at or above the competitor), then priced a luxury handbag at ₹36,000, 6.5% below the ₹38,500 competitor [[pricing.stage3-handbag-cited-rule]]; in the stage 6 comparison run it chose an allowed ₹40,000 [[pricing.stage3-run-variation]]. So the rules moved into code: a stand-in decider that always answers ₹36,000 was rejected 3 times, and the agent answered ₹38,500, labelled RULE-BASED PRICE [[pricing.fallback-test]].

**Told not to calculate, the model calculated anyway.** On both sneaker runs, the model's first explanation said ₹2,649 is "2.5% below" the competitor; it is 1.9%. The grounding check sent it back, and the retry dropped the number [[pricing.grounding-caught-arithmetic]].

**The loop's grader cannot measure hallucination.** In stage 5 it rated answers that had already passed it and gave identical answers different verdicts, so I report no rate. The clear gain was a failed retrieval: for a $4 phone case, Self-RAG dropped the off-topic documents, rewrote the question and answered from the Electronics benchmark in all 3 runs [[pricing.selfrag-no-hallucination-rate]].

**The judge found a data problem.** With Sports & Fitness data, code took the band from the category's Medium label (±5%), though the benchmark's notes say big-ticket equipment behaves like High (±3%). One run priced the bike 3.1% below the competitor, allowed by code but outside the High guideline; the judge failed "follows the evidence" on both runs [[pricing.judge-flagged-elasticity-data]]. The fix belongs in the data or the request, not the prompt.

## Limits

- Small, fictional, self-written data (7 test cases × 2 runs in stage 6 [[pricing.stage6-test-set]]; 12 questions × 3 runs in stage 4 [[pricing.stage4-scores-near-ceiling]]) and no real sales data, so nothing is validated against business outcomes [[pricing.status-fictional-offline]].
- The 4 of 7 rests on one stage 3 run per test case, judged by stage 6's own encoding of the guidelines; a model call read each price and stated margin from stage 3's answers, which the notebook does not save [[pricing.rule-breaks-stage3-vs-stage6]].
- The stage 4 judge was checked on only 7 hand-labelled answers and is the same model as the agents [[pricing.judge-hand-labels]]; the stage 6 judge was not re-validated [[pricing.judge-not-revalidated]].
- Stage 4 differences of one or two runs in 36 are noise [[pricing.stage4-scores-near-ceiling]].
- One model family, gpt-oss.

## Reproduce

- **Commit:** fe450df, MIT license, https://github.com/VinayakMokashi/retail-pricing-agent [[pricing.code-repo-url]]
- **Data:** fictional files in the repo, mainly `03_pricing_knowledge_rag/knowledge_base.json`; stage 5's smaller set is in its notebook.
- **Run:** `pip install -r requirements.txt`, add a Groq or Cerebras API key to `.env` (template: `.env.example`), then run `python 06_validated_pricing_agent/validated_pricing_agent.py` (`--tools-only` needs no key). The stage 6 notebook's saved run made 128 model calls [[pricing.stage6-notebook-calls]]; answers vary between runs.
