export type PromptLevel = 'kids' | 'family';
export interface PromptCard {
  id: string;
  kind: 'truth' | 'dare';
  level: PromptLevel;
  text: string;
}

const t = (id: string, level: PromptLevel, text: string): PromptCard => ({
  id,
  kind: 'truth',
  level,
  text,
});
const d = (id: string, level: PromptLevel, text: string): PromptCard => ({
  id,
  kind: 'dare',
  level,
  text,
});

/** Every card is safe, optional and skippable. No physical risk, no humiliation. */
export const PROMPT_CARDS: PromptCard[] = [
  t('t1', 'kids', 'What is your favourite animal and why?'),
  t('t2', 'kids', 'What is the tastiest food you have ever eaten?'),
  t('t3', 'kids', 'If you could have any superpower, what would it be?'),
  t('t4', 'kids', 'What is your favourite cartoon or movie?'),
  t('t5', 'kids', 'What is the nicest thing someone did for you this week?'),
  t('t6', 'kids', 'Where would you go on a holiday if you could go anywhere?'),
  t('t7', 'family', 'What is a small thing that always makes you smile?'),
  t('t8', 'family', 'What is the funniest thing that ever happened at school or work?'),
  t('t9', 'family', 'What is a skill you would love to learn?'),
  t('t10', 'family', 'What is your favourite family memory?'),
  t('t11', 'family', 'Which song do you know every word to?'),
  t('t12', 'family', 'What is something you are proud of?'),
  t('t13', 'family', 'If you could swap lives with anyone for a day, who would it be?'),
  t('t14', 'family', 'What is the best present you have ever received?'),
  d('d1', 'kids', 'Do your best impression of an animal for 10 seconds.'),
  d('d2', 'kids', 'Sing the first line of your favourite song.'),
  d('d3', 'kids', 'Make a silly face and hold it for 5 seconds.'),
  d('d4', 'kids', 'Say the alphabet as fast as you can.'),
  d('d5', 'kids', 'Tell a joke to the group.'),
  d('d6', 'kids', 'Dance your favourite dance move.'),
  d('d7', 'family', 'Talk like a news reader for 15 seconds about what you had for lunch.'),
  d('d8', 'family', 'Give a compliment to every other player.'),
  d('d9', 'family', 'Act out a movie scene without speaking until someone guesses it.'),
  d('d10', 'family', 'Speak in a funny accent until your next turn.'),
  d('d11', 'family', 'Describe your day using only three words.'),
  d(
    'd12',
    'family',
    'Draw a picture of a player in the air with your finger and let others guess who.',
  ),
  d('d13', 'family', 'Make up a two-line rhyme about the person on your left.'),
  d('d14', 'family', 'Stand up and stretch like a cat, then bow.'),
];

export const WHEEL_PRESETS = {
  challenges: [
    'Tell a joke',
    'Sing a line of a song',
    'Do 5 star jumps',
    'Share a happy memory',
    'Say a tongue twister',
    'Give someone a compliment',
    'Hum a song for others to guess',
    'Name 5 fruits in 5 seconds',
  ],
  yesno: ['Yes', 'No', 'Maybe', 'Ask again', 'Definitely', 'Not today'],
} as const;
