// The BattleDex view: saved characters with their art and records.
import { formatLosses, formatWins } from './format.js';
import { deleteCharacter, readDex, repairDex } from './storage.js';

const list = document.querySelector('#dex-list');
const total = document.querySelector('#dex-total');
const count = document.querySelector('#dex-count');
const notice = document.querySelector('#dex-notice');
const noticeText = document.querySelector('#dex-notice-text');
const repairButton = document.querySelector('#dex-repair');
const actionError = document.querySelector('#dex-error');
const template = document.querySelector('#dex-card');
const slotsTemplate = document.querySelector('#dex-slots');
const TINTS = 4;

const dexNumber = (position) => `No.${String(position).padStart(3, '0')}`;

let onChange = () => {};

export function showDexError(message) {
  actionError.textContent = message;
  actionError.hidden = !message;
}

// Runs a storage change, reports a failure and redraws.
function change(action) {
  showDexError('');
  try {
    action();
  } catch (err) {
    console.error(err);
    showDexError(err.message);
  }
  onChange();
}

// `position` is the character's place in the order they were saved.
function buildCard({ id, name, image, wins, losses }, position) {
  const card = template.content.firstElementChild.cloneNode(true);
  card.classList.add(`tint-${position % TINTS}`);
  card.querySelector('.entry-number').textContent = dexNumber(position);
  card.querySelector('.card-name').textContent = name;
  const art = card.querySelector('.card-art');
  art.addEventListener('error', () => { art.src = 'placeholder.svg'; }, { once: true });
  art.src = image;
  art.alt = `Art of ${name}`;
  card.querySelector('.wins').textContent = formatWins(wins);
  card.querySelector('.losses').textContent = formatLosses(losses);
  const remove = card.querySelector('.delete-button');
  remove.setAttribute('aria-label', `Delete ${name}`);
  remove.addEventListener('click', () => {
    if (window.confirm(`Delete ${name} and its record?`)) change(() => deleteCharacter(id));
  });
  return card;
}

// Two empty places after the saved characters, inviting the next one.
function buildSlots(saved) {
  const slots = slotsTemplate.content.cloneNode(true);
  slots.querySelectorAll('.entry-number').forEach((number, i) => { number.textContent = dexNumber(saved + i + 1); });
  return slots;
}

export function renderDex() {
  const { characters, problem, message } = readDex();
  count.textContent = String(characters.length);
  total.textContent = `${characters.length} ${characters.length === 1 ? 'fighter' : 'fighters'} saved`;
  // Newest first.
  list.replaceChildren(...characters.map((character, i) => buildCard(character, i + 1)).reverse());
  if (problem !== 'corrupted' && problem !== 'unavailable') list.append(buildSlots(characters.length));
  notice.hidden = !problem;
  noticeText.textContent = message;
  repairButton.hidden = problem !== 'corrupted' && problem !== 'partial';
  repairButton.textContent = problem === 'corrupted' ? 'Reset BattleDex' : 'Remove damaged entries';
}

export function setupDex(refresh) {
  onChange = refresh;
  repairButton.addEventListener('click', () => {
    if (window.confirm('Permanently remove the damaged data?')) change(repairDex);
  });
}
