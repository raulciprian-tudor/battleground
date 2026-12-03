// All browser storage lives in this file, so a backend can replace it later.
import { cleanName } from './validate.js';

const KEY = 'battleground.battledex';
const VERSION = 1;
const ACCESS_KEY = 'battleground.accessCode';
// Holds the access code when the browser won't store it.
let unsavedCode = '';

const PROBLEMS = {
  unavailable: "This browser won't let the BattleDex use its storage, so characters can't be saved.",
  corrupted: "The saved BattleDex data is damaged and can't be read. Reset it to start saving again.",
  partial: "Some saved characters are damaged and can't be shown.",
};

// An error whose message is meant to be shown to the player.
export class StorageError extends Error {}

// Names match ignoring case and extra spaces.
export const matchKey = (name) => cleanName(name).toLowerCase();

const isCount = (value) => Number.isInteger(value) && value >= 0;

function isCharacter(entry) {
  return typeof entry?.id === 'string'
    && typeof entry.name === 'string' && matchKey(entry.name) !== ''
    && typeof entry.image === 'string' && entry.image.startsWith('data:image/')
    && isCount(entry.wins) && isCount(entry.losses)
    && typeof entry.createdAt === 'string';
}

// Everything that is stored, including damaged entries, so that a write never drops them silently.
function load() {
  let raw;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    return { entries: [], problem: 'unavailable' };
  }
  if (raw === null) return { entries: [], problem: '' };
  try {
    const data = JSON.parse(raw);
    if (data?.version === VERSION && Array.isArray(data.characters)) {
      const entries = data.characters;
      return { entries, problem: entries.every(isCharacter) ? '' : 'partial' };
    }
  } catch {
    // Not JSON: reported below.
  }
  return { entries: [], problem: 'corrupted' };
}

// Unreadable data is left alone until the player chooses to reset it.
function loadForWrite() {
  const { entries, problem } = load();
  if (problem === 'unavailable' || problem === 'corrupted') throw new StorageError(PROBLEMS[problem]);
  return entries;
}

function write(entries) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ version: VERSION, characters: entries }));
  } catch (err) {
    if (err.name === 'QuotaExceededError') {
      throw new StorageError('The BattleDex is full. Delete a character to make room.', { cause: err });
    }
    throw new StorageError(PROBLEMS.unavailable, { cause: err });
  }
}

const find = (entries, name) => entries.filter(isCharacter)
  .find((character) => matchKey(character.name) === matchKey(name));

// Adds a fight to a character's record, once. A mirror match (the same name on
// both sides) isn't counted, since the character would both win and lose it.
function countFight(character, fight) {
  if (character.lastFightId === fight.id) return false;
  const key = matchKey(character.name);
  const sides = fight.names.map(matchKey);
  if (sides.filter((side) => side === key).length !== 1) return false;
  if (sides[fight.winnerIndex] === key) character.wins += 1;
  else character.losses += 1;
  character.lastFightId = fight.id;
  return true;
}

// Returns the readable characters, plus a message and its kind when something is wrong.
export function readDex() {
  const { entries, problem } = load();
  return { characters: entries.filter(isCharacter), problem, message: PROBLEMS[problem] ?? '' };
}

export const findCharacter = (name) => find(load().entries, name) ?? null;

// `fight` is the one just fought, as { id, names, winnerIndex }; it counts toward the new record.
export function saveCharacter({ name, image, fight }) {
  const entries = loadForWrite();
  const existing = find(entries, name);
  if (existing) return existing;
  const character = {
    id: crypto.randomUUID(),
    name: cleanName(name),
    image,
    wins: 0,
    losses: 0,
    createdAt: new Date().toISOString(),
  };
  countFight(character, fight);
  write([...entries, character]);
  return character;
}

// Updates the record of every saved character that took part.
export function recordFight(fight) {
  const { entries, problem } = load();
  // Nothing can be recorded, and the BattleDex notice already says why.
  if (problem === 'unavailable' || problem === 'corrupted') return;
  const fighters = new Set(fight.names.map((name) => find(entries, name)).filter(Boolean));
  const changed = [...fighters].filter((character) => countFight(character, fight));
  if (changed.length) write(entries);
}

export function deleteCharacter(id) {
  write(loadForWrite().filter((entry) => entry?.id !== id));
}

// Removes whatever can't be read. Readable characters are kept.
export function repairDex() {
  write(load().entries.filter(isCharacter));
}

export function getAccessCode() {
  try {
    return localStorage.getItem(ACCESS_KEY) ?? unsavedCode;
  } catch {
    return unsavedCode;
  }
}

export function setAccessCode(code) {
  unsavedCode = code;
  try {
    // Removed first, so a failed write can't leave an old code behind.
    localStorage.removeItem(ACCESS_KEY);
    localStorage.setItem(ACCESS_KEY, code);
  } catch {
    // The code still works until the page is closed.
  }
}
