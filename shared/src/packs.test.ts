import { describe, expect, it } from 'vitest';
import { BUILTIN_PACKS } from './content/packs';
import { parsePack, summarize } from './packs';
import { normalizeAnswer } from './rules/types';

const good = {
  id: 'demo-pack',
  game: 'emoji-quiz',
  title: 'Demo',
  language: 'en',
  ageGroup: 'all',
  rating: 'G',
  version: 1,
  items: ['a', 'b', 'c'].map((x) => ({
    id: `item-${x}`,
    category: 'Cat',
    clues: ['clue'],
    answers: [x],
    reveal: x,
  })),
};

describe('pack schema', () => {
  it('accepts every built-in pack', () => {
    for (const p of BUILTIN_PACKS) expect(() => parsePack(p), p.id).not.toThrow();
  });

  it('rejects markup, duplicate ids, bad language and too few items', () => {
    expect(() => parsePack({ ...good, language: 'fr' })).toThrow(/language/);
    expect(() => parsePack({ ...good, items: good.items.slice(0, 2) })).toThrow(/items/);
    expect(() => parsePack({ ...good, items: [...good.items.slice(0, 2), good.items[0]] })).toThrow(
      /duplicate/,
    );
    const bad = JSON.parse(JSON.stringify(good));
    bad.items[0]!.clues = ['<script>alert(1)</script>'];
    expect(() => parsePack(bad)).toThrow(/< or >/);
  });

  it('summaries drop the items but keep the count', () => {
    const s = summarize(parsePack(good));
    expect(s).not.toHaveProperty('items');
    expect(s.itemCount).toBe(3);
  });
});

describe('normalizeAnswer with non-Latin scripts', () => {
  it('keeps Telugu text instead of erasing it', () => {
    expect(normalizeAnswer('చంద్రుడు')).not.toBe('');
    expect(normalizeAnswer('చంద్రుడు')).toBe(normalizeAnswer('  చంద్రుడు! '));
    expect(normalizeAnswer('చంద్రుడు')).not.toBe(normalizeAnswer('సూర్యుడు'));
  });

  it('ignores zero-width joiners so typing variants still match', () => {
    expect(normalizeAnswer('క్ష')).toBe(normalizeAnswer('క్\u200cష'.replace('\u200c', '')));
    expect(normalizeAnswer('గొడుగు\u200c')).toBe(normalizeAnswer('గొడుగు'));
  });

  it('works for Hindi and still handles English as before', () => {
    expect(normalizeAnswer('चाँद')).toBe(normalizeAnswer('चाँद!'));
    expect(normalizeAnswer('The Lion King!')).toBe('lion king');
    expect(normalizeAnswer('Café')).toBe('cafe');
  });
});
