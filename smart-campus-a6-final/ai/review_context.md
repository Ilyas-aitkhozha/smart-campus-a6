# Review context - Smart Campus slot checker (code-based version, Assignment #06)

## Feature contract
One room R-101, fictional bookings B1 10:00-11:00 and B2 14:00-15:00 on 2026-10-28,
fixed current time 2026-10-28 09:00. No backend, no login, no real data.
Inputs: start time (text "HH:MM"), duration (text, whole minutes), "room blocked" checkbox.
Output: Available / Unavailable, reason code, message.

## Acceptance criteria
- AC1 Start must be HH:MM 00:00-23:59 (else INVALID_START_TIME) and strictly after 09:00 (else IN_THE_PAST).
- AC2 Duration must be a whole number (else INVALID_DURATION), > 0 (else DURATION_TOO_SHORT), <= 120 (else DURATION_TOO_LONG); the slot must end by 24:00 (else ENDS_AFTER_MIDNIGHT).
- AC3 A blocked room is always Unavailable (ROOM_BLOCKED).
- AC4 Overlap with a booking of R-101 is Unavailable (OVERLAP); touching at an endpoint is allowed.
- AC5 A check never changes the bookings; repeating it gives the same result.
- AC6 Every outcome shows a clear message; user input is never rendered as HTML; usable at 360px.

## Source files

### src/slotInput.js
```
     1	// Assignment #06 - input validation layer (no DOM, no booking data).
     2	// Turns the raw text of the two form fields into checked numbers, or a reason code.
     3	// Contract: start "HH:MM" (00:00-23:59), duration = whole minutes 1..120,
     4	// the slot must end on the same day (end <= 24:00).
     5	
     6	export const MAX_DURATION = 120;
     7	export const DAY_MINUTES = 24 * 60;
     8	
     9	const HH_MM = /^([01]\d|2[0-3]):[0-5]\d$/;
    10	const WHOLE_NUMBER = /^-?\d+$/;
    11	
    12	export function toMinutes(hhmm) {
    13	  const [h, m] = hhmm.split(':').map(Number);
    14	  return h * 60 + m;
    15	}
    16	
    17	export function toHHMM(minutes) {
    18	  const h = String(Math.floor(minutes / 60)).padStart(2, '0');
    19	  const m = String(minutes % 60).padStart(2, '0');
    20	  return `${h}:${m}`;
    21	}
    22	
    23	/**
    24	 * @param {unknown} startText  raw text of the "Start time" field
    25	 * @param {unknown} durationText raw text of the "Duration (minutes)" field
    26	 * @returns {{ok: false, reasonCode: string} | {ok: true, start: string, end: string, startMin: number, endMin: number, duration: number}}
    27	 */
    28	export function validateSlotInput(startText, durationText) {
    29	  const start = String(startText ?? '').trim();
    30	  if (!HH_MM.test(start)) return { ok: false, reasonCode: 'INVALID_START_TIME' };
    31	
    32	  const raw = String(durationText ?? '').trim();
    33	  if (!WHOLE_NUMBER.test(raw)) return { ok: false, reasonCode: 'INVALID_DURATION' };
    34	  const duration = Number(raw);
    35	  if (duration <= 0) return { ok: false, reasonCode: 'DURATION_TOO_SHORT' };
    36	  if (duration > MAX_DURATION) return { ok: false, reasonCode: 'DURATION_TOO_LONG' };
    37	
    38	  const startMin = toMinutes(start);
    39	  const endMin = startMin + duration;
    40	  if (endMin > DAY_MINUTES) return { ok: false, reasonCode: 'ENDS_AFTER_MIDNIGHT' };
    41	
    42	  // end is reported as HH:MM; exactly midnight is shown as 24:00
    43	  const end = endMin === DAY_MINUTES ? '24:00' : toHHMM(endMin);
    44	  return { ok: true, start, end, startMin, endMin, duration };
    45	}
```

