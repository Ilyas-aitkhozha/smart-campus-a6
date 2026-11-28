// Assignment #06 - core logic of the feature "check a time slot by start + duration".
// Pure: no DOM. Uses validateSlotInput for the fields and the existing, already tested
// rule checkAvailability (src/availability.js) for blocked room and overlap.

import { validateSlotInput } from './slotInput.js';
import { checkAvailability } from './availability.js';
import { messageFor } from './slotMessages.js';

/**
 * @param {{startText: unknown, durationText: unknown, blocked: boolean}} form
 * @param {{room: {id: string}, bookings: Array, day: string, nowIso: string}} ctx
 * @returns {{available: boolean, reasonCode: string, message: string, start?: string, end?: string}}
 */
export function checkSlot(form, ctx) {
  // F-05: a broken context (no bookings array, unreadable "now" or day) must fail closed, never throw.
  const now = new Date(ctx?.nowIso);
  if (!ctx || !ctx.room || !Array.isArray(ctx.bookings) || typeof ctx.day !== 'string' || Number.isNaN(now.getTime())) {
    return result('INVALID_BOOKING_DATA');
  }

  const input = validateSlotInput(form?.startText, form?.durationText);
  if (!input.ok) return result(input.reasonCode);

  const startDate = new Date(`${ctx.day}T${input.start}:00`);
  if (Number.isNaN(startDate.getTime())) return result('INVALID_BOOKING_DATA');

  // Contract: the start must be strictly after the fixed current time (09:00 itself is "past").
  // F-04: compare real instants (Date objects), the same way checkAvailability does,
  // instead of cutting "HH:MM" out of the nowIso string.
  if (startDate <= now) return result('IN_THE_PAST', input);

  const endDate = new Date(startDate.getTime() + input.duration * 60000);
  const request = { start: localIso(startDate), end: localIso(endDate) };
  const room = { ...ctx.room, blocked: form.blocked === true };
  const { reason } = checkAvailability(request, room, ctx.bookings, now);
  return result(reason, input);
}

function result(reasonCode, input) {
  const out = { available: reasonCode === 'OK', reasonCode, message: messageFor(reasonCode) };
  if (input) { out.start = input.start; out.end = input.end; }
  return out;
}

function localIso(d) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:00`;
}
