// The panel that asks for the shared access code.
import { setAccessCode } from './storage.js';

const panel = document.querySelector('#access-form');
const message = document.querySelector('#access-message');
const input = document.querySelector('#access-code');

let onUnlock = () => {};

export function hideAccessPanel() {
  panel.hidden = true;
}

// `then` repeats whatever was turned away, once a code has been entered.
export function askForAccessCode(reason, then) {
  message.textContent = reason;
  onUnlock = then;
  panel.hidden = false;
  input.focus();
}

panel.addEventListener('submit', (event) => {
  event.preventDefault();
  const code = input.value.trim();
  if (!code) return input.focus();
  setAccessCode(code);
  input.value = '';
  hideAccessPanel();
  onUnlock();
});
