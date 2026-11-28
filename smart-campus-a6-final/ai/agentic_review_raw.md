### F-01: Unhandled exceptions and stuck UI state in `explainBtn` click handler

* **Category:** Failure Handling
* **File & Line/Function:** `src/main.js`, lines 38–48 (anonymous `click` event listener on `explainBtn`)
* **What is wrong:** `explainBtn` is disabled on line 40 before calling `await explainAvailability(...)` on line 43, with no `try...catch...finally` block. If `explainAvailability` rejects or throws, or if `explain.js` fails to load/execute, `explainBtn.disabled = false` on line 47 is never reached, permanently locking the button in a disabled state and leaving the user with an unhandled promise rejection and no error message.
* **Reproduction:** Trigger a rejection from `explainAvailability` (or simulate a runtime failure in `./explain.js`, which is not included in the review context) after submitting a valid check such as `startText: "12:00"`, `durationText: "60"`, `blocked: false`, and clicking `#explain-btn`.
* **Severity:** Medium
* **Confidence:** High

### F-02: Missing source files (`src/explain.js` and `src/style.css`) prevent full verification of AC6 and AI explanation behavior

* **Category:** Maintainability / Security / Testing
* **File & Line/Function:** `src/main.js`, line 5 (`import { buildExplainInput, explainAvailability } from './explain.js'`) and `index.html`, line 7 (`<link rel="stylesheet" href="/src/style.css" />`)
* **What is wrong:** Both `./explain.js` and `/src/style.css` are referenced by the application entry points, but neither file is included in the provided repository snapshot. Consequently, `explainAvailability` failure handling (mock modes `timeout`, `error`, `nokey`, `invalid` in `index.html` lines 48–52), prompt/input construction in `buildExplainInput`, and responsive layout compliance at `360px` (AC6) are not verified in the code.
* **Reproduction:** Inspect the repository file list or attempt to verify the `360px` viewport rule from AC6 and the mock modes in `index.html` lines 47–53 without `src/style.css` and `src/explain.js`.
* **Severity:** Medium
* **Confidence:** High (not verified for internal behavior of `src/explain.js` and `src/style.css`)

### F-03: Precedence mismatch between AC3 (`ROOM_BLOCKED`) and AC1/AC2 validation checks

* **Category:** Correctness
* **File & Line/Function:** `src/slotChecker.js`, lines 14–26 (`checkSlot`)
* **What is wrong:** AC3 states "A blocked room is always Unavailable (ROOM_BLOCKED)." In `checkSlot`, `validateSlotInput` (lines 15–16) and the `IN_THE_PAST` check (lines 19–20) execute before `room.blocked` is evaluated inside `checkAvailability` (`src/availability.js`, line 35). When the room is blocked and the user enters a past or malformed slot, `checkSlot` returns `IN_THE_PAST`, `INVALID_START_TIME`, or `INVALID_DURATION` instead of `ROOM_BLOCKED`.
* **Reproduction:** Call `checkSlot({ startText: '08:00', durationText: '60', blocked: true }, ctx)` (or `startText: 'invalid'`, `blocked: true`). It returns `{ available: false, reasonCode: 'IN_THE_PAST', ... }` instead of `ROOM_BLOCKED`.
* **Severity:** Low
* **Confidence:** High

### F-04: Timezone-sensitive date parsing and formatting in `nextDayMidnight` and `checkAvailability`

* **Category:** Correctness / Maintainability
* **File & Line/Function:** `src/slotChecker.js`, lines 22–25 and 35–40 (`checkSlot`, `nextDayMidnight`); `src/availability.js`, lines 17–18 (`checkAvailability`)
* **What is wrong:** `ctx.nowIso` (`'2026-10-28T09:00:00'`) and constructed request timestamps (`${ctx.day}T${input.start}:00`) omit timezone offsets, so `new Date(...)` parses them in the host runtime's local timezone. Additionally, `nextDayMidnight` manually mutates local date components (`d.getFullYear()`, `d.getMonth()`, `d.getDate()`) after parsing `${day}T00:00:00`. If `ctx.nowIso` is ever passed with a `Z` or offset suffix (e.g., `2026-10-28T09:00:00Z`) while `request.start` has none, `start < now` in `checkAvailability` (line 28) compares UTC against local time, and `ctx.nowIso.slice(11, 16)` (line 19) ignores timezone offset shifts.
* **Reproduction:** Call `checkSlot({ startText: '10:00', durationText: '60', blocked: false }, { room: { id: 'R-101' }, bookings: [], day: '2026-10-28', nowIso: '2026-10-28T09:00:00Z' })` on a machine in a timezone west of UTC (e.g., UTC-5, where `2026-10-28T09:00:00Z` is `04:00` local, or east of UTC where `09:00Z` is `14:00` local, causing `10:00` to fail with `IN_THE_PAST` inside `checkAvailability`).
* **Severity:** Medium
* **Confidence:** High

