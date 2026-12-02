// Stage 1: a hardcoded verdict. Stage 2 replaces this with a call to Claude.
const FAKE_DELAY_MS = 1500;

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Invalid request' }, { status: 400 });
  }
  const [first, second] = Array.isArray(body?.fighters) ? body.fighters : [];
  if (typeof first !== 'string' || typeof second !== 'string') {
    return Response.json({ error: 'Two fighters are required' }, { status: 400 });
  }

  await new Promise((resolve) => setTimeout(resolve, FAKE_DELAY_MS));

  return Response.json({
    fighters: [
      { name: first, odds: 65 },
      { name: second, odds: 35 },
    ],
    winnerIndex: 0,
    story: `${first} opens with a dramatic pose. ${second} is unimpressed, checks the time and trips over absolutely nothing. The crowd goes mild. ${first} wins by default, dignity mostly intact.`,
  });
}
