// Transactions: the full ledger for one month, plus the form for adding and
// the controls for filtering. Module-level state remembers the current filter
// between re-renders.

import {
  currentMonthKey,
  dateLabel,
  escapeHtml,
  money,
  monthKey,
  monthLabel,
  todayISO,
} from '../format.js';
import {
  CATEGORIES,
  addTransaction,
  deleteTransaction,
  getCategory,
  monthsAvailable,
  transactionsForMonth,
} from '../store.js';

let selectedMonth = null;
let selectedCategory = 'all';

const TRASH_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16" /><path d="M9 7V4.5h6V7" /><path d="m6.5 7 .8 12.5h9.4L17.5 7" /><path d="M10 11v5" /><path d="M14 11v5" /></svg>`;

function rowMarkup(transaction, symbol) {
  const category = getCategory(transaction.category);
  const isIncome = Boolean(category.income);
  return `<tr>
      <td data-label="Date"><time class="tx-date" datetime="${transaction.date}">${dateLabel(transaction.date)}</time></td>
      <td data-label="Description"><span class="tx-desc">${escapeHtml(transaction.description)}</span></td>
      <td data-label="Category"><span class="cat-badge"><span class="cat-dot" style="--cat: ${category.color}" aria-hidden="true"></span>${escapeHtml(category.name)}</span></td>
      <td data-label="Amount" class="num ${isIncome ? 'amount-in' : ''}">${isIncome ? '+' : '−'}${money(transaction.amount, symbol)}</td>
      <td class="row-actions"><button class="icon-btn" type="button" data-delete="${escapeHtml(transaction.id)}" aria-label="Delete ${escapeHtml(transaction.description)}">${TRASH_ICON}</button></td>
    </tr>`;
}

