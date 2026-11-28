// Assignment #06 - common test suite T01-T10 (same inputs are run by hand in the Appsmith version)
// plus unit tests for the validation layer.
import { describe, it, expect } from 'vitest';
import { checkSlot } from '../src/slotChecker.js';
import { validateSlotInput } from '../src/slotInput.js';
import { DAY, NOW_ISO, ROOM, createBookings } from '../src/fixtures.js';

const ctx = (bookings = createBookings()) => ({ room: ROOM, bookings, day: DAY, nowIso: NOW_ISO });
const run = (startText, durationText, blocked = false, c = ctx()) => checkSlot({ startText, durationText, blocked }, c);

// Fixtures: room R-101, now 2026-10-28 09:00, bookings B1 10:00-11:00 and B2 14:00-15:00.
// T1-T8 are the shared test cases of the contract (identical inputs were run by hand in Appsmith).
const SUITE = [
  { id: 'T1', kind: 'normal',             start: '12:00', duration: '60',  blocked: false, expect: 'OK' },
  { id: 'T2', kind: 'overlap with B1',    start: '10:30', duration: '60',  blocked: false, expect: 'OVERLAP' },
  { id: 'T3', kind: 'blocked room',       start: '12:00', duration: '60',  blocked: true,  expect: 'ROOM_BLOCKED' },
  { id: 'T4', kind: 'boundary: 0 min',    start: '12:00', duration: '0',   blocked: false, expect: 'DURATION_TOO_SHORT' },
  { id: 'T5', kind: 'boundary: 121 min',  start: '12:00', duration: '121', blocked: false, expect: 'DURATION_TOO_LONG' },
  { id: 'T6', kind: 'past start',         start: '08:00', duration: '30',  blocked: false, expect: 'IN_THE_PAST' },
  { id: 'T7', kind: 'touches B1 end',     start: '11:00', duration: '60',  blocked: false, expect: 'OK' },
];

// Extra code-only checks (boundaries and invalid input not in the shared eight).
const EXTRA = [
  { id: 'X1', kind: 'max 120, touches B2 end', start: '15:00', duration: '120', blocked: false, expect: 'OK' },
  { id: 'X2', kind: 'start == now',        start: '09:00', duration: '30',  blocked: false, expect: 'IN_THE_PAST' },
  { id: 'X3', kind: 'invalid hour',        start: '25:00', duration: '60',  blocked: false, expect: 'INVALID_START_TIME' },
  { id: 'X4', kind: 'ends after midnight (accepted, same as Appsmith)', start: '23:30', duration: '60', blocked: false, expect: 'OK' },
];

describe('Shared suite T1-T8 (code-based)', () => {
  for (const t of [...SUITE, ...EXTRA]) {
    it(`${t.id} ${t.kind}: ${t.start} + ${t.duration}${t.blocked ? ' blocked' : ''} -> ${t.expect}`, () => {
      const r = run(t.start, t.duration, t.blocked);
      expect(r.reasonCode).toBe(t.expect);
      expect(r.available).toBe(t.expect === 'OK');
      expect(r.message.length).toBeGreaterThan(0);
    });
  }

  it('T8 after T1-T7 the bookings are unchanged; repeating a check gives the same result', () => {
    const bookings = createBookings();
    const before = JSON.stringify(bookings);
    const c = ctx(bookings);
    const first = SUITE.map((t) => run(t.start, t.duration, t.blocked, c));
    const second = SUITE.map((t) => run(t.start, t.duration, t.blocked, c));
    expect(second).toEqual(first);
    expect(JSON.stringify(bookings)).toBe(before);
  });
});

describe('validateSlotInput (validation layer)', () => {
  it.each([
    ['', '60', 'INVALID_START_TIME'],
    ['9:00', '60', 'INVALID_START_TIME'],
    ['12:60', '60', 'INVALID_START_TIME'],
    ['<b>12:00</b>', '60', 'INVALID_START_TIME'],
    ['12:00', '', 'INVALID_DURATION'],
    ['12:00', 'abc', 'INVALID_DURATION'],
    ['12:00', '1.5', 'INVALID_DURATION'],
    ['12:00', '1e2', 'INVALID_DURATION'],
    ['12:00', '-5', 'DURATION_TOO_SHORT'],
  ])('start %j duration %j -> %s', (s, d, code) => {
    expect(validateSlotInput(s, d)).toEqual({ ok: false, reasonCode: code });
  });

  it('a slot ending exactly at midnight is OK and shows end 00:00', () => {
    expect(validateSlotInput('23:00', '60')).toMatchObject({ ok: true, end: '00:00', endMin: 1440 });
    expect(run('23:00', '60').reasonCode).toBe('OK');
  });

  it('trims spaces around both fields', () => {
    expect(validateSlotInput(' 12:00 ', ' 60 ')).toMatchObject({ ok: true, start: '12:00', end: '13:00' });
  });
});
