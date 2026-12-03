// Server-side verdict rules: what the schema can't guarantee, plus the dice roll.
import { randomInt } from 'node:crypto';

export const MIN_ODDS = 5;
export const MAX_ODDS = 95;
const MIN_SENTENCES = 2;
const MAX_SENTENCES = 4;

// A story ends with punctuation, optionally followed by a closing quote or bracket.
const ENDS_CLEANLY = /[.!?…]["”'’)]*$/;

const segmenter = new Intl.Segmenter('en', { granularity: 'sentence' });
const ABBREVIATIONS = /\b(Mr|Mrs|Ms|Dr|Prof|Sgt|Capt|Lt|Col|Gen|St|Mt|Jr|Sr|vs)\./gi;

// Periods in abbreviations and in names such as "R2.D2 Jr." don't end a sentence.
export function countSentences(text, names = []) {
  let plain = text;
  for (const name of names) {
    if (/[.!?]/.test(name) && /[\p{L}\p{N}]/u.test(name)) plain = plain.replaceAll(name, 'Fighter');
  }
  plain = plain
    .replace(ABBREVIATIONS, '$1')
    .replace(/[.!?…]+(["”'’])(?=\s+\p{Ll})/gu, '$1'); // '"Moo!" said the cow.' is one sentence.
  return [...segmenter.segment(plain)].filter(({ segment }) => /[\p{L}\p{N}]/u.test(segment)).length;
}

const oddsInRange = (odds) => Number.isInteger(odds) && odds >= MIN_ODDS && odds <= MAX_ODDS;

// Returns the reason a verdict is unusable, or an empty string when it is fine.
export function findProblem(verdict, names) {
  if (!verdict) return 'reply did not match the schema';
  const { oddsA, oddsB, storyA, storyB } = verdict;
  if (!oddsInRange(oddsA) || !oddsInRange(oddsB)) return `odds out of range: ${oddsA}, ${oddsB}`;
  if (oddsA + oddsB !== 100) return `odds don't add up to 100: ${oddsA} + ${oddsB}`;
  for (const [field, story] of Object.entries({ storyA, storyB })) {
    // Catches stray text after the last sentence, such as a leaked field name.
    if (!ENDS_CLEANLY.test(story.trim())) return `${field} doesn't end with a finished sentence`;
    const count = countSentences(story.trim(), names);
    if (count < MIN_SENTENCES || count > MAX_SENTENCES) return `${field} has ${count} sentences`;
  }
  return '';
}

// Weighted by side, never by name, so identical fighters work. 0 = left, 1 = right.
export function rollWinner(oddsA) {
  return randomInt(100) < oddsA ? 0 : 1;
}

const withoutArticle = (name) => name.replace(/^(a|an|the|my|our|your)\s+(?=\S)/i, '');

// What each fighter is called in the result; identical ones are told apart by side.
export function labelFighters([first, second]) {
  const [a, b] = [first, second].map(withoutArticle);
  if (a.toLowerCase() !== b.toLowerCase()) return [first, second];
  return [`The left ${a}`, `The right ${b}`];
}

// Used when Claude refuses or can't produce a usable verdict. A fight always has a winner.
export function fallbackVerdict(labels) {
  const winnerIndex = randomInt(2);
  // Side labels need a lowercase "the" in the middle of a sentence.
  const [winner, loser] = [winnerIndex, 1 - winnerIndex]
    .map((i) => labels[i].replace(/^The (?=left |right )/, 'the '));
  return {
    odds: [50, 50],
    winnerIndex,
    story: `The referee lost their notes halfway through, so this one came down to pure chaos. When the dust settled, only one side was still striking a heroic pose. Victory goes to ${winner}, while ${loser} demands to see the replay.`,
  };
}
