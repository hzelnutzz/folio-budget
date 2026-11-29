// Goals: named savings targets with rings, progress bars, a create form, and a
// contribution control on every unfinished goal.

import { goalRing } from '../charts.js';
import {
  escapeHtml,
  formatCurrency,
  formatPercent,
  monthLabel,
  pluralize,
  round2,
} from '../format.js';
import { addGoal, contributeToGoal, goalTotals } from '../store.js';

function ringPercent(goal) {
  return Math.min(100, (goal.saved / goal.target) * 100);
}

export function renderGoals(root, state, ctx) {
  const { symbol, decimals } = state.settings;
  const money = (value) => formatCurrency(value, symbol, { decimals });
  const totals = goalTotals(state.goals);
  const overall = totals.target > 0 ? Math.min(100, (totals.saved / totals.target) * 100) : 0;

  const cards = state.goals
    .map((goal) => {
      const percent = ringPercent(goal);
      const remaining = round2(Math.max(0, goal.target - goal.saved));
      const complete = remaining <= 0;

      return `<article class="goal-card ${complete ? 'is-complete' : ''}">
          <div class="goal-top">
            ${goalRing(percent, goal.accent)}
            <div class="goal-heading">
              <h2>${escapeHtml(goal.name)}</h2>
              ${goal.note ? `<p class="goal-note">${escapeHtml(goal.note)}</p>` : ''}
            </div>
          </div>

          <p class="goal-figures"><strong>${money(goal.saved)}</strong><span>of ${money(goal.target)}</span></p>

          <div class="meter meter--lg" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(percent)}" aria-label="${escapeHtml(goal.name)} progress">
            <span class="meter-fill" style="width:${percent}%;background:${goal.accent}"></span>
          </div>

          <p class="goal-note-line">${complete ? 'Fully funded — nicely done.' : `${formatPercent(percent)} funded · ${money(remaining)} to go`}</p>

          ${
            complete
              ? '<p class="goal-complete">Target reached</p>'
              : `<form class="goal-form" data-goal-form="${escapeHtml(goal.id)}" novalidate>
                  <div class="money-input money-input--sm">
                    <span aria-hidden="true">${escapeHtml(symbol)}</span>
                    <input type="number" name="amount" min="1" step="1" inputmode="decimal" placeholder="50" aria-label="Contribution to ${escapeHtml(goal.name)}" required />
                  </div>
                  <button class="btn btn--primary btn--sm" type="submit">Contribute</button>
                </form>`
          }
        </article>`;
    })
    .join('');

  root.innerHTML = `<header class="page-head">
      <div>
        <p class="eyebrow">Goals · ${escapeHtml(monthLabel(state.ui.month))}</p>
        <h1>What you're saving for</h1>
        <p class="lede">A target makes the setting aside feel real. Contribute whenever there is slack in the month; the bars keep the promise visible.</p>
      </div>
    </header>

    <section class="goal-summary" aria-label="Savings goal totals">
      <div class="goal-summary-item">
        <span>Put aside</span>
        <strong>${money(totals.saved)}</strong>
        <small>across ${pluralize(state.goals.length, 'goal')}</small>
      </div>
      <div class="goal-summary-item">
        <span>Total target</span>
        <strong>${money(totals.target)}</strong>
        <small>the whole wish list</small>
      </div>
      <div class="goal-summary-item">
        <span>Overall</span>
        <strong>${formatPercent(overall)}</strong>
        <small>of every target combined</small>
      </div>
    </section>

    <div class="goals-layout">
      <section class="goal-grid" aria-label="Savings goals">
        ${
          cards ||
          `<div class="empty-state">
            <p class="empty-title">No goals yet</p>
            <p>Give the next stretch of savings a name.</p>
          </div>`
        }
      </section>

      <aside class="card goal-new">
        <div class="card-head">
          <div>
            <p class="eyebrow">New goal</p>
            <h2>Name the next thing</h2>
          </div>
        </div>
        <form id="goal-form" class="stack" novalidate>
          <div class="field">
            <label for="goal-name">Goal name</label>
            <input id="goal-name" name="name" type="text" maxlength="60" placeholder="e.g. New winter boots" autocomplete="off" required />
          </div>
          <div class="field">
            <label for="goal-target">Target amount</label>
            <div class="money-input">
              <span aria-hidden="true">${escapeHtml(symbol)}</span>
              <input id="goal-target" name="target" type="number" min="1" step="1" inputmode="decimal" placeholder="0" required />
            </div>
          </div>
          <div class="field">
            <label for="goal-note">Note <span class="label-optional">optional</span></label>
            <input id="goal-note" name="note" type="text" maxlength="120" placeholder="Why this one matters" autocomplete="off" />
          </div>
          <p class="form-error" id="goal-error" role="alert" hidden></p>
          <button class="btn btn--primary btn--block" type="submit">Start a goal</button>
          <p class="form-hint">Goals are separate from the ledger, so funding one never changes monthly spending.</p>
        </form>
      </aside>
    </div>`;

  const form = root.querySelector('#goal-form');
  const error = root.querySelector('#goal-error');

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    error.hidden = true;

    const data = new FormData(form);
    try {
      addGoal({
        name: String(data.get('name') || ''),
        target: Number(data.get('target')),
        note: String(data.get('note') || ''),
      });
      ctx.flash('New goal started.');
    } catch (errorValue) {
      error.textContent = errorValue.message;
      error.hidden = false;
    }
  });

  root.querySelectorAll('[data-goal-form]').forEach((contributeForm) => {
    contributeForm.addEventListener('submit', (event) => {
      event.preventDefault();

      const goal = state.goals.find((item) => item.id === contributeForm.dataset.goalForm);
      const input = contributeForm.querySelector('input[name="amount"]');
      if (!goal || !input) return;

      const amount = Number(input.value);
      if (!Number.isFinite(amount) || amount <= 0) {
        input.focus();
        return;
      }

      const applied = Math.min(amount, Math.max(0, goal.target - goal.saved));
      if (!contributeToGoal(goal.id, amount)) return;
      ctx.flash(`${money(applied)} added to ${goal.name}.`);
    });
  });
}
