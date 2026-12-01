// Home-page copy. Numbers shown here come from claims (cited by id); the rest is plain description.
// The build checks that every number in the tiles and the case-study metrics still appears in its
// claim (and, for a case study, in its front matter), so a re-export that changes a figure fails
// the build until this copy is updated.
const gh = 'https://github.com/VinayakMokashi/';

const LOGISTICS = 'Providence, RI · open to relocation · F-1: CPT for Summer 2027 internships; STEM OPT eligible for full-time';

export const HERO = {
  availability: 'Open to Summer 2027 internships · full-time from January 2028',
  eyebrow: 'Vinayak Mokashi · AI/ML engineer · Data scientist',
  headline: 'I build ML and LLM systems that show their work.',
  // The end of the headline set in italic.
  emphasis: 'show their work.',
  facts: [
    { label: 'Education', text: 'MS Data Science, Brown University (GPA\u00a04.0/4.0) · graduating December 2027' },
    { label: 'Previously', text: 'AI/ML Computational Science Analyst, Accenture (Jul 2023 – May 2025)' },
    { label: 'Location and visa', text: LOGISTICS },
  ],
  logistics: LOGISTICS,
};

// Three stat tiles. `claim` is the registry id the bracketed number opens; `kicker` names the project.
// Each label keeps the qualifiers that bound its number (run dates, run design); the evidence card
// has the rest.
export const TILES = [
  {
    claim: 'filings.nov29-run-cost',
    kicker: 'Filings Research Copilot',
    value: '$0.76',
    label: 'per full 100-question regression run (22 and 29 Nov 2026), under a hard $1.20 cap; it runs weekly',
  },
  {
    claim: 'text2sql.unanswerable-declined',
    kicker: 'Text2SQL Analyst',
    value: '10/10',
    label: 'unanswerable questions declined before any SQL is written, with 0 of 77 answerable questions refused',
  },
  {
    claim: 'pricing.judge-vs-code',
    kicker: 'Retail Pricing Agent',
    value: '104/108',
    label: 'stage 4 runs (3 prompts × 12 questions × 3 runs) where an LLM judge’s accuracy verdict matched a code price check; in all 4 disagreements, the code had read the wrong number',
  },
];

