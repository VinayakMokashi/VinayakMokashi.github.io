---
title: "Animal shelter outcome prediction"
slug: "shelter-outcome-prediction"
one_line: "Predicts a shelter cat or dog's outcome (adoption, transfer, return to owner, euthanasia, death or other) from its intake record, and compares four model families."
status: "Public data · offline eval · re-run in progress"
dates: "Fall 2025 · filter fix Nov 2026"
stack: ["Python", "pandas", "NumPy", "scikit-learn", "XGBoost", "SHAP", "Matplotlib", "seaborn", "Jupyter"]
links: { code: "https://github.com/VinayakMokashi/shelter-outcome-prediction" }
headline_claims: ["shelter.test-macro-f2-xgboost", "shelter.baseline-macro-f2", "shelter.test-macro-f2-svm", "shelter.rare-class-recall", "shelter.filter-bug-dropped"]
order: 4
home_metric: "shelter.ratio-vs-baseline"
home_metric_value: "0.375 vs 0.136"
home_metric_label: "test macro-F2, XGBoost vs always predicting adoption: mean of 5 seeds, 2.7× the baseline (pending re-run)"
---

> **Update in progress.** The models are being re-run after a data-filter bug was found in November 2026: an age filter compared ages as text, so it sorted them alphabetically and dropped about 7% of rows (see Correction). The figures below come from the original run. This page will be updated when the re-run finishes in early December 2026.

## TL;DR

**Problem.** A shelter learns an animal's outcome only when it leaves. Predicting it at intake could help plan capacity and flag animals at risk, but the outcomes that matter most, such as death, are rare.

**What I built.** A pipeline on intake-record fields from Austin Animal Center open data that compares four model families on the same splits over five seeds, then explains the chosen XGBoost model with permutation importance and SHAP.

**Result vs baseline.** Test macro-F2 0.3746 ± 0.0154 (mean ± SD over five seeds) [[shelter.test-macro-f2-xgboost]], against 0.1365 [[shelter.baseline-macro-f2]] for always predicting adoption: 2.7× the baseline [[shelter.ratio-vs-baseline]].

**Main finding.** Three of four families are level: SVM 0.3747 ± 0.0136 [[shelter.test-macro-f2-svm]] and random forest 0.3723 ± 0.0065 [[shelter.test-macro-f2-rf]] match XGBoost, with ElasticNet behind at 0.3410 ± 0.0221 [[shelter.test-macro-f2-elasticnet]] (each mean ± SD over five seeds). Rare outcomes stay out of reach: on one held-out split, the final model caught 4 of 26 deaths and 0 of 5 "other" outcomes [[shelter.rare-class-recall]].

**Scale.** 145,603 cats and dogs [[shelter.merged-rows]], Oct 2013 to May 2025 [[shelter.date-range]]. With the fix, the modelling table has 145,471 rows [[shelter.modelling-rows-fixed]], up from 135,206 [[shelter.modelling-rows-prefix]]. Models are fit on a 10% random sample of the table (13,521 rows in the original run) [[shelter.sample-split-prefix]], with 1,775 tuning fits per run [[shelter.grid-sizes]].

**Course · dates · stack.** Brown DATA 1030, Fall 2025 [[shelter.course]]; filter fix Nov 2026 [[shelter.dates]]. Python · pandas · scikit-learn · XGBoost · SHAP · Jupyter

