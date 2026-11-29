// Site-wide facts (decided with Vinayak; see the workspace HANDOFF "Decisions").
import fs from 'node:fs';
import path from 'node:path';

export const SITE = {
  name: 'Vinayak Mokashi',
  role: 'AI engineer',
  title: 'Vinayak Mokashi · AI engineer',
  description:
    'I build ML and LLM systems that show their work: RAG, agents, evaluation and guardrails, built with citations, cost caps and held-out tests against a simple baseline.',
  emails: ['vinayakmokashi305@gmail.com', 'vinayak_mokashi@brown.edu'],
  github: 'https://github.com/VinayakMokashi',
  linkedin: 'https://www.linkedin.com/in/vinayak-mokashi-36b1b1214/',
  lastVerified: '29 Nov 2026',
};

// The résumé link appears only once public/resume.pdf exists.
export const RESUME = fs.existsSync(path.resolve(process.cwd(), 'public/resume.pdf')) ? '/resume.pdf' : null;
