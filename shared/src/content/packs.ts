import { makeBuiltinPack, type QuizPack } from '../packs';
import { EMOJI_ITEMS } from './emoji';
import { MOVIE_ITEMS } from './movies';

/** Packs that ship with the code. Extra packs come from server/content/packs/*.json or Mongo. */
export const BUILTIN_PACKS: QuizPack[] = [
  makeBuiltinPack('emoji-quiz-en', 'emoji-quiz', 'Emoji Quiz (English)', EMOJI_ITEMS),
  makeBuiltinPack(
    'guess-the-movie-en',
    'guess-the-movie',
    'Guess the Movie (Telugu films)',
    MOVIE_ITEMS,
  ),
];
