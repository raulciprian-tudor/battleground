// The BattleDex view: saved characters with their art and records.
import { formatRecord } from './format.js';
import { deleteCharacter, readDex, repairDex } from './storage.js';

const list = document.querySelector('#dex-list');
const empty = document.querySelector('#dex-empty');
const count = document.querySelector('#dex-count');
const notice = document.querySelector('#dex-notice');
const noticeText = document.querySelector('#dex-notice-text');
const repairButton = document.querySelector('#dex-repair');
const actionError = document.querySelector('#dex-error');
const template = document.querySelector('#dex-card');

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

function buildCard({ id, name, image, wins, losses }) {
  const card = template.content.firstElementChild.cloneNode(true);
  card.querySelector('.card-name').textContent = name;
  const art = card.querySelector('.card-art');
  art.addEventListener('error', () => { art.src = 'placeholder.svg'; }, { once: true });
  art.src = image;
  art.alt = `Art of ${name}`;
  card.querySelector('.card-record').textContent = formatRecord({ wins, losses });
  const remove = card.querySelector('.delete-button');
  remove.setAttribute('aria-label', `Delete ${name}`);
  remove.addEventListener('click', () => {
    if (window.confirm(`Delete ${name} and its record?`)) change(() => deleteCharacter(id));
  });
  return card;
}

export function renderDex() {
  const { characters, problem, message } = readDex();
  count.textContent = String(characters.length);
  // Newest first.
  list.replaceChildren(...characters.map(buildCard).reverse());
  empty.hidden = characters.length > 0 || Boolean(problem);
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
