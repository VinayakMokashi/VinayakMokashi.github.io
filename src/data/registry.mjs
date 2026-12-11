// Generated from the registry, which also builds the profile README and the résumé.
// Hand edits are copied back into the registry at its next sync, as long as every value stays plain JSON and the
// comments stay as they are; anything else stops that sync until it's settled. Imported by home.mjs and
// src/components/AskDrawer.astro.

// The hero's availability line, the location and visa line (hero facts), and the Ask drawer's availability
// question.
export const AVAILABILITY = "Open to Summer 2027 internships · full-time from January 2028";
export const LOGISTICS = "Providence, RI · open to relocation · F-1: CPT for Summer 2027 internships; STEM OPT eligible for full-time";
export const ASK_AVAILABILITY = "Is he available for a Summer 2027 internship?";

// Case-study cards, keyed by slug. `metric` is the card's measured result: `value` is set large, `vs` sits under
// it (a baseline or an interval), `label` says what was measured, keeping the qualifiers of the case study's
// home_metric_label (interval, sample, run design). `claim` must match the case study's home_metric.
// `reviewed` is the exported home_metric_label this copy was written from: when a re-export changes it, the
// build stops until the copy here is reviewed again.
export const ROWS = {
  "filings-research-copilot": {
    "flagship": true,
    "desc": "Answers questions about public companies from XBRL figures for 40 of them [[filings.company-coverage]] and the text of 84 SEC filings from 32 [[filings.doc-corpus]]. Each answer cites a filing page or a SQL query, and each sentence that cites a page is checked against it before the answer is shown.",
    "metric": {"claim": "filings.heldout-correctness", "value": "0.68", "vs": "vs 0.66", "label": "correct on 50 held-out FinanceBench questions (95% interval 0.56–0.80): level with a simpler single-agent baseline, the doc agent alone", "reviewed": "correct on 50 held-out FinanceBench questions (95% interval 0.56–0.80); level with the doc agent alone at 0.66"},
    "stack": "LangGraph · Qdrant · Text-to-SQL · MCP · LiteLLM · Terraform"
  },
  "retail-pricing-agent": {
    "flagship": true,
    "desc": "Built in six measured stages, from a prompt-only baseline to an agent where the model picks a price and code enforces the hard pricing rules.",
    "metric": {"claim": "pricing.stage6-attempts", "value": "12/14", "label": "stage 6 answers accepted on the first try (7 test cases × 2 runs); the grounding check sent the other 2 back once", "reviewed": "stage 6 answers accepted on the first try (7 test cases × 2 runs); the grounding check sent the other 2 back once"},
    "stack": "LangGraph · RAG · tool calling · LLM-as-a-judge"
  },
  "text2sql-analyst": {
    "flagship": false,
    "desc": "Plain-English questions over SQL databases on open-weight models, with read-only guardrails. It declines what the data can't answer, and it powers the filings copilot's data agent.",
    "metric": {"claim": "text2sql.unanswerable-declined", "value": "10/10", "label": "unanswerable questions declined before any SQL is written (exact 95% interval 0.69–1.00, n\u00a0=\u00a010); 0 of 77 answerable questions refused by any of three SQL models", "reviewed": "unanswerable questions declined before any SQL is written (exact 95% interval 0.69–1.00, n = 10); 0 of 77 answerable questions refused by any of three SQL models"},
    "stack": "Retrieval-augmented Text-to-SQL · ChromaDB · SQLite · Groq · Streamlit"
  },
  "shelter-outcome-prediction": {
    "flagship": false,
    "desc": "Predicts a shelter cat or dog's outcome from intake-time fields: six imbalanced classes, five seeds, tuned models against an always-adoption baseline.",
    "metric": {"claim": "shelter.ratio-vs-baseline", "value": "0.381", "vs": "vs 0.139", "label": "test macro-F2, XGBoost vs always predicting adoption: mean of 5 seeds, 2.7× the baseline", "reviewed": "test macro-F2, XGBoost vs always predicting adoption: mean of 5 seeds, 2.7× the baseline"},
    "stack": "XGBoost · scikit-learn · SHAP"
  },
  "season-or-change": {
    "flagship": false,
    "desc": "Reproduces the component ablation of a CVPR 2023 satellite self-supervised method with the authors' checkpoints, then asks whether its change-awareness still helps at small scale.",
    "metric": {"claim": "caco.small-scale-caco-vs-teco", "value": "+0.58", "vs": "[−0.28, +1.43]", "label": "CACo − TeCo at small scale, in EuroSAT linear-probe points with a 95% interval (5,400 test images, one pretraining run each): no measurable gain", "reviewed": "CACo − TeCo at small scale: EuroSAT linear-probe points, 95% interval −0.28 to +1.43 (5,400 test images, one pretraining run each); no measurable gain"},
    "stack": "PyTorch · self-supervised learning · Sentinel-2"
  }
};

