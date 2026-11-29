// Home-page copy. Numbers shown here come from claims (cited by id); the rest is plain description.
const gh = 'https://github.com/VinayakMokashi/';

export const HERO = {
  availability: 'Open to Summer 2027 internships · full-time from January 2028',
  eyebrow: 'Vinayak Mokashi · AI engineer',
  headline: 'I build ML and LLM systems that show their work.',
  sub: 'RAG, agents, evaluation and guardrails, built with citations, cost caps and held-out tests against a simple baseline.',
  facts: [
    'MS Data Science, Brown University (GPA 4.0) · graduating December 2027',
    'Previously AI/ML Computational Science Analyst, Accenture (Jul 2023 – May 2025)',
  ],
  logistics: 'Providence, RI · open to relocation · F-1: CPT for Summer 2027 internships; STEM OPT eligible for full-time',
};

// Three stat tiles. `claim` is the registry id the bracketed number opens.
export const TILES = [
  {
    claim: 'filings.nov29-run-cost',
    value: '$0.76',
    label: 'per full 100-question regression run of the filings copilot (22 and 29 Nov 2026), under a hard $1.20 cap; it runs weekly',
  },
  {
    claim: 'text2sql.unanswerable-declined',
    value: '10/10',
    label: 'unanswerable questions declined by the Text-to-SQL pipeline before any SQL is written, with 0 of 77 answerable questions refused',
  },
  {
    claim: 'pricing.judge-vs-code',
    value: '104/108',
    label: 'stage 4 pricing-agent runs (3 prompts × 12 questions × 3 runs) where an LLM judge’s accuracy verdict matched a code price check; in all 4 disagreements, the code had read the wrong number',
  },
];

// Per-project row copy for the home page (keyed by case-study slug).
// The metric falls back to these values when the case study's front matter has no home_metric.
export const ROWS = {
  'filings-research-copilot': {
    flagship: true,
    desc: 'Answers questions about public companies from XBRL figures for 40 of them [[filings.company-coverage]] and the text of 84 SEC filings from 32 [[filings.doc-corpus]]. Each answer cites a filing page or a SQL query, and each sentence that cites a page is checked against it before the answer is shown.',
    metric: { claim: 'filings.heldout-correctness', value: '0.68 vs 0.66', label: 'held-out correctness (n = 50): level with a simpler single-agent baseline' },
    stack: 'LangGraph · Qdrant · Text-to-SQL · MCP · LiteLLM · Terraform',
  },
  'retail-pricing-agent': {
    flagship: true,
    desc: 'Built in six measured stages, from a prompt-only baseline to an agent where the model picks a price and code enforces the hard pricing rules.',
    metric: { claim: 'pricing.stage6-attempts', value: '12/14', label: 'final-agent answers accepted on the first try (7 test cases × 2 runs)' },
    stack: 'LangGraph · RAG · tool calling · LLM-as-a-judge',
  },
  'text2sql-analyst': {
    flagship: false,
    desc: "Plain-English questions over SQL databases on open-weight models, with read-only guardrails. It declines what the data can't answer, and it powers the filings copilot's data agent.",
    metric: { claim: 'text2sql.unanswerable-declined', value: '10/10', label: 'unanswerable questions declined before any SQL is written; 0 of 77 answerable questions refused by any of three SQL models' },
    stack: 'Retrieval-augmented Text-to-SQL · ChromaDB · SQLite · Groq · Streamlit',
  },
  'shelter-outcome-prediction': {
    flagship: false,
    desc: "Predicts a shelter cat or dog's outcome from intake-record fields: six imbalanced classes, five seeds, tuned models against an always-adoption baseline.",
    metric: { claim: 'shelter.test-macro-f2-xgboost', value: '0.3746 vs 0.1365', label: 'test macro-F2, tuned XGBoost vs always predicting adoption (2.7× the baseline)' },
    stack: 'XGBoost · scikit-learn · SHAP',
  },
  'season-or-change': {
    flagship: false,
    desc: "Reproduces the component ablation of a CVPR 2023 satellite self-supervised method with the authors' checkpoints, then asks whether its change-awareness still helps at small scale.",
    metric: { claim: 'caco.small-scale-caco-vs-teco', value: '+0.58 [−0.28, +1.43]', label: 'EuroSAT points, CACo − TeCo at small scale: no measurable gain' },
    stack: 'PyTorch · self-supervised learning · Sentinel-2',
  },
};

// Lens orders (role lenses on the case-study list).
export const LENSES = [
  { id: 'ai', label: 'AI engineering', order: ['filings-research-copilot', 'retail-pricing-agent', 'text2sql-analyst', 'shelter-outcome-prediction', 'season-or-change'] },
  { id: 'mle', label: 'ML engineering', order: ['filings-research-copilot', 'text2sql-analyst', 'season-or-change', 'retail-pricing-agent', 'shelter-outcome-prediction'] },
  { id: 'ds', label: 'Data science', order: ['shelter-outcome-prediction', 'season-or-change', 'filings-research-copilot', 'text2sql-analyst', 'retail-pricing-agent'] },
];

