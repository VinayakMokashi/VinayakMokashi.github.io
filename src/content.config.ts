import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const caseStudies = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/case-studies' }),
  schema: z
    .object({
      title: z.string(),
      slug: z.string().optional(),
      one_line: z.string(),
      status: z.string(),
      team: z.string().optional(),
      dates: z.string().optional(),
      stack: z.array(z.string()).default([]),
      links: z.record(z.string(), z.string().nullable().optional()).default({}),
      headline_claims: z.array(z.string()).default([]),
      order: z.number().optional(),
      home_metric: z.string().optional(),
      home_metric_value: z.string().optional(),
      home_metric_label: z.string().optional(),
    })
    .passthrough(),
});

export const collections = { caseStudies };