### src/slotChecker.js
```
     1	// Assignment #06 - core logic of the feature "check a time slot by start + duration".
     2	// Pure: no DOM. Uses validateSlotInput for the fields and the existing, already tested
     3	// rule checkAvailability (src/availability.js) for blocked room and overlap.
     4	
     5	import { validateSlotInput, toMinutes } from './slotInput.js';
     6	import { checkAvailability } from './availability.js';
     7	import { messageFor } from './slotMessages.js';
     8	
     9	/**
    10	 * @param {{startText: unknown, durationText: unknown, blocked: boolean}} form
    11	 * @param {{room: {id: string}, bookings: Array, day: string, nowIso: string}} ctx
    12	 * @returns {{available: boolean, reasonCode: string, message: string, start?: string, end?: string}}
    13	 */
    14	export function checkSlot(form, ctx) {
    15	  const input = validateSlotInput(form.startText, form.durationText);
    16	  if (!input.ok) return result(input.reasonCode);
    17	
    18	  // Contract: the start must be strictly after the fixed current time (09:00 itself is "past").
    19	  const nowMin = toMinutes(ctx.nowIso.slice(11, 16));
    20	  if (input.startMin <= nowMin) return result('IN_THE_PAST', input);
    21	
    22	  const end = input.end === '24:00' ? nextDayMidnight(ctx.day) : `${ctx.day}T${input.end}:00`;
    23	  const request = { start: `${ctx.day}T${input.start}:00`, end };
    24	  const room = { ...ctx.room, blocked: form.blocked === true };
    25	  const { reason } = checkAvailability(request, room, ctx.bookings, new Date(ctx.nowIso));
    26	  return result(reason, input);
    27	}
    28	
    29	function result(reasonCode, input) {
    30	  const out = { available: reasonCode === 'OK', reasonCode, message: messageFor(reasonCode) };
    31	  if (input) { out.start = input.start; out.end = input.end; }
    32	  return out;
    33	}
    34	
    35	function nextDayMidnight(day) {
    36	  const d = new Date(`${day}T00:00:00`);
    37	  d.setDate(d.getDate() + 1);
    38	  const pad = (n) => String(n).padStart(2, '0');
    39	  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T00:00:00`;
    40	}
```

### src/slotMessages.js
```
     1	// Assignment #06 - user-facing texts for every reason code.
     2	// The same texts are used in the Appsmith (low-code) version, so both apps show identical feedback.
     3	
     4	export const SLOT_MESSAGES = {
     5	  OK: 'Available: the room is free for this time slot.',
     6	  OVERLAP: 'Unavailable: this time overlaps with an existing booking.',
     7	  ROOM_BLOCKED: 'Unavailable: this room is blocked and cannot be booked right now.',
     8	  INVALID_START_TIME: 'Enter a valid start time (HH:MM).',
     9	  INVALID_DURATION: 'Enter the duration as a whole number of minutes.',
    10	  DURATION_TOO_SHORT: 'Duration must be greater than 0 minutes.',
    11	  DURATION_TOO_LONG: 'Duration can be at most 120 minutes.',
    12	  ENDS_AFTER_MIDNIGHT: 'The booking must end by 24:00 on the same day.',
    13	  IN_THE_PAST: 'This start time is not in the future. Choose a later start time.',
    14	  INVALID_BOOKING_DATA: 'Unavailable: booking data is invalid, so availability cannot be confirmed.',
    15	};
    16	
    17	export function messageFor(reasonCode) {
    18	  return SLOT_MESSAGES[reasonCode] ?? 'Unavailable: the slot could not be checked.';
    19	}
