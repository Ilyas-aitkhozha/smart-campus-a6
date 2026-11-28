// Assignment #06 - user-facing output. Only textContent is used (never innerHTML),
// so whatever the user typed is shown as plain text and cannot inject HTML.

export function renderResult(el, res) {
  el.hidden = false;
  el.className = res.available ? 'result ok' : 'result error';
  el.textContent = `${res.message}  (reason=${res.reasonCode})`;
}

export function renderBookings(listEl, bookings) {
  listEl.replaceChildren();
  for (const b of bookings) {
    const li = document.createElement('li');
    li.textContent = `${b.start.slice(11, 16)}–${b.end.slice(11, 16)} (${b.id})`;
    listEl.appendChild(li);
  }
}
