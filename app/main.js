// Router and boot for Folio. Each hash route renders a view module into #app;
// the store broadcast re-renders whichever view is on screen.

import { getState, onChange } from './store.js';
import { monthLabel } from './format.js';
import { renderDashboard } from './views/dashboard.js';
import { renderTransactions } from './views/transactions.js';
import { renderBudgets } from './views/budgets.js';
import { renderGoals } from './views/goals.js';
import { renderSettings } from './views/settings.js';

const app = document.getElementById('app');
const toastRegion = document.getElementById('toasts');

const routes = {
  dashboard: { title: 'Dashboard', render: renderDashboard },
  transactions: { title: 'Transactions', render: renderTransactions },
  budgets: { title: 'Budgets', render: renderBudgets },
  goals: { title: 'Goals', render: renderGoals },
  settings: { title: 'Settings', render: renderSettings },
};

function currentRoute() {
  const match = /^#!\/?([^/?]*)/.exec(window.location.hash);
  const name = match && match[1] ? match[1] : 'dashboard';
  return Object.prototype.hasOwnProperty.call(routes, name) ? name : 'not-found';
}

function syncChrome(state, route) {
  document.querySelectorAll('.nav-link').forEach((link) => {
    const active = link.dataset.route === route;
    link.classList.toggle('is-active', active);
    if (active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });

  document.querySelectorAll('[data-issue]').forEach((node) => {
    node.textContent = monthLabel(state.ui.month);
  });
}

function flash(message) {
  const toast = document.createElement('p');
  toast.className = 'toast';
  toast.textContent = message;
  toastRegion.append(toast);

  window.setTimeout(() => {
    toast.classList.add('is-leaving');
    window.setTimeout(() => toast.remove(), 240);
  }, 2600);
}

function notFound() {
  return `<header class="page-head">
      <div>
        <p class="eyebrow">404 · Missing page</p>
        <h1>This page slipped out of the ledger</h1>
        <p class="lede">The address no longer points anywhere. Your budget is safe — it is still stored in this browser.</p>
      </div>
    </header>
    <div class="card empty-state">
      <p class="empty-title">Nothing to read here</p>
      <p>Head back to the dashboard and pick up where you left off.</p>
      <a class="btn btn--accent" href="#!/dashboard">Return to the dashboard</a>
    </div>`;
}

const context = { flash };

function render(options = {}) {
  const route = currentRoute();
  const state = getState();
  const view = routes[route];

  syncChrome(state, route);
  app.innerHTML = '';

  if (view) {
    document.title = `${view.title} · Folio`;
    view.render(app, state, context);
  } else {
    document.title = 'Page not found · Folio';
    app.innerHTML = notFound();
  }

  if (options.scrollTop) {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }
}

onChange(() => render());

window.addEventListener('hashchange', () => {
  render({ scrollTop: true });
  if (typeof app.focus === 'function') app.focus({ preventScroll: true });
});

if (!window.location.hash) {
  try {
    window.history.replaceState(null, '', '#!/dashboard');
  } catch (error) {
    window.location.hash = '#!/dashboard';
  }
}

render();