```

### src/slotView.js
```
     1	// Assignment #06 - user-facing output. Only textContent is used (never innerHTML),
     2	// so whatever the user typed is shown as plain text and cannot inject HTML.
     3	
     4	export function renderResult(el, res) {
     5	  el.hidden = false;
     6	  el.className = res.available ? 'result ok' : 'result error';
     7	  el.textContent = `${res.message}  (reason=${res.reasonCode})`;
     8	}
     9	
    10	export function renderBookings(listEl, bookings) {
    11	  listEl.replaceChildren();
    12	  for (const b of bookings) {
    13	    const li = document.createElement('li');
    14	    li.textContent = `${b.start.slice(11, 16)}–${b.end.slice(11, 16)} (${b.id})`;
    15	    listEl.appendChild(li);
    16	  }
    17	}
```

### src/main.js
```
     1	// Assignment #06 - wiring only: read the form, call the core, render the result.
     2	import { DAY, NOW_ISO, ROOM, createBookings } from './fixtures.js';
     3	import { checkSlot } from './slotChecker.js';
     4	import { renderResult, renderBookings } from './slotView.js';
     5	import { buildExplainInput, explainAvailability } from './explain.js';
     6	
     7	const BOOKINGS = createBookings();
     8	const CTX = { room: ROOM, bookings: BOOKINGS, day: DAY, nowIso: NOW_ISO };
     9	const EXPLAINABLE = ['OK', 'OVERLAP', 'ROOM_BLOCKED', 'IN_THE_PAST'];
    10	
    11	document.getElementById('room-id').textContent = ROOM.id;
    12	document.getElementById('now-label').textContent = `${DAY}, ${NOW_ISO.slice(11, 16)}`;
    13	renderBookings(document.getElementById('booking-list'), BOOKINGS);
    14	
    15	const form = document.getElementById('check-form');
    16	const resultEl = document.getElementById('result');
    17	const explainSection = document.getElementById('explain-section');
    18	const explainBtn = document.getElementById('explain-btn');
    19	const explanationEl = document.getElementById('explanation');
    20	const mockModeEl = document.getElementById('mock-mode');
    21	
    22	let lastCheck = null;
    23	
    24	form.addEventListener('submit', (event) => {
    25	  event.preventDefault();
    26	  const res = checkSlot({
    27	    startText: document.getElementById('start').value,
    28	    durationText: document.getElementById('duration').value,
    29	    blocked: document.getElementById('blocked').checked,
    30	  }, CTX);
    31	  renderResult(resultEl, res);
    32	
    33	  explanationEl.hidden = true;
    34	  lastCheck = EXPLAINABLE.includes(res.reasonCode) && res.start ? res : null;
    35	  explainSection.hidden = !lastCheck;
    36	});
    37	
    38	explainBtn.addEventListener('click', async () => {
    39	  if (!lastCheck) return;
    40	  explainBtn.disabled = true;
    41	  const status = lastCheck.available ? 'Available' : 'Unavailable';
    42	  const input = buildExplainInput(ROOM.id, lastCheck.start, lastCheck.end, { status, reason: lastCheck.reasonCode });
    43	  const { explanation, source } = await explainAvailability(input, { mode: mockModeEl.value, timeoutMs: 2000 });
    44	  const label = source === 'llm' ? 'AI explanation (mock)' : 'Standard explanation (fallback)';
    45	  explanationEl.textContent = `${label}: ${explanation}`;
    46	  explanationEl.hidden = false;
    47	  explainBtn.disabled = false;
    48	});
