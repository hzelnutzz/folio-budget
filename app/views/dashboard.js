// Dashboard: the selected month at a glance — summary cards, an SVG category
// breakdown, a budget watchlist, recent activity, and goal progress.

import { categoryBarChart } from '../charts.js';
import {
  escapeHtml,
  formatCurrency,
  formatDate,
  formatPercent,
  monthLabel,
  pluralize,
  shiftMonth,
  todayISO,
} from '../format.js';
import { budgetRows, getCategory, setMonth, summarize } from '../store.js';

function deltaNote(current, previous, previousMonth, options = {}) {
  const { goodWhenUp = true, points = false } = options;
  const previousLabel = monthLabel(previousMonth, { short: true, year: false });

  if (!previous) {
    return `<span class="stat-meta">No prior month to compare</span>`;
  }

  const change = points ? current - previous : ((current - previous) / Math.abs(previous)) * 100;
  if (Math.abs(change) < 0.5) {
    return `<span class="stat-meta">Level with ${previousLabel}</span>`;
  }

  const good = (change > 0) === goodWhenUp;
  const suffix = points ? ' pts' : '%';
  return `<span class="stat-delta ${good ? 'is-good' : 'is-bad'}">${change > 0 ? '↑' : '↓'} ${Math.abs(change).toFixed(0)}${suffix}</span> <span class="stat-meta">vs ${previousLabel}</span>`;
}

