export interface WyrPrompt {
  id: string;
  a: string;
  b: string;
}
const w = (id: string, a: string, b: string): WyrPrompt => ({ id, a, b });

export const WYR_PROMPTS: WyrPrompt[] = [
  w('w1', 'Be able to fly', 'Be invisible'),
  w('w2', 'Live by the beach', 'Live in the mountains'),
  w('w3', 'Only eat sweets for a week', 'Only eat spicy food for a week'),
  w('w4', 'Have a pet dragon', 'Have a pet unicorn'),
  w('w5', 'Travel to the past', 'Travel to the future'),
  w('w6', 'Talk to animals', 'Speak every language'),
  w('w7', 'Always be 10 minutes early', 'Always be 10 minutes late'),
  w('w8', 'Have a rewind button for your life', 'Have a pause button for your life'),
  w('w9', 'Watch a movie at home', 'Watch a movie at the cinema'),
  w('w10', 'Have summer all year', 'Have winter all year'),
  w('w11', 'Be a famous singer', 'Be a famous cricketer'),
  w('w12', 'Have a treehouse', 'Have a houseboat'),
  w('w13', 'Eat pizza for every meal', 'Eat biryani for every meal'),
  w('w14', 'Never need to sleep', 'Never need to eat'),
  w('w15', 'Live in a castle', 'Live in a spaceship'),
  w('w16', 'Have super strength', 'Have super speed'),
  w('w17', 'Win a trip around the world', 'Win a lifetime supply of ice cream'),
  w('w18', 'Explore the deep ocean', 'Explore outer space'),
  w('w19', 'Be the funniest person you know', 'Be the smartest person you know'),
  w('w20', 'Have a robot helper at home', 'Have a magic wand'),
  w('w21', 'Read minds', 'See the future'),
  w('w22', 'Spend a day at a theme park', 'Spend a day at a zoo'),
  w('w23', 'Be able to breathe underwater', 'Be able to run on water'),
  w('w24', 'Have a backyard swimming pool', 'Have a backyard cricket pitch'),
];

export interface KnowQuestion {
  id: string;
  text: string;
  options: [string, string, string, string];
}
const k = (id: string, text: string, options: KnowQuestion['options']): KnowQuestion => ({
  id,
  text,
  options,
});

export const KNOW_QUESTIONS: KnowQuestion[] = [
  k('k1', 'My favourite food is…', ['Pizza', 'Biryani', 'Dosa', 'Pasta']),
  k('k2', 'My ideal holiday is…', ['Beach', 'Mountains', 'A big city', 'Staying home']),
  k('k3', 'My favourite season is…', ['Summer', 'Monsoon', 'Winter', 'Spring']),
  k('k4', 'I would rather spend a Sunday…', [
    'Sleeping in',
    'Playing sports',
    'Watching movies',
    'Meeting friends',
  ]),
  k('k5', 'My favourite kind of movie is…', ['Comedy', 'Action', 'Drama', 'Animation']),
  k('k6', 'My favourite dessert is…', ['Ice cream', 'Gulab jamun', 'Chocolate cake', 'Fruit']),
  k('k7', 'The pet I would pick is…', ['Dog', 'Cat', 'Parrot', 'Fish']),
  k('k8', 'I am most likely to be…', ['Early', 'On time', 'A little late', 'Very late']),
  k('k9', 'My favourite drink is…', ['Tea', 'Coffee', 'Juice', 'Milkshake']),
  k('k10', 'The superpower I would choose is…', [
    'Flying',
    'Invisibility',
    'Super speed',
    'Reading minds',
  ]),
  k('k11', 'My favourite way to travel is…', ['Car', 'Train', 'Plane', 'Bicycle']),
  k('k12', 'My favourite sport to watch is…', ['Cricket', 'Football', 'Badminton', 'Tennis']),
  k('k13', 'I am best at…', ['Cooking', 'Singing', 'Telling jokes', 'Solving puzzles']),
  k('k14', 'I would love to learn…', ['A new language', 'An instrument', 'Painting', 'Dancing']),
  k('k15', 'My favourite time of day is…', ['Morning', 'Afternoon', 'Evening', 'Night']),
  k('k16', 'At a party I am usually…', ['Dancing', 'Chatting', 'Eating', 'Helping out']),
  k('k17', 'My favourite snack is…', ['Chips', 'Samosa', 'Popcorn', 'Fruit chaat']),
  k('k18', 'My dream house is…', ['By the sea', 'In the forest', 'In a big city', 'In a village']),
  k('k19', 'My favourite colour family is…', [
    'Blue or green',
    'Red or orange',
    'Yellow',
    'Purple or pink',
  ]),
  k('k20', 'When I am stuck, I usually…', [
    'Ask for help',
    'Search online',
    'Keep trying',
    'Take a break',
  ]),
  k('k21', 'My favourite festival is…', ['Diwali', 'Sankranti', 'Holi', 'Christmas']),
  k('k22', 'The game I enjoy most is…', [
    'Board games',
    'Card games',
    'Video games',
    'Outdoor games',
  ]),
  k('k23', 'My morning routine is…', [
    'Quick and simple',
    'Slow and calm',
    'Chaotic',
    'Exercise first',
  ]),
  k('k24', 'The gift I like best is…', [
    'A book',
    'Something to eat',
    'A gadget',
    'A handmade card',
  ]),
];