### F-05: Missing defensive guards on `ctx` and `form` inputs in `checkSlot`

* **Category:** Failure Handling
* **File & Line/Function:** `src/slotChecker.js`, lines 14–26 (`checkSlot`)
* **What is wrong:** `checkSlot` assumes `form`, `ctx`, `ctx.nowIso`, and `ctx.bookings` are non-null and well-typed. If `ctx.nowIso` is not a string (e.g., `undefined` or a `Date` object), `ctx.nowIso.slice(11, 16)` on line 19 throws a `TypeError`. If `ctx.bookings` is `null` or `undefined`, `[...bookings]` in `src/availability.js` line 38 throws a `TypeError` instead of returning a structured `Unavailable` / `INVALID_BOOKING_DATA` result (even though `SLOT_MESSAGES.INVALID_BOOKING_DATA` exists in `src/slotMessages.js` line 14).
* **Reproduction:** Call `checkSlot({ startText: '12:00', durationText: '60', blocked: false }, { room: { id: 'R-101' }, bookings: null, day: '2026-10-28', nowIso: '2026-10-28T09:00:00' })`. It throws `TypeError: bookings is not iterable` instead of returning a structured result object.
* **Severity:** Low
* **Confidence:** High

### F-06: Automated test suite covers only the pure logic layer and omits DOM wiring, `slotView`, and `explainBtn` flows

* **Category:** Testing
* **File & Line/Function:** `tests/slot.test.js`, lines 1–70
* **What is wrong:** `tests/slot.test.js` only imports and tests `checkSlot` (`src/slotChecker.js`) and `validateSlotInput` (`src/slotInput.js`). There are no automated tests verifying `src/slotView.js` (`renderResult`, `renderBookings`), `src/main.js` (form submission, DOM element bindings, XSS safety via `textContent` per AC6, or the "Explain availability" workflow), or `INVALID_BOOKING_DATA` handling in `src/availability.js` lines 47–49.
* **Reproduction:** Run `npm test` (`vitest run`). All tests execute against `checkSlot` and `validateSlotInput` in Node without mounting `index.html` or importing `src/main.js` or `src/slotView.js`.
* **Severity:** Medium
* **Confidence:** High

### F-07: Duplicate domain constants and overlapping validation logic across layers

* **Category:** Maintainability
* **File & Line/Function:** `src/slotInput.js`, line 6 (`MAX_DURATION = 120`) vs. `src/availability.js`, line 6 (`MAX_DURATION_MINUTES = 120`), lines 27–32 (`checkAvailability`)
* **What is wrong:** `MAX_DURATION` is defined separately as `120` in `src/slotInput.js` and `MAX_DURATION_MINUTES = 120` in `src/availability.js`. Similarly, past-time and max-duration checks are duplicated between `slotInput.js` / `slotChecker.js` (lines 19–20) and `availability.js` (lines 28, 31–32), with inconsistent reason codes (`DURATION_TOO_LONG` in `slotInput.js` vs. `TOO_LONG` in `availability.js`). Changing the maximum booking window in one file without updating the other will create silent divergence.
* **Reproduction:** Update `MAX_DURATION` in `src/slotInput.js` line 6 to `180` while leaving `MAX_DURATION_MINUTES = 120` in `src/availability.js` line 6, then call `checkSlot({ startText: '12:00', durationText: '150', blocked: false }, ctx)`. `validateSlotInput` succeeds, but `checkAvailability` rejects it with `TOO_LONG`, which `messageFor` maps to the generic fallback message instead of `DURATION_TOO_LONG`.
* **Severity:** Low
* **Confidence:** High

### F-08: Unpinned external Open Graph / Twitter image URLs in `index.html`

* **Category:** Security / Maintainability
* **File & Line/Function:** `index.html`, lines 8 and 10 (`<meta property="og:image" ...>` and `<meta name="twitter:image" ...>`)
* **What is wrong:** `index.html` embeds third-party template metadata pointing to `[https://bolt.new/static/og_default.png](https://bolt.new/static/og_default.png)`. While passive `<meta>` tags do not execute scripts in modern browsers, social crawlers and link-preview unfurlers will make outbound requests to an external third-party domain (`bolt.new`), leaking metadata/referrers and relying on an external asset outside the project's control.
* **Reproduction:** Inspect `index.html` lines 8–10 or share the hosted URL in any client that resolves Open Graph / Twitter Card previews.
* **Severity:** Low
* **Confidence:** High