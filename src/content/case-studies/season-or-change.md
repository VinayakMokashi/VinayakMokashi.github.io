---
title: "Season or change? Change-aware contrastive learning"
slug: "season-or-change"
one_line: "A group study of CACo (CVPR 2023): its component ablation reproduces with the authors' checkpoints, but change-awareness shows no measurable gain when we pretrain at small scale."
status: "Public data · offline eval · weights released"
team: "Group project with Devraj Raghuvanshi, Jimmy Lin and Paneri Patel · Brown CSCI 1470"
dates: "Spring 2026 · released Oct 2026"
stack: ["Python", "PyTorch", "torchvision", "PyTorch Lightning", "NumPy", "Matplotlib", "Slurm GPU cluster", "Sentinel-2"]
links: { code: "https://github.com/VinayakMokashi/season-or-change", weights: "https://github.com/VinayakMokashi/season-or-change/releases/tag/v1.0" }
headline_claims: ["caco.small-scale-caco-vs-teco", "caco.authors-checkpoints-ordering", "caco.authors-component-steps", "caco.imagenet-reference"]
order: 5
home_metric: "caco.small-scale-caco-vs-teco"
home_metric_value: "+0.58"
home_metric_label: "CACo − TeCo at small scale: EuroSAT linear-probe points, 95% interval −0.28 to +1.43 (5,400 test images, one pretraining run each); no measurable gain"
---

## TL;DR

- **Problem.** Almost no satellite imagery is labelled. CACo (Mall, Hariharan & Bala, CVPR 2023) pretrains on unlabelled Sentinel-2 time series, contrasting images of a place taken years apart only where it seems to have changed. Do its claims hold independently, and with far less data?
- **What we built.** Four self-supervised objectives pretrained on 2,000 Sentinel-2 locations with the authors' code [[caco.pretraining-data]], then nine frozen ResNet-18 encoders, including the authors' checkpoints, evaluated under one protocol on EuroSAT and UC Merced [[caco.eval-design]].
- **Result vs baseline.** At our scale, CACo − TeCo (TeCo has no change mask; the step also changes how dates are sampled [[caco.change-step-confounds]]) is +0.58 [−0.28, +1.43] points on EuroSAT and −1.62 [−5.05, +1.81] on UC Merced [[caco.small-scale-caco-vs-teco]]: no measurable gain.
- **Main finding.** With the authors' checkpoints the paper's component ablation reproduces: SeCo 84.32 → TeCo 85.77 → CACo 86.83% on EuroSAT [[caco.authors-checkpoints-ordering]], both steps resolved [[caco.authors-component-steps]]. Under this frozen linear probe, supervised ImageNet features match or beat every satellite encoder [[caco.imagenet-reference]].
- **Scale.** 46.8 GPU-hours of pretraining [[caco.pretraining-gpu-hours]]; evaluation on 5,400 and 420 test images [[caco.eval-design]].
- **Team · dates · stack.** Group project with Devraj Raghuvanshi, Jimmy Lin and Paneri Patel, Brown CSCI 1470 [[caco.group-project]]; Spring 2026, released Oct 2026 [[caco.dates]]. PyTorch · PyTorch Lightning · Slurm · Sentinel-2.

## What this is, and what it isn't

**It is**
- A check of five claims from the CACo paper against the authors' released checkpoints [[caco.claims-checked]]
- A small-scale ablation of long-term contrast and change-awareness
- Four hypotheses with decision rules, written before the final evaluation (H3 was prompted by an earlier run) [[caco.hypotheses-verdicts]]
- Released with three encoders, logs, per-image predictions and evaluation code [[caco.released-weights]]

**It isn't**
- A new method: pretraining used the authors' code unchanged [[caco.reference-code-unmodified]]
- Proof that change-awareness never helps (see Limits)
- A match of the paper's absolute accuracies, which depend on the probe protocol: under ours, the authors' checkpoints sit 6–7 points below the paper's EuroSAT values [[caco.absolute-gap-to-paper]]

## How it works

1. **Data.** 2,000 locations near populated places, each imaged on ten Sentinel-2 dates, five in 2017–18 and five in 2021–22 [[caco.pretraining-data]]. Months apart shows seasons; years apart can show a new road.
2. **Objectives.** ResNet-18, 400 epochs, batch 256, the authors' MoCo v2-based code [[caco.pretraining-setup]]. MoCo v2 ignores time; SeCo samples dates from both periods; TeCo samples dates from one period and uses the other period as negatives. CACo is TeCo plus a change estimate, a Gaussian mixture over each item's long- to short-term feature-distance ratio; items judged unchanged lose a long-term negative.
3. **Encoders.** Random init, supervised ImageNet, our SeCo, TeCo and CACo, and the authors' four released checkpoints, trained on about 20,000 locations (inferred from step counters) [[caco.authors-data-scale]].
4. **Protocol.** Frozen backbone, raw inputs, a linear layer trained for 100 epochs; final-epoch accuracy averaged over five seeds. EuroSAT: the SeCo/CACo split (16,200 / 5,400). UC Merced, 0.3 m aerial imagery the paper does not use: our 1,680 / 420 split [[caco.eval-design]].
5. **Tests.** Paired bootstrap over test images, 10,000 resamples [[caco.bootstrap-protocol]]. A difference is resolved when its 95% interval excludes zero.

## Results

Linear-probe accuracy (%), mean ± s.d. over five probe seeds [[caco.linear-probe-table]]:

