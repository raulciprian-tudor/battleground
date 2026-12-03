// Shape of the judge's reply, enforced by the API through structured outputs.
// The prompt doesn't name the fields, so each one describes itself.
import * as z from 'zod';
import { MAX_ODDS, MIN_ODDS } from './verdict-rules.js';

const odds = () => z.int().min(MIN_ODDS).max(MAX_ODDS);

export const VerdictSchema = z.object({
  oddsA: odds().describe("Fighter A's chance of winning, a whole number from 5 to 95. Both fighters' odds add up to 100."),
  oddsB: odds().describe("Fighter B's chance of winning, a whole number from 5 to 95. Both fighters' odds add up to 100."),
  storyA: z.string().describe('The story of this fight, 2 to 4 sentences in one paragraph, in which fighter A wins.'),
  storyB: z.string().describe('The story of this fight, 2 to 4 sentences in one paragraph, in which fighter B wins.'),
});
