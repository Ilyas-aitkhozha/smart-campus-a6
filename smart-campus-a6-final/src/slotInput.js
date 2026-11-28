// Assignment #06 - input validation layer (no DOM, no booking data).
// Turns the raw text of the two form fields into checked numbers, or a reason code.
// Contract (shared with the Appsmith app): start "HH:MM" (00:00-23:59),
// duration = whole minutes 1..120.

// F-07: one constant for the 120-minute limit, owned by the booking rule module.
import { MAX_DURATION_MINUTES } from './availability.js';

export const MAX_DURATION = MAX_DURATION_MINUTES;
export const DAY_MINUTES = 24 * 60;

const HH_MM = /^([01]\d|2[0-3]):[0-5]\d$/;
const WHOLE_NUMBER = /^-?\d+$/;

export function toMinutes(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function toHHMM(minutes) {
  const h = String(Math.floor(minutes / 60)).padStart(2, '0');
  const m = String(minutes % 60).padStart(2, '0');
  return `${h}:${m}`;
}

/**
 * @param {unknown} startText  raw text of the "Start time" field
 * @param {unknown} durationText raw text of the "Duration (minutes)" field
 * @returns {{ok: false, reasonCode: string} | {ok: true, start: string, end: string, startMin: number, endMin: number, duration: number}}
 */
export function validateSlotInput(startText, durationText) {
  const start = String(startText ?? '').trim();
  if (!HH_MM.test(start)) return { ok: false, reasonCode: 'INVALID_START_TIME' };

  const raw = String(durationText ?? '').trim();
  if (!WHOLE_NUMBER.test(raw)) return { ok: false, reasonCode: 'INVALID_DURATION' };
  const duration = Number(raw);
  if (duration <= 0) return { ok: false, reasonCode: 'DURATION_TOO_SHORT' };
  if (duration > MAX_DURATION) return { ok: false, reasonCode: 'DURATION_TOO_LONG' };

  const startMin = toMinutes(start);
  const endMin = startMin + duration;
  // A slot may run past midnight (same as the Appsmith version); "end" is shown modulo 24h.
  return { ok: true, start, end: toHHMM(endMin % DAY_MINUTES), startMin, endMin, duration };
}