// Per-project card copy for the home page (keyed by case-study slug).
// `metric` is the card's measured result: `value` is set large, `vs` sits under it (a baseline or an
// interval), `label` says what was measured, keeping the qualifiers of the case study's
// home_metric_label (interval, sample, run design). `claim` must match the case study's home_metric.
// `reviewed` is the exported home_metric_label this copy was written from: when a re-export changes
// it, the build stops until the copy here is reviewed again.
export const ROWS = {
  'filings-research-copilot': {
    flagship: true,
    desc: 'Answers questions about public companies from XBRL figures for 40 of them [[filings.company-coverage]] and the text of 84 SEC filings from 32 [[filings.doc-corpus]]. Each answer cites a filing page or a SQL query, and each sentence that cites a page is checked against it before the answer is shown.',
    metric: { claim: 'filings.heldout-correctness', value: '0.68', vs: 'vs 0.66', label: 'correct on 50 held-out FinanceBench questions (95% interval 0.56–0.80): level with a simpler single-agent baseline, the doc agent alone',
      reviewed: 'correct on 50 held-out FinanceBench questions (95% interval 0.56–0.80); level with the doc agent alone at 0.66' },
    stack: 'LangGraph · Qdrant · Text-to-SQL · MCP · LiteLLM · Terraform',
  },
  'retail-pricing-agent': {
    flagship: true,
    desc: 'Built in six measured stages, from a prompt-only baseline to an agent where the model picks a price and code enforces the hard pricing rules.',
    metric: { claim: 'pricing.stage6-attempts', value: '12/14', label: 'stage 6 answers accepted on the first try (7 test cases × 2 runs); the grounding check sent the other 2 back once',
      reviewed: 'stage 6 answers accepted on the first try (7 test cases × 2 runs); the grounding check sent the other 2 back once' },
    stack: 'LangGraph · RAG · tool calling · LLM-as-a-judge',
  },
  'text2sql-analyst': {
    flagship: false,
    desc: "Plain-English questions over SQL databases on open-weight models, with read-only guardrails. It declines what the data can't answer, and it powers the filings copilot's data agent.",
    metric: { claim: 'text2sql.unanswerable-declined', value: '10/10', label: 'unanswerable questions declined before any SQL is written (exact 95% interval 0.69–1.00, n\u00a0=\u00a010); 0 of 77 answerable questions refused by any of three SQL models',
      reviewed: 'unanswerable questions declined before any SQL is written (exact 95% interval 0.69–1.00, n = 10); 0 of 77 answerable questions refused by any of three SQL models' },
    stack: 'Retrieval-augmented Text-to-SQL · ChromaDB · SQLite · Groq · Streamlit',
  },
  'shelter-outcome-prediction': {
    flagship: false,
    desc: "Predicts a shelter cat or dog's outcome from intake-time fields: six imbalanced classes, five seeds, tuned models against an always-adoption baseline.",
    metric: { claim: 'shelter.ratio-vs-baseline', value: '0.381', vs: 'vs 0.139', label: 'test macro-F2, XGBoost vs always predicting adoption: mean of 5 seeds, 2.7× the baseline',
      reviewed: 'test macro-F2, XGBoost vs always predicting adoption: mean of 5 seeds, 2.7× the baseline' },
    stack: 'XGBoost · scikit-learn · SHAP',
  },
  'season-or-change': {
    flagship: false,
    desc: "Reproduces the component ablation of a CVPR 2023 satellite self-supervised method with the authors' checkpoints, then asks whether its change-awareness still helps at small scale.",
    metric: { claim: 'caco.small-scale-caco-vs-teco', value: '+0.58', vs: '[−0.28, +1.43]', label: 'CACo − TeCo at small scale, in EuroSAT linear-probe points with a 95% interval (5,400 test images, one pretraining run each): no measurable gain',
      reviewed: 'CACo − TeCo at small scale: EuroSAT linear-probe points, 95% interval −0.28 to +1.43 (5,400 test images, one pretraining run each); no measurable gain' },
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
  links: [{ label: 'Code and status', href: gh + 'lug-to-lug' }],
};

// More work: each name links to its code. `group` marks a group project (shown as a tag).
const it = (name, line, repo, href, group = false) => ({ name, line, href: href || (repo ? gh + repo : ''), group });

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
      it('Image denoising', 'Gibbs sampling on an Ising model', 'image-denoising-gibbs-sampling', '', true),
    ],
  },
  {
    title: 'Statistics coursework',
    items: [
      it('Employee attrition', 'survival analysis in R', 'attrition-survival-analysis', '', true),
      it('Nikkei 225', 'VAR and cointegration in R', 'nikkei-225-var-cointegration'),
      it('Disaster tweets', 'TF-IDF and Word2Vec classifiers', 'disaster-tweet-prediction'),
      it('Election tweets', 'VADER sentiment and popularity scoring', 'contender-popularity-analysis', '', true),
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

// `place` is shown with the school's name; `unit` (a department) with the degree.
// Every grade is on the 4.0 scale; the Indian degrees' CGPAs are shown as their US equivalents.
export const EDUCATION = [
  { school: 'Brown University', unit: 'Data Science Institute', degree: 'MS in Data Science', when: 'Aug 2025 – Dec 2027 (expected)', grade: 'GPA 4.0/4.0' },
  { school: "SVKM's NMIMS", place: 'Mumbai', degree: 'M.Sc. Applied Statistics & Analytics', when: '2021 – 2023', grade: 'GPA 4.0/4.0 (US equivalent)' },
  { school: 'University of Mumbai', degree: 'B.Sc. Statistics', when: '2018 – 2021', grade: 'GPA 4.0/4.0 (US equivalent)' },
];

// Honors from his LinkedIn (added at his request, 1 Dec 2026); the snooker win leads "Beyond work" instead.
export const HONORS = [
  'Ranked 1st of 120 in B.Sc. Statistics, University of Mumbai, 2021',
  'TECHNOHACK 2022 hackathon, rank 3 (NMIMS Analytics Cell)',
  'Mathtrix 19-20 mathematical relay, 1st place (Ramnarain Ruia College), 2020',
  'National-level debate, 2nd place, 2021',
  'Poetry recitation, 1st place (Excalibur, NMIMS), 2023',
];

// Beyond work: the snooker win leads, beside his photo (src/assets/photos/, rendered in
// src/pages/index.astro); then one line of interests.
export const ABOUT = {
  lead: 'Winner of the Thane Open Snooker Championship (September 2024), against the district’s top 64 players.',
  photoAlt: 'Vinayak holding the Thane Open trophy beside a snooker table, with another player.',
  caption: 'Thane Open Snooker Championship, September 2024',
  more: 'Off the table: watch collector, fragrance addict and cricket nerd; I also sing and play the guitar.',
};
