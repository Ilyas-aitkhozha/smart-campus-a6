// Assignment #06 - wiring only: read the form, call the core, render the result.
import { DAY, NOW_ISO, ROOM, createBookings } from './fixtures.js';
import { checkSlot } from './slotChecker.js';
import { renderResult, renderBookings } from './slotView.js';
import { buildExplainInput, explainAvailability } from './explain.js';

const BOOKINGS = createBookings();
const CTX = { room: ROOM, bookings: BOOKINGS, day: DAY, nowIso: NOW_ISO };
const EXPLAINABLE = ['OK', 'OVERLAP', 'ROOM_BLOCKED', 'IN_THE_PAST'];

document.getElementById('room-id').textContent = ROOM.id;
document.getElementById('now-label').textContent = `${DAY}, ${NOW_ISO.slice(11, 16)}`;
renderBookings(document.getElementById('booking-list'), BOOKINGS);

const form = document.getElementById('check-form');
const resultEl = document.getElementById('result');
const explainSection = document.getElementById('explain-section');
const explainBtn = document.getElementById('explain-btn');
const explanationEl = document.getElementById('explanation');
const mockModeEl = document.getElementById('mock-mode');

let lastCheck = null;

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const res = checkSlot({
    startText: document.getElementById('start').value,
    durationText: document.getElementById('duration').value,
    blocked: document.getElementById('blocked').checked,
  }, CTX);
  renderResult(resultEl, res);

  explanationEl.hidden = true;
  lastCheck = EXPLAINABLE.includes(res.reasonCode) && res.start ? res : null;
  explainSection.hidden = !lastCheck;
});

explainBtn.addEventListener('click', async () => {
  if (!lastCheck) return;
  explainBtn.disabled = true;
  const status = lastCheck.available ? 'Available' : 'Unavailable';
  const input = buildExplainInput(ROOM.id, lastCheck.start, lastCheck.end, { status, reason: lastCheck.reasonCode });
  const { explanation, source } = await explainAvailability(input, { mode: mockModeEl.value, timeoutMs: 2000 });
  const label = source === 'llm' ? 'AI explanation (mock)' : 'Standard explanation (fallback)';
  explanationEl.textContent = `${label}: ${explanation}`;
  explanationEl.hidden = false;
  explainBtn.disabled = false;
});
