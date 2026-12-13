import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const insights = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/insights' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    published: z.coerce.date(),
    updated: z.coerce.date().optional(),
    service: z.string(),
    image: z.string(),
    imageAlt: z.string(),
    readingMinutes: z.number(),
    keywords: z.array(z.string()).default([]),
  }),
});

const projects = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/projects' }),
  schema: z.object({
    name: z.string(),
    type: z.enum(['residential', 'commercial', 'renovation', 'specialist']),
    area: z.string(),
    scope: z.array(z.string()),
    materials: z.array(z.string()),
    completionDate: z.string(),
    credits: z.string().optional(),
    photographer: z.string().optional(),
    image: z.string(),
    permissions: z.boolean(),
    verified: z.boolean(),
  }),
});

export const collections = { insights, projects };
