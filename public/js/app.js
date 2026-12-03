import { askForAccessCode, hideAccessPanel } from './access-view.js';
import { renderDex, setupDex, showDexError } from './dex-view.js';
import { formatRecord } from './format.js';
import { downsizeImage } from './image.js';
import { postJson, RequestError } from './request.js';
import { findCharacter, matchKey, readDex, recordFight, saveCharacter, StorageError } from './storage.js';
import { MAX_NAME_LENGTH, validateFighters } from './validate.js';

const form = document.querySelector('#fight-form');
const inputs = [document.querySelector('#fighter-1'), document.querySelector('#fighter-2')];
const errorSlots = [document.querySelector('#error-1'), document.querySelector('#error-2')];
const button = document.querySelector('#fight-button');
const loading = document.querySelector('#loading');
const requestError = document.querySelector('#request-error');
const requestErrorText = document.querySelector('#request-error-text');
const result = document.querySelector('#result');
const newBattle = document.querySelector('#new-battle');
const setupParts = [...document.querySelectorAll('[data-stage="setup"]')];
const loadingNames = [document.querySelector('#loading-name-1'), document.querySelector('#loading-name-2')];
const winnerHeading = document.querySelector('#winner');
const story = document.querySelector('#story');
const cards = [...document.querySelectorAll('#result .fighter')];

const PLACEHOLDER = 'placeholder.svg';
// A little longer than the server allows itself, so its own message normally arrives first.
const VERDICT_TIMEOUT_MS = 55_000;
const ART_TIMEOUT_MS = 130_000;
const views = [...document.querySelectorAll('.view')];
const viewButtons = [...document.querySelectorAll('[data-view]')];

// What the Arena tab is showing ('setup', 'loading' or 'result') and which tab is open.
let stage = 'setup';
let view = 'arena';
// The fight on screen: { id, names, winnerIndex, fighters, art, artStatus }. For each side, art
// is undefined while it is being painted, null if that failed, or the image. artStatus keeps
// the HTTP status of a failure.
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

// A fight runs until its verdict and both pictures have arrived or failed.
function setRunning(isRunning) {
  button.disabled = isRunning;
  newBattle.disabled = isRunning;
  inputs.forEach((input) => { input.readOnly = isRunning; });
}

// Names and story text are only ever inserted with textContent.
function showResult({ fighters, winnerIndex, story: text }) {
  winnerHeading.textContent = `${fighters[winnerIndex].label} wins!`;
  cards.forEach((card, i) => {
    card.classList.toggle('winner', i === winnerIndex);
    card.classList.toggle('loser', i !== winnerIndex);
    card.querySelector('.card-name').textContent = fighters[i].label;
    card.querySelector('.card-odds').textContent = `${fighters[i].odds}%`;
    card.querySelector('.bar-fill').style.width = `${fighters[i].odds}%`;
  });
  story.textContent = text;
  showStage('result');
  winnerHeading.focus({ preventScroll: true });
}

async function requestArt(name) {
  const { image } = await postJson('/api/art', { fighter: name }, ART_TIMEOUT_MS);
  // Make sure the browser can read the picture before it replaces the placeholder.
  const probe = new Image();
  probe.src = image;
  try {
    await probe.decode();
  } catch (err) {
    throw new RequestError('The picture arrived damaged.', 0, { cause: err });
  }
  return image;
}

// Explains a failed picture under its card, with a retry button unless the artist refused.
function showArtProblem(card, error) {
  card.querySelector('.art-problem').hidden = !error;
  if (!error) return;
  card.querySelector('.art-problem-text').textContent = error instanceof RequestError
    ? error.message
    : 'The picture couldn\u2019t be made.';
  card.querySelector('.retry-button').hidden = error.status === 422;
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
  let failure = null;
  shown.art[index] = undefined;
  showArtProblem(card, null);
  if (!image) {
    setArt(card, { src: PLACEHOLDER, alt: `Art for ${label} is loading`, isLoading: true });
    updateSaveControls();
    try {
      image = await requestArt(name);
    } catch (err) {
      console.error(err);
      image = null;
      failure = err;
    }
  }
  // Art that arrives late must not land on a newer fight's cards.
  if (shown !== fight) return;
  shown.art[index] = image;
  shown.artStatus[index] = failure?.status;
  showArtProblem(card, failure);
  if (failure?.status === 401) askForAccessCode(failure.message, () => retryRejectedArt(shown));
  setArt(card, image
    ? { src: image, alt: `Art of ${label}` }
    : { src: PLACEHOLDER, alt: `Placeholder art for ${label}` });
  updateSaveControls();
}

function retryArt(index) {
  // Only a failed picture can be retried, which also ignores a second click.
  if (fight?.art[index] === null) loadArt(index, fight);
}

function retryRejectedArt(shown) {
  if (shown !== fight) return;
  shown.artStatus.forEach((status, i) => { if (status === 401) retryArt(i); });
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
  fight = {
    id: crypto.randomUUID(), names, winnerIndex, fighters, art: [undefined, undefined], artStatus: [],
  };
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

// Shows the open tab, and dresses the page to match what is on it.
function draw() {
  views.forEach((section) => { section.hidden = section.id !== view; });
  viewButtons.forEach((tab) => tab.setAttribute('aria-pressed', String(tab.dataset.view === view)));
  setupParts.forEach((part) => { part.hidden = stage !== 'setup'; });
  loading.hidden = stage !== 'loading';
  result.hidden = stage !== 'result';
  document.body.dataset.scene = view === 'dex' ? 'dex' : stage;
}

function showView(id) {
  view = id;
  draw();
}

function showStage(next) {
  stage = next;
  draw();
  if (view === 'arena') window.scrollTo(0, 0);
}

// Back to the two corners, with the last names still filled in.
function showSetup() {
  showView('arena');
  showStage('setup');
  inputs[0].select();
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

  requestError.hidden = true;
  hideAccessPanel();
  setRunning(true);
  loadingNames.forEach((plate, i) => { plate.textContent = names[i]; });
  showStage('loading');
  try {
    const verdict = await postJson('/api/verdict', { fighters: names }, VERDICT_TIMEOUT_MS);
    const shown = startFight(verdict);
    showResult(verdict);
    // The verdict is already on screen, and each picture arrives in its own time.
    const pictures = cards.map((_, i) => loadArt(i, shown));
    refresh();
    await Promise.all(pictures);
  } catch (err) {
    console.error(err);
    if (stage === 'loading') showStage('setup');
    if (err.status === 401) {
      askForAccessCode(err.message, () => form.requestSubmit());
    } else {
      requestErrorText.textContent = err instanceof RequestError ? err.message : 'The fight was called off.';
      requestError.hidden = false;
    }
  } finally {
    setRunning(false);
  }
});

document.querySelector('#request-retry').addEventListener('click', () => form.requestSubmit());
cards.forEach((card, i) => card.querySelector('.retry-button').addEventListener('click', () => retryArt(i)));
cards.forEach((card, i) => card.querySelector('.save-button').addEventListener('click', () => save(i)));
viewButtons.forEach((tab) => tab.addEventListener('click', () => showView(tab.dataset.view)));
newBattle.addEventListener('click', showSetup);
// The empty BattleDex slot is redrawn with the list, so the click is caught on the list.
document.querySelector('#dex-list').addEventListener('click', (event) => {
  if (!event.target.closest('.slot-new')) return;
  if (button.disabled) showView('arena');
  else showSetup();
});
// Keeps this tab up to date when the BattleDex changes in another one.
window.addEventListener('storage', refresh);
setupDex(refresh);
refresh();
