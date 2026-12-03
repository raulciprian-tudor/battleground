// Input rules, shared by the browser and the server.
export const MAX_NAME_LENGTH = 60;

// Control characters and invisible formatting, which could hide text inside a name.
// The joiner that builds emoji (U+200D) is left alone.
const INVISIBLE = /[\u0000-\u0008\u000E-\u001F\u007F-\u009F\u00AD\u200B\u200E\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\u{E0000}-\u{E007F}]/gu;

export function cleanName(value) {
  return String(value ?? '').replace(INVISIBLE, '').trim().replace(/\s+/g, ' ');
}

// Returns the cleaned name and an error message, which is empty when the name is fine.
export function validateFighter(value) {
  const name = cleanName(value);
  let error = '';
  if (!name) error = 'Enter a fighter.';
  else if (name.length > MAX_NAME_LENGTH) error = `Keep it to ${MAX_NAME_LENGTH} characters or fewer.`;
  return { name, error };
}

// The same rules for both fighters, with an error message per field.
export function validateFighters(first, second) {
  const results = [first, second].map(validateFighter);
  const errors = results.map(({ error }) => error);
  return { names: results.map(({ name }) => name), errors, valid: errors.every((error) => !error) };
}
