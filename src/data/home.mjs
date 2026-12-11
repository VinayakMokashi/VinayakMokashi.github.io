// Home-page copy. Numbers shown here come from claims (cited by id); the rest is plain description.
// The build checks that every number in the tiles and the case-study metrics still appears in its
// claim (and, for a case study, in its front matter), so a re-export that changes a figure fails
// the build until this copy is updated.
// The case-study cards (ROWS), their order per role (LENSES), the in-progress project (UPCOMING),
// the "More work" groups (GROUPS) and the availability and location lines come from ./registry.mjs,
// which is generated (see the note at its top). The rest of the home page is edited here.
import { AVAILABILITY, LOGISTICS, ROWS, LENSES, UPCOMING, GROUPS } from './registry.mjs';

export { ROWS, LENSES, UPCOMING, GROUPS };

export const HERO = {
  availability: AVAILABILITY,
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
