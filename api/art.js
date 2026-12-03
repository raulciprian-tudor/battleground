import { isRefusal, paintFighter } from '../lib/art.js';
import { validateFighter } from '../public/js/validate.js';

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Invalid request' }, { status: 400 });
  }
  if (typeof body?.fighter !== 'string') {
    return Response.json({ error: 'A fighter is required' }, { status: 400 });
  }
  const { name, error } = validateFighter(body.fighter);
  if (error) return Response.json({ error }, { status: 400 });

  try {
    return Response.json({ image: await paintFighter(name) });
  } catch (err) {
    if (isRefusal(err)) {
      console.warn('Art refused by moderation');
      return Response.json({ error: 'The artist declined this one' }, { status: 422 });
    }
    console.error('Art request to OpenAI failed:', err);
    return Response.json({ error: 'The artist is unavailable' }, { status: 502 });
  }
}
