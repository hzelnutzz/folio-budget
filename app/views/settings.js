// Settings: the currency symbol, a portable JSON export, a reset back to the
// sample household, and a summary of what this browser is holding.

import { escapeHtml, formatCurrency, todayISO } from '../format.js';
import { CURRENCIES, resetData, setCurrency, toExport } from '../store.js';

export function renderSettings(root, state, ctx) {
  const { symbol, decimals } = state.settings;
  const monthsTracked = new Set(state.transactions.map((transaction) => transaction.date.slice(0, 7))).size;
  const limitsSet = Object.values(state.budgets).filter((limit) => Number(limit) > 0).length;

  const currencyOptions = CURRENCIES.map(
    (currency) =>
      `<option value="${currency.code}" ${currency.code === state.settings.code ? 'selected' : ''}>${escapeHtml(
        `${currency.name} (${currency.symbol})`,
      )}</option>`,
  ).join('');

  const payload = JSON.stringify(toExport(state), null, 2);
  const href = `data:application/json;charset=utf-8,${encodeURIComponent(payload)}`;
  const filename = `folio-ledger-${todayISO()}.json`;
  const sizeKb = (new Blob([payload]).size / 1024).toFixed(1);

  root.innerHTML = `<header class="page-head">
      <div>
        <p class="eyebrow">Settings · Stored on this device</p>
        <h1>The fine print</h1>
        <p class="lede">Choose the symbol you think in, take a copy of the ledger, or restore the sample household. Nothing here leaves your browser.</p>
      </div>
    </header>

    <div class="settings-grid">
      <section class="card">
        <div class="card-head">
          <div>
            <p class="eyebrow">Display</p>
            <h2>Currency</h2>
          </div>
        </div>
        <p class="card-copy">The symbol shown beside every amount. Values are stored as plain numbers, so switching relabels the ledger without converting it.</p>
        <label class="field" for="currency-select">
          <span>Currency</span>
          <select id="currency-select">${currencyOptions}</select>
        </label>
        <div class="currency-preview">
          <span>Example</span>
          <strong>${formatCurrency(4280.5, symbol, { decimals })}</strong>
        </div>
      </section>

      <section class="card">
        <div class="card-head">
          <div>
            <p class="eyebrow">Portability</p>
            <h2>Take it with you</h2>
          </div>
        </div>
        <p class="card-copy">Transactions, limits, goals, and your currency choice in one JSON file. Keep it as a backup or move the ledger to another browser.</p>
        <a class="btn btn--primary" id="export-link" href="${escapeHtml(href)}" download="${escapeHtml(filename)}">Download JSON</a>
        <p class="export-meta">${state.transactions.length} transactions · ${limitsSet} limits · ${state.goals.length} goals · ${sizeKb} KB</p>
      </section>

      <section class="card card--warn">
        <div class="card-head">
          <div>
            <p class="eyebrow">Start over</p>
            <h2>Reset the sample household</h2>
          </div>
        </div>
        <p class="card-copy">Replaces every transaction, budget limit, and goal with the original sample data. Your currency choice is kept. There is no undo, so export first if you want a copy.</p>
        <button class="btn btn--danger" id="reset-data" type="button">Reset sample data</button>
      </section>

      <section class="card">
        <div class="card-head">
          <div>
            <p class="eyebrow">This browser</p>
            <h2>What's stored</h2>
          </div>
        </div>
        <dl class="fact-list">
          <div><dt>Transactions</dt><dd>${state.transactions.length}</dd></div>
          <div><dt>Months tracked</dt><dd>${monthsTracked}</dd></div>
          <div><dt>Limits set</dt><dd>${limitsSet}</dd></div>
          <div><dt>Savings goals</dt><dd>${state.goals.length}</dd></div>
          <div><dt>Local data</dt><dd>${sizeKb} KB</dd></div>
          <div><dt>Sync</dt><dd>None</dd></div>
        </dl>
        <p class="card-hint">Everything is saved in this browser's localStorage. Clearing site data erases it.</p>
      </section>
    </div>

    <p class="card-foot card-foot--outside">Folio is a static, local-first ledger: vanilla JavaScript, no build step, no network calls, no tracking.</p>`;

  root.querySelector('#currency-select')?.addEventListener('change', (event) => {
    const code = event.target.value;
    const currency = CURRENCIES.find((item) => item.code === code);
    if (!currency) return;
    setCurrency(code);
    ctx.flash(`Currency set to ${currency.name} (${currency.symbol}).`);
  });

  root.querySelector('#reset-data')?.addEventListener('click', () => {
    const confirmed = window.confirm(
      'Replace every transaction, budget limit, and goal with the sample household? This cannot be undone.',
    );
    if (!confirmed) return;
    resetData();
    ctx.flash('Sample household restored.');
  });
}