export interface CharadesItem {
  id: string;
  category: 'Movie' | 'Animal' | 'Action' | 'Phrase';
  text: string;
}
const c = (id: string, category: CharadesItem['category'], text: string): CharadesItem => ({
  id,
  category,
  text,
});

export const CHARADES_ITEMS: CharadesItem[] = [
  c('c1', 'Movie', 'The Lion King'),
  c('c2', 'Movie', 'Titanic'),
  c('c3', 'Movie', 'Frozen'),
  c('c4', 'Movie', 'Finding Nemo'),
  c('c5', 'Movie', 'Toy Story'),
  c('c6', 'Movie', 'Harry Potter'),
  c('c7', 'Movie', 'Jurassic Park'),
  c('c8', 'Movie', 'Spider-Man'),
  c('c9', 'Movie', 'Baahubali'),
  c('c10', 'Movie', 'Three Idiots'),
  c('c11', 'Movie', 'Kung Fu Panda'),
  c('c12', 'Movie', 'Home Alone'),
  c('c13', 'Animal', 'Elephant'),
  c('c14', 'Animal', 'Kangaroo'),
  c('c15', 'Animal', 'Monkey'),
  c('c16', 'Animal', 'Penguin'),
  c('c17', 'Animal', 'Peacock'),
  c('c18', 'Animal', 'Snake'),
  c('c19', 'Animal', 'Giraffe'),
  c('c20', 'Animal', 'Crab'),
  c('c21', 'Action', 'Brushing teeth'),
  c('c22', 'Action', 'Riding a bicycle'),
  c('c23', 'Action', 'Playing cricket'),
  c('c24', 'Action', 'Cooking dosa'),
  c('c25', 'Action', 'Taking a selfie'),
  c('c26', 'Action', 'Flying a kite'),
  c('c27', 'Action', 'Climbing a mountain'),
  c('c28', 'Action', 'Swimming'),
  c('c29', 'Phrase', 'Piece of cake'),
  c('c30', 'Phrase', 'Break the ice'),
  c('c31', 'Phrase', 'Time flies'),
  c('c32', 'Phrase', 'Once upon a time'),
  c('c33', 'Phrase', 'Happy birthday'),
  c('c34', 'Phrase', 'Fast asleep'),
  c('c35', 'Phrase', 'Thumbs up'),
  c('c36', 'Phrase', 'Early bird'),
];
