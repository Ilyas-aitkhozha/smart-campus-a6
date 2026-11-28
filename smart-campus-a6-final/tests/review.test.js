// Assignment #06 - regression tests written to verify the agentic code review findings
// (ai/agentic_review_raw.md). Each test names the finding it checks.
import { describe, it, expect } from 'vitest';
import { checkSlot } from '../src/slotChecker.js';
import { renderResult } from '../src/slotView.js';
import { explainAvailability } from '../src/explain.js';
import { DAY, NOW_ISO, ROOM, createBookings } from '../src/fixtures.js';

const form = (startText, durationText = '30', blocked = false) => ({ startText, durationText, blocked });

describe('F-04 one source of truth for "now"', () => {
  it('the past check agrees with the real instant when now carries a UTC suffix', () => {
    const nowIso = '2026-10-28T09:00:00Z';
    const ctx = { room: ROOM, bookings: [], day: DAY, nowIso };
    for (const s of ['04:00', '05:00', '06:00', '08:00', '12:00', '14:00', '16:00']) {
      const r = checkSlot(form(s), ctx);
      const isPast = new Date(`${DAY}T${s}:00`) <= new Date(nowIso);
      expect({ start: s, past: r.reasonCode === 'IN_THE_PAST' }).toEqual({ start: s, past: isPast });
    }
  });
});

describe('F-05 broken context fails closed instead of throwing', () => {
  it.each([
    ['bookings = null', { bookings: null }],
    ['bookings = undefined', { bookings: undefined }],
    ['nowIso missing', { nowIso: undefined }],
    ['nowIso unreadable', { nowIso: 'yesterday' }],
  ])('%s -> Unavailable / INVALID_BOOKING_DATA', (_name, patch) => {
    const ctx = { room: ROOM, bookings: createBookings(), day: DAY, nowIso: NOW_ISO, ...patch };
    let r;
    expect(() => { r = checkSlot(form('12:00', '60'), ctx); }).not.toThrow();
    expect(r).toMatchObject({ available: false, reasonCode: 'INVALID_BOOKING_DATA' });
  });
});

describe('F-06 output layer', () => {
  it('renderResult writes plain text only (no innerHTML) and sets the colour class', () => {
    const el = { hidden: true, className: '', textContent: '' };
    renderResult(el, { available: false, reasonCode: 'INVALID_START_TIME', message: '<img src=x onerror=alert(1)>' });
    expect(el.hidden).toBe(false);
    expect(el.className).toBe('result error');
    expect(el.textContent).toBe('<img src=x onerror=alert(1)>  (reason=INVALID_START_TIME)');
    expect('innerHTML' in el).toBe(false);
  });
});

describe('F-01 explainAvailability never rejects (checked, finding not supported)', () => {
  it.each(['normal', 'timeout', 'error', 'nokey', 'invalid', 'unknown-mode'])('mode %s resolves', async (mode) => {
    const input = { roomLabel: 'R-101', start: '12:00', end: '13:00', isAvailable: true, reasonCode: 'OK' };
    await expect(explainAvailability(input, { mode, timeoutMs: 20 })).resolves.toHaveProperty('source');
  });
});