// The case studies' order in each role lens.
export const LENSES = [
  {"id": "ai", "label": "AI engineering", "order": ["filings-research-copilot", "retail-pricing-agent", "text2sql-analyst", "shelter-outcome-prediction", "season-or-change"]},
  {"id": "mle", "label": "ML engineering", "order": ["filings-research-copilot", "text2sql-analyst", "season-or-change", "retail-pricing-agent", "shelter-outcome-prediction"]},
  {"id": "ds", "label": "Data science", "order": ["shelter-outcome-prediction", "season-or-change", "filings-research-copilot", "text2sql-analyst", "retail-pricing-agent"]}
];

// The in-progress project.
export const UPCOMING = {
  "title": "Lug to Lug",
  "text": "A true-to-scale watch try-on that will use the watch you already wear as a ruler. Built so far: camera geometry, synthetic training data and a Cloud Run skeleton. Sizing is not measured yet.",
  "links": [
    {"label": "Code and status", "href": "https://github.com/VinayakMokashi/lug-to-lug"}
  ]
};

// More work: each name links to `href`; `group` marks a group project (shown as a tag).
export const GROUPS = [
  {
    "title": "AI and LLM engineering",
    "items": [
      {"name": "LLM inference optimization", "line": "distillation, caching, quantization, KV cache and a model cascade, each measured", "href": "https://github.com/VinayakMokashi/llm-inference-optimization", "group": false},
      {"name": "LLM agent evals", "line": "an LLM judge, plus RAG, tool-use and planning evals", "href": "https://github.com/VinayakMokashi/llm-agent-evals", "group": false},
      {"name": "Information Verifier", "line": "fact-checks forwarded claims, screenshots and voice notes, published fact-checks first", "href": "https://github.com/VinayakMokashi/information-verifier", "group": false},
      {"name": "Advanced RAG", "line": "chunking, re-ranking, HyDE and a self-checking LangGraph agent", "href": "https://github.com/VinayakMokashi/rag-advanced-techniques", "group": false},
      {"name": "tokenlens", "line": "shows what Claude Code sessions cost, and why", "href": "https://github.com/VinayakMokashi/tokenlens", "group": false},
      {"name": "LLM engineering series", "line": "learning repos, from a one-file GPT to agents and LoRA", "href": "https://github.com/VinayakMokashi/VinayakMokashi#llm-engineering-series", "group": false}
    ]
  },
  {
    "title": "Machine learning",
    "items": [
      {"name": "Diabetic retinopathy grading", "line": "EfficientNet-B0, patient-level split, Grad-CAM", "href": "https://github.com/VinayakMokashi/diabetic-retinopathy-detection", "group": false},
      {"name": "Gridworld Q-learning", "line": "tabular Q-learning from scratch", "href": "https://github.com/VinayakMokashi/gridworld-q-learning", "group": false},
      {"name": "Image denoising", "line": "Gibbs sampling on an Ising model", "href": "https://github.com/VinayakMokashi/image-denoising-gibbs-sampling", "group": true}
    ]
  },
  {
    "title": "Statistics coursework",
    "items": [
      {"name": "Employee attrition", "line": "survival analysis in R", "href": "https://github.com/VinayakMokashi/attrition-survival-analysis", "group": true},
      {"name": "Nikkei 225", "line": "VAR and cointegration in R", "href": "https://github.com/VinayakMokashi/nikkei-225-var-cointegration", "group": false},
      {"name": "Disaster tweets", "line": "TF-IDF and Word2Vec classifiers", "href": "https://github.com/VinayakMokashi/disaster-tweet-prediction", "group": false},
      {"name": "Election tweets", "line": "VADER sentiment and popularity scoring", "href": "https://github.com/VinayakMokashi/contender-popularity-analysis", "group": true}
    ]
  },
  {
    "title": "Tools",
    "items": [
      {"name": "PawLock", "line": "locks the keyboard when a cat walks on it", "href": "https://github.com/VinayakMokashi/pawlock", "group": false},
      {"name": "Backing tracks", "line": "a song in your key and tempo, vocals removed", "href": "https://github.com/VinayakMokashi/backing-tracks", "group": false},
      {"name": "Lecture notes creator", "line": "lecture audio and slides into study notes", "href": "https://github.com/VinayakMokashi/lecture-notes-creator", "group": false}
    ]
  },
  {
    "title": "Scientific ML (Julia)",
    "items": [
      {"name": "QSIR model", "line": "a neural network inside an epidemic model", "href": "https://github.com/VinayakMokashi/qsir-model", "group": false},
      {"name": "Missing physics", "line": "recovering a predator-prey term from noisy data", "href": "https://github.com/VinayakMokashi/missing-physics-discovery-lotka-volterra", "group": false}
    ]
  }
];
