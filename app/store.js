// Household state for Folio: transactions, monthly limits, savings goals and
// display settings. The in-memory state is mirrored to localStorage after every
// change, so a reload restores the same ledger.

import { daysInMonth, monthKey, monthLabel, pad2, round2, shiftMonth } from './format.js';

const STORAGE_KEY = 'folio.household.v1';
const STORAGE_VERSION = 1;

export const CURRENCIES = [
  { code: 'USD', symbol: '$', name: 'US dollar', decimals: 2 },
  { code: 'EUR', symbol: '€', name: 'Euro', decimals: 2 },
  { code: 'GBP', symbol: '£', name: 'Pound sterling', decimals: 2 },
  { code: 'JPY', symbol: '¥', name: 'Japanese yen', decimals: 0 },
  { code: 'INR', symbol: '₹', name: 'Indian rupee', decimals: 0 },
];

export const CATEGORIES = [
  { id: 'salary', name: 'Salary', kind: 'income', color: '#4f6b5d' },
  { id: 'rent', name: 'Rent', kind: 'expense', color: '#22334c' },
  { id: 'groceries', name: 'Groceries', kind: 'expense', color: '#e2684f' },
  { id: 'utilities', name: 'Utilities', kind: 'expense', color: '#d19a4e' },
  { id: 'transport', name: 'Transport', kind: 'expense', color: '#6d8b7c' },
  { id: 'subscriptions', name: 'Subscriptions', kind: 'expense', color: '#a8657a' },
  { id: 'dining', name: 'Dining', kind: 'expense', color: '#c2503a' },
  { id: 'health', name: 'Health', kind: 'expense', color: '#7c8ba1' },
];

export const EXPENSE_CATEGORIES = CATEGORIES.filter((category) => category.kind === 'expense');

const DEFAULT_BUDGETS = {
  rent: 1850,
  groceries: 650,
  utilities: 240,
  transport: 230,
  subscriptions: 45,
  dining: 240,
  health: 120,
};

const GOAL_ACCENTS = ['#22334c', '#e2684f', '#6d8b7c', '#a8657a'];

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_KEY = /^\d{4}-(0[1-9]|1[0-2])$/;

