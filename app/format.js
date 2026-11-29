// Display helpers for money, dates and user-supplied text. Views import these
// so every amount and date in the interface is formatted the same way.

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

const MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

export function pad2(value) {
  return String(value).padStart(2, '0');
}

export function todayISO() {
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

// Parsed as a local date on purpose. `new Date('2026-11-03')` treats the value
// as UTC and can show the previous day for anyone west of Greenwich.
export function parseISODate(iso) {
  const [year, month, day] = String(iso).split('-').map(Number);
  return new Date(year, (month || 1) - 1, day || 1);
}

export function monthKey(iso) {
  return String(iso).slice(0, 7);
}

export function currentMonthKey() {
  return monthKey(todayISO());
}

export function shiftMonthKey(key, delta) {
  const [year, month] = key.split('-').map(Number);
  const shifted = new Date(year, month - 1 + delta, 1);
  return `${shifted.getFullYear()}-${pad2(shifted.getMonth() + 1)}`;
}

export function monthLabel(key) {
  const [year, month] = key.split('-').map(Number);
  return `${MONTHS[month - 1]} ${year}`;
}

export function monthShort(key) {
  const [, month] = key.split('-').map(Number);
  return MONTHS_SHORT[month - 1];
}

export function dateLabel(iso) {
  const date = parseISODate(iso);
  return `${MONTHS_SHORT[date.getMonth()]} ${date.getDate()}`;
}

export function longDateLabel(iso) {
  const date = parseISODate(iso);
  return `${WEEKDAYS[date.getDay()]}, ${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

export function money(value, symbol = '$', options = {}) {
  const { cents = true, signed = false } = options;
  const amount = Number(value);
  const safe = Number.isFinite(amount) ? amount : 0;
  const digits = cents ? 2 : 0;
  const body = Math.abs(safe).toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  const sign = safe < 0 ? '−' : signed && safe > 0 ? '+' : '';
  return `${sign}${symbol}${body}`;
}

export function percent(value, digits = 0) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return '0%';
  const body = Math.abs(amount).toFixed(digits);
  return `${amount < 0 ? '−' : ''}${body}%`;
}

const ESCAPES = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ESCAPES[character]);
}
