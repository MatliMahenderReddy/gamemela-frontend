import type { QuizItem } from '../rules/quiz';

const m = (id: string, title: string, clues: string[], extra: string[] = []): QuizItem => ({
  id,
  category: 'Telugu movie',
  clues,
  answers: [title, ...extra],
  reveal: title,
});

/**
 * Guess the Movie: 18 well-loved Telugu films. Clues are written in English so everyone can play;
 * the Telugu title (and common spellings) is accepted as an answer too.
 * Clues go from vague to obvious; later clues are worth fewer points.
 */
export const MOVIE_ITEMS: QuizItem[] = [
  m(
    'baahubali',
    'Baahubali',
    [
      'A young man raised in a village is desperate to climb a giant waterfall.',
      'He learns he is the heir of the great kingdom of Mahishmati.',
      'The whole country asked: why did Kattappa do it?',
      'Prabhas stars, directed by S. S. Rajamouli.',
    ],
    ['Bahubali', 'Baahubali The Beginning', 'బాహుబలి'],
  ),
  m(
    'rrr',
    'RRR',
    [
      'Set in the 1920s, two friends from very different worlds meet.',
      'One protects his tribe, the other serves in the British police.',
      'Its song "Naatu Naatu" won an Oscar.',
      'Ram Charan and N. T. Rama Rao Jr. star, directed by Rajamouli.',
    ],
    ['RRR Movie', 'Roudram Ranam Rudhiram', 'ఆర్ఆర్ఆర్'],
  ),
  m(
    'pushpa',
    'Pushpa',
    [
      'A daily-wage labourer rises up in the red sandalwood forests.',
      'His style is famous: a tilt of the shoulder and a hand under the chin.',
      'Allu Arjun plays the title role, directed by Sukumar.',
      'The sequel is called "The Rule".',
    ],
    ['Pushpa The Rise', 'Pushpa 1', 'పుష్ప'],
  ),
  m(
    'magadheera',
    'Magadheera',
    [
      'A brave warrior and a princess are kept apart 400 years ago.',
      'They are born again in modern Hyderabad.',
      'The hero is a bike racer; his old enemy returns too.',
      'Ram Charan stars, directed by Rajamouli.',
    ],
    ['మగధీర'],
  ),
  m(
    'eega',
    'Eega',
    [
      'A young man is killed by a rich and cruel businessman.',
      'He is born again as a tiny insect.',
      'Despite his size, he takes revenge.',
      'A housefly is the hero of this Rajamouli film.',
    ],
    ['Naan Ee', 'Makkhi', 'ఈగ'],
  ),
  m(
    'bhale-bhale-magadivoy',
    'Bhale Bhale Magadivoy',
    [
      'A man forgets almost everything: names, places, even where he left his things.',
      'He falls in love and must hide this habit from her.',
      'Nani plays the forgetful hero.',
      'Directed by Maruthi.',
    ],
    ['Bhale Bhale Mogadivoy', 'భలే భలే మగాడివోయ్'],
  ),
  m(
    'ala-vaikunthapurramuloo',
    'Ala Vaikunthapurramuloo',
    [
      'Two babies are swapped at birth in a hospital.',
      'One grows up in a rich family, the other in a middle-class home.',
      'The song "Butta Bomma" is a huge hit.',
      'Allu Arjun stars, directed by Trivikram.',
    ],
    ['Ala Vaikuntapuramlo', 'Ala Vaikunthapuramulo', 'Ala Vaikunthapurramuloo', 'అల వైకుంఠపురములో'],
  ),
  m(
    'bommarillu',
    'Bommarillu',
    [
      'A son is tired of his father choosing everything in his life.',
      'He meets a cheerful, chatty girl named Hasini.',
      'Siddharth plays the son and Prakash Raj the strict father.',
      'Genelia is loved for playing Hasini.',
    ],
    ['బొమ్మరిల్లు'],
  ),
  m(
    'pelli-choopulu',
    'Pelli Choopulu',
    [
      'An easy-going young man meets a girl who has big plans for a business.',
      'Together they open a food truck.',
      'Vijay Deverakonda and Ritu Varma star.',
      'The title means a meeting arranged for marriage.',
    ],
    ['Pelli Chupulu', 'పెళ్ళి చూపులు', 'పెళ్లి చూపులు'],
  ),
  m(
    'mahanati',
    'Mahanati',
    [
      'The life story of a beloved actress from the golden era of Telugu cinema.',
      'A young journalist digs into her past.',
      'Keerthy Suresh won a National Award for the lead role.',
      'It is the story of Savitri.',
    ],
    ['Nadigaiyar Thilagam', 'మహానటి'],
  ),
  m(
    'rangasthalam',
    'Rangasthalam',
    [
      'Set in a village in the 1980s.',
      'The hero cannot hear well and runs a water pump for the farmers.',
      'He stands up to a corrupt village president.',
      'Ram Charan plays Chitti Babu, directed by Sukumar.',
    ],
    ['రంగస్థలం'],
  ),
  m(
    'geetha-govindam',
    'Geetha Govindam',
    [
      'A shy young lecturer meets a girl on a bus journey and upsets her by mistake.',
      'He keeps trying to win her forgiveness.',
      'The song "Inkem Inkem Inkem Kaavaale" is a big hit.',
      'Vijay Deverakonda and Rashmika Mandanna star.',
    ],
    ['Geetha Govindham', 'Gita Govindam', 'గీత గోవిందం'],
  ),
  m(
    'sita-ramam',
    'Sita Ramam',
    [
      'A love story told through letters.',
      'An orphan soldier in 1964 gets letters from a woman who calls herself his wife.',
      'A young woman travels to India to deliver a very old letter.',
      'Dulquer Salmaan and Mrunal Thakur star.',
    ],
    ['Seetha Ramam', 'Sita Ramam', 'సీతా రామం', 'సీతారామం'],
  ),
  m(
    'maryada-ramanna',
    'Maryada Ramanna',
    [
      'A young man comes to his old village to sell the family property.',
      'The villagers who want him gone follow a strict code: no one is harmed inside their home.',
      'He stays inside the house and escapes on a bicycle.',
      'Sunil plays Ramu, directed by Rajamouli.',
    ],
    ['Maryada Ramanna', 'మర్యాద రామన్న'],
  ),
  m(
    'srimanthudu',
    'Srimanthudu',
    [
      'The son of a billionaire goes back to his roots.',
      'He adopts a village and starts to change it.',
      'The village is called Devarakota.',
      'Mahesh Babu stars, directed by Koratala Siva.',
    ],
    ['Srimanthudu', 'Srimanthudu Movie', 'శ్రీమంతుడు'],
  ),
  m(
    'jersey',
    'Jersey',
    [
      'A talented cricketer gave up the game many years ago.',
      'At 36 he decides to play again, this time for his young son.',
      'The boy only wants a cricket shirt for his birthday.',
      'Nani stars, directed by Gowtam Tinnanuri.',
    ],
    ['జెర్సీ'],
  ),
  m(
    'shankarabharanam',
    'Shankarabharanam',
    [
      'A classic from 1980 about classical Carnatic music.',
      'An old master singer is respected by few as new tastes take over.',
      'Directed by K. Viswanath.',
      'J. V. Somayajulu plays the great singer; the songs were sung by S. P. Balasubrahmanyam.',
    ],
    ['Sankarabharanam', 'Shankarabharanam', 'శంకరాభరణం'],
  ),
  m(
    'mayabazar',
    'Mayabazar',
    [
      'A black-and-white classic from 1957 based on the Mahabharata.',
      'A giant prince takes the form of a bride.',
      'A love story between Abhimanyu and Sasirekha.',
      'N. T. Rama Rao plays Lord Krishna, directed by K. V. Reddy.',
    ],
    ['Maya Bazar', 'Mayabazaar', 'మాయాబజార్'],
  ),
];
