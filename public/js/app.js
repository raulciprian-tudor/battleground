import { MAX_NAME_LENGTH, validateFighters } from './validate.js';

const form = document.querySelector('#fight-form');
const inputs = [document.querySelector('#fighter-1'), document.querySelector('#fighter-2')];
const errorSlots = [document.querySelector('#error-1'), document.querySelector('#error-2')];
const button = document.querySelector('#fight-button');
const loading = document.querySelector('#loading');
const requestError = document.querySelector('#request-error');
const result = document.querySelector('#result');
const winnerHeading = document.querySelector('#winner');
const story = document.querySelector('#story');
const cards = [...document.querySelectorAll('.card')];

const PLACEHOLDER = 'placeholder.svg';
// Counts fights, so art that arrives late can't land on a newer fight's cards.
let currentFight = 0;

// The attribute stops typing past the limit; validate.js remains the actual rule.
inputs.forEach((input, i) => {
  input.maxLength = MAX_NAME_LENGTH;
  input.addEventListener('input', () => showFieldError(i, ''));
});

function showFieldError(index, message) {
  errorSlots[index].textContent = message;
  inputs[index].setAttribute('aria-invalid', String(Boolean(message)));
}

function setLoading(isLoading) {
  loading.hidden = !isLoading;
  button.disabled = isLoading;
  inputs.forEach((input) => { input.readOnly = isLoading; });
}

async function requestVerdict(names) {
  const response = await fetch('/api/verdict', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fighters: names }),
  });
  if (!response.ok) throw new Error(`Verdict request failed: ${response.status}`);
  return response.json();
}

// Names and story text are only ever inserted with textContent.
function showResult({ fighters, winnerIndex, story: text }) {
  winnerHeading.textContent = `${fighters[winnerIndex].label} wins!`;
  cards.forEach((card, i) => {
    card.classList.toggle('winner', i === winnerIndex);
    card.querySelector('.card-name').textContent = fighters[i].label;
    card.querySelector('.card-odds').textContent = `Odds: ${fighters[i].odds}%`;
  });
  story.textContent = text;
  result.hidden = false;
  winnerHeading.focus();
}

async function requestArt(name) {
  const response = await fetch('/api/art', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fighter: name }),
  });
  if (!response.ok) throw new Error(`Art request failed: ${response.status}`);
  const { image } = await response.json();
  // Make sure the browser can read the picture before it replaces the placeholder.
  const probe = new Image();
  probe.src = image;
  await probe.decode();
  return image;
}

function setArt(card, { src, alt, isLoading = false }) {
  const art = card.querySelector('.card-art');
  art.src = src;
  art.alt = alt;
  card.querySelector('.card-window').classList.toggle('is-loading', isLoading);
}

// Fills in one card. A failure only affects this card.
async function loadArt(card, { name, label }, fight) {
  setArt(card, { src: PLACEHOLDER, alt: `Art for ${label} is loading`, isLoading: true });
  try {
    const image = await requestArt(name);
    if (fight === currentFight) setArt(card, { src: image, alt: `Art of ${label}` });
  } catch (err) {
    console.error(err);
    if (fight === currentFight) setArt(card, { src: PLACEHOLDER, alt: `Placeholder art for ${label}` });
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (button.disabled) return;

  const { names, errors, valid } = validateFighters(inputs[0].value, inputs[1].value);
  errors.forEach((message, i) => showFieldError(i, message));
  if (!valid) {
    inputs[errors.findIndex(Boolean)].focus();
    return;
  }

  currentFight += 1;
  const fight = currentFight;
  result.hidden = true;
  requestError.hidden = true;
  setLoading(true);
  try {
    const verdict = await requestVerdict(names);
    showResult(verdict);
    // Not awaited: the verdict is ready, and each picture arrives in its own time.
    cards.forEach((card, i) => loadArt(card, verdict.fighters[i], fight));
  } catch (err) {
    console.error(err);
    requestError.textContent = 'The fight was called off. Please try again.';
    requestError.hidden = false;
  } finally {
    setLoading(false);
  }
});
