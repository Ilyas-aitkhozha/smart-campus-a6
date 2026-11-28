# Smart Campus - room availability: code-based vs low-code (Assignment #06)

Aitkhozha Ilyas, 24B031612 - Software Engineering, Assignment #06.

One feature, built twice: **"Is room R-101 free for this start time and duration?"**
Fictional data only: room R-101, bookings B1 10:00-11:00 and B2 14:00-15:00 on 2026-10-28,
fixed current time 09:00. No backend, login, database, real personal data or API keys.

| Part | Where |
|---|---|
| Code-based version (Vite + vanilla JS) | `index.html`, `src/`, `tests/` |
| Low-code version (Appsmith export) | `low-code/appsmith/smart-campus-lowcode.json` |
| Agentic review (raw AI answer, context file) | `ai/` |
| Raw test / build / audit / browser outputs | `evidence/` |
| Screenshots | `evidence/screenshots/` (code), `evidence/lowcode_p13/` (Appsmith) |

## Run the code-based version

    npm ci
    npm test          # vitest run - expected: 93 passed (93)
    npm run dev       # open the printed localhost URL
    npm run build     # static files in dist/

## Code structure

| Layer | File |
|---|---|
| Input validation | `src/slotInput.js` - `validateSlotInput(startText, durationText)` |
| Core logic | `src/slotChecker.js` - `checkSlot(form, ctx)`; reuses the booking rule in `src/availability.js` |
| Messages | `src/slotMessages.js` - one text per reason code (same texts as in Appsmith) |
| Output | `src/slotView.js` - renders with `textContent` only |
| Wiring | `src/main.js` |
| Optional AI explanation | `src/explain.js` - **mock only** (no real LLM, no key); any failure falls back to a fixed text |
| Demo data | `src/fixtures.js` |

## History

The repository has two commits: `baseline` (Practice #11 Bolt export, start + end form, 58 tests)
and `final` (this version, 93 tests). The intermediate development stages (feature, contract
alignment, review tests, fixes) are described in Appendix B of `report/A6_Aitkhozha_Ilyas_Report.pdf`;
their raw outputs are in `evidence/`.