export function renderTransactions(root, state, ctx) {
  const months = monthsAvailable();
  if (!selectedMonth || !months.includes(selectedMonth)) {
    selectedMonth = currentMonthKey();
  }

  const allForMonth = transactionsForMonth(selectedMonth);
  const visible =
    selectedCategory === 'all'
      ? allForMonth
      : allForMonth.filter((transaction) => transaction.category === selectedCategory);

  let income = 0;
  let expenses = 0;
  for (const transaction of visible) {
    if (getCategory(transaction.category).income) income += transaction.amount;
    else expenses += transaction.amount;
  }
  const net = income - expenses;

  const monthOptions = months
    .map(
      (month) =>
        `<option value="${month}" ${month === selectedMonth ? 'selected' : ''}>${monthLabel(month)}</option>`,
    )
    .join('');

  const categoryOptions = CATEGORIES.map(
    (category) =>
      `<option value="${category.id}" ${category.id === 'groceries' ? 'selected' : ''}>${escapeHtml(category.name)}</option>`,
  ).join('');

  const filterOptions = CATEGORIES.map(
    (category) =>
      `<option value="${category.id}" ${category.id === selectedCategory ? 'selected' : ''}>${escapeHtml(category.name)}</option>`,
  ).join('');

  const tableMarkup = visible.length
    ? `<div class="table-wrap">
        <table class="tx-table">
          <caption class="sr-only">Transactions for ${monthLabel(selectedMonth)}</caption>
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">Description</th>
              <th scope="col">Category</th>
              <th scope="col" class="num">Amount</th>
              <th scope="col" class="row-actions"><span class="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            ${visible.map((transaction) => rowMarkup(transaction, state.currency)).join('')}
          </tbody>
        </table>
      </div>`
    : `<div class="empty-state">
        <p class="empty-title">No transactions found</p>
        <p>${
          selectedCategory === 'all'
            ? `Nothing has been logged for ${monthLabel(selectedMonth)} yet.`
            : `There are no ${escapeHtml(getCategory(selectedCategory).name.toLowerCase())} entries in ${monthLabel(selectedMonth)}.`
        }</p>
        ${
          selectedCategory === 'all'
            ? ''
            : `<button class="btn btn-ghost" type="button" id="clear-filters">Show all categories</button>`
        }
      </div>`;

  root.innerHTML = `<header class="page-head">
      <div>
        <p class="eyebrow">Transactions · ${monthLabel(selectedMonth)}</p>
        <h1>Every expense, accounted for</h1>
        <p class="lede">Log spending as it happens, then filter by month or category. Removing an entry takes it out of every total.</p>
      </div>
    </header>

    <section class="panel add-panel">
      <div class="panel-head">
        <div>
          <h2>Add a transaction</h2>
          <p>Use a minus-free amount — the category decides whether it counts as income or spending.</p>
        </div>
      </div>
      <form class="tx-form" id="tx-form" novalidate>
        <label class="field field-date">
          <span>Date</span>
          <input type="date" name="date" value="${todayISO()}" required />
        </label>
        <label class="field field-desc">
          <span>Description</span>
          <input type="text" name="description" maxlength="100" placeholder="What was it for?" autocomplete="off" required />
        </label>
        <label class="field field-amount">
          <span>Amount</span>
          <span class="money-input">
            <span class="money-symbol" aria-hidden="true">${escapeHtml(state.currency)}</span>
            <input type="number" name="amount" min="0.01" step="0.01" inputmode="decimal" placeholder="0.00" required />
          </span>
        </label>
        <label class="field field-category">
          <span>Category</span>
          <select name="category">${categoryOptions}</select>
        </label>
        <button class="btn tx-submit" type="submit">Add transaction</button>
        <p class="form-error" id="tx-error" role="alert" hidden></p>
      </form>
    </section>

    <section class="panel ledger-panel">
      <div class="panel-head panel-head-row">
        <div>
          <h2>Transactions</h2>
          <p>${visible.length} ${visible.length === 1 ? 'entry' : 'entries'} · ${monthLabel(selectedMonth)}</p>
        </div>
        <div class="filters">
          <label class="field field-compact">
            <span>Month</span>
            <select id="month-filter">${monthOptions}</select>
          </label>
          <label class="field field-compact">
            <span>Category</span>
            <select id="category-filter">
              <option value="all" ${selectedCategory === 'all' ? 'selected' : ''}>All categories</option>
              ${filterOptions}
            </select>
          </label>
        </div>
      </div>

      <div class="mini-summary" aria-label="Totals for this view">
        <p><span>In</span><strong class="amount-in">+${money(income, state.currency)}</strong></p>
        <p><span>Out</span><strong>−${money(expenses, state.currency)}</strong></p>
        <p><span>Net</span><strong class="${net < 0 ? 'amount-out' : 'amount-in'}">${net < 0 ? '−' : '+'}${money(Math.abs(net), state.currency)}</strong></p>
      </div>

      ${tableMarkup}
    </section>`;

  const form = root.querySelector('#tx-form');
  const error = root.querySelector('#tx-error');

  const showError = (message) => {
    error.textContent = message;
    error.hidden = false;
  };

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    error.hidden = true;

    const data = new FormData(form);
    const date = String(data.get('date') || '');
    const description = String(data.get('description') || '').trim();
    const amount = Number(data.get('amount'));
    const category = String(data.get('category') || '');

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      showError('Choose a valid date.');
      return;
    }
    if (!description) {
      showError('Add a short description so the entry makes sense later.');
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      showError('Enter an amount greater than zero.');
      return;
    }
    if (!CATEGORIES.some((item) => item.id === category)) {
      showError('Choose a category.');
      return;
    }

    selectedMonth = monthKey(date);
    selectedCategory = 'all';
    const created = addTransaction({ date, description, amount, category });
    if (!created) {
      showError('That transaction could not be saved. Check the details and try again.');
    }
  });

  root.querySelector('#month-filter').addEventListener('change', (event) => {
    selectedMonth = event.target.value;
    ctx.rerender();
  });

  root.querySelector('#category-filter').addEventListener('change', (event) => {
    selectedCategory = event.target.value;
    ctx.rerender();
  });

  const clearButton = root.querySelector('#clear-filters');
  if (clearButton) {
    clearButton.addEventListener('click', () => {
      selectedCategory = 'all';
      ctx.rerender();
    });
  }

  root.querySelectorAll('[data-delete]').forEach((button) => {
    button.addEventListener('click', () => {
      const transaction = state.transactions.find((item) => item.id === button.dataset.delete);
      if (!transaction) return;
      if (!window.confirm(`Delete “${transaction.description}”?`)) return;
      deleteTransaction(transaction.id);
    });
  });
}