```

### src/availability.js
```
     1	// Smart Campus — room availability (Practice #08, FIXED version)
     2	// Fixes:
     3	//   BUG-A: overlap check uses strict < and >, so bookings that only TOUCH at endpoints are allowed
     4	//   BUG-B: sorting a COPY of the array, so the caller's bookings are not changed
     5	
     6	export const MAX_DURATION_MINUTES = 120;
     7	
     8	/**
     9	 * Checks whether a room can be booked for [start, end).
    10	 * @param {{start: string, end: string}} request  ISO date-time strings
    11	 * @param {{id: string, blocked: boolean}} room
    12	 * @param {Array<{id: string, roomId: string, start: string, end: string}>} bookings
    13	 * @param {Date} now  fixed "current time" (injected so tests are deterministic)
    14	 * @returns {{status: 'Available'|'Unavailable', reason: string}}
    15	 */
    16	export function checkAvailability(request, room, bookings, now) {
    17	  const start = new Date(request.start);
    18	  const end = new Date(request.end);
    19	
    20	  // Guard: invalid request timestamps make every NaN comparison false, so
    21	  // without this the function would fall through to Available.
    22	  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    23	    return { status: 'Unavailable', reason: 'INVALID_TIME' };
    24	  }
    25	
    26	  // AC1: start must be before end, and not in the past
    27	  if (start >= end) return { status: 'Unavailable', reason: 'START_NOT_BEFORE_END' };
    28	  if (start < now) return { status: 'Unavailable', reason: 'IN_THE_PAST' };
    29	
    30	  // AC2: maximum duration 120 minutes
    31	  const minutes = (end - start) / 60000;
    32	  if (minutes > MAX_DURATION_MINUTES) return { status: 'Unavailable', reason: 'TOO_LONG' };
    33	
    34	  // AC3: blocked room
    35	  if (room.blocked) return { status: 'Unavailable', reason: 'ROOM_BLOCKED' };
    36	
    37	  // FIX BUG-B: [...bookings] makes a copy, so the original array is not reordered
    38	  const sorted = [...bookings].sort((a, b) => new Date(a.start) - new Date(b.start));
    39	
    40	  // AC4: overlap check
    41	  for (const b of sorted) {
    42	    if (b.roomId !== room.id) continue;
    43	    const bStart = new Date(b.start);
    44	    const bEnd = new Date(b.end);
    45	    // Guard: an invalid booking record for this room makes the overlap
    46	    // comparison silently false; reject rather than risk a false Available.
    47	    if (Number.isNaN(bStart.getTime()) || Number.isNaN(bEnd.getTime())) {
    48	      return { status: 'Unavailable', reason: 'INVALID_BOOKING_DATA' };
    49	    }
    50	    // FIX BUG-A: strict < and > — "10:00-11:00" and "11:00-12:00" do NOT conflict
    51	    if (start < bEnd && end > bStart) {
    52	      return { status: 'Unavailable', reason: 'OVERLAP' };
    53	    }
    54	  }
    55	
    56	  // AC5
    57	  return { status: 'Available', reason: 'OK' };
    58	}
```

### src/fixtures.js
```
     1	// Shared demo fixtures for Smart Campus — single source of truth for the
     2	// room, fixed "current time" and fictional bookings used by the UI and tests.
     3	
     4	export const DAY = '2026-10-28';
     5	export const NOW_ISO = '2026-10-28T09:00:00';
     6	export const ROOM = { id: 'R-101', blocked: false };
     7	
     8	const BASE_BOOKINGS = [
     9	  { id: 'B2', roomId: 'R-101', start: '2026-10-28T14:00:00', end: '2026-10-28T15:00:00' },
    10	  { id: 'B1', roomId: 'R-101', start: '2026-10-28T10:00:00', end: '2026-10-28T11:00:00' },
    11	];
    12	
    13	export function createBookings() {
    14	  return BASE_BOOKINGS.map((b) => ({ ...b }));
    15	}
