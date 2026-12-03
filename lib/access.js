// The shared access code that both endpoints require. Without one set, nothing gets through.
import { createHash, timingSafeEqual } from 'node:crypto';

const digest = (value) => createHash('sha256').update(value).digest();

function readCode(request) {
  try {
    return decodeURIComponent(request.headers.get('x-access-code') ?? '');
  } catch {
    return '';
  }
}

// Returns the response that turns a request away, or null when it may continue.
export function denyAccess(request) {
  const expected = process.env.ACCESS_CODE?.trim();
  if (!expected) {
    console.error('ACCESS_CODE is not set, so every request is refused');
    return Response.json({ error: 'No access code is set up on the server. The owner needs to add one.' }, { status: 503 });
  }
  const given = readCode(request);
  // Hashing first gives equal lengths, so the comparison takes the same time for any guess.
  if (given && timingSafeEqual(digest(given), digest(expected))) return null;
  const error = given ? 'That access code isn\u2019t right.' : 'Enter the access code to fight.';
  return Response.json({ error }, { status: 401 });
}
