import { getCollection } from 'astro:content';
import { SITE } from '../data/site.mjs';
import { HERO } from '../data/home.mjs';

// Plain-text summary of the site for language-model crawlers (llmstxt.org).
export async function GET() {
  const entries = (await getCollection('caseStudies')).sort((a, b) => (a.data.order ?? 99) - (b.data.order ?? 99));
  const base = 'https://vinayakmokashi.github.io';
  const lines = [
    `# ${SITE.name}`,
    '',
    `> ${HERO.headline} ${HERO.sub}`,
    '',
    `${HERO.availability}. ${HERO.logistics}.`,
    '',
    'Every measured result on the site links to an evidence card with its source file and commit; profile facts are self-reported.',
    '',
    '## Case studies',
    '',
    ...entries.map((e) => `- [${e.data.title}](${base}/work/${e.data.slug || e.id}/): ${e.data.one_line}`),
    '',
    '## Contact',
    '',
    ...SITE.emails.map((e) => `- ${e}`),
    `- GitHub: ${SITE.github}`,
    `- LinkedIn: ${SITE.linkedin}`,
    '',
  ];
  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
