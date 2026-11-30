---
title: "Animal shelter outcome prediction"
slug: "shelter-outcome-prediction"
one_line: "Predicts a shelter cat or dog's outcome (adoption, transfer, return to owner, euthanasia, death or other) from its intake record and visit count, and compares four model families."
status: "Public data · offline eval"
dates: "Fall 2025 · fixed and re-run Nov 2026"
stack: ["Python", "pandas", "NumPy", "scikit-learn", "XGBoost", "SHAP", "Matplotlib", "seaborn", "Jupyter"]
links: { code: "https://github.com/VinayakMokashi/shelter-outcome-prediction" }
headline_claims: ["shelter.test-macro-f2-xgboost", "shelter.baseline-macro-f2", "shelter.test-macro-f2-rf", "shelter.rare-class-recall", "shelter.filter-bug-dropped"]
order: 4
home_metric: "shelter.ratio-vs-baseline"
home_metric_value: "0.381 vs 0.139"
home_metric_label: "test macro-F2, XGBoost vs always predicting adoption: mean of 5 seeds, 2.7× the baseline"
---

> **Fixed and re-run, 30 Nov 2026.** An age filter compared ages as text, so it sorted them alphabetically and dropped 10,368 of 145,603 merged rows [[shelter.filter-bug-dropped]]. Commit dc44a54 fixed it, and every notebook was re-run on the fixed data between 28 and 30 Nov 2026 (eec3ea2, committed 30 Nov) [[shelter.fix-commit]]. The headline moved from 0.3746 vs 0.1365 to 0.3813 vs 0.1390 [[shelter.prefix-headline]].

## TL;DR

**Problem.** A shelter learns an animal's outcome only when it leaves. Predicting it at intake could help plan capacity and flag animals at risk, but the outcomes that matter most, such as death, are rare.

**What I built.** A pipeline on intake-time fields from Austin Animal Center open data that compares four model families on the same splits over five seeds, then explains the chosen XGBoost model with permutation importance and SHAP.

**Result vs baseline.** Test macro-F2 0.3813 ± 0.0129 (mean ± SD over five seeds) [[shelter.test-macro-f2-xgboost]], against 0.1390 [[shelter.baseline-macro-f2]] for always predicting adoption: 2.7× the baseline [[shelter.ratio-vs-baseline]].

**Main finding.** XGBoost was chosen on validation, but on test three families are close: random forest 0.3842 ± 0.0185 [[shelter.test-macro-f2-rf]] and SVM 0.3770 ± 0.0198 [[shelter.test-macro-f2-svm]] sit within the seed-to-seed spread of XGBoost [[shelter.family-spread]], with ElasticNet behind at 0.3228 ± 0.0108 [[shelter.test-macro-f2-elasticnet]] (each mean ± SD over five seeds). Rare outcomes stay out of reach: on one held-out split, the final model caught 1 of 26 deaths and 0 of 7 "other" outcomes [[shelter.rare-class-recall]].

**Scale.** 145,603 cats and dogs [[shelter.merged-rows]], Oct 2013 to May 2025 [[shelter.date-range]]. The modelling table has 145,471 rows [[shelter.modelling-rows-fixed]]; models are fit on a 10% random sample of it, 14,547 rows [[shelter.sample-split]], with 1,775 tuning fits per run [[shelter.grid-sizes]].

**Course · dates · stack.** Brown DATA 1030, Fall 2025 [[shelter.course]]; fixed and re-run Nov 2026 [[shelter.dates]]. Python · pandas · scikit-learn · XGBoost · SHAP · Jupyter