function uid(prefix) {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function isValidDate(value) {
  if (typeof value !== 'string' || !ISO_DATE.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

function defaultSettings() {
  const currency = CURRENCIES[0];
  return { code: currency.code, symbol: currency.symbol, decimals: currency.decimals };
}

function seedGoals() {
  return [
    {
      id: 'goal-emergency',
      name: 'Emergency fund',
      target: 12000,
      saved: 7450,
      note: 'Six months of essentials, kept untouched.',
      accent: '#22334c',
    },
    {
      id: 'goal-kyoto',
      name: 'Kyoto in spring',
      target: 4500,
      saved: 1820,
      note: 'Flights, a rail pass, and one slow ryokan night.',
      accent: '#e2684f',
    },
    {
      id: 'goal-desk',
      name: 'Studio desk',
      target: 1400,
      saved: 1120,
      note: 'Walnut top, cable tray, and a chair that fits.',
      accent: '#6d8b7c',
    },
  ];
}

// Seed dates are relative to today so the sample household always has a current
// month (with a live-looking dashboard) and a previous month to compare against.
function seedTransactions(now = new Date()) {
  const thisMonth = monthKey(now);
  const lastMonth = shiftMonth(thisMonth, -1);
  const on = (month, day) => `${month}-${pad2(Math.min(day, daysInMonth(month)))}`;

  const rows = [
    [thisMonth, 1, 'Northwind Studio — monthly payroll', 6240, 'salary'],
    [thisMonth, 1, 'Maple Street Apartments — rent', 1850, 'rent'],
    [thisMonth, 2, 'Greenmarket Saturday shop', 96.4, 'groceries'],
    [thisMonth, 3, 'Municipal water & sewer', 48.2, 'utilities'],
    [thisMonth, 4, 'Metro monthly pass', 78, 'transport'],
    [thisMonth, 5, 'Netflix standard', 15.49, 'subscriptions'],
    [thisMonth, 6, 'Ramen Bar Kumo — dinner', 42.8, 'dining'],
    [thisMonth, 8, 'Corner Grocer', 134.72, 'groceries'],
    [thisMonth, 9, 'BrightGrid electric', 71.35, 'utilities'],
    [thisMonth, 10, 'Café Lune — coffee & pastry', 12.6, 'dining'],
    [thisMonth, 12, 'Shell — unleaded', 46.9, 'transport'],
    [thisMonth, 14, 'Costco bulk shop', 187.25, 'groceries'],
    [thisMonth, 15, 'Spotify Duo', 14.99, 'subscriptions'],
    [thisMonth, 16, 'Elm Street Pharmacy', 32.15, 'health'],
    [thisMonth, 18, 'Osteria Nove — dinner', 86.4, 'dining'],
    [thisMonth, 20, "Trader Joe's", 82.14, 'groceries'],
    [thisMonth, 21, 'Lumen Fiber internet', 59.99, 'utilities'],
    [thisMonth, 23, 'Rideshare — airport run', 38.75, 'transport'],
    [thisMonth, 26, 'iCloud+ storage', 2.99, 'subscriptions'],
    [thisMonth, 28, 'Weekend restock', 74.38, 'groceries'],
    [lastMonth, 1, 'Northwind Studio — monthly payroll', 6240, 'salary'],
    [lastMonth, 1, 'Maple Street Apartments — rent', 1850, 'rent'],
    [lastMonth, 4, 'Greenmarket Saturday shop', 121.05, 'groceries'],
    [lastMonth, 7, 'Taco Loco — dinner', 38.5, 'dining'],
    [lastMonth, 9, 'BrightGrid electric', 74.18, 'utilities'],
    [lastMonth, 12, 'Metro monthly pass', 78, 'transport'],
    [lastMonth, 15, 'Netflix standard', 15.49, 'subscriptions'],
    [lastMonth, 22, 'Corner Grocer', 92.6, 'groceries'],
    [lastMonth, 26, 'Osteria Nove — dinner', 64.85, 'dining'],
    [lastMonth, 30, 'Lumen Fiber internet', 58.99, 'utilities'],
  ];

  return rows.map(([month, day, description, amount, category], index) => ({
    id: `seed-${index + 1}`,
    date: on(month, day),
    description,
    amount,
    category,
  }));
}

function defaultState() {
  return {
    version: STORAGE_VERSION,
    settings: defaultSettings(),
    budgets: { ...DEFAULT_BUDGETS },
    goals: seedGoals(),
    transactions: seedTransactions(),
    ui: { month: monthKey(new Date()), category: 'all' },
  };
}

function normalizeSettings(raw) {
  const currency = CURRENCIES.find((item) => item.code === raw?.code) || CURRENCIES[0];
  return { code: currency.code, symbol: currency.symbol, decimals: currency.decimals };
}

function normalizeTransaction(raw) {
  if (!raw || !isValidDate(raw.date)) return null;
  const description = String(raw.description ?? '').trim().slice(0, 90);
  const amount = round2(Number(raw.amount));
  const category = CATEGORIES.find((item) => item.id === raw.category);
  if (!description || !Number.isFinite(amount) || amount <= 0 || !category) return null;
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : uid('tx'),
    date: raw.date,
    description,
    amount,
    category: category.id,
  };
}

function normalizeGoal(raw, index) {
  if (!raw) return null;
  const name = String(raw.name ?? '').trim().slice(0, 60);
  const target = round2(Number(raw.target));
  if (!name || !Number.isFinite(target) || target <= 0) return null;
  const saved = round2(Math.max(0, Number(raw.saved) || 0));
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : uid('goal'),
    name,
    target,
    saved: Math.min(saved, target),
    note: String(raw.note ?? '').trim().slice(0, 120),
    accent: GOAL_ACCENTS.includes(raw.accent) ? raw.accent : GOAL_ACCENTS[index % GOAL_ACCENTS.length],
  };
}

function normalize(raw) {
  if (!raw || typeof raw !== 'object') return null;

  const transactions = Array.isArray(raw.transactions)
    ? raw.transactions.map(normalizeTransaction).filter(Boolean)
    : [];

  const budgets = { ...DEFAULT_BUDGETS };
  if (raw.budgets && typeof raw.budgets === 'object') {
    for (const category of EXPENSE_CATEGORIES) {
      const value = Number(raw.budgets[category.id]);
      if (Number.isFinite(value) && value >= 0) budgets[category.id] = round2(value);
    }
  }

  const goals = Array.isArray(raw.goals) ? raw.goals.map(normalizeGoal).filter(Boolean) : seedGoals();

  return {
    version: STORAGE_VERSION,
    settings: normalizeSettings(raw.settings),
    budgets,
    goals,
    transactions,
    ui: { month: monthKey(new Date()), category: 'all' },
  };
}

function readStored() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (error) {
    return null;
  }
}

