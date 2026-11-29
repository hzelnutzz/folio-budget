// Router and boot for Tidewater. The site is a handful of hash routes; each one
// renders into #app through its own view module. No history API, no server
// rewrites, so it works from any static host.

import { getState, onChange } from './store.js';
import { renderDashboard } from './views/dashboard.js';
import { renderTransactions } from './views/transactions.js';
import { renderBudgets } from './views/budgets.js';
import { renderGoals } from './views/goals.js';
import { renderSettings } from './views/settings.js';

const app = document.getElementById('app');

const routes = {
  dashboard: { title: 'Dashboard', view: renderDashboard },
  transactions: { title: 'Transactions', view: renderTransactions },
  budgets: { title: 'Budgets', view: renderBudgets },
  goals: { title: 'Goals', view: renderGoals },
  settings: { title: 'Settings', view: renderSettings },
};

function currentRouteName() {
  const path = location.hash.replace(/^#!?\/?/, '').split(/[/?]/)[0];
  if (!path) return 'dashboard';
  return Object.prototype.hasOwnProperty.call(routes, path) ? path : 'not-found';
}

function setActiveNav(name) {
  document.querySelectorAll('.nav-link').forEach((link) => {
    const active = link.dataset.route === name;
    link.classList.toggle('is-active', active);
    if (active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
}

function notFound() {
  return `<header class="page-head">
      <div>
        <p class="eyebrow">404</p>
        <h1>That page is not here</h1>
        <p class="lede">The address may be old, or the page may have moved. The budget itself is fine.</p>
      </div>
    </header>
    <p><a class="btn" href="#!/dashboard">Back to the dashboard</a></p>`;
}

function render(options = {}) {
  window.__shotReady = false;

  const name = currentRouteName();
  const route = routes[name];

  setActiveNav(route ? name : '');

  if (route) {
    document.title = `${route.title} · Tidewater`;
    route.view(app, getState(), { rerender: () => render() });
  } else {
    document.title = 'Page not found · Tidewater';
    app.innerHTML = notFound();
  }

  if (options.scrollTop) window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  window.__shotReady = true;
}

onChange(() => render());

window.addEventListener('hashchange', () => {
  render({ scrollTop: true });
  if (typeof app.focus === 'function') app.focus({ preventScroll: true });
});

if (!location.hash) {
  try {
    history.replaceState(null, '', '#!/dashboard');
  } catch (error) {
    location.hash = '#!/dashboard';
  }
}

render();
