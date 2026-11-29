// Inline SVG chart builders. Both return strings so views can compose them
// directly into their markup; styling lives in style.css.

import { formatCurrency, escapeHtml } from './format.js';

const CHART_WIDTH = 720;
const ROW_HEIGHT = 48;

export function categoryBarChart(rows, options = {}) {
  const { symbol = '$', decimals = 2 } = options;

  if (!rows.length) {
    return `<p class="chart-empty">No spending has been recorded for this month. Add a transaction to see the breakdown.</p>`;
  }

  const max = Math.max(...rows.map((row) => row.value), 1);
  const height = rows.length * ROW_HEIGHT + 4;

  const bars = rows
    .map((row, index) => {
      const y = index * ROW_HEIGHT;
      const width = Math.max(3, (row.value / max) * CHART_WIDTH);
      return `<g>
          <text class="chart-name" x="0" y="${y + 14}">${escapeHtml(row.label)}</text>
          <text class="chart-value" x="${CHART_WIDTH}" y="${y + 14}" text-anchor="end">${escapeHtml(
            formatCurrency(row.value, symbol, { decimals }),
          )}</text>
          <rect class="chart-track" x="0" y="${y + 24}" width="${CHART_WIDTH}" height="8" rx="4" />
          <rect x="0" y="${y + 24}" width="${width.toFixed(1)}" height="8" rx="4" fill="${row.color}" />
        </g>`;
    })
    .join('');

  const description = rows
    .map((row) => `${row.label}: ${formatCurrency(row.value, symbol, { decimals })}`)
    .join(', ');

  return `<svg class="category-chart" viewBox="0 0 ${CHART_WIDTH} ${height}" role="img" aria-label="Spending by category. ${escapeHtml(
    description,
  )}.">
      <title>Spending by category</title>
      ${bars}
    </svg>`;
}

export function goalRing(percent, color) {
  const safe = Math.max(0, Math.min(100, Number(percent) || 0));
  const radius = 25;
  const circumference = 2 * Math.PI * radius;
  const filled = (safe / 100) * circumference;

  return `<svg class="goal-ring" viewBox="0 0 64 64" role="img" aria-label="${Math.round(safe)} percent funded">
      <circle class="goal-ring-track" cx="32" cy="32" r="${radius}" />
      <circle
        class="goal-ring-fill"
        cx="32"
        cy="32"
        r="${radius}"
        stroke="${color}"
        stroke-dasharray="${filled.toFixed(2)} ${circumference.toFixed(2)}"
        transform="rotate(-90 32 32)"
      />
      <text class="goal-ring-text" x="32" y="37" text-anchor="middle">${Math.round(safe)}%</text>
    </svg>`;
}
