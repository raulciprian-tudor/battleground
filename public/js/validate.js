// Input rules, shared by the browser and (from stage 2) the server.
export const MAX_NAME_LENGTH = 60;

export function cleanName(value) {
  return String(value ?? '').trim().replace(/\s+/g, ' ');
}

// Returns an error message per field, or an empty string when the field is fine.
export function validateFighters(first, second) {
  const names = [cleanName(first), cleanName(second)];
  const errors = names.map((name) => {
    if (!name) return 'Enter a fighter.';
    if (name.length > MAX_NAME_LENGTH) return `Keep it to ${MAX_NAME_LENGTH} characters or fewer.`;
    return '';
  });
  if (!errors[0] && !errors[1] && names[0].toLowerCase() === names[1].toLowerCase()) {
    errors[1] = 'Pick two different fighters.';
  }
  return { names, errors, valid: errors.every((error) => !error) };
}
