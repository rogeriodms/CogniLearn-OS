#!/usr/bin/env node
/**
 * Generates concepts.json (120 A1–A2 concepts) from curriculum catalog.
 * Run: node knowledge-packs/english/scripts/build-concepts.mjs
 */
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PACK_DIR = join(__dirname, '..');

const DOMAINS = [
  {
    domain: 'alphabet-basics',
    items: [
      ['alphabet-basics', 'English Alphabet Overview', 'Recognize and pronounce the 26 letters', 'remember'],
      ['letter-a-e', 'Letters A–E', 'Letters A through E with sounds', 'remember'],
      ['letter-f-j', 'Letters F–J', 'Letters F through J with sounds', 'remember'],
      ['letter-k-o', 'Letters K–O', 'Letters K through O with sounds', 'remember'],
      ['letter-p-t', 'Letters P–T', 'Letters P through T with sounds', 'remember'],
      ['letter-u-z', 'Letters U–Z', 'Letters U through Z with sounds', 'remember'],
      ['phonics-vowels', 'Vowel Sounds', 'Short and long vowel sounds', 'understand'],
      ['phonics-consonants', 'Consonant Sounds', 'Common consonant sounds in English', 'understand'],
    ],
    prereqChain: true,
  },
  {
    domain: 'greetings',
    items: [
      ['greet-hello', 'Saying Hello', 'Hello and hi in formal and informal contexts', 'remember'],
      ['greet-goodbye', 'Saying Goodbye', 'Goodbye, bye, see you later', 'remember'],
      ['greet-how-are-you', 'How Are You?', 'Asking and answering how are you', 'understand'],
      ['greet-responses', 'Responses to Greetings', 'Fine, thanks, and you?', 'understand'],
      ['formal-greetings', 'Formal Greetings', 'Good morning, good afternoon, sir/madam', 'understand'],
      ['informal-greetings', 'Informal Greetings', 'Hey, what\'s up, how\'s it going', 'understand'],
      ['greet-time-of-day', 'Time-of-Day Greetings', 'Good morning, afternoon, evening, night', 'understand'],
      ['greet-introduction-bridge', 'Greetings Before Introductions', 'Transition from hello to introductions', 'apply'],
      ['greet-polite-expressions', 'Please, Thank You, Sorry', 'Polite expressions in daily use', 'apply'],
      ['greet-meeting-someone', 'Meeting Someone New', 'Nice to meet you, pleased to meet you', 'apply'],
      ['greet-phone-basics', 'Phone Greetings', 'Hello on the phone, who is calling', 'apply'],
      ['greet-cultural-notes', 'Cultural Notes UK vs US', 'Differences in greeting culture', 'understand'],
    ],
    prereqRoot: 'english:phonics-consonants',
  },
  {
    domain: 'introductions',
    items: [
      ['intro-name', 'Introducing Your Name', 'My name is…, I am…', 'apply'],
      ['intro-spell-name', 'Spelling Your Name', 'Can you spell that?', 'apply'],
      ['intro-age', 'Talking About Age', 'I am … years old', 'apply'],
      ['intro-origin', 'Where Are You From?', 'I am from Brazil', 'apply'],
      ['intro-nationality', 'Nationalities', 'Brazilian, American, British', 'remember'],
      ['intro-occupation', 'Jobs and Occupations', 'I am a student, I work as…', 'apply'],
      ['intro-hobbies', 'Hobbies and Interests', 'I like reading, I enjoy sports', 'apply'],
      ['intro-contact', 'Email and Phone', 'My email is…, my number is…', 'apply'],
      ['intro-others', 'Introducing Other People', 'This is my friend…', 'apply'],
      ['intro-conversation-starters', 'Conversation Starters', 'What do you do? Where do you live?', 'apply'],
    ],
    prereqRoot: 'english:greet-hello',
  },
  {
    domain: 'numbers-dates',
    items: [
      ['numbers-1-10', 'Numbers 1–10', 'One to ten', 'remember'],
      ['numbers-11-20', 'Numbers 11–20', 'Eleven to twenty', 'remember'],
      ['numbers-21-100', 'Numbers 21–100', 'Tens and compound numbers', 'understand'],
      ['numbers-ordinals', 'Ordinal Numbers', 'First, second, third…', 'understand'],
      ['numbers-prices', 'Prices and Money', 'How much is it? It costs…', 'apply'],
      ['dates-days-week', 'Days of the Week', 'Monday through Sunday', 'remember'],
      ['dates-months', 'Months of the Year', 'January through December', 'remember'],
      ['dates-writing', 'Writing Dates', 'DD/MM vs MM/DD formats', 'apply'],
      ['dates-birthday', 'Birthdays', 'When is your birthday?', 'apply'],
      ['time-hours', 'Telling Time — Hours', 'It is three o\'clock', 'apply'],
      ['time-minutes', 'Telling Time — Minutes', 'Half past, quarter to', 'apply'],
      ['time-am-pm', 'AM/PM and 24h', 'Morning vs afternoon time', 'understand'],
      ['time-schedules', 'Schedules and Appointments', 'At what time? On Monday', 'apply'],
      ['dates-prepositions', 'Prepositions of Time', 'in, on, at for time expressions', 'apply'],
      ['numbers-phone-address', 'Phone and Addresses', 'Phone numbers and street addresses', 'apply'],
    ],
    prereqRoot: 'english:alphabet-basics',
    prereqChain: true,
  },
  {
    domain: 'present-simple',
    items: [
      ['present-simple-intro', 'Present Simple Introduction', 'Habits and general truths', 'understand'],
      ['present-simple-i-you', 'I/You + Base Verb', 'I work, you study', 'apply'],
      ['present-simple-he-she', 'He/She/It + -s/-es', 'She works, he goes', 'apply'],
      ['present-simple-we-they', 'We/They + Base Verb', 'We live, they play', 'apply'],
      ['present-simple-spelling', 'Spelling Rules -s/-es/-ies', 'watch→watches, study→studies', 'apply'],
      ['present-simple-questions', 'Yes/No Questions', 'Do you…? Does she…?', 'apply'],
      ['present-simple-wh-questions', 'Wh- Questions', 'What do you do? Where does he live?', 'apply'],
      ['present-simple-negatives', 'Negative Sentences', 'I do not…, she does not…', 'apply'],
      ['present-simple-dont-doesnt', "don't / doesn't", 'Contractions in negatives', 'apply'],
      ['present-simple-adverbs', 'Adverbs of Frequency', 'always, usually, sometimes, never', 'apply'],
      ['present-simple-routines', 'Daily Routines', 'I wake up at 7', 'apply'],
      ['present-simple-habits', 'Habits and Repeated Actions', 'I drink coffee every morning', 'apply'],
      ['present-simple-facts', 'General Facts', 'The sun rises in the east', 'understand'],
      ['articles-a-an', 'Indefinite Articles a/an', 'a book, an apple', 'apply'],
      ['articles-the', 'Definite Article the', 'the book, the sun', 'apply'],
      ['articles-zero', 'Zero Article', 'I like music (no article)', 'understand'],
      ['present-simple-errors', 'Common Mistakes PT Speakers', 'Do not add subject pronouns twice', 'analyze'],
      ['present-simple-short-answers', 'Short Answers', 'Yes, I do. No, she doesn\'t.', 'apply'],
      ['present-simple-contrast-pt', 'Contrast with Portuguese', 'Presente vs present simple', 'analyze'],
      ['present-simple-review', 'Present Simple Review', 'Integrated review of present simple', 'apply'],
    ],
    prereqRoot: 'english:greet-hello',
    prereqChain: true,
  },
  {
    domain: 'vocabulary-daily',
    items: [
      ['vocab-wake-up', 'Morning Routine', 'Wake up, brush teeth, get dressed', 'remember'],
      ['vocab-meals', 'Meals', 'Breakfast, lunch, dinner', 'remember'],
      ['vocab-home-rooms', 'Rooms in the House', 'Kitchen, bedroom, bathroom', 'remember'],
      ['vocab-home-furniture', 'Furniture', 'Table, chair, bed, sofa', 'remember'],
      ['vocab-clothing', 'Clothing', 'Shirt, pants, shoes, jacket', 'remember'],
      ['vocab-colors', 'Colors', 'Red, blue, green, yellow…', 'remember'],
      ['vocab-weather', 'Weather', 'Sunny, rainy, cloudy, hot, cold', 'remember'],
      ['vocab-family-nuclear', 'Nuclear Family', 'Mother, father, sister, brother', 'remember'],
      ['vocab-family-extended', 'Extended Family', 'Grandparents, aunt, uncle, cousin', 'remember'],
      ['vocab-food-fruits', 'Fruits', 'Apple, banana, orange…', 'remember'],
      ['vocab-food-vegetables', 'Vegetables', 'Carrot, tomato, potato…', 'remember'],
      ['vocab-food-drinks', 'Drinks', 'Water, coffee, tea, juice', 'remember'],
      ['vocab-food-restaurant', 'At the Restaurant', 'Menu, order, bill, tip', 'apply'],
      ['vocab-transport', 'Transportation', 'Bus, train, car, bike', 'remember'],
      ['vocab-travel-airport', 'At the Airport', 'Check-in, boarding pass, gate', 'apply'],
      ['vocab-travel-hotel', 'At the Hotel', 'Reservation, room, key', 'apply'],
      ['vocab-travel-directions', 'Asking for Directions', 'Turn left, go straight', 'apply'],
      ['vocab-shopping', 'Shopping', 'How much? I would like to buy…', 'apply'],
      ['vocab-body-parts', 'Body Parts', 'Head, arm, leg, hand', 'remember'],
      ['vocab-health-basics', 'Health Basics', 'Headache, doctor, medicine', 'understand'],
      ['vocab-emotions', 'Feelings and Emotions', 'Happy, sad, tired, excited', 'remember'],
      ['vocab-school', 'School and Education', 'Teacher, student, classroom', 'remember'],
      ['vocab-workplace', 'Workplace Basics', 'Office, meeting, colleague', 'understand'],
      ['vocab-technology', 'Technology Vocabulary', 'Computer, phone, internet', 'remember'],
      ['vocab-plural-nouns', 'Regular Plural Nouns', 'cat→cats, box→boxes', 'apply'],
    ],
    prereqRoot: 'english:present-simple-intro',
    prereqChain: true,
  },
  {
    domain: 'listening-basics',
    items: [
      ['listening-greetings', 'Listening: Greetings', 'Understand hello and goodbye in audio', 'understand'],
      ['listening-numbers', 'Listening: Numbers', 'Catch numbers in spoken form', 'understand'],
      ['listening-spelling', 'Listening: Spelling Names', 'Understand spelled names', 'understand'],
      ['listening-present-simple', 'Listening: Present Simple', 'Hear present simple in dialogues', 'understand'],
      ['listening-daily-routine', 'Listening: Daily Routine', 'Follow routine descriptions', 'understand'],
      ['listening-shopping', 'Listening: Shopping Dialog', 'Shopping conversations', 'understand'],
      ['listening-directions', 'Listening: Directions', 'Follow spoken directions', 'understand'],
      ['listening-restaurant', 'Listening: Restaurant', 'Order food from audio', 'understand'],
      ['listening-weather-forecast', 'Listening: Weather', 'Understand weather reports', 'understand'],
      ['listening-phone-message', 'Listening: Phone Messages', 'Voicemail and messages', 'understand'],
      ['listening-intonation', 'Intonation Patterns', 'Rising and falling intonation', 'analyze'],
      ['listening-weak-forms', 'Weak Forms', 'Connected speech reductions', 'analyze'],
      ['listening-pause-signals', 'Discourse Markers', 'Well, so, anyway in speech', 'understand'],
      ['listening-main-idea', 'Identifying Main Idea', 'Gist comprehension', 'analyze'],
      ['listening-details', 'Listening for Details', 'Specific information in audio', 'analyze'],
    ],
    prereqRoot: 'english:greet-hello',
    prereqChain: true,
  },
  {
    domain: 'speaking-prompts',
    items: [
      ['speaking-greetings', 'Speaking: Greet Someone', 'Produce greetings aloud', 'apply'],
      ['speaking-intro-self', 'Speaking: Introduce Yourself', 'Name, origin, job in speech', 'apply'],
      ['speaking-daily-routine', 'Speaking: Describe Your Day', 'Talk about daily routine', 'apply'],
      ['speaking-family', 'Speaking: Talk About Family', 'Describe family members', 'apply'],
      ['speaking-likes-dislikes', 'Speaking: Likes and Dislikes', 'I like… I don\'t like…', 'apply'],
      ['speaking-travel', 'Speaking: Travel Plans', 'Describe travel intentions', 'apply'],
      ['speaking-food-order', 'Speaking: Order Food', 'Order at a restaurant', 'apply'],
      ['speaking-directions', 'Speaking: Give Directions', 'Tell someone how to get somewhere', 'apply'],
      ['speaking-opinions', 'Speaking: Simple Opinions', 'I think… In my opinion…', 'apply'],
      ['speaking-past-weekend', 'Speaking: Last Weekend', 'Simple past introduction', 'apply'],
      ['pronunciation-th-sounds', 'Pronunciation: /θ/ and /ð/', 'Think, this, that sounds', 'apply'],
      ['pronunciation-r-l', 'Pronunciation: /r/ vs /l/', 'Red vs led distinction', 'apply'],
      ['pronunciation-word-stress', 'Word Stress Patterns', 'Stress on correct syllable', 'apply'],
      ['pronunciation-linking', 'Linking Sounds', 'Link words in natural speech', 'apply'],
      ['speaking-roleplay-review', 'Roleplay: A2 Scenario', 'Integrated speaking scenario', 'create'],
    ],
    prereqRoot: 'english:greet-hello',
    prereqChain: true,
  },
];

