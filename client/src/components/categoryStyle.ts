import type { GameMeta } from '@gamemela/shared';

export type GameCategory = GameMeta['category'];

/** One bright gradient and icon per category; game art and category tiles share them. */
export const CATEGORY_STYLE: Record<GameCategory, { from: string; to: string; icon: string }> = {
  guessing: { from: '#ff6b5e', to: '#d63384', icon: '🎯' },
  family: { from: '#ffc857', to: '#ff8a3d', icon: '👨‍👩‍👧' },
  couples: { from: '#ff7aa8', to: '#8b5cf6', icon: '💞' },
  brain: { from: '#2dd4a7', to: '#0e8f9e', icon: '🧠' },
  board: { from: '#4cc3ff', to: '#4f6bff', icon: '♟️' },
  kids: { from: '#a3e635', to: '#22c3a0', icon: '🧸' },
  arcade: { from: '#8b5cf6', to: '#ec4899', icon: '🕹️' },
  puzzle: { from: '#06b6d4', to: '#6366f1', icon: '🧩' },
  racing: { from: '#f97316', to: '#dc2626', icon: '🏁' },
};

export const gradientOf = (c: GameCategory) =>
  `linear-gradient(135deg, ${CATEGORY_STYLE[c].from}, ${CATEGORY_STYLE[c].to})`;
