import { denyAccess } from '../lib/access.js';
import { failureResponse } from '../lib/failure.js';
import { judgeFight } from '../lib/judge.js';
import { labelFighters } from '../lib/verdict-rules.js';
import { validateFighters } from '../public/js/validate.js';

export async function POST(request) {
  const denied = denyAccess(request);
  if (denied) return denied;

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Invalid request' }, { status: 400 });
  }
  const fighters = body?.fighters;
  if (!Array.isArray(fighters) || fighters.length !== 2 || !fighters.every((f) => typeof f === 'string')) {
    return Response.json({ error: 'Two fighters are required' }, { status: 400 });
  }
  const { names, errors, valid } = validateFighters(...fighters);
  if (!valid) {
    return Response.json({ error: errors.find(Boolean) }, { status: 400 });
  }

  const labels = labelFighters(names);
  try {
    const { odds, winnerIndex, story } = await judgeFight(names, labels);
    return Response.json({
      fighters: names.map((name, i) => ({ name, label: labels[i], odds: odds[i] })),
      winnerIndex,
      story,
    });
  } catch (err) {
    console.error('Verdict request to Claude failed:', err);
    return failureResponse(err, 'The judge');
  }
}