export function renderDashboard(root, state, ctx) {
  const month = state.ui.month;
  const previousMonth = shiftMonth(month, -1);
  const summary = summarize(state, month);
  const previous = summarize(state, previousMonth);
  const currentMonth = todayISO().slice(0, 7);
  const isCurrent = month === currentMonth;
  const { symbol, decimals } = state.settings;
  const money = (value) => formatCurrency(value, symbol, { decimals });

  const incomeCount = summary.transactions.filter((transaction) => getCategory(transaction.category).kind === 'income').length;
  const topCategory = summary.byCategory[0];
  const topShare = topCategory && summary.expenses > 0 ? (topCategory.spent / summary.expenses) * 100 : 0;

  const recent = [...summary.transactions]
    .sort((left, right) => right.date.localeCompare(left.date) || right.id.localeCompare(left.id))
    .slice(0, 6);

  const watchRows = budgetRows(state, month)
    .filter((row) => row.limit > 0)
    .sort((left, right) => right.ratio - left.ratio)
    .slice(0, 4);

  const chartRows = summary.byCategory.map((category) => ({
    label: category.name,
    value: category.spent,
    color: category.color,
  }));

  const recentMarkup = recent.length
    ? `<ul class="activity-list">
        ${recent
          .map((transaction) => {
            const category = getCategory(transaction.category);
            const income = category.kind === 'income';
            return `<li class="activity-row">
                <span class="activity-date">${escapeHtml(formatDate(transaction.date))}</span>
                <div class="activity-body">
                  <p class="activity-desc">${escapeHtml(transaction.description)}</p>
                  <p class="activity-meta"><span class="dot" style="background:${category.color}"></span>${escapeHtml(category.name)}</p>
                </div>
                <span class="activity-amount ${income ? 'is-income' : ''}">${income ? '+' : '−'}${money(transaction.amount)}</span>
              </li>`;
          })
          .join('')}
      </ul>`
    : `<div class="empty-state">
        <p class="empty-title">Nothing recorded yet</p>
        <p>Add a transaction and this month will start to take shape.</p>
        <a class="btn btn--ghost" href="#!/transactions">Add a transaction</a>
      </div>`;

  const watchMarkup = watchRows.length
    ? `<ul class="watch-list">
        ${watchRows
          .map((row) => {
            const width = Math.min(100, row.ratio * 100);
            const over = row.spent > row.limit;
            return `<li class="watch-row ${over ? 'is-over' : ''}">
                <div class="watch-top">
                  <span class="watch-name">${escapeHtml(row.name)}</span>
                  <span class="watch-pct">${formatPercent(row.ratio * 100)}</span>
                </div>
                <div class="meter"><span class="meter-fill" style="width:${width}%"></span></div>
                <p class="watch-note">${over ? `Over by ${money(row.spent - row.limit)}` : `${money(row.remaining)} left of ${money(row.limit)}`}</p>
              </li>`;
          })
          .join('')}
      </ul>`
    : `<div class="empty-state">
        <p class="empty-title">No limits set</p>
        <p>Give a category a monthly limit to watch it here.</p>
        <a class="btn btn--ghost" href="#!/budgets">Set a budget</a>
      </div>`;

  const goalMarkup = state.goals.length
    ? `<ul class="watch-list">
        ${state.goals
          .slice(0, 3)
          .map((goal) => {
            const percent = Math.min(100, (goal.saved / goal.target) * 100);
            return `<li class="watch-row">
                <div class="watch-top">
                  <span class="watch-name">${escapeHtml(goal.name)}</span>
                  <span class="watch-pct">${formatPercent(percent)}</span>
                </div>
                <div class="meter"><span class="meter-fill" style="width:${percent}%;background:${goal.accent}"></span></div>
                <p class="watch-note">${money(goal.saved)} of ${money(goal.target)}</p>
              </li>`;
          })
          .join('')}
      </ul>`
    : `<div class="empty-state">
        <p class="empty-title">No goals yet</p>
        <p>Name the next thing you are saving for.</p>
        <a class="btn btn--ghost" href="#!/goals">Create a goal</a>
      </div>`;

  root.innerHTML = `<header class="page-head">
      <div>
        <p class="eyebrow">${escapeHtml(monthLabel(month))} · Household overview</p>
        <h1>${isCurrent ? 'The month, so far' : `${escapeHtml(monthLabel(month, { year: false }))} in review`}</h1>
        <p class="lede">${money(summary.income)} in, ${money(summary.expenses)} out — ${
          summary.balance >= 0
            ? `${money(summary.balance)} stayed with you.`
            : `${money(Math.abs(summary.balance))} came out of savings.`
        }</p>
      </div>
      <div class="head-actions">
        <label class="field field--compact" for="dash-month">
          <span>Period</span>
          <input type="month" id="dash-month" value="${month}" />
        </label>
        ${isCurrent ? '' : '<button class="btn btn--ghost btn--sm" type="button" id="dash-now">This month</button>'}
      </div>
    </header>

    <section class="stat-grid" aria-label="Summary for ${escapeHtml(monthLabel(month))}">
      <article class="stat">
        <p class="stat-label">Income</p>
        <p class="stat-value">${money(summary.income)}</p>
        <p class="stat-note">${pluralize(incomeCount, 'deposit')} this month</p>
        <p class="stat-note">${deltaNote(summary.income, previous.income, previousMonth, { goodWhenUp: true })}</p>
      </article>
      <article class="stat">
        <p class="stat-label">Expenses</p>
        <p class="stat-value">${money(summary.expenses)}</p>
        <p class="stat-note">${pluralize(summary.transactions.length - incomeCount, 'payment')} across ${pluralize(summary.byCategory.length, 'category', 'categories')}</p>
        <p class="stat-note">${deltaNote(summary.expenses, previous.expenses, previousMonth, { goodWhenUp: false })}</p>
      </article>
      <article class="stat stat--ink">
        <p class="stat-label">Balance</p>
        <p class="stat-value">${money(summary.balance)}</p>
        <p class="stat-note">Income minus expenses</p>
        <p class="stat-note">${deltaNote(summary.balance, previous.balance, previousMonth, { goodWhenUp: true })}</p>
      </article>
      <article class="stat stat--accent">
        <p class="stat-label">Savings rate</p>
        <p class="stat-value">${formatPercent(summary.savingsRate, 1)}</p>
        <p class="stat-note">${summary.savingsRate >= 20 ? 'Above the 20% mark' : 'Below the 20% mark'}</p>
        <p class="stat-note">${deltaNote(summary.savingsRate, previous.savingsRate, previousMonth, { goodWhenUp: true, points: true })}</p>
      </article>
    </section>

    <div class="dash-grid">
      <section class="card chart-card">
        <div class="card-head">
          <div>
            <p class="eyebrow">Breakdown</p>
            <h2>Where the money went</h2>
          </div>
          <p class="card-total">${money(summary.expenses)}<span>total spent</span></p>
        </div>
        <div class="chart-wrap">${categoryBarChart(chartRows, { symbol, decimals })}</div>
        ${
          topCategory
            ? `<p class="card-foot">${escapeHtml(topCategory.name)} accounts for ${formatPercent(topShare)} of the month's spending.</p>`
            : ''
        }
      </section>

      <section class="card">
        <div class="card-head">
          <div>
            <p class="eyebrow">Pacing</p>
            <h2>Budget watch</h2>
          </div>
          <a class="card-link" href="#!/budgets">All budgets</a>
        </div>
        ${watchMarkup}
      </section>
    </div>

    <div class="dash-grid">
      <section class="card">
        <div class="card-head">
          <div>
            <p class="eyebrow">Ledger</p>
            <h2>Recent activity</h2>
          </div>
          <a class="card-link" href="#!/transactions">All transactions</a>
        </div>
        ${recentMarkup}
      </section>

      <section class="card">
        <div class="card-head">
          <div>
            <p class="eyebrow">Set aside</p>
            <h2>Savings goals</h2>
          </div>
          <a class="card-link" href="#!/goals">All goals</a>
        </div>
        ${goalMarkup}
      </section>
    </div>`;

  root.querySelector('#dash-month')?.addEventListener('change', (event) => {
    if (event.target.value) setMonth(event.target.value);
  });

  root.querySelector('#dash-now')?.addEventListener('click', () => {
    setMonth(currentMonth);
    ctx.flash('Back to the current month.');
  });
}
