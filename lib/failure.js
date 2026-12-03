// Turns a failed call to Claude or OpenAI into a message the player can read.
import Anthropic from '@anthropic-ai/sdk';
import OpenAI from 'openai';

// Covers rate limits, spend limits and running out of credit.
const OUT_OF_BUDGET = /usage limits|credit balance|spend_limit|insufficient_quota|billing/i;

const isA = (err, type) => err instanceof Anthropic[type] || err instanceof OpenAI[type];

function describe(err) {
  // APIUserAbortError only comes from our own deadline.
  if (isA(err, 'APIConnectionTimeoutError') || isA(err, 'APIUserAbortError')) {
    return [504, 'took too long to answer.'];
  }
  if (isA(err, 'APIConnectionError')) return [502, 'couldn\u2019t be reached. Check the internet connection.'];
  if (err?.status === 429 || (err?.status && OUT_OF_BUDGET.test(`${err.code} ${err.message}`))) {
    return [503, 'is busy or has hit its spending limit. Try again later.'];
  }
  if (err?.status === 401 || err?.status === 403) {
    return [502, 'was turned away. The owner needs to check the API key and account.'];
  }
  return [502, 'is unavailable right now.'];
}

export function failureResponse(err, who) {
  const [status, problem] = describe(err);
  return Response.json({ error: `${who} ${problem}` }, { status });
}