| Encoder | EuroSAT (n = 5,400) | UC Merced (n = 420) |
|---|---:|---:|
| Random init | 53.00 ± 0.13 | 24.14 ± 1.03 |
| ImageNet, supervised | 87.45 ± 0.04 | 91.62 ± 0.20 |
| SeCo, ours (2k locations) | 67.42 ± 0.05 | 58.24 ± 0.80 |
| TeCo, ours | 72.23 ± 0.06 | 69.05 ± 0.41 |
| CACo, ours | 72.81 ± 0.17 | 67.43 ± 0.68 |
| MoCo v2, authors (~20k locations) | 83.37 ± 0.03 | 85.76 ± 0.39 |
| SeCo, authors | 84.32 ± 0.04 | 82.95 ± 0.49 |
| TeCo, authors | 85.77 ± 0.06 | 84.19 ± 0.27 |
| CACo, authors | 86.83 ± 0.08 | 85.19 ± 0.35 |

Paired differences (points, 95% bootstrap intervals):

| Step | EuroSAT | UC Merced |
|---|---:|---:|
| TeCo − SeCo, authors | +1.45 [+0.59, +2.32] | +1.24 [−1.71, +4.14] [[caco.authors-component-steps]] |
| CACo − TeCo, authors | +1.06 [+0.26, +1.89] | +1.00 [−1.33, +3.38] [[caco.authors-component-steps]] |
| TeCo − SeCo, ours | +4.81 [+3.87, +5.77] | +10.81 [+6.33, +15.33] [[caco.small-scale-long-term-step]] |
| CACo − TeCo, ours | +0.58 [−0.28, +1.43] | −1.62 [−5.05, +1.81] [[caco.small-scale-caco-vs-teco]] |

- **The component ablation reproduces** with the authors' checkpoints: both EuroSAT steps are resolved, and both intervals contain the paper's increments, +1.14 and +0.52 [[caco.authors-component-steps]].
- **ImageNet is a hard baseline under a frozen linear probe.** It is level with the authors' CACo on EuroSAT, +0.61 [−0.37, +1.61], and leads the best satellite encoder on UC Merced by +5.86 [+2.67, +9.10] [[caco.imagenet-reference]].
- **Claims checked:** two hold, two partly, one not reproduced: satellite pretraining beating ImageNet on EuroSAT [[caco.claims-checked]].

## What didn't work

Our first two EuroSAT evaluations disagreed: the random-init baseline scored 62.8% on Colab and 53.1% on the cluster [[caco.random-init-protocol-gap]]. The cause was the probe protocol (input normalization, BatchNorm handling, batch size), which moves pretrained encoders too: the authors' SeCo checkpoint scores 93.06% with BatchNorm adapting during probe training (one seed) and 84.32% frozen, and ImageNet moves from below both satellite checkpoints to level with or above them [[caco.probe-protocol-shift]]. We stopped chasing the paper's absolute numbers and rebuilt the evaluation: one cached harness, five seeds, paired tests.

Training length was the second surprise. On the same 2,000 locations and 400 epochs, SeCo took 2,800 optimizer steps, TeCo and CACo 6,000, and MoCo v2 31,200 [[caco.optimizer-steps]]. In our first single-seed evaluation our MoCo v2 reached 79.48% on EuroSAT, above our SeCo, TeCo and CACo (67.31–72.80%) [[caco.own-moco-first-eval]]. The released checkpoints show a 2:1 TeCo-to-SeCo step ratio too [[caco.optimizer-steps]], so part of the long-term gain at both scales may come from longer training. The repo now reports optimizer steps for every run.

## Limits

- One pretraining run per objective: the intervals resample test images, not pretraining runs, so they leave out pretraining variance [[caco.small-scale-caco-vs-teco]].
- The null is underpowered: +0.58 [−0.28, +1.43] still includes the paper's +0.52 and the +1.06 measured on the authors' checkpoints [[caco.small-scale-caco-vs-teco]].
- CACo − TeCo is not a pure test of the mask: CACo also samples dates without replacement, and its mask removes only some long-term negatives [[caco.change-step-confounds]].
- Scale is confounded with training: our 400 epochs and 4,096-key queue against the authors' 1,000 epochs (200 for MoCo v2) and the paper's 16,384 [[caco.authors-data-scale]].
- Our CACo run resumed from its epoch-299 checkpoint, so its in-memory change estimates were rebuilt for the last 100 epochs [[caco.caco-run-resumed]].
- On EuroSAT, ImageNet's edge holds for the linear probe only: with k-NN, all four released checkpoints score above it (80.48–85.09 vs 79.74) [[caco.knn-eurosat]].

## Reproduce

- **Code:** commit `5dcbbb3` on `main` of [VinayakMokashi/season-or-change](https://github.com/VinayakMokashi/season-or-change), MIT licence, with the authors' code vendored unmodified in `third_party/caco_upstream/`.
- **Data:** EuroSAT (SeCo/CACo splits), UC Merced via the TorchGeo mirror (our split in `splits/`) and the authors' Sentinel-2 archive.
- **Weights:** our encoders are in the [v1.0 release](https://github.com/VinayakMokashi/season-or-change/releases/tag/v1.0); `scripts/download.py` checks each one's SHA-256 hash [[caco.released-weights]].
- **Run:** a CPU for evaluation; a GPU and the reference code's PyTorch 1.7 environment for pretraining (`docs/REPRODUCE.md`).

```bash
pip install -r requirements.txt     # after installing torch and torchvision
python scripts/download.py          # datasets and all encoder weights
python src/probe/run_probes.py --dataset eurosat  --data_dir data/eurosat/EuroSAT_RGB
python src/probe/run_probes.py --dataset ucmerced --data_dir data/ucmerced/UCMerced_LandUse/Images
python src/analysis/probes.py       # tables, paired tests, figures
```

Method, reference code, pretraining data and released checkpoints: Mall, Hariharan and Bala. This study is unofficial and not affiliated with them.
