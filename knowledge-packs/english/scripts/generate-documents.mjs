#!/usr/bin/env node
/**
 * Generates markdown lesson documents up to the MVP target (45).
 * Skips files that already exist unless --force is passed.
 */
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DOCS_ROOT = join(__dirname, '..', 'content', 'documents');
const force = process.argv.includes('--force');

/** @type {Array<{ folder: string, file: string, title: string, sections: Array<{ heading: string, body: string }> }>} */
const CATALOG = [
  { folder: 'alphabet', file: 'doc-phonics-vowels.md', title: 'Vowel Sounds in English', sections: [
    { heading: 'Short vowels', body: '**a** as in *cat*, **e** as in *bed*, **i** as in *sit*, **o** as in *hot*, **u** as in *cup*.' },
    { heading: 'Long vowels', body: 'Say the letter name: *cake*, *see*, *bike*, *home*, *cute*.' },
    { heading: 'For Portuguese speakers', body: 'English vowels are often shorter than in Portuguese. Practice minimal pairs: *ship* vs *sheep*.' },
  ]},
  { folder: 'alphabet', file: 'doc-phonics-consonants.md', title: 'Consonant Sounds in English', sections: [
    { heading: 'Common consonants', body: '**b, c, d, f, g, h, j, k, l, m, n, p, q, r, s, t, v, w, x, y, z**' },
    { heading: 'Sounds to practice', body: '- **th** in *think* and *this*\n- **r** vs Portuguese rolled R\n- **h** at the start of words' },
    { heading: 'Examples', body: '- **cat**, **dog**, **fish**, **house**, **yellow**' },
  ]},
  { folder: 'greetings', file: 'doc-formal-informal.md', title: 'Formal and Informal Greetings', sections: [
    { heading: 'Formal', body: 'Good morning, Good afternoon, Good evening. Use with teachers, clients, or strangers.' },
    { heading: 'Informal', body: 'Hi, Hey, What\'s up? Use with friends and peers.' },
    { heading: 'Choosing the right greeting', body: 'In a job interview say **Good morning**. With classmates say **Hi**.' },
  ]},
  { folder: 'greetings', file: 'doc-goodbye-phrases.md', title: 'Goodbye Phrases', sections: [
    { heading: 'Common goodbyes', body: 'Goodbye, Bye, See you later, See you tomorrow, Take care.' },
    { heading: 'Polite closings', body: 'Have a nice day! It was nice talking to you.' },
    { heading: 'Practice', body: 'Match the situation: leaving a shop → **Bye, thanks!** Ending a meeting → **Goodbye, see you next week.**' },
  ]},
  { folder: 'introductions', file: 'doc-personal-info.md', title: 'Personal Information', sections: [
    { heading: 'Basic questions', body: 'What is your name? How old are you? Where are you from? What do you do?' },
    { heading: 'Answers', body: 'My name is Ana. I am 28 years old. I am from Brazil. I am a designer.' },
    { heading: 'Spelling', body: 'Can you spell that, please? — A-N-A.' },
  ]},
  { folder: 'introductions', file: 'doc-intro-occupation.md', title: 'Jobs and Occupations', sections: [
    { heading: 'Key phrases', body: 'I am a student. I work as a nurse. I am unemployed. I am retired.' },
    { heading: 'Common jobs', body: 'teacher, doctor, engineer, driver, chef, salesperson' },
    { heading: 'Questions', body: 'What do you do? Where do you work?' },
  ]},
  { folder: 'introductions', file: 'doc-intro-hobbies.md', title: 'Hobbies and Interests', sections: [
    { heading: 'Likes', body: 'I like reading. I enjoy playing football. I love music.' },
    { heading: 'Dislikes', body: 'I don\'t like cooking. I am not interested in politics.' },
    { heading: 'Questions', body: 'What do you like to do in your free time?' },
  ]},
  { folder: 'numbers-dates', file: 'doc-dates-calendar.md', title: 'Days, Months and Calendar', sections: [
    { heading: 'Days of the week', body: 'Monday, Tuesday, Wednesday, Thursday, Friday, Saturday, Sunday' },
    { heading: 'Months', body: 'January through December' },
    { heading: 'Using on/in', body: '**on** Monday, **in** January, **on** the 5th of May' },
  ]},
  { folder: 'numbers-dates', file: 'doc-time-clock.md', title: 'Telling the Time', sections: [
    { heading: 'Hours', body: 'It is three o\'clock. It is half past two. It is quarter to five.' },
    { heading: 'AM and PM', body: '9 AM = morning. 9 PM = evening.' },
    { heading: 'Questions', body: 'What time is it? — It is ten past four.' },
  ]},
  { folder: 'numbers-dates', file: 'doc-dates-birthday.md', title: 'Birthdays and Dates', sections: [
    { heading: 'Asking', body: 'When is your birthday? — My birthday is on March 12th.' },
    { heading: 'Ordinal numbers', body: '1st first, 2nd second, 3rd third, 4th fourth…' },
    { heading: 'Writing dates', body: 'UK: 12/03/2025. US: 03/12/2025. Say the month to avoid confusion.' },
  ]},
  { folder: 'numbers-dates', file: 'doc-time-schedules.md', title: 'Schedules and Appointments', sections: [
    { heading: 'Making appointments', body: 'At what time? On which day? Can we meet on Tuesday at 3 PM?' },
    { heading: 'Prepositions', body: '**at** 3 o\'clock, **on** Monday, **in** the morning' },
    { heading: 'Examples', body: 'The class starts at 9 AM. The meeting is on Friday.' },
  ]},
  { folder: 'grammar', file: 'doc-present-simple-questions.md', title: 'Present Simple — Questions', sections: [
    { heading: 'Yes/No questions', body: '**Do** you like coffee? **Does** she work here?' },
    { heading: 'Wh- questions', body: 'What do you do? Where does he live? When do they study?' },
    { heading: 'Short answers', body: 'Yes, I do. / No, she doesn\'t.' },
  ]},
  { folder: 'grammar', file: 'doc-present-simple-adverbs.md', title: 'Adverbs of Frequency', sections: [
    { heading: 'Common adverbs', body: 'always, usually, often, sometimes, rarely, never' },
    { heading: 'Position', body: 'Before the main verb: I **always** drink tea. After *be*: She is **often** late.' },
    { heading: 'Examples', body: 'I sometimes cook at home. He never eats meat.' },
  ]},
  { folder: 'grammar', file: 'doc-present-simple-wh-questions.md', title: 'Wh- Questions in Present Simple', sections: [
    { heading: 'Question words', body: 'What, Where, When, Why, Who, How' },
    { heading: 'Structure', body: 'Wh-word + do/does + subject + base verb?' },
    { heading: 'Examples', body: 'What do you study? Where does she work? How do they travel to school?' },
  ]},
  { folder: 'vocabulary-daily', file: 'doc-vocab-meals.md', title: 'Meals and Food Times', sections: [
    { heading: 'Meals', body: 'breakfast, lunch, dinner, snack' },
    { heading: 'Phrases', body: 'I have breakfast at 7. Let\'s have lunch together.' },
    { heading: 'Restaurant', body: 'menu, order, bill, tip' },
  ]},
  { folder: 'vocabulary-daily', file: 'doc-vocab-home-rooms.md', title: 'Rooms in the House', sections: [
    { heading: 'Rooms', body: 'kitchen, bedroom, bathroom, living room, dining room, garage' },
    { heading: 'Sentences', body: 'I cook in the kitchen. I sleep in the bedroom.' },
    { heading: 'There is / There are', body: 'There is a sofa in the living room.' },
  ]},
  { folder: 'vocabulary-daily', file: 'doc-vocab-clothing.md', title: 'Clothing Vocabulary', sections: [
    { heading: 'Items', body: 'shirt, pants, dress, shoes, jacket, hat, socks' },
    { heading: 'Shopping', body: 'Can I try this on? How much is it? I am looking for a blue shirt.' },
    { heading: 'Seasons', body: 'In winter I wear a coat. In summer I wear shorts.' },
  ]},
  { folder: 'vocabulary-daily', file: 'doc-vocab-weather.md', title: 'Weather Vocabulary', sections: [
    { heading: 'Conditions', body: 'sunny, rainy, cloudy, windy, snowy, hot, cold' },
    { heading: 'Questions', body: 'What is the weather like today? — It is sunny and warm.' },
    { heading: 'Forecast', body: 'It will rain tomorrow. The temperature is 25 degrees.' },
  ]},
  { folder: 'vocabulary-daily', file: 'doc-vocab-food-fruits.md', title: 'Fruits and Vegetables', sections: [
    { heading: 'Fruits', body: 'apple, banana, orange, grape, strawberry, mango' },
    { heading: 'Vegetables', body: 'carrot, tomato, potato, onion, lettuce, broccoli' },
    { heading: 'Countable vs uncountable', body: 'an apple, some rice, a tomato, some water' },
  ]},
  { folder: 'vocabulary-daily', file: 'doc-vocab-transport.md', title: 'Transportation', sections: [
    { heading: 'Modes', body: 'bus, train, car, bike, subway, plane, taxi' },
    { heading: 'Phrases', body: 'I take the bus to work. I go by train.' },
    { heading: 'Tickets', body: 'single ticket, return ticket, platform, departure' },
  ]},
  { folder: 'vocabulary-daily', file: 'doc-vocab-shopping.md', title: 'Shopping Vocabulary', sections: [
    { heading: 'At the store', body: 'How much is this? I would like to buy… Do you accept cards?' },
    { heading: 'Sizes', body: 'small, medium, large — Can I try a medium?' },
    { heading: 'Receipt', body: 'Can I have a receipt, please?' },
  ]},
  { folder: 'vocabulary-daily', file: 'doc-vocab-emotions.md', title: 'Feelings and Emotions', sections: [
    { heading: 'Basic feelings', body: 'happy, sad, tired, angry, excited, nervous, bored' },
    { heading: 'I feel…', body: 'I feel happy today. She feels tired after work.' },
    { heading: 'Questions', body: 'How do you feel? — I feel great!' },
  ]},
  { folder: 'vocabulary-daily', file: 'doc-vocab-school.md', title: 'School and Education', sections: [
    { heading: 'People and places', body: 'teacher, student, classroom, library, homework, exam' },
    { heading: 'Sentences', body: 'I study English at school. The teacher explains the lesson.' },
    { heading: 'Subjects', body: 'math, science, history, geography, art' },
  ]},
  { folder: 'listening-basics', file: 'doc-listening-numbers.md', title: 'Listening: Numbers', sections: [
    { heading: 'What to listen for', body: 'Distinguish teens (13–19) from tens (30, 40…). Stress helps: thir**teen** vs **thir**ty.' },
    { heading: 'Practice', body: 'Listen and write: phone numbers, prices, ages.' },
    { heading: 'Tip', body: 'Repeat numbers aloud immediately after hearing them.' },
  ]},
  { folder: 'listening-basics', file: 'doc-listening-present-simple.md', title: 'Listening: Present Simple', sections: [
    { heading: 'Focus', body: 'Listen for base verbs and -s endings in routines: *She works*, *They play*.' },
    { heading: 'Dialogue pattern', body: 'A: What do you do? B: I work in a hospital.' },
    { heading: 'Activity', body: 'Identify three daily habits in a short audio clip.' },
  ]},
  { folder: 'listening-basics', file: 'doc-listening-daily-routine.md', title: 'Listening: Daily Routine', sections: [
    { heading: 'Time markers', body: 'in the morning, at noon, in the evening, before bed' },
    { heading: 'Sequence words', body: 'first, then, after that, finally' },
    { heading: 'Task', body: 'Order the activities you hear: wake up → breakfast → work.' },
  ]},
  { folder: 'listening-basics', file: 'doc-listening-shopping.md', title: 'Listening: Shopping Dialogues', sections: [
    { heading: 'Key phrases', body: 'How can I help you? I am just looking. Can I pay by card?' },
    { heading: 'Numbers in context', body: 'That will be twelve fifty, please.' },
    { heading: 'Practice', body: 'Match the customer request to the shop assistant reply.' },
  ]},
  { folder: 'listening-basics', file: 'doc-listening-directions.md', title: 'Listening: Directions', sections: [
    { heading: 'Direction words', body: 'turn left, turn right, go straight, next to, opposite' },
    { heading: 'Landmarks', body: 'the bank, the station, the traffic lights' },
    { heading: 'Task', body: 'Draw the route you hear on a simple map.' },
  ]},
  { folder: 'speaking-prompts', file: 'doc-speaking-daily-routine.md', title: 'Speaking: Daily Routine', sections: [
    { heading: 'Model', body: 'I wake up at 7. I have breakfast and go to work. I finish at 6 PM.' },
    { heading: 'Time expressions', body: 'Use *always*, *usually*, *sometimes* with present simple.' },
    { heading: 'Prompt', body: 'Describe your typical weekday in 6 sentences.' },
  ]},
  { folder: 'speaking-prompts', file: 'doc-speaking-likes-dislikes.md', title: 'Speaking: Likes and Dislikes', sections: [
    { heading: 'Like', body: 'I like… I love… I enjoy…' },
    { heading: 'Dislike', body: 'I don\'t like… I hate… I am not keen on…' },
    { heading: 'Prompt', body: 'Talk about three things you like and two you dislike.' },
  ]},
  { folder: 'speaking-prompts', file: 'doc-pronunciation-th-sounds.md', title: 'Pronunciation: /θ/ and /ð/', sections: [
    { heading: '/θ/ voiceless', body: '**th** in *think*, *three*, *mouth* — tongue between teeth, no voice.' },
    { heading: '/ð/ voiced', body: '**th** in *this*, *that*, *mother* — same position with voice.' },
    { heading: 'Practice', body: 'Repeat: think — this — three — the — thank — they.' },
  ]},
  { folder: 'speaking-prompts', file: 'doc-speaking-travel.md', title: 'Speaking: Travel Plans', sections: [
    { heading: 'Useful phrases', body: 'I am going to… I would like to visit… Next month I will travel to…' },
    { heading: 'Questions', body: 'Where are you going? How long will you stay?' },
    { heading: 'Prompt', body: 'Describe a trip you want to take: destination, transport, activities.' },
  ]},
  { folder: 'speaking-prompts', file: 'doc-speaking-food-order.md', title: 'Speaking: Order Food', sections: [
    { heading: 'At a café', body: 'I would like a coffee, please. Can I have the menu?' },
    { heading: 'At a restaurant', body: 'I will have the soup and a salad. Still water, please.' },
    { heading: 'Roleplay', body: 'Order a meal and ask for the bill politely.' },
  ]},
];

function renderDoc({ title, sections }) {
  const body = sections
    .map((s) => `## ${s.heading}\n\n${s.body}`)
    .join('\n\n');
  return `# ${title}\n\n${body}\n`;
}

let created = 0;
let skipped = 0;

for (const doc of CATALOG) {
  const dir = join(DOCS_ROOT, doc.folder);
  const path = join(dir, doc.file);
  if (existsSync(path) && !force) {
    skipped += 1;
    continue;
  }
  await mkdir(dir, { recursive: true });
  await writeFile(path, renderDoc(doc), 'utf-8');
  created += 1;
}

console.log(`Documents: ${created} created, ${skipped} skipped (existing)`);
