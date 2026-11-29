// Budgets: one monthly ceiling per spending category, with an editable limit
// and a progress bar measured against the current month's transactions.

import { currentMonthKey, escapeHtml, money, monthLabel, percent } from '../format.js';
import { budgetStatus, setBudget } from '../store.js';

function noteFor(item, symbol) {
  if (item.limit <= 0) {
    return item.spent > 0
      ? `No limit set — ${money(item.spent, symbol)} spent this month.`
      : 'No limit set yet.';
  }
  if (item.over) {
    return `Over by ${money(item.spent - item.limit, symbol)}.`;
  }
  return `${money(item.remaining, symbol)} left this month.`;
}

export function renderBudgets(root, state, ctx) {
  const month = currentMonthKey();
  const items = budgetStatus(month);

  const totals = items.reduce(
    (accumulator, item) => {
      accumulator.limit += item.limit;
      accumulator.spent += item.spent;
      return accumulator;
    },
    { limit: 0, spent: 0 },
  );
  const remaining = Math.round((totals.limit - totals.spent) * 100) / 100;
  const overall = totals.limit > 0 ? (totals.spent / totals.limit) * 100 : 0;
  const barWidth = Math.min(100, overall);

  const cards = items
    .map((item) => {
      const percentLabel = item.limit > 0 ? percent(item.percent) : '—';
      const fill =
        item.over || item.limit <= 0
          ? ''
          : `background: ${item.category.color};`;
      return `<article class="budget-card ${item.over ? 'is-over' : ''}">
          <header class="budget-head">
            <div class="budget-title">
              <span class="cat-dot" style="--cat: ${item.category.color}" aria-hidden="true"></span>
              <h3>${escapeHtml(item.category.name)}</h3>
            </div>
            <label class="limit-field">
              <span>Limit / month</span>
              <span class="money-input money-input-small">
                <span class="money-symbol" aria-hidden="true">${escapeHtml(state.currency)}</span>
                <input type="number" min="0" step="1" value="${item.limit}" data-budget="${item.category.id}" aria-label="Monthly limit for ${escapeHtml(item.category.name)}" />
              </span>
            </label>
          </header>

          <div class="budget-figures">
            <p><strong>${money(item.spent, state.currency)}</strong><span>spent</span></p>
            <p class="pct">${percentLabel}</p>
          </div>

          <div class="bar ${item.over ? 'is-over' : ''}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.min(100, Math.round(item.percent))}" aria-valuetext="${escapeHtml(
            item.limit > 0
              ? `${money(item.spent, state.currency)} of ${money(item.limit, state.currency)} spent`
              : 'No limit set',
          )}">
            <span style="width: ${barWidthFor(item)}%; ${fill}"></span>
          </div>

          <p class="budget-note">${noteFor(item, state.currency)}</p>
        </article>`;
    })
    .join('');

  root.innerHTML = `<header class="page-head">
      <div>
        <p class="eyebrow">Budgets · ${monthLabel(month)}</p>
        <h1>Monthly budgets</h1>
        <p class="lede">Give every category a ceiling. Limits persist from month to month; spending below is measured against ${monthLabel(month)}.</p>
      </div>
      <div class="page-actions">
        <a class="btn btn-ghost" href="#!/transactions">Review transactions</a>
      </div>
    </header>

    <section class="budget-overview" aria-label="Overall budget position">
      <div class="overview-figures">
        <div>
          <span>Budgeted</span>
          <strong>${money(totals.limit, state.currency)}</strong>
        </div>
        <div>
          <span>Spent</span>
          <strong>${money(totals.spent, state.currency)}</strong>
        </div>
        <div>
          <span>Remaining</span>
          <strong class="${remaining < 0 ? 'is-negative' : 'is-positive'}">${money(remaining, state.currency)}</strong>
        </div>
      </div>
      <div class="overview-progress">
        <div class="overview-bar" role="img" aria-label="${percent(overall)} of the monthly budget used">
          <span style="width: ${barWidth}%"></span>
        </div>
        <p><strong>${percent(overall)}</strong> of the monthly plan used${overall > 100 ? ' — over budget' : ''}</p>
      </div>
    </section>

    <section class="budget-grid" aria-label="Category budgets">
      ${cards}
    </section>

    <p class="page-note">A limit of zero means the category is not budgeted. Every limit is stored in this browser and applies to every month.</p>`;

  root.querySelectorAll('[data-budget]').forEach((input) => {
    input.addEventListener('change', () => {
      const value = Number(input.value);
      if (!Number.isFinite(value) || value < 0) {
        ctx.rerender();
        return;
      }
      if (!setBudget(input.dataset.budget, value)) {
        ctx.rerender();
      }
    });
  });
}

function barWidthFor(item) {
  if (item.limit <= 0) return 0;
  return Math.min(100, item.percent);
}
