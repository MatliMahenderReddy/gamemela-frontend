import { z } from 'zod';
import type { QuizItem } from './rules/quiz';

/**
 * Question packs are plain data. Adding content = adding a JSON file (or a Mongo document)
 * that passes this schema; no engine code changes.
 */
export const PACK_LANGUAGES = ['en', 'te', 'hi'] as const;
export const AGE_GROUPS = ['kids', 'family', 'all'] as const;
export const CONTENT_RATINGS = ['G', 'PG'] as const;

const text = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(max)
    // Content is rendered as text by React, but reject markup anyway so packs stay portable.
    .refine((s) => !/[<>]/.test(s), 'must not contain < or >');

export const quizItemSchema = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/),
  category: text(40),
  /** Ordered vague -> obvious. */
  clues: z.array(text(300)).min(1).max(6),
  /** Accepted typed answers. Include transliterations (e.g. Latin spelling of a Telugu word). */
  answers: z.array(text(100)).min(1).max(12),
  reveal: text(100),
});

export const quizPackSchema = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9-]{2,63}$/),
  game: z.string().regex(/^[a-z0-9][a-z0-9-]{1,40}$/),
  title: text(80),
  language: z.enum(PACK_LANGUAGES),
  ageGroup: z.enum(AGE_GROUPS),
  rating: z.enum(CONTENT_RATINGS),
  version: z.number().int().min(1),
  items: z.array(quizItemSchema).min(3).max(500),
});
export type QuizPack = z.infer<typeof quizPackSchema>;

/** Pack without its items - what list endpoints return. */
export type PackSummary = Omit<QuizPack, 'items'> & { itemCount: number };

export const packsQuerySchema = z.object({
  game: z.string().max(41).optional(),
  language: z.enum(PACK_LANGUAGES).optional(),
  ageGroup: z.enum(AGE_GROUPS).optional(),
});
export type PacksQuery = z.infer<typeof packsQuerySchema>;

export const summarize = (p: QuizPack): PackSummary => {
  const { items, ...rest } = p;
  return { ...rest, itemCount: items.length };
};

/** Parse + sanity-check a pack. Throws a readable error naming the offending item. */
export function parsePack(input: unknown): QuizPack {
  const result = quizPackSchema.safeParse(input);
  if (!result.success) {
    const issue = result.error.issues[0]!;
    throw new Error(`Invalid pack (${issue.path.join('.')}): ${issue.message}`);
  }
  const ids = new Set<string>();
  for (const item of result.data.items) {
    if (ids.has(item.id)) throw new Error(`Invalid pack: duplicate item id "${item.id}"`);
    ids.add(item.id);
  }
  return result.data;
}

export const toQuizItems = (pack: QuizPack): QuizItem[] => pack.items;

const builtin = (
  id: string,
  game: string,
  title: string,
  items: QuizItem[],
  ageGroup: QuizPack['ageGroup'] = 'family',
): QuizPack => ({ id, game, title, language: 'en', ageGroup, rating: 'G', version: 1, items });

export { builtin as makeBuiltinPack };
