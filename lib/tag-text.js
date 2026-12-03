// Fighter names go into prompts inside tags. Angle brackets are swapped so a name can't close its own tag.
export const asTagText = (name) => name.replaceAll('<', '‹').replaceAll('>', '›');