function persist() {
  try {
    const { version, settings, budgets, goals, transactions } = state;
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ version, settings, budgets, goals, transactions }),
    );
  } catch (error) {
    // Storage can be unavailable (private mode, full quota). The app still runs
    // for this visit with in-memory state.
  }
}

const stored = readStored();
let state = stored ? normalize(stored) || defaultState() : defaultState();
if (!stored) persist();

const listeners = new Set();

export function getState() {
  return state;
}

export function onChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function emit() {
  for (const listener of listeners) listener(state);
}

function commit(mutator) {
  mutator(state);
  persist();
  emit();
}

export function getCategory(id) {
  return CATEGORIES.find((category) => category.id === id) || {
    id,
    name: 'Uncategorised',
    kind: 'expense',
    color: '#8a8a8a',
  };
}

export function getCurrency(stateValue = state) {
  return CURRENCIES.find((item) => item.code === stateValue.settings.code) || CURRENCIES[0];
}

export function summarize(stateValue, month) {
  const transactions = stateValue.transactions.filter((transaction) => transaction.date.startsWith(month));
  const spent = {};
  let income = 0;
  let expenses = 0;

  for (const transaction of transactions) {
    const category = getCategory(transaction.category);
    if (category.kind === 'income') {
      income += transaction.amount;
    } else {
      expenses += transaction.amount;
      spent[category.id] = (spent[category.id] || 0) + transaction.amount;
    }
  }

  income = round2(income);
  expenses = round2(expenses);
  const balance = round2(income - expenses);

  const byCategory = EXPENSE_CATEGORIES.map((category) => ({
    ...category,
    spent: round2(spent[category.id] || 0),
  }))
    .filter((category) => category.spent > 0)
    .sort((left, right) => right.spent - left.spent);

  return {
    month,
    transactions,
    income,
    expenses,
    balance,
    savingsRate: income > 0 ? (balance / income) * 100 : 0,
    byCategory,
  };
}

export function spentByCategory(stateValue, month) {
  const totals = {};
  for (const transaction of stateValue.transactions) {
    if (!transaction.date.startsWith(month)) continue;
    const category = getCategory(transaction.category);
    if (category.kind === 'income') continue;
    totals[category.id] = round2((totals[category.id] || 0) + transaction.amount);
  }
  return totals;
}

export function budgetRows(stateValue, month) {
  const summary = summarize(stateValue, month);
  const spent = spentByCategory(stateValue, month);

  return EXPENSE_CATEGORIES.map((category) => {
    const limit = round2(Number(stateValue.budgets[category.id]) || 0);
    const used = spent[category.id] || 0;
    const entries = summary.transactions.filter((transaction) => transaction.category === category.id).length;
    return {
      ...category,
      limit,
      spent: used,
      entries,
      ratio: limit > 0 ? used / limit : 0,
      remaining: round2(limit - used),
    };
  });
}

export function goalTotals(goals) {
  return goals.reduce(
    (totals, goal) => {
      totals.saved += goal.saved;
      totals.target += goal.target;
      return totals;
    },
    { saved: 0, target: 0 },
  );
}

