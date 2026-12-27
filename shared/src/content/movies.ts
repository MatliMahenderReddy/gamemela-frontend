import type { QuizItem } from '../rules/quiz';

const m = (id: string, title: string, clues: string[], extra: string[] = []): QuizItem => ({
  id,
  category: 'Movie',
  clues,
  answers: [title, ...extra],
  reveal: title,
});

/** Clues go from vague to obvious; later clues are worth fewer points. */
export const MOVIE_ITEMS: QuizItem[] = [
  m('titanic', 'Titanic', [
    'A huge ship sets off on its very first journey.',
    'A young artist and a girl from a rich family fall in love on board.',
    'The ship hits an iceberg in the night.',
    'A famous line is "I\'m the king of the world!"',
  ]),
  m('lion-king', 'The Lion King', [
    'A young prince grows up on the African savanna.',
    'His uncle takes over the kingdom while he runs away.',
    'He makes friends with a meerkat and a warthog.',
    'Their motto is "Hakuna Matata".',
  ]),
  m('frozen', 'Frozen', [
    'Two sisters are princesses of a kingdom called Arendelle.',
    'One of them has magical powers over ice.',
    'A friendly snowman called Olaf comes to life.',
    'A hit song says "Let it go".',
  ]),
  m(
    'finding-nemo',
    'Finding Nemo',
    [
      'A worried father goes on a long journey.',
      'He is a clownfish and meets a very forgetful blue friend.',
      'They swim across the ocean to find his lost son.',
      'The friendly fish says "Just keep swimming".',
    ],
    ['nemo'],
  ),
  m('toy-story', 'Toy Story', [
    'Toys come alive when people are not around.',
    'A cowboy doll is the favourite toy of a boy called Andy.',
    'A new space ranger toy arrives and causes trouble.',
    'Buzz Lightyear says "To infinity and beyond!"',
  ]),
  m('jurassic-park', 'Jurassic Park', [
    'A billionaire builds a very special island attraction.',
    'Scientists have brought extinct animals back to life.',
    'The fences stop working and the visitors have to run.',
    'A giant T. rex roars in the rain.',
  ]),
  m(
    'harry-potter',
    'Harry Potter',
    [
      'An orphan boy lives in a cupboard under the stairs.',
      'On his eleventh birthday he learns he is a wizard.',
      'He goes to a school called Hogwarts.',
      'He has a lightning-shaped scar on his forehead.',
    ],
    ['harry potter and the philosophers stone', 'harry potter and the sorcerers stone'],
  ),
  m('aladdin', 'Aladdin', [
    'A clever young man lives in a busy market town.',
    'He finds an old lamp in a cave.',
    'A blue genie grants him three wishes.',
    'He flies on a magic carpet with the princess.',
  ]),
  m('up', 'Up', [
    'An elderly man dreams of a big adventure.',
    'He ties thousands of balloons to his house.',
    'A young scout called Russell is stuck on his porch.',
    'They fly to South America to find Paradise Falls.',
  ]),
  m('moana', 'Moana', [
    'A teenage girl is the daughter of a village chief on an island.',
    'The ocean itself seems to call her.',
    'She sails off with a tattooed demigod called Maui.',
    'She wants to restore the heart of Te Fiti.',
  ]),
  m('kung-fu-panda', 'Kung Fu Panda', [
    'A big, clumsy character loves food more than anything.',
    "He works in his father's noodle shop.",
    'He is chosen as the Dragon Warrior.',
    'He is a panda called Po.',
  ]),
  m('shrek', 'Shrek', [
    'A grumpy character just wants to be left alone in his swamp.',
    'Fairy-tale creatures are sent to live there.',
    'He sets out to rescue a princess from a dragon.',
    'A talkative donkey tags along.',
  ]),
  m(
    'baahubali',
    'Baahubali',
    [
      'A baby is saved from danger and raised by villagers.',
      'He grows up and climbs a huge waterfall.',
      'He discovers he is the heir to a great kingdom.',
      'The second part asks: why did Kattappa kill him?',
    ],
    ['bahubali'],
  ),
  m('lagaan', 'Lagaan', [
    'It is set in India during British rule.',
    'Villagers are asked to pay double tax in a year of no rain.',
    'The challenge to avoid it is a sports match.',
    'The sport is cricket and the star is played by Aamir Khan.',
  ]),
  m(
    'three-idiots',
    '3 Idiots',
    [
      'Three friends study at a famous engineering college.',
      'One of them believes in learning, not just marks.',
      'A strict director is nicknamed "Virus".',
      'The song says "All is well".',
    ],
    ['three idiots'],
  ),
  m('home-alone', 'Home Alone', [
    'A family rushes to catch a plane for a holiday.',
    'They accidentally leave one child behind.',
    'Two burglars try to break into the house.',
    'The boy sets clever traps all over the house.',
  ]),
  m('ratatouille', 'Ratatouille', [
    'It is set in a famous city in France.',
    'A small animal loves good food.',
    'He teams up with a clumsy kitchen worker.',
    'The hero is a rat who wants to be a chef.',
  ]),
  m('cars', 'Cars', [
    'A famous race happens every year.',
    'A hot-shot racer gets stuck in a sleepy desert town.',
    'He makes friends with a rusty tow truck called Mater.',
    'The hero is Lightning McQueen.',
  ]),
];
