'use strict';
// Keep guest data out of the waiting list, URLs and persistent storage.
const form = document.querySelector('form');
const passport = document.getElementById('passport');
const paper = document.getElementById('paper');
const rows = paper.querySelector('dl');
const arrival = document.getElementById('arrival');
const departure = document.getElementById('departure');
const fields = [...form.querySelectorAll('input:not([type=radio]), textarea')];
const headings = ['チェックイン日', 'チェックアウト日', '氏名', '住所', '職業', '国籍', '旅券番号'];

function refresh() {
  rows.replaceChildren();
  paper.hidden = true;
  const needsPassport = form.elements.foreignVisitor.value === 'yes';
  passport.hidden = passport.disabled = !needsPassport;
  for (const field of fields) {
    if (!needsPassport && passport.contains(field)) field.value = '';
    field.setCustomValidity(field.value && !field.value.trim() ? form.dataset.empty : '');
  }
  const reversed = arrival.value && departure.value && departure.value <= arrival.value;
  departure.setCustomValidity(reversed ? form.dataset.dateError : '');
}

function preparePaper() {
  refresh();
  if (!form.checkValidity()) return;
  fields.forEach((field, index) => {
    if (field.matches(':disabled')) return;
    const label = document.createElement('dt');
    const value = document.createElement('dd');
    label.textContent = headings[index];
    if (document.documentElement.lang !== 'ja') label.textContent += ' / ' + field.labels[0].textContent;
    value.textContent = field.value.trim();
    rows.append(label, value);
  });
  paper.hidden = false;
}

function clearSheet() {
  form.reset();
  refresh();
}

form.addEventListener('input', refresh);
form.addEventListener('change', refresh);
form.addEventListener('submit', event => {
  event.preventDefault();
  preparePaper();
  if (!paper.hidden) window.print();
  else form.reportValidity();
});
document.getElementById('erase').addEventListener('click', () => {
  if (window.confirm(form.dataset.reset)) {
    clearSheet();
    arrival.focus();
  }
});
window.addEventListener('beforeprint', preparePaper);
window.addEventListener('afterprint', refresh);
window.addEventListener('pagehide', clearSheet);
window.addEventListener('pageshow', clearSheet);
document.getElementById('sheet').disabled = false;
refresh();