[Code ↗](https://github.com/VinayakMokashi/shelter-outcome-prediction)

## What this is, and what it isn't

**It is**
- A predict-at-arrival classifier for six outcomes, using only fields from the intake record [[shelter.intake-only-features]]; the name flag may still carry later information (see Limits)
- A like-for-like comparison: four model families, the same splits and seeds, one metric, one baseline
- Fixed in the open after a review found a data-filter bug; re-run in progress

**It isn't**
- Deployed, or used by a shelter
- Ready to flag at-risk animals, as the project report says [[shelter.not-deployment-ready]]
- Tested over time: the splits are random, not by date
- Trained on the full table: models use a 10% random sample

## How it works

1. **Merge.** Join intakes and outcomes on animal ID, keeping cats and dogs and each animal's latest visit.
2. **Remove leakage.** Drop everything recorded at outcome. For 63,010 animals [[shelter.sex-intactness-changes]] the sex and intactness label differs between intake and outcome (for example, intact on arrival, neutered by departure), so only intake values are used.
3. **Encode.** 13 predictors [[shelter.predictors-13]], among them age, intake type and condition, breed, color, a has-name flag and time of arrival as sine/cosine pairs. One-hot encoding gives 952–979 columns per split [[shelter.encoded-features]].
4. **Tune and test.** Each of five seeds draws a stratified 60/20/20 split of the 10% sample [[shelter.protocol]]. With balanced class weights, I tune 48 ElasticNet, 63 SVM, 64 random forest and 180 XGBoost settings on validation macro-F2 [[shelter.grid-sizes]] and score each seed's best model once on test.
5. **Explain.** Retrain XGBoost with the best mean-validation setting (depth 3, no L1 or L2 penalty) [[shelter.best-config]] and rank features by permutation importance, XGBoost total gain and SHAP.

Macro-F2 weights recall above precision, since missing an animal that needs help costs more than a false flag, and counts all six outcomes equally: predicting adoption for everyone scores 0.1365 [[shelter.baseline-macro-f2]].

## Results

Macro-F2, mean ± SD over five seeds (validation: sample SD; test: population SD), 2,705 test rows per seed [[shelter.sample-split-prefix]]. Original run; to be replaced.

| Model | Validation | Test (range over seeds) |
|---|---|---|
| XGBoost | 0.3867 ± 0.0060 [[shelter.val-macro-f2-xgboost]] | 0.3746 ± 0.0154 (0.3603–0.4028) [[shelter.test-macro-f2-xgboost]] |
| SVM | 0.3811 ± 0.0175 [[shelter.val-macro-f2-svm]] | 0.3747 ± 0.0136 (0.3478–0.3832) [[shelter.test-macro-f2-svm]] |
| Random forest | 0.3761 ± 0.0061 [[shelter.val-macro-f2-rf]] | 0.3723 ± 0.0065 (0.3649–0.3816) [[shelter.test-macro-f2-rf]] |
| ElasticNet logistic regression | 0.3425 ± 0.0098 [[shelter.val-macro-f2-elasticnet]] | 0.3410 ± 0.0221 (0.3106–0.3724) [[shelter.test-macro-f2-elasticnet]] |
| Always "adoption" | 0.1364 [[shelter.baseline-macro-f2]] | 0.1365 [[shelter.baseline-macro-f2]] |

The ± is the spread across seeds, not a confidence interval. Validation scores one setting averaged over seeds; test averages each seed's own best model (for XGBoost, depths 5, 10, 20, 5 and 3) [[shelter.per-seed-configs-differ]], while the single setting chosen for the final model is depth 3 [[shelter.best-config]]. XGBoost's 0.0056 validation lead over SVM is smaller than SVM's seed-to-seed spread [[shelter.selection-margin]], and on test the two are level.

Recall by outcome for the final model, on one held-out split of 2,705 test rows. Original run; to be replaced.

| Outcome | Test rows | Recall |
|---|---|---|
| Return to owner | 395 | 0.792 [[shelter.per-class-recall]] |
| Adoption | 1,284 | 0.643 [[shelter.per-class-recall]] |
| Transfer | 905 | 0.512 [[shelter.per-class-recall]] |
| Euthanasia | 90 | 0.400, 36 of 90 [[shelter.per-class-recall]] |
| Died | 26 | 0.154, 4 of 26 [[shelter.rare-class-recall]] |
| Other | 5 | 0.000, 0 of 5 [[shelter.rare-class-recall]] |

This model's own test macro-F2, 0.3932 [[shelter.final-model-test-f2]], is not used as a result: its setting was picked on validation sets that overlap this split.

**What drives predictions.** Age at intake ranks first by permutation importance and SHAP, ahead of having no name and a "Normal" intake condition [[shelter.permutation-importance]] [[shelter.shap-ranking]]. On time of arrival they disagree: SHAP ranks four time terms 4th to 7th [[shelter.shap-ranking]], permutation importance only one in its top 20 [[shelter.permutation-importance]].

## What didn't work

**Past depth 3, more model did not buy more signal.** Across 120 XGBoost settings (depth 3 to 20, L1 penalty up to 10), mean validation macro-F2 stayed between 0.367 and 0.387 while training macro-F2 ranged from 0.568 to 0.975 [[shelter.capacity-plateau]]. Three families finished within 0.0024 of each other on test [[shelter.family-spread]]. The limit looks like the information in intake records, or the 10% sample, rather than model capacity.

**Class weights did not rescue rare outcomes.** Each "other" training row weighed 79.5, against 0.35 for an adoption [[shelter.class-weights]], yet the model caught 4 of 26 deaths and none of the 5 "other" outcomes [[shelter.rare-class-recall]]. That changed the conclusion, not the model: the report calls it "Not deployment-ready for risk flagging" [[shelter.not-deployment-ready]] and proposes a binary at-risk target and the full table as next steps.

## Correction

A review in November 2026 found a filter bug. The step meant to drop animals whose latest outcome came before their latest intake compared ages as text, so "9 months" sorted after "10 months". It removed 10,368 of 145,603 merged rows, about 7% [[shelter.filter-bug-dropped]], and not at random: the fixed table has 10,265 more rows, 7,861 of them adoptions [[shelter.restored-rows-adoptions]]. The fix compares dates instead (commit dc44a54) [[shelter.fix-commit]]. The modelling table grows from 135,206 rows [[shelter.modelling-rows-prefix]] to 145,471 [[shelter.modelling-rows-fixed]], and each seed now trains on 8,728 rows instead of 8,112 [[shelter.train-rows-fixed]]. The re-run's results will replace every model figure above.

## Limits

- **The name flag may leak.** Intake and outcome names match for every animal [[shelter.hasname-caveat]], so "has a name" may reflect a name given during the stay. It ranks second by permutation importance [[shelter.permutation-importance]].
- **Random, not time-based, splits** over 2013 to 2025 [[shelter.date-range]] [[shelter.protocol]], so drift is untested.
- **Few rare cases:** the final model's test split held 26 deaths and 5 "other" outcomes [[shelter.class-mix]], so rare-class recall rests on a handful of animals.

## Reproduce

- **Code:** `main`; the filter fix is commit `dc44a54` [[shelter.fix-commit]], and `939fe05` reorders two notebook cells so every notebook runs top to bottom. Saved notebook outputs predate the fix.
- **Data:** Austin Animal Center intakes and outcomes, City of Austin open data (data.austintexas.gov); the exact CSVs are linked from the README.
- **Environment:** `conda env create -f data1030.yml`, or `pip install -r requirements.txt`.
- **Run:** the eight notebooks in `src/`, in the README's order. Each `Finals_*` notebook prints its scores under "AGGREGATE RESULTS".
