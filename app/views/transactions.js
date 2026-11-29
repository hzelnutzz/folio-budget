// Transactions: add and remove entries, filter by month and category, and read
// the full ledger for the selected period.

import {
  escapeHtml,
  formatCurrency,
  formatDate,
  monthLabel,
  pluralize,
  todayISO,
} from '../format.js';
import {
  CATEGORIES,
  EXPENSE_CATEGORIES,
  addTransaction,
  deleteTransaction,
  getCategory,
  setCategoryFilter,
  setMonth,
  summarize,
} from '../store.js';

const DELETE_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="m6 6 12 12" />
  <path d="M18 6 6 18" />
</svg>`;

function categoryOptions(selected) {
  const expenses = EXPENSE_CATEGORIES.map(
    (category) =>
      `<option value="${category.id}" ${category.id === selected ? 'selected' : ''}>${escapeHtml(category.name)}</option>`,
  ).join('');
  return `<optgroup label="Spending">${expenses}</optgroup>
    <optgroup label="Income">
      <option value="salary" ${selected === 'salary' ? 'selected' : ''}>Salary</option>
    </optgroup>`;
}

export function renderTransactions(root, state, ctx) {
  const month = state.ui.month;
  const filter = state.ui.category;
  const { symbol, decimals } = state.settings;
  const money = (value) => formatCurrency(value, symbol, { decimals });

  const summary = summarize(state, month);
  const forMonth = [...summary.transactions].sort(
    (left, right) => right.date.localeCompare(left.date) || right.id.localeCompare(left.id),
  );
  const rows = filter === 'all' ? forMonth : forMonth.filter((transaction) => transaction.category === filter);

  const totals = rows.reduce(
    (result, transaction) => {
      const category = getCategory(transaction.category);
      if (category.kind === 'income') result.income += transaction.amount;
      else result.expenses += transaction.amount;
      return result;
    },
    { income: 0, expenses: 0 },
  );
  const net = totals.income - totals.expenses;

  const filterOptions = CATEGORIES.map(
    (category) =>
      `<option value="${category.id}" ${category.id === filter ? 'selected' : ''}>${escapeHtml(category.name)}</option>`,
  ).join('');

  const tableMarkup = rows.length
    ? `<div class="table-scroll">
        <table class="ledger-table">
          <caption class="visually-hidden">Transactions for ${escapeHtml(monthLabel(month))}</caption>
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">Description</th>
              <th scope="col">Category</th>
              <th scope="col" class="num">Amount</th>
              <th scope="col" class="cell-action"><span class="visually-hidden">Remove</span></th>
            </tr>
          </thead>
          <tbody>
            ${rows
              .map((transaction) => {
                const category = getCategory(transaction.category);
                const income = category.kind === 'income';
                return `<tr>
                    <td data-label="Date" class="cell-date"><time datetime="${transaction.date}">${escapeHtml(formatDate(transaction.date, { year: true }))}</time></td>
                    <td data-label="Description" class="cell-desc">${escapeHtml(transaction.description)}</td>
                    <td data-label="Category"><span class="chip"><span class="dot" style="background:${category.color}"></span>${escapeHtml(category.name)}</span></td>
                    <td data-label="Amount" class="num ${income ? 'is-income' : ''}">${income ? '+' : '−'}${money(transaction.amount)}</td>
                    <td class="cell-action">
                      <button class="icon-btn" type="button" data-delete="${escapeHtml(transaction.id)}" aria-label="Delete ${escapeHtml(transaction.description)}" title="Delete entry">${DELETE_ICON}</button>
                    </td>
                  </tr>`;
              })
              .join('')}
          </tbody>
        </table>
      </div>`
    : `<div class="empty-state">
        <p class="empty-title">No entries in this view</p>
        <p>${filter === 'all' ? `Nothing has been logged for ${escapeHtml(monthLabel(month))} yet. Add one above.` : `No ${escapeHtml(getCategory(filter).name.toLowerCase())} entries for ${escapeHtml(monthLabel(month))}.`}</p>
        ${filter === 'all' ? '' : '<button class="btn btn--ghost btn--sm" type="button" id="clear-filter">Show every category</button>'}
      </div>`;

  root.innerHTML = `<header class="page-head">
      <div>
        <p class="eyebrow">Ledger · ${escapeHtml(monthLabel(month))}</p>
        <h1>Every line, accounted for</h1>
        <p class="lede">Record spending and deposits as they happen, then narrow the ledger by month or category. Every total in Folio follows these entries.</p>
      </div>
    </header>

    <div class="ledger-layout">
      <section class="card form-card">
        <div class="card-head">
          <div>
            <p class="eyebrow">New entry</p>
            <h2>Add a transaction</h2>
          </div>
        </div>
        <form id="tx-form" class="stack" novalidate>
          <div class="field">
            <label for="tx-date">Date</label>
            <input id="tx-date" name="date" type="date" value="${todayISO()}" required />
          </div>
          <div class="field">
            <label for="tx-description">Description</label>
            <input id="tx-description" name="description" type="text" maxlength="90" placeholder="e.g. Saturday market run" autocomplete="off" required />
          </div>
          <div class="field">
            <label for="tx-amount">Amount</label>
            <div class="money-input">
              <span aria-hidden="true">${escapeHtml(symbol)}</span>
              <input id="tx-amount" name="amount" type="number" min="0.01" step="0.01" inputmode="decimal" placeholder="0.00" required />
            </div>
          </div>
          <div class="field">
            <label for="tx-category">Category</label>
            <select id="tx-category" name="category">${categoryOptions('groceries')}</select>
          </div>
          <p class="form-error" id="tx-error" role="alert" hidden></p>
          <button class="btn btn--accent btn--block" type="submit">Add transaction</button>
          <p class="form-hint">Salary counts as income; everything else is spending. Saved locally the moment you add it.</p>
        </form>
      </section>

      <section class="card ledger-card">
        <div class="card-head card-head--wrap">
          <div>
            <p class="eyebrow">Transactions</p>
            <h2>${pluralize(rows.length, 'entry', 'entries')}${filter === 'all' ? '' : ` · ${escapeHtml(getCategory(filter).name)}`}</h2>
          </div>
          <div class="filter-row">
            <label class="field field--compact" for="tx-month">
              <span>Month</span>
              <input type="month" id="tx-month" value="${month}" />
            </label>
            <label class="field field--compact" for="tx-filter">
              <span>Category</span>
              <select id="tx-filter">
                <option value="all" ${filter === 'all' ? 'selected' : ''}>All categories</option>
                ${filterOptions}
              </select>
            </label>
          </div>
        </div>

        <div class="ledger-totals">
          <p><span>In</span><strong class="is-income">+${money(totals.income)}</strong></p>
          <p><span>Out</span><strong>−${money(totals.expenses)}</strong></p>
          <p><span>Net</span><strong class="${net < 0 ? 'is-negative' : ''}">${net < 0 ? '−' : '+'}${money(Math.abs(net))}</strong></p>
        </div>

        ${tableMarkup}

        <p class="card-foot">${forMonth.length} ${forMonth.length === 1 ? 'entry' : 'entries'} in ${escapeHtml(monthLabel(month))}${filter === 'all' ? '' : `, ${rows.length} matching this filter`}.</p>
      </section>
    </div>`;

  const form = root.querySelector('#tx-form');
  const error = root.querySelector('#tx-error');

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    error.hidden = true;

    const data = new FormData(form);
    const date = String(data.get('date') || '');
    const description = String(data.get('description') || '');
    const amount = Number(data.get('amount'));
    const category = String(data.get('category') || '');

    try {
      addTransaction({ date, description, amount, category });
      ctx.flash('Transaction added to the ledger.');
    } catch (errorValue) {
      error.textContent = errorValue.message;
      error.hidden = false;
    }
  });

  root.querySelector('#tx-month')?.addEventListener('change', (event) => {
    if (event.target.value) setMonth(event.target.value);
  });

  root.querySelector('#tx-filter')?.addEventListener('change', (event) => {
    setCategoryFilter(event.target.value);
  });

  root.querySelector('#clear-filter')?.addEventListener('click', () => {
    setCategoryFilter('all');
  });

  root.querySelectorAll('[data-delete]').forEach((button) => {
    button.addEventListener('click', () => {
      const transaction = state.transactions.find((item) => item.id === button.dataset.delete);
      if (!transaction) return;
      if (!window.confirm(`Delete “${transaction.description}”?`)) return;
      deleteTransaction(transaction.id);
      ctx.flash('Transaction deleted.');
    });
  });
}
