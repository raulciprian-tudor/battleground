// Asks OpenAI to paint one fighter. API errors (bad key, no network, refusal) are thrown to the caller.
import OpenAI from 'openai';
import { buildArtPrompt } from './art-prompt.js';

const REQUEST = {
  model: 'gpt-image-2.6-flare',
  size: '1024x768', // 4:3, the same shape as the card art.
  quality: 'low',
  output_format: 'jpeg',
  output_compression: 80,
  moderation: 'auto',
};

// Vercel caps a response at 4.5 MB. This leaves room for the JSON around the image.
const MAX_IMAGE_CHARS = 4_400_000;

// OpenAI says complex prompts can take up to 2 minutes. There are no automatic retries:
// each one costs money and the player has a retry button.
const CLIENT_OPTIONS = { timeout: 120_000, maxRetries: 0 };

let client;

export const isRefusal = (err) => err?.code === 'moderation_blocked';

// Returns the image as a data URL.
export async function paintFighter(name) {
  client ??= new OpenAI(CLIENT_OPTIONS);

  const response = await client.images.generate({ ...REQUEST, prompt: buildArtPrompt(name) });
  const base64 = response.data?.[0]?.b64_json;
  if (!base64) throw new Error('OpenAI returned no image');
  if (base64.length > MAX_IMAGE_CHARS) throw new Error(`Image too large: ${base64.length} characters`);
  return `data:image/jpeg;base64,${base64}`;
}