```

### index.html
```
     1	<!doctype html>
     2	<html lang="en">
     3	  <head>
     4	    <meta charset="UTF-8" />
     5	    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
     6	    <title>Smart Campus — Room availability</title>
     7	    <link rel="stylesheet" href="/src/style.css" />
     8	    <meta property="og:image" content="https://bolt.new/static/og_default.png">
     9	    <meta name="twitter:card" content="summary_large_image">
    10	    <meta name="twitter:image" content="https://bolt.new/static/og_default.png">
    11	  </head>
    12	  <body>
    13	    <main class="page">
    14	      <header class="header">
    15	        <h1>Smart Campus</h1>
    16	        <p class="subtitle">Check if a room is free before you choose a booking time (code-based version).</p>
    17	      </header>
    18	
    19	      <section class="card" aria-labelledby="room-title">
    20	        <h2 id="room-title">Room <span id="room-id"></span></h2>
    21	        <p class="meta">Current time (fixed for the demo): <strong id="now-label"></strong></p>
    22	        <h3>Existing bookings</h3>
    23	        <ul id="booking-list" class="booking-list"></ul>
    24	      </section>
    25	
    26	      <section class="card" aria-labelledby="form-title">
    27	        <h2 id="form-title">Check a time slot</h2>
    28	        <form id="check-form" novalidate>
    29	          <div class="row">
    30	            <label>Start time (HH:MM)
    31	              <input id="start" type="text" inputmode="numeric" placeholder="12:00" autocomplete="off" maxlength="10" />
    32	            </label>
    33	            <label>Duration (minutes)
    34	              <input id="duration" type="text" inputmode="numeric" value="60" autocomplete="off" maxlength="10" />
    35	            </label>
    36	          </div>
    37	          <label class="checkbox">
    38	            <input id="blocked" type="checkbox" />
    39	            Room is blocked (maintenance)
    40	          </label>
    41	          <button type="submit">Check availability</button>
    42	        </form>
    43	        <div id="result" class="result" role="status" aria-live="polite" hidden></div>
    44	
    45	        <div id="explain-section" hidden>
    46	          <label class="mock-mode-label" for="mock-mode">Mock mode
    47	            <select id="mock-mode">
    48	              <option value="normal">normal</option>
    49	              <option value="timeout">timeout</option>
    50	              <option value="error">API error</option>
    51	              <option value="nokey">no key</option>
    52	              <option value="invalid">invalid output</option>
    53	            </select>
    54	          </label>
    55	          <button id="explain-btn" type="button">Explain availability</button>
    56	          <div id="explanation" class="explanation" role="status" aria-live="polite" hidden></div>
    57	        </div>
    58	      </section>
    59	    </main>
    60	    <script type="module" src="/src/main.js"></script>
    61	  </body>
    62	</html>