export function monthOptions(stateValue = state) {
  const keys = new Set([monthKey(new Date()), stateValue.ui.month]);
  for (const transaction of stateValue.transactions) keys.add(transaction.date.slice(0, 7));

  return [...keys]
    .filter((key) => MONTH_KEY.test(key))
    .sort()
    .reverse()
    .map((key) => ({ key, label: monthLabel(key) }));
}

export function setMonth(month) {
  if (!MONTH_KEY.test(String(month))) return false;
  if (state.ui.month === month) return true;
  commit((draft) => {
    draft.ui.month = month;
  });
  return true;
}

export function setCategoryFilter(categoryId) {
  const next = categoryId === 'all' || CATEGORIES.some((category) => category.id === categoryId) ? categoryId : 'all';
  if (state.ui.category === next) return;
  commit((draft) => {
    draft.ui.category = next;
  });
}

export function addTransaction({ date, description, amount, category }) {
  if (!isValidDate(date)) throw new Error('Choose a valid date.');
  const text = String(description ?? '').trim().slice(0, 90);
  if (!text) throw new Error('Add a short description.');
  if (!CATEGORIES.some((item) => item.id === category)) throw new Error('Choose a category.');
  const value = round2(Number(amount));
  if (!Number.isFinite(value) || value <= 0) throw new Error('Enter an amount above zero.');

  const transaction = { id: uid('tx'), date, description: text, amount: value, category };
  commit((draft) => {
    draft.transactions.push(transaction);
    draft.ui.month = date.slice(0, 7);
    draft.ui.category = 'all';
  });
  return transaction;
}

export function deleteTransaction(id) {
  const index = state.transactions.findIndex((transaction) => transaction.id === id);
  if (index === -1) return false;
  commit((draft) => {
    draft.transactions.splice(index, 1);
  });
  return true;
}

export function updateBudget(categoryId, limit) {
  if (!EXPENSE_CATEGORIES.some((category) => category.id === categoryId)) return false;
  const value = Number(limit);
  if (!Number.isFinite(value) || value < 0) return false;

  commit((draft) => {
    draft.budgets[categoryId] = round2(value);
  });
  return true;
}

export function addGoal({ name, target, note = '' }) {
  const text = String(name ?? '').trim().slice(0, 60);
  if (!text) throw new Error('Give the goal a name.');
  const value = round2(Number(target));
  if (!Number.isFinite(value) || value <= 0) throw new Error('Enter a target above zero.');

  const goal = {
    id: uid('goal'),
    name: text,
    target: value,
    saved: 0,
    note: String(note ?? '').trim().slice(0, 120),
    accent: GOAL_ACCENTS[state.goals.length % GOAL_ACCENTS.length],
  };
  commit((draft) => {
    draft.goals.push(goal);
  });
  return goal;
}

export function contributeToGoal(id, amount) {
  const goal = state.goals.find((item) => item.id === id);
  const value = round2(Number(amount));
  if (!goal || !Number.isFinite(value) || value <= 0) return false;

  commit((draft) => {
    const target = draft.goals.find((item) => item.id === id);
    if (target) target.saved = Math.min(target.target, round2(target.saved + value));
  });
  return true;
}

export function setCurrency(code) {
  const currency = CURRENCIES.find((item) => item.code === code);
  if (!currency) return false;
  if (state.settings.code === currency.code) return true;

  commit((draft) => {
    draft.settings = { code: currency.code, symbol: currency.symbol, decimals: currency.decimals };
  });
  return true;
}

export function resetData() {
  const fresh = defaultState();
  commit((draft) => {
    draft.transactions = fresh.transactions;
    draft.budgets = fresh.budgets;
    draft.goals = fresh.goals;
    draft.ui = fresh.ui;
  });
  return state;
}

export function toExport(stateValue = state) {
  return {
    app: 'Folio household ledger',
    version: STORAGE_VERSION,
    exportedAt: new Date().toISOString(),
    settings: stateValue.settings,
    budgets: stateValue.budgets,
    goals: stateValue.goals,
    transactions: stateValue.transactions,
  };
}
