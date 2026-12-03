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
    card.querySelector('.card-art').alt = `Placeholder art for ${fighters[i].label}`;
    card.querySelector('.card-odds').textContent = `Odds: ${fighters[i].odds}%`;
  });
  story.textContent = text;
  result.hidden = false;
  winnerHeading.focus();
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

  result.hidden = true;
  requestError.hidden = true;
  setLoading(true);
  try {
    showResult(await requestVerdict(names));
  } catch (err) {
    console.error(err);
    requestError.textContent = 'The fight was called off. Please try again.';
    requestError.hidden = false;
  } finally {
    setLoading(false);
  }
});