[Code ↗](https://github.com/VinayakMokashi/shelter-outcome-prediction)

## What this is, and what it isn't

**It is**
- A predict-at-arrival classifier for six outcomes, using only intake-time fields: all but the visit count come from the intake record [[shelter.intake-only-features]]; the name flag may still carry later information (see Limits)
- A like-for-like comparison: four model families, the same splits and seeds, one metric, one baseline
- Fixed in the open after a review found a data-filter bug, then re-run on the fixed data [[shelter.fix-commit]]

**It isn't**
- Deployed, or used by a shelter
- Ready to flag at-risk animals, as the project report says [[shelter.not-deployment-ready]]
- Tested over time: the splits are random, not by date
- Trained on the full table: models use a 10% random sample

## How it works

1. **Merge.** Join intakes and outcomes on animal ID, keeping cats and dogs and each animal's latest visit.
2. **Remove leakage.** Drop everything recorded at outcome. For 63,010 animals [[shelter.sex-intactness-changes]] the sex and intactness label differs between intake and outcome (for example, intact on arrival, neutered by departure), so only intake values are used.
3. **Encode.** 13 predictors [[shelter.predictors-13]], among them age, intake type and condition, breed, color, a has-name flag and time of arrival as sine/cosine pairs. After one-hot encoding, scaling and the sine/cosine terms, each split has 976–1,007 columns [[shelter.encoded-features]].
4. **Tune and test.** Each of five seeds draws a stratified 60/20/20 split of the 10% sample [[shelter.protocol]]. With balanced class weights, I tune 48 ElasticNet, 63 SVM, 64 random forest and 180 XGBoost settings on validation macro-F2 [[shelter.grid-sizes]] and score each seed's best model once on test.
5. **Explain.** Retrain XGBoost with the best mean-validation setting (depth 20, L1 and L2 penalties of 1) [[shelter.best-config]] and rank features by permutation importance, XGBoost total gain and SHAP.

Macro-F2 weights recall above precision, since missing an animal that needs help costs more than a false flag, and counts all six outcomes equally: predicting adoption for everyone scores 0.1390 [[shelter.baseline-macro-f2]].

## Results

Macro-F2, mean ± SD over five seeds (validation: sample SD; test: population SD), 2,910 test rows per seed [[shelter.sample-split]].

| Model | Validation | Test (range over seeds) |
|---|---|---|
| XGBoost (chosen) | 0.3991 ± 0.0158 [[shelter.val-macro-f2-xgboost]] | 0.3813 ± 0.0129 (0.3597–0.3940) [[shelter.test-macro-f2-xgboost]] |
| Random forest | 0.3917 ± 0.0160 [[shelter.val-macro-f2-rf]] | 0.3842 ± 0.0185 (0.3570–0.4061) [[shelter.test-macro-f2-rf]] |
| SVM | 0.3780 ± 0.0180 [[shelter.val-macro-f2-svm]] | 0.3770 ± 0.0198 (0.3518–0.4080) [[shelter.test-macro-f2-svm]] |
| ElasticNet logistic regression | 0.3276 ± 0.0114 [[shelter.val-macro-f2-elasticnet]] | 0.3228 ± 0.0108 (0.3105–0.3415) [[shelter.test-macro-f2-elasticnet]] |
| Always "adoption" | 0.1391 [[shelter.baseline-macro-f2]] | 0.1390 [[shelter.baseline-macro-f2]] |

The ± is the spread across seeds, not a confidence interval. Validation scores one setting averaged over seeds; test averages each seed's own best model (for XGBoost, depths 10, 20, 10, 20 and 5) [[shelter.per-seed-configs-differ]], while the single setting chosen for the final model is depth 20 [[shelter.best-config]].

- **Chosen on validation, level on test.** XGBoost's 0.0074 validation lead over random forest is smaller than either model's seed-to-seed spread, and on test random forest's mean is 0.003 higher [[shelter.selection-margin]]. XGBoost, random forest and SVM all reach 2.7–2.8× the baseline [[shelter.family-ratios]].
- **XGBoost's validation score is optimistic:** early stopping picks its number of trees on the same validation set [[shelter.early-stopping-optimism]].
- **ElasticNet often hit its iteration limit:** 143 of its 240 tuning fits stopped without converging [[shelter.elasticnet-nonconvergence]].

Recall by outcome for the final model, on one held-out split of 2,910 test rows.

| Outcome | Test rows | Recall |
|---|---|---|
| Adoption | 1,460 | 0.697 [[shelter.per-class-recall]] |
| Return to owner | 396 | 0.649 [[shelter.per-class-recall]] |
| Transfer | 929 | 0.531 [[shelter.per-class-recall]] |
| Euthanasia | 92 | 0.337, 31 of 92 [[shelter.per-class-recall]] |
| Died | 26 | 0.038, 1 of 26 [[shelter.rare-class-recall]] |
| Other | 7 | 0.000, 0 of 7 [[shelter.rare-class-recall]] |

This model's own test macro-F2, 0.3702 [[shelter.final-model-test-f2]], is not used as a result: its setting was picked on validation sets that overlap this split.

**What drives predictions.** Age at intake ranks first by both permutation importance and SHAP, ahead of having no name and a "Normal" intake condition [[shelter.permutation-importance]] [[shelter.shap-ranking]]. On time of arrival they disagree: SHAP ranks five time terms 5th to 9th [[shelter.shap-ranking]], permutation importance only three in its top 20, at 6th, 10th and 15th [[shelter.permutation-importance]].

## What didn't work

**More depth bought little signal.** Across 120 XGBoost settings (depth 3 to 20, L1 penalty up to 10), mean validation macro-F2 stayed between 0.369 and 0.399 while training macro-F2 ranged from 0.546 to 0.968 [[shelter.capacity-plateau]]. The best depth-20 setting beat the best depth-3 one by 0.013 on validation, less than one seed-to-seed SD [[shelter.capacity-plateau]], and three families finished within 0.0072 of each other on test [[shelter.family-spread]]. The limit looks like the information in the intake-time fields, or the 10% sample, rather than model capacity.

**Class weights did not rescue rare outcomes.** Each "other" training row weighed 72.7, against 0.33 for an adoption [[shelter.class-weights]], yet the model caught 1 of 26 deaths and none of the 7 "other" outcomes [[shelter.rare-class-recall]]. The original report (Dec 2025, written on the run before the fix) had already called the model "Not deployment-ready for risk flagging" [[shelter.not-deployment-ready]] and proposed a binary at-risk target and the full table as next steps; the re-run doesn't change that verdict.

## Correction

The bug did not drop rows at random: the fixed table has 10,265 more rows, 7,861 of them adoptions [[shelter.restored-rows-adoptions]]. The fix compares dates instead of age strings [[shelter.fix-commit]]. The modelling table grew from 135,206 rows [[shelter.modelling-rows-prefix]] to 145,471 [[shelter.modelling-rows-fixed]], and each seed now trains on 8,728 rows instead of 8,112 [[shelter.train-rows-fixed]].

## Limits

- **The name flag may leak.** Intake and outcome names match for every animal [[shelter.hasname-caveat]], so "has a name" may reflect a name given during the stay. It ranks second by both permutation importance and SHAP [[shelter.permutation-importance]] [[shelter.shap-ranking]].
- **Random, not time-based, splits** over 2013 to 2025 [[shelter.date-range]] [[shelter.protocol]], so drift is untested.
- **Few rare cases:** the final model's test split held 26 deaths and 7 "other" outcomes [[shelter.class-mix]], so rare-class recall rests on a handful of animals.

## Reproduce

- **Code:** `main` at `eec3ea2`, the re-run on the fixed data; the filter fix is commit `dc44a54` [[shelter.fix-commit]].
- **Data:** Austin Animal Center intakes and outcomes, City of Austin open data (data.austintexas.gov); the raw CSVs are linked from the README, and running the first two notebooks on them writes the fixed tables. The processed CSVs and saved models in the README's Drive folders are still the pre-fix versions, so start from the raw CSVs.
- **Environment:** `conda env create -f data1030.yml`, or `pip install -r requirements.txt`.
- **Run:** the eight notebooks in `src/`, in the README's order. Each `Finals_*` notebook prints its scores under "AGGREGATE RESULTS".
