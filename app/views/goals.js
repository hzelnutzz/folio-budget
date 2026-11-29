// Goals: savings targets with progress bars, a create form and a contribution
// control on every card. Contributions live on the goal, not in the ledger.

import { currentMonthKey, escapeHtml, money, monthLabel, percent } from '../format.js';
import { addGoal, contributeToGoal, goalProgress } from '../store.js';

function goalCard(goal, progress, symbol) {
  const note = goal.note
    ? `<p class="goal-note">${escapeHtml(goal.note)}</p>`
    : '';

  const footer = progress.complete
    ? `<p class="goal-done">Fully funded — well done.</p>`
    : `<p>${money(progress.remaining, symbol)} to go</p>
        <form class="contribute-form" data-goal="${escapeHtml(goal.id)}" novalidate>
          <span class="money-input money-input-small">
            <span class="money-symbol" aria-hidden="true">${escapeHtml(symbol)}</span>
            <input type="number" name="amount" min="0.01" step="1" inputmode="decimal" placeholder="Amount" aria-label="Contribution to ${escapeHtml(goal.name)}" />
          </span>
          <button class="btn btn-small" type="submit">Contribute</button>
          <p class="form-error" hidden></p>
        </form>`;

  return `<article class="goal-card" style="--goal-color: ${goal.color}">
      <div class="goal-top">
        <div>
          <h3>${escapeHtml(goal.name)}</h3>
          ${note}
        </div>
        <span class="goal-badge ${progress.complete ? 'is-complete' : ''}">${progress.complete ? 'Funded' : percent(progress.percent)}</span>
      </div>

      <p class="goal-amount"><strong>${money(goal.saved, symbol, { cents: false })}</strong><span>of ${money(goal.target, symbol, { cents: false })}</span></p>

      <div class="bar goal-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(progress.percent)}" aria-label="${escapeHtml(goal.name)} progress">
        <span style="width: ${progress.percent}%; background: ${goal.color}"></span>
      </div>

      <div class="goal-foot">${footer}</div>
    </article>`;
}

export function renderGoals(root, state) {
  const month = currentMonthKey();
  const items = state.goals.map((goal) => ({ goal, progress: goalProgress(goal) }));
  const totalSaved = items.reduce((total, item) => total + item.goal.saved, 0);
  const totalTarget = items.reduce((total, item) => total + item.goal.target, 0);
  const overall = totalTarget > 0 ? Math.min(100, (totalSaved / totalTarget) * 100) : 0;

  const grid = items.length
    ? `<section class="goals-grid" aria-label="Savings goals">
        ${items.map((item) => goalCard(item.goal, item.progress, state.currency)).join('')}
      </section>`
    : `<div class="empty-state">
        <p class="empty-title">No goals yet</p>
        <p>Start with something that matters — a cushion, a trip, a piece of furniture.</p>
      </div>`;

  root.innerHTML = `<header class="page-head">
      <div>
        <p class="eyebrow">Goals · ${monthLabel(month)}</p>
        <h1>Money with a purpose</h1>
        <p class="lede">Set a target, contribute when you can, and watch the bar move. Contributions update the goal only — they are not added to the ledger.</p>
      </div>
    </header>

    <section class="goal-summary" aria-label="Savings goal totals">
      <div class="summary-tile">
        <span>Put aside</span>
        <strong>${money(totalSaved, state.currency, { cents: false })}</strong>
        <small>across ${items.length} ${items.length === 1 ? 'goal' : 'goals'}</small>
      </div>
      <div class="summary-tile">
        <span>Total target</span>
        <strong>${money(totalTarget, state.currency, { cents: false })}</strong>
        <small>the full wish list</small>
      </div>
      <div class="summary-tile">
        <span>Overall progress</span>
        <strong>${percent(overall)}</strong>
        <small>of every target combined</small>
      </div>
    </section>

    <section class="panel add-panel">
      <div class="panel-head">
        <div>
          <h2>New goal</h2>
          <p>Give the next chunk of savings a name.</p>
        </div>
      </div>
      <form class="goal-form" id="goal-form" novalidate>
        <label class="field field-desc">
          <span>Goal name</span>
          <input type="text" name="name" maxlength="60" placeholder="e.g. New winter boots" autocomplete="off" required />
        </label>
        <label class="field field-amount">
          <span>Target amount</span>
          <span class="money-input">
            <span class="money-symbol" aria-hidden="true">${escapeHtml(state.currency)}</span>
            <input type="number" name="target" min="1" step="1" inputmode="decimal" placeholder="0" required />
          </span>
        </label>
        <label class="field field-amount">
          <span>Already saved</span>
          <span class="money-input">
            <span class="money-symbol" aria-hidden="true">${escapeHtml(state.currency)}</span>
            <input type="number" name="saved" min="0" step="1" inputmode="decimal" placeholder="0" />
          </span>
        </label>
        <button class="btn" type="submit">Create goal</button>
        <p class="form-error" id="goal-error" role="alert" hidden></p>
      </form>
    </section>

    ${grid}

    <p class="page-note">Goal balances are separate from transactions, so moving money toward a goal never changes this month's spending totals.</p>`;

  const form = root.querySelector('#goal-form');
  const error = root.querySelector('#goal-error');

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    error.hidden = true;

    const data = new FormData(form);
    const name = String(data.get('name') || '').trim();
    const target = Number(data.get('target'));
    const saved = Number(data.get('saved') || 0);

    if (!name) {
      error.textContent = 'Give the goal a name.';
      error.hidden = false;
      return;
    }
    if (!Number.isFinite(target) || target <= 0) {
      error.textContent = 'Enter a target greater than zero.';
      error.hidden = false;
      return;
    }
    if (!Number.isFinite(saved) || saved < 0) {
      error.textContent = 'Already saved cannot be negative.';
      error.hidden = false;
      return;
    }

    if (!addGoal({ name, target, saved })) {
      error.textContent = 'That goal could not be saved. Check the details and try again.';
      error.hidden = false;
    }
  });

  root.querySelectorAll('.contribute-form').forEach((contributeForm) => {
    contributeForm.addEventListener('submit', (event) => {
      event.preventDefault();
      const input = contributeForm.querySelector('input[name="amount"]');
      const formError = contributeForm.querySelector('.form-error');
      const amount = Number(input.value);
      formError.hidden = true;

      if (!Number.isFinite(amount) || amount <= 0) {
        formError.textContent = 'Enter an amount above zero.';
        formError.hidden = false;
        return;
      }

      contributeToGoal(contributeForm.dataset.goal, amount);
    });
  });
}
