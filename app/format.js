// Display formatting for Folio. Everything here is pure: no state, no DOM.

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const HTML_ENTITIES = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function pad2(value) {
  return String(value).padStart(2, '0');
}

export function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function todayISO(date = new Date()) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function monthKey(date = new Date()) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}`;
}

export function shiftMonth(key, delta) {
  const [year, month] = String(key).split('-').map(Number);
  const shifted = new Date(year, month - 1 + delta, 1);
  return monthKey(shifted);
}

export function daysInMonth(key) {
  const [year, month] = String(key).split('-').map(Number);
  return new Date(year, month, 0).getDate();
}

export function monthLabel(key, options = {}) {
  const [year, month] = String(key).split('-').map(Number);
  if (!year || !month) return '';
  const names = options.short ? MONTHS_SHORT : MONTHS;
  const name = names[month - 1] || '';
  if (options.year === false) return name;
  return `${name} ${year}`;
}

export function formatDate(iso, options = {}) {
  const [year, month, day] = String(iso).split('-').map(Number);
  if (!year || !month || !day) return String(iso);
  const base = `${MONTHS_SHORT[month - 1]} ${day}`;
  return options.year ? `${base}, ${year}` : base;
}

export function formatCurrency(value, symbol = '$', options = {}) {
  const amount = Number(value);
  const safe = Number.isFinite(amount) ? amount : 0;
  const decimals = Number.isInteger(options.decimals) ? options.decimals : 2;
  const fixed = Math.abs(safe).toFixed(decimals);
  const [whole, fraction] = fixed.split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const sign = safe < 0 ? '−' : '';
  return `${sign}${symbol}${grouped}${fraction ? `.${fraction}` : ''}`;
}

export function formatPercent(value, decimals = 0) {
  const amount = Number(value);
  const safe = Number.isFinite(amount) ? amount : 0;
  return `${safe.toFixed(decimals)}%`;
}

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => HTML_ENTITIES[character]);
}

export function pluralize(count, singular, plural) {
  return `${count} ${count === 1 ? singular : plural || `${singular}s`}`;
}