function difficultyForBloom(bloom) {
  if (bloom === 'remember') return 'beginner';
  if (bloom === 'understand') return 'beginner';
  if (bloom === 'apply') return 'intermediate';
  return 'intermediate';
}

const concepts = [];

for (const { domain, items, prereqRoot, prereqChain } of DOMAINS) {
  let prevId = prereqRoot ?? null;
  for (const [slug, label, description, bloomLevel] of items) {
    const id = `english:${slug}`;
    const prerequisites = [];
    if (prereqChain && prevId) prerequisites.push(prevId);
    else if (!prereqChain && prereqRoot && slug !== items[0][0]) {
      prerequisites.push(prereqRoot);
    }
    if (prereqChain) prevId = id;

    concepts.push({
      id,
      slug,
      label,
      description,
      difficulty: difficultyForBloom(bloomLevel),
      bloomLevel,
      domain,
      prerequisites: prerequisites.length ? prerequisites : undefined,
    });
  }
}

if (concepts.length !== 120) {
  console.error(`Expected 120 concepts, got ${concepts.length}`);
  process.exit(1);
}

const output = {
  schemaVersion: 1,
  packId: 'english@1.0.0',
  concepts,
};

writeFileSync(join(PACK_DIR, 'concepts.json'), JSON.stringify(output, null, 2) + '\n');
console.log(`Wrote ${concepts.length} concepts to concepts.json`);
