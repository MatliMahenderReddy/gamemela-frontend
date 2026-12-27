import { EMOJI_ITEMS } from '../content/emoji';
import { createQuizModule } from './quiz';

export const emojiQuiz = createQuizModule({
  slug: 'emoji-quiz',
  pool: EMOJI_ITEMS,
  minPlayers: 1,
  maxPlayers: 10,
});
