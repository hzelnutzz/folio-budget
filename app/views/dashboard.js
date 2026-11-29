// Dashboard: the current month at a glance — four summary cards, an SVG
// category breakdown, and the latest entries.

import { categoryBarChart } from '../charts.js';
import {
  currentMonthKey,
  dateLabel,
  escapeHtml,
  longDateLabel,
  money,
  monthLabel,
  monthShort,
  percent,
  shiftMonthKey,
  todayISO,
} from '../format.js';
import { getCategory, spendingByCategory, totalsForMonth, transactionsForMonth } from '../store.js';

const ICONS = {
  income: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v12" /><path d="m7.5 11.5 4.5 4.5 4.5-4.5" /><path d="M4 20h16" /></svg>`,
  expenses: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20V8" /><path d="m7.5 12.5 4.5-4.5 4.5 4.5" /><path d="M4 4h16" /></svg>`,
  balance: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="6" width="18" height="13" rx="2.5" /><path d="M3 10.5h18" /><path d="M16.5 15.5h1.5" /></svg>`,
  savings: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="3.2" /></svg>`,
};

function trendFoot(current, previous, previousLabel, goodWhenUp, unit = 'percent') {
  if (!previous) {
    return `<span class="delta delta-neutral">First month</span>`;
  }

  const change =
    unit === 'points' ? current - previous : ((current - previous) / Math.abs(previous)) * 100;

  if (Math.abs(change) < 0.05) {
    return `<span class="delta delta-neutral">Flat</span> <span class="delta-label">vs ${previousLabel}</span>`;
  }

  const up = change > 0;
  const tone = up === goodWhenUp ? 'good' : 'warn';
  const amount =
    unit === 'points' ? `${Math.abs(change).toFixed(1)} pts` : `${Math.abs(change).toFixed(1)}%`;

  return `<span class="delta delta-${tone}"><span aria-hidden="true">${up ? '↑' : '↓'}</span>${amount}</span> <span class="delta-label">vs ${previousLabel}</span>`;
}

function statCard({ label, value, foot, icon, tone }) {
  return `<article class="stat-card">
      <div class="stat-top">
        <span class="stat-label">${label}</span>
        <span class="stat-icon stat-icon-${tone}">${icon}</span>
      </div>
      <p class="stat-value">${value}</p>
      <p class="stat-foot">${foot}</p>
    </article>`;
}

export function renderDashboard(root, state) {
  const month = currentMonthKey();
  const previousMonth = shiftMonthKey(month, -1);
  const totals = totalsForMonth(month);
  const previous = totalsForMonth(previousMonth);
  const spending = spendingByCategory(month);
  const recent = transactionsForMonth(month).slice(0, 5);
  const compareLabel = monthShort(previousMonth);

  const chartItems = spending.map((entry) => ({
    label: entry.category.name,
    value: entry.spent,
    color: entry.category.color,
  }));

  const topCategory = spending[0];
  const topShare =
    topCategory && totals.expenses > 0 ? (topCategory.spent / totals.expenses) * 100 : 0;

  const recentMarkup = recent.length
    ? `<ul class="recent-list">
        ${recent
          .map((transaction) => {
            const category = getCategory(transaction.category);
            const isIncome = Boolean(category.income);
            return `<li class="recent-item">
                <span class="cat-dot" style="--cat: ${category.color}" aria-hidden="true"></span>
                <div class="recent-info">
                  <p class="recent-desc">${escapeHtml(transaction.description)}</p>
                  <p class="recent-meta">${escapeHtml(category.name)} · ${dateLabel(transaction.date)}</p>
                </div>
                <span class="recent-amount ${isIncome ? 'amount-in' : ''}">${isIncome ? '+' : '−'}${money(transaction.amount, state.currency)}</span>
              </li>`;
          })
          .join('')}
      </ul>`
    : `<div class="empty-state">
        <p class="empty-title">Nothing logged yet</p>
        <p>Add your first transaction and this month will take shape.</p>
        <a class="btn btn-ghost" href="#!/transactions">Add a transaction</a>
      </div>`;

  root.innerHTML = `<header class="page-head">
      <div>
        <p class="eyebrow">Dashboard · ${monthLabel(month)}</p>
        <h1>Your month at a glance</h1>
        <p class="lede">As of ${longDateLabel(todayISO())}. Every figure here updates the moment you add or remove a transaction.</p>
      </div>
      <div class="page-actions">
        <a class="btn" href="#!/transactions">Add a transaction</a>
      </div>
    </header>

    <section class="stat-grid" aria-label="Current month summary">
      ${statCard({
        label: 'Income',
        value: money(totals.income, state.currency, { cents: false }),
        foot: trendFoot(totals.income, previous.income, compareLabel, true),
        icon: ICONS.income,
        tone: 'income',
      })}
      ${statCard({
        label: 'Expenses',
        value: money(totals.expenses, state.currency, { cents: false }),
        foot: trendFoot(totals.expenses, previous.expenses, compareLabel, false),
        icon: ICONS.expenses,
        tone: 'expenses',
      })}
      ${statCard({
        label: 'Balance',
        value: money(totals.balance, state.currency, { cents: false }),
        foot: trendFoot(totals.balance, previous.balance, compareLabel, true),
        icon: ICONS.balance,
        tone: 'balance',
      })}
      ${statCard({
        label: 'Savings rate',
        value: percent(totals.savingsRate),
        foot: trendFoot(totals.savingsRate, previous.savingsRate, compareLabel, true, 'points'),
        icon: ICONS.savings,
        tone: 'savings',
      })}
    </section>

    <div class="dash-grid">
      <section class="panel chart-panel">
        <div class="panel-head">
          <div>
            <h2>Where the money went</h2>
            <p>${totals.expenseCount} payments across ${spending.length} ${spending.length === 1 ? 'category' : 'categories'}</p>
          </div>
          <p class="panel-figure">${money(totals.expenses, state.currency, { cents: false })}<span>total spent</span></p>
        </div>
        ${categoryBarChart(chartItems, state.currency)}
        ${
          topCategory
            ? `<p class="chart-foot">${escapeHtml(topCategory.category.name)} makes up ${percent(topShare)} of this month's spending.</p>`
            : ''
        }
      </section>

      <section class="panel recent-panel">
        <div class="panel-head panel-head-row">
          <div>
            <h2>Recent activity</h2>
            <p>The latest entries this month</p>
          </div>
          <a class="text-link" href="#!/transactions">View all</a>
        </div>
        ${recentMarkup}
      </section>
    </div>`;
}
