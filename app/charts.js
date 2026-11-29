// Inline SVG chart builders. The dashboard passes labelled category totals and
// gets back two layouts of the same bar chart: a wide one for desks and a
// stacked one for narrow screens. CSS decides which is visible.

import { escapeHtml, money } from './format.js';

function describe(items, symbol) {
  return items
    .map((item) => `${item.label}: ${money(item.value, symbol, { cents: false })}`)
    .join(', ');
}

function wideChart(items, symbol, max, label) {
  const width = 660;
  const labelWidth = 132;
  const valueWidth = 92;
  const barWidth = width - labelWidth - valueWidth - 12;
  const rowHeight = 42;
  const height = items.length * rowHeight + 4;

  const rows = items
    .map((item, index) => {
      const y = index * rowHeight;
      const length = Math.max(4, (item.value / max) * barWidth);
      return `<g>
          <text class="chart-label" x="0" y="${y + 21}">${escapeHtml(item.label)}</text>
          <rect class="chart-track" x="${labelWidth}" y="${y + 9}" width="${barWidth}" height="18" rx="9" />
          <rect class="chart-bar" x="${labelWidth}" y="${y + 9}" width="${length.toFixed(1)}" height="18" rx="9" fill="${item.color}" />
          <text class="chart-value" x="${width}" y="${y + 21}" text-anchor="end">${money(item.value, symbol, { cents: false })}</text>
        </g>`;
    })
    .join('');

  return `<svg class="bar-chart chart-wide" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHtml(label)}">
      <title>${escapeHtml(label)}</title>
      ${rows}
    </svg>`;
}

function narrowChart(items, symbol, max, label) {
  const width = 360;
  const rowHeight = 46;
  const height = items.length * rowHeight + 2;

  const rows = items
    .map((item, index) => {
      const y = index * rowHeight;
      const length = Math.max(3, (item.value / max) * width);
      return `<g>
          <text class="chart-label" x="0" y="${y + 13}">${escapeHtml(item.label)}</text>
          <text class="chart-value" x="${width}" y="${y + 13}" text-anchor="end">${money(item.value, symbol, { cents: false })}</text>
          <rect class="chart-track" x="0" y="${y + 21}" width="${width}" height="12" rx="6" />
          <rect class="chart-bar" x="0" y="${y + 21}" width="${length.toFixed(1)}" height="12" rx="6" fill="${item.color}" />
        </g>`;
    })
    .join('');

  return `<svg class="bar-chart chart-narrow" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHtml(label)}">
      <title>${escapeHtml(label)}</title>
      ${rows}
    </svg>`;
}

export function categoryBarChart(items, symbol) {
  const rows = items.filter((item) => item.value > 0).slice(0, 9);
  if (rows.length === 0) {
    return `<p class="chart-empty">No spending recorded for this month yet.</p>`;
  }

  const max = Math.max(...rows.map((item) => item.value), 1);
  const label = `Spending by category. ${describe(rows, symbol)}.`;

  return `<div class="chart-swap">
      ${wideChart(rows, symbol, max, label)}
      ${narrowChart(rows, symbol, max, label)}
    </div>`;
}
