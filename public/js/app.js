import { renderDex, setupDex, showDexError } from './dex-view.js';
import { formatRecord } from './format.js';
import { downsizeImage } from './image.js';
import { findCharacter, matchKey, readDex, recordFight, saveCharacter, StorageError } from './storage.js';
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
const views = [...document.querySelectorAll('.view')];
const viewButtons = [...document.querySelectorAll('[data-view]')];

// The fight on screen: { id, names, winnerIndex, fighters, art }. For each side, art is
// undefined while it is being painted, null if that failed, or the image.
let fight = null;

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

// Fills in one card, reusing saved art when there is any. A failure only affects this card.
async function loadArt(index, shown) {
  const card = cards[index];
  const { name, label } = shown.fighters[index];
  let image = findCharacter(name)?.image;
  if (!image) {
    setArt(card, { src: PLACEHOLDER, alt: `Art for ${label} is loading`, isLoading: true });
    updateSaveControls();
    try {
      image = await requestArt(name);
    } catch (err) {
      console.error(err);
      image = null;
    }
  }
  // Art that arrives late must not land on a newer fight's cards.
  if (shown !== fight) return;
  shown.art[index] = image;
  setArt(card, image
    ? { src: image, alt: `Art of ${label}` }
    : { src: PLACEHOLDER, alt: `Placeholder art for ${label}` });
  updateSaveControls();
}

// Each card shows either the saved character's record or a Save button.
function updateSaveControls() {
  if (!fight) return;
  const { problem } = readDex();
  const blocked = problem === 'unavailable' || problem === 'corrupted';
  const isMirror = matchKey(fight.names[0]) === matchKey(fight.names[1]);
  cards.forEach((card, i) => {
    const character = findCharacter(fight.names[i]);
    const save = card.querySelector('.save-button');
    const record = card.querySelector('.card-record');
    save.hidden = Boolean(character);
    record.hidden = !character;
    if (character) {
      const note = isMirror ? ' (mirror matches don\u2019t count)' : '';
      record.textContent = `Saved: ${formatRecord(character)}${note}`;
      return;
    }
    const art = fight.art[i];
    save.disabled = blocked || !art;
    if (blocked) save.textContent = 'Can\u2019t save';
    else if (art === undefined) save.textContent = 'Painting\u2026';
    else if (art === null) save.textContent = 'No art to save';
    else save.textContent = 'Save to BattleDex';
  });
}

function refresh() {
  renderDex();
  updateSaveControls();
}

async function save(index) {
  const shown = fight;
  const card = cards[index];
  const error = card.querySelector('.save-error');
  card.querySelector('.save-button').disabled = true;
  error.hidden = true;
  try {
    const image = await downsizeImage(shown.art[index]);
    saveCharacter({ name: shown.names[index], image, fight: shown });
  } catch (err) {
    console.error(err);
    if (shown === fight) {
      error.textContent = err instanceof StorageError ? err.message : 'That one couldn\u2019t be saved.';
      error.hidden = false;
    }
  }
  refresh();
}

function startFight({ fighters, winnerIndex }) {
  const names = fighters.map(({ name }) => name);
  fight = { id: crypto.randomUUID(), names, winnerIndex, fighters, art: [undefined, undefined] };
  showDexError('');
  try {
    recordFight(fight);
  } catch (err) {
    console.error(err);
    showDexError(`This fight wasn\u2019t recorded. ${err.message}`);
  }
  cards.forEach((card) => { card.querySelector('.save-error').hidden = true; });
  return fight;
}

function showView(id) {
  views.forEach((view) => { view.hidden = view.id !== id; });
  viewButtons.forEach((tab) => tab.setAttribute('aria-pressed', String(tab.dataset.view === id)));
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
    const verdict = await requestVerdict(names);
    const shown = startFight(verdict);
    showResult(verdict);
    // Not awaited: the verdict is ready, and each picture arrives in its own time.
    cards.forEach((_, i) => loadArt(i, shown));
    refresh();
  } catch (err) {
    console.error(err);
    requestError.textContent = 'The fight was called off. Please try again.';
    requestError.hidden = false;
  } finally {
    setLoading(false);
  }
});

cards.forEach((card, i) => card.querySelector('.save-button').addEventListener('click', () => save(i)));
viewButtons.forEach((tab) => tab.addEventListener('click', () => showView(tab.dataset.view)));
// Keeps this tab up to date when the BattleDex changes in another one.
window.addEventListener('storage', refresh);
setupDex(refresh);
refresh();
