// Budgets: one recurring monthly ceiling per spending category, with an
// editable limit and a meter for the selected month's spending.

import {
  escapeHtml,
  formatCurrency,
  formatPercent,
  monthLabel,
  pluralize,
} from '../format.js';
import { budgetRows, setMonth, updateBudget } from '../store.js';

export function renderBudgets(root, state, ctx) {
  const month = state.ui.month;
  const { symbol, decimals } = state.settings;
  const money = (value) => formatCurrency(value, symbol, { decimals });

  const rows = budgetRows(state, month);
  const totals = rows.reduce(
    (result, row) => {
      result.limit += row.limit;
      result.spent += row.spent;
      return result;
    },
    { limit: 0, spent: 0 },
  );
  const remaining = totals.limit - totals.spent;
  const overall = totals.limit > 0 ? (totals.spent / totals.limit) * 100 : 0;

  const listMarkup = rows
    .map((row) => {
      const over = row.limit > 0 && row.spent > row.limit;
      const width = row.limit > 0 ? Math.min(100, row.ratio * 100) : 0;
      const note =
        row.limit <= 0
          ? row.spent > 0
            ? `${money(row.spent)} spent with no limit set.`
            : 'No limit set yet.'
          : over
            ? `Over by ${money(row.spent - row.limit)}.`
            : `${money(row.remaining)} left this month.`;

      return `<li class="budget-row ${over ? 'is-over' : ''}">
          <div class="budget-id">
            <span class="swatch" style="background:${row.color}" aria-hidden="true"></span>
            <div>
              <h3>${escapeHtml(row.name)}</h3>
              <p>${pluralize(row.entries, 'entry', 'entries')} this month</p>
            </div>
          </div>

          <div class="budget-progress">
            <div class="budget-meta">
              <span>${money(row.spent)} of ${row.limit > 0 ? money(row.limit) : 'no limit'}</span>
              <span>${row.limit > 0 ? `${formatPercent(row.ratio * 100)} used` : '—'}</span>
            </div>
            <div class="meter meter--lg" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(Math.min(100, row.ratio * 100))}" aria-label="${escapeHtml(row.name)} budget used">
              <span class="meter-fill" style="width:${width}%"></span>
            </div>
            <p class="budget-note">${note}</p>
          </div>

          <div class="budget-edit">
            <label for="limit-${row.id}">Monthly limit</label>
            <div class="money-input money-input--sm">
              <span aria-hidden="true">${escapeHtml(symbol)}</span>
              <input
                id="limit-${row.id}"
                data-budget="${row.id}"
                type="number"
                min="0"
                step="10"
                inputmode="decimal"
                value="${row.limit}"
              />
            </div>
          </div>
        </li>`;
    })
    .join('');

  root.innerHTML = `<header class="page-head">
      <div>
        <p class="eyebrow">Plan · ${escapeHtml(monthLabel(month))}</p>
        <h1>Give every dollar a job</h1>
        <p class="lede">Monthly limits for the categories that matter. Spending is measured against ${escapeHtml(monthLabel(month))}; the limits themselves repeat every month.</p>
      </div>
      <div class="head-actions">
        <label class="field field--compact" for="budget-month">
          <span>Period</span>
          <input type="month" id="budget-month" value="${month}" />
        </label>
      </div>
    </header>

    <section class="plan-summary" aria-label="Budget position for ${escapeHtml(monthLabel(month))}">
      <div class="plan-copy">
        <p class="eyebrow">The plan</p>
        <p class="plan-figure">${money(totals.limit)}</p>
        <p class="plan-note">across ${pluralize(rows.filter((row) => row.limit > 0).length, 'funded category', 'funded categories')}</p>
      </div>
      <div class="plan-stats">
        <div><span>Spent</span><strong>${money(totals.spent)}</strong></div>
        <div><span>${remaining >= 0 ? 'Left to spend' : 'Over plan'}</span><strong class="${remaining < 0 ? 'is-negative' : 'is-positive'}">${money(Math.abs(remaining))}</strong></div>
        <div><span>Used</span><strong>${formatPercent(overall)}</strong></div>
      </div>
      <div class="plan-meter">
        <div class="meter meter--light" role="img" aria-label="${formatPercent(overall)} of the plan used">
          <span class="meter-fill" style="width:${Math.min(100, overall)}%"></span>
        </div>
        <p>${overall > 100 ? 'The month is running over the plan.' : 'Still inside the plan.'}</p>
      </div>
    </section>

    <section class="card budget-card">
      <div class="card-head">
        <div>
          <p class="eyebrow">Category limits</p>
          <h2>Where the limits sit</h2>
        </div>
        <p class="card-hint">Limits save when you leave the field.</p>
      </div>
      <ul class="budget-list">
        ${listMarkup}
      </ul>
    </section>

    <p class="card-foot card-foot--outside">A limit of zero means the category is unbudgeted. All limits are stored in this browser and apply to every month.</p>`;

  root.querySelector('#budget-month')?.addEventListener('change', (event) => {
    if (event.target.value) setMonth(event.target.value);
  });

  root.querySelectorAll('[data-budget]').forEach((input) => {
    const row = rows.find((item) => item.id === input.dataset.budget);
    if (!row) return;

    input.addEventListener('change', () => {
      const raw = input.value === '' ? 0 : Number(input.value);
      if (!Number.isFinite(raw) || raw < 0) {
        input.value = row.limit;
        ctx.flash('Use a limit of zero or more.');
        return;
      }
      if (raw === row.limit) return;

      input.value = raw;
      updateBudget(row.id, raw);
      ctx.flash(
        raw > 0
          ? `${row.name} limited to ${money(raw)} a month.`
          : `${row.name} is now unbudgeted.`,
      );
    });
  });
}
