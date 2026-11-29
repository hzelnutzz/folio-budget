// Settings: currency symbol, a JSON export of everything, a summary of what is
// stored, and the route back to the sample household.

import { todayISO } from '../format.js';
import { CURRENCIES, monthsAvailable, resetData, setCurrency } from '../store.js';

export function renderSettings(root, state) {
  const months = monthsAvailable().length;
  const limitedCategories = Object.values(state.budgets).filter((limit) => Number(limit) > 0).length;

  const currencyOptions = CURRENCIES.map(
    (currency) =>
      `<option value="${currency.symbol}" ${currency.symbol === state.currency ? 'selected' : ''}>${currency.label}</option>`,
  ).join('');

  root.innerHTML = `<header class="page-head">
      <div>
        <p class="eyebrow">Settings · Stored on this device</p>
        <h1>Make it yours</h1>
        <p class="lede">Choose a currency, keep a copy of your data, or start again from the sample household. Nothing is sent anywhere.</p>
      </div>
    </header>

    <div class="settings-grid">
      <section class="panel">
        <div class="panel-head">
          <div>
            <h2>Currency</h2>
            <p>The symbol shown beside every amount.</p>
          </div>
        </div>
        <label class="field">
          <span>Currency symbol</span>
          <select id="currency-select">${currencyOptions}</select>
        </label>
        <p class="hint">Amounts are stored as plain numbers, so switching the symbol relabels your budget without converting the values.</p>
      </section>

      <section class="panel">
        <div class="panel-head">
          <div>
            <h2>Export</h2>
            <p>One file with the whole picture.</p>
          </div>
        </div>
        <p class="panel-copy">Transactions, limits, goals and your currency choice in a single JSON file. Keep it as a backup or move it to another browser.</p>
        <a class="btn" id="export-link" href="#" download="tidewater-budget.json">Download JSON</a>
        <p class="hint">The file is assembled in this page and downloads directly — no upload, no account.</p>
      </section>

      <section class="panel">
        <div class="panel-head">
          <div>
            <h2>At a glance</h2>
            <p>What is currently stored.</p>
          </div>
        </div>
        <dl class="data-grid">
          <div><dt>Transactions</dt><dd>${state.transactions.length}</dd></div>
          <div><dt>Months tracked</dt><dd>${months}</dd></div>
          <div><dt>Budget limits</dt><dd>${limitedCategories}</dd></div>
          <div><dt>Savings goals</dt><dd>${state.goals.length}</dd></div>
        </dl>
        <p class="hint">Everything is saved automatically in this browser's localStorage. Clearing site data removes it.</p>
      </section>

      <section class="panel panel-reset">
        <div class="panel-head">
          <div>
            <h2>Reset sample data</h2>
            <p>Put the demo back to its first day.</p>
          </div>
        </div>
        <p class="panel-copy">This replaces all transactions, budgets, goals and the currency choice with the original sample household. There is no undo, so export first if you want a copy.</p>
        <button class="btn btn-danger" id="reset-data" type="button">Reset to sample data</button>
      </section>
    </div>

    <p class="page-note">Tidewater is a static, local-first budget: vanilla JavaScript, no build step, no network calls, no tracking.</p>`;

  root.querySelector('#currency-select').addEventListener('change', (event) => {
    setCurrency(event.target.value);
  });

  const payload = {
    app: 'Tidewater household budget',
    exportedAt: new Date().toISOString(),
    version: state.version,
    currency: state.currency,
    transactions: state.transactions,
    budgets: state.budgets,
    goals: state.goals,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const downloadUrl = URL.createObjectURL(blob);
  const exportLink = root.querySelector('#export-link');
  exportLink.href = downloadUrl;
  exportLink.download = `tidewater-budget-${todayISO()}.json`;

  root.querySelector('#reset-data').addEventListener('click', () => {
    const confirmed = window.confirm(
      'Replace every transaction, budget and goal with the sample data? This cannot be undone.',
    );
    if (confirmed) resetData();
  });
}
