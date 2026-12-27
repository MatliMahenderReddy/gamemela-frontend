import { MOVIE_ITEMS } from '../content/movies';
import { createQuizModule } from './quiz';

export const guessTheMovie = createQuizModule({
  slug: 'guess-the-movie',
  pool: MOVIE_ITEMS,
  minPlayers: 1,
  maxPlayers: 10,
});
