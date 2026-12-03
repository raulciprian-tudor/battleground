// Input rules, shared by the browser and the server.
export const MAX_NAME_LENGTH = 60;

export function cleanName(value) {
  return String(value ?? '').trim().replace(/\s+/g, ' ');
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