```

### tests/slot.test.js
```
     1	// Assignment #06 - common test suite T01-T10 (same inputs are run by hand in the Appsmith version)
     2	// plus unit tests for the validation layer.
     3	import { describe, it, expect } from 'vitest';
     4	import { checkSlot } from '../src/slotChecker.js';
     5	import { validateSlotInput } from '../src/slotInput.js';
     6	import { DAY, NOW_ISO, ROOM, createBookings } from '../src/fixtures.js';
     7	
     8	const ctx = (bookings = createBookings()) => ({ room: ROOM, bookings, day: DAY, nowIso: NOW_ISO });
     9	const run = (startText, durationText, blocked = false, c = ctx()) => checkSlot({ startText, durationText, blocked }, c);
    10	
    11	// Fixtures: room R-101, now 2026-10-28 09:00, bookings B1 10:00-11:00 and B2 14:00-15:00.
    12	const SUITE = [
    13	  { id: 'T01', kind: 'normal',            start: '12:00', duration: '60',  blocked: false, expect: 'OK' },
    14	  { id: 'T02', kind: 'boundary (touch)',  start: '11:00', duration: '60',  blocked: false, expect: 'OK' },
    15	  { id: 'T03', kind: 'overlap',           start: '13:30', duration: '60',  blocked: false, expect: 'OVERLAP' },
    16	  { id: 'T04', kind: 'boundary (max 120)', start: '15:00', duration: '120', blocked: false, expect: 'OK' },
    17	  { id: 'T05', kind: 'boundary (121)',    start: '15:00', duration: '121', blocked: false, expect: 'DURATION_TOO_LONG' },
    18	  { id: 'T06', kind: 'boundary (= now)',  start: '09:00', duration: '30',  blocked: false, expect: 'IN_THE_PAST' },
    19	  { id: 'T07', kind: 'invalid start',     start: '25:00', duration: '60',  blocked: false, expect: 'INVALID_START_TIME' },
    20	  { id: 'T08', kind: 'invalid duration',  start: '12:00', duration: '0',   blocked: false, expect: 'DURATION_TOO_SHORT' },
    21	  { id: 'T09', kind: 'blocked room',      start: '12:00', duration: '60',  blocked: true,  expect: 'ROOM_BLOCKED' },
    22	  { id: 'T10', kind: 'error (past midnight)', start: '23:30', duration: '60', blocked: false, expect: 'ENDS_AFTER_MIDNIGHT' },
    23	];
    24	
    25	describe('Common suite T01-T10 (code-based)', () => {
    26	  for (const t of SUITE) {
    27	    it(`${t.id} ${t.kind}: ${t.start} + ${t.duration}${t.blocked ? ' blocked' : ''} -> ${t.expect}`, () => {
    28	      const r = run(t.start, t.duration, t.blocked);
    29	      expect(r.reasonCode).toBe(t.expect);
    30	      expect(r.available).toBe(t.expect === 'OK');
    31	      expect(r.message.length).toBeGreaterThan(0);
    32	    });
    33	  }
    34	
    35	  it('T11 repeated operation: same input twice gives the same result and bookings stay unchanged', () => {
    36	    const bookings = createBookings();
    37	    const before = JSON.stringify(bookings);
    38	    const c = ctx(bookings);
    39	    const a = run('12:00', '60', false, c);
    40	    const b = run('12:00', '60', false, c);
    41	    run('13:30', '60', false, c);
    42	    expect(b).toEqual(a);
    43	    expect(JSON.stringify(bookings)).toBe(before);
    44	  });
    45	});
    46	
    47	describe('validateSlotInput (validation layer)', () => {
    48	  it.each([
    49	    ['', '60', 'INVALID_START_TIME'],
    50	    ['9:00', '60', 'INVALID_START_TIME'],
    51	    ['12:60', '60', 'INVALID_START_TIME'],
    52	    ['<b>12:00</b>', '60', 'INVALID_START_TIME'],
    53	    ['12:00', '', 'INVALID_DURATION'],
    54	    ['12:00', 'abc', 'INVALID_DURATION'],
    55	    ['12:00', '1.5', 'INVALID_DURATION'],
    56	    ['12:00', '1e2', 'INVALID_DURATION'],
    57	    ['12:00', '-5', 'DURATION_TOO_SHORT'],
    58	  ])('start %j duration %j -> %s', (s, d, code) => {
    59	    expect(validateSlotInput(s, d)).toEqual({ ok: false, reasonCode: code });
    60	  });
    61	
    62	  it('accepts a slot that ends exactly at 24:00', () => {
    63	    expect(validateSlotInput('23:00', '60')).toMatchObject({ ok: true, end: '24:00', endMin: 1440 });
    64	    expect(run('23:00', '60').reasonCode).toBe('OK');
    65	  });
    66	
    67	  it('trims spaces around both fields', () => {
    68	    expect(validateSlotInput(' 12:00 ', ' 60 ')).toMatchObject({ ok: true, start: '12:00', end: '13:00' });
    69	  });
    70	});
```

### package.json
```
     1	{
     2	  "name": "smart-campus-practice09",
     3	  "version": "1.0.0",
     4	  "private": true,
     5	  "type": "module",
     6	  "scripts": {
     7	    "dev": "vite",
     8	    "build": "vite build",
     9	    "preview": "vite preview",
    10	    "test": "vitest run"
    11	  },
    12	  "devDependencies": {
    13	    "vite": "^6.4.1",
    14	    "vitest": "^3.2.4"
    15	  }
    16	}
```
