// Asks Claude to judge a fight. API errors (bad key, no network) are thrown to the caller.
import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { JUDGE_SYSTEM_PROMPT } from './judge-prompt.js';
import { asTagText } from './tag-text.js';
import { VerdictSchema } from './verdict-schema.js';
import { fallbackVerdict, findProblem, rollWinner, tidyStory } from './verdict-rules.js';

const MODEL = 'claude-sonnet-5-5';
const MAX_TOKENS = 4000; // Covers thinking as well as the reply.
const ATTEMPTS = 2;
const REQUEST_TIMEOUT_MS = 30_000;
const DEADLINE_MS = 45_000; // For all attempts and retries together.

const format = zodOutputFormat(VerdictSchema);
// By default an unreadable reply throws, which would hide the stop reason.
// Returning null instead lets it be handled like any other failed check.
const outputFormat = {
  ...format,
  parse(text) {
    try {
      return format.parse(text);
    } catch {
      return null;
    }
  },
};

let client;

function buildUserMessage([first, second]) {
  return `<fighter_a>${asTagText(first)}</fighter_a>\n<fighter_b>${asTagText(second)}</fighter_b>`;
}

// One call to Claude, before any server checks. The attack tests use it to see both stories.
export function askJudge(names, options) {
  client ??= new Anthropic({ timeout: REQUEST_TIMEOUT_MS, maxRetries: 1 });
  return client.messages.parse({
    model: MODEL,
    max_tokens: MAX_TOKENS,
    system: JUDGE_SYSTEM_PROMPT,
    messages: [{ role: 'user', content: buildUserMessage(names) }],
    output_config: { effort: 'low', format: outputFormat },
  }, options);
}

// Returns { odds: [a, b], winnerIndex, story }.
export async function judgeFight(names, labels) {
  const signal = AbortSignal.timeout(DEADLINE_MS);

  for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
    const response = await askJudge(names, { signal });

    if (response.stop_reason === 'refusal') {
      console.warn('Verdict refused:', response.stop_details?.category ?? 'no category');
      break;
    }

    const verdict = response.parsed_output;
    const problem = response.stop_reason === 'end_turn'
      ? findProblem(verdict, names)
      : `stopped early: ${response.stop_reason}`;

    if (!problem) {
      const winnerIndex = rollWinner(verdict.oddsA);
      return {
        odds: [verdict.oddsA, verdict.oddsB],
        winnerIndex,
        story: tidyStory([verdict.storyA, verdict.storyB][winnerIndex]),
      };
    }
    console.warn(`Verdict attempt ${attempt} rejected: ${problem}`);
  }

  console.warn('Using the fallback verdict');
  return fallbackVerdict(labels);
}
