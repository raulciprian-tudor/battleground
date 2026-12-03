// Calls to the Battleground API. Every failure becomes a RequestError with a readable message.
import { getAccessCode } from './storage.js';

export class RequestError extends Error {
  constructor(message, status, options) {
    super(message, options);
    this.status = status;
  }
}

export async function postJson(path, body, timeoutMs) {
  let response;
  let data;
  try {
    response = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Access-Code': encodeURIComponent(getAccessCode()) },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    data = await response.text();
  } catch (err) {
    const message = err.name === 'TimeoutError'
      ? 'That took too long.'
      : 'Couldn\u2019t reach Battleground. Check your connection.';
    throw new RequestError(message, 0, { cause: err });
  }
  try {
    data = JSON.parse(data);
  } catch {
    data = null;
  }
  if (!response.ok || !data) {
    throw new RequestError(data?.error ?? 'Something went wrong on the server.', response.status);
  }
  return data;
}