export const UPCOMING = {
  title: 'Lug to Lug',
  text: 'A true-to-scale watch try-on that will use the watch you already wear as a ruler. Built so far: camera geometry, synthetic training data and a Cloud Run skeleton. Sizing is not measured yet.',
  links: [{ label: 'Code and status ↗', href: gh + 'lug-to-lug' }],
};

const it = (name, line, repo, href) => ({ name, line, href: href || (repo ? gh + repo : '') });

export const GROUPS = [
  {
    title: 'AI and LLM engineering',
    items: [
      it('LLM inference optimization', 'distillation, caching, quantization, KV cache and a model cascade, each measured', 'llm-inference-optimization'),
      it('LLM agent evals', 'an LLM judge, plus RAG, tool-use and planning evals', 'llm-agent-evals'),
      it('Information Verifier', 'fact-checks forwarded claims, screenshots and voice notes, published fact-checks first', 'information-verifier'),
      it('Advanced RAG', 'chunking, re-ranking, HyDE and a self-checking LangGraph agent', 'rag-advanced-techniques'),
      it('tokenlens', 'shows what Claude Code sessions cost, and why', 'tokenlens'),
      it('LLM engineering series', 'learning repos, from a one-file GPT to agents and LoRA', '', gh + 'VinayakMokashi#llm-engineering-series'),
    ],
  },
  {
    title: 'Machine learning',
    items: [
      it('Diabetic retinopathy grading', 'EfficientNet-B0, patient-level split, Grad-CAM', 'diabetic-retinopathy-detection'),
      it('Gridworld Q-learning', 'tabular Q-learning from scratch', 'gridworld-q-learning'),
      it('Image denoising', 'Gibbs sampling on an Ising model · group project', 'image-denoising-gibbs-sampling'),
    ],
  },
  {
    title: 'Statistics coursework',
    items: [
      it('Employee attrition', 'survival analysis in R · group project', 'attrition-survival-analysis'),
      it('Nikkei 225', 'VAR and cointegration in R', 'nikkei-225-var-cointegration'),
      it('Disaster tweets', 'TF-IDF and Word2Vec classifiers', 'disaster-tweet-prediction'),
      it('Election tweets', 'VADER sentiment and popularity scoring · group project', 'contender-popularity-analysis'),
    ],
  },
  {
    title: 'Tools',
    items: [
      it('PawLock', 'locks the keyboard when a cat walks on it', 'pawlock'),
      it('Backing tracks', 'a song in your key and tempo, vocals removed', 'backing-tracks'),
      it('Lecture notes creator', 'lecture audio and slides into study notes', 'lecture-notes-creator'),
    ],
  },
  {
    title: 'Scientific ML (Julia)',
    items: [
      it('QSIR model', 'a neural network inside an epidemic model', 'qsir-model'),
      it('Missing physics', 'recovering a predator-prey term from noisy data', 'missing-physics-discovery-lotka-volterra'),
    ],
  },
];

export const EXPERIENCE = [
  { org: 'Accenture', title: 'AI/ML Computational Science Analyst', line: "AI/ML work on a large electronics retailer's account.", when: 'Jul 2023 – May 2025' },
  { org: 'Motilal Oswal Financial Services', title: 'Data Science Intern', line: 'ML screening of Nifty 500 stocks from technical indicators.', when: 'Jan – Jul 2023' },
  { org: 'Exposys Data Labs', title: 'Data Science Intern', line: 'Diabetes-risk modeling.', when: 'May 2022' },
  { org: 'Radhakrishna Foodland', title: 'Operations Intern', line: 'Logistics analysis and Excel automation.', when: 'May – Jun 2022' },
];

export const EDUCATION = [
  { school: 'Brown University', unit: 'Data Science Institute', degree: 'MS in Data Science', when: 'Aug 2025 – Dec 2027 (expected)', grade: 'GPA 4.0' },
  { school: "SVKM's NMIMS", unit: 'Mumbai', degree: 'M.Sc. Applied Statistics & Analytics', when: '2021 – 2023', grade: 'GPA 4.0 (US equivalent)' },
  { school: 'University of Mumbai', unit: '', degree: 'B.Sc. Statistics', when: '', grade: 'ranked 1st of 120 · CGPA 10/10' },
];

export const HONORS = [
  'Selected for the national Madhava Mathematics Competition (TIFR), 2019',
  'TECHNOHACK 2022 hackathon, rank 3 (NMIMS Analytics Cell)',
];

export const ABOUT =
  'Winner of the Thane Open Snooker Championship in 2024, against the district’s top 64 players. Sports photographer: in 2023 I covered sporting events in Mumbai on a photography internship.';
