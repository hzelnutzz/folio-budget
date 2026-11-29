// The household budget state: transactions, category limits, savings goals and
// the currency symbol. It is kept in memory while the app runs and mirrored to
// localStorage after every change, so a reload picks up exactly where you left.

import { currentMonthKey, monthKey, pad2 } from './format.js';

const STORAGE_KEY = 'tidewater-budget-v1';
const VERSION = 1;

export const CURRENCIES = [
  { symbol: '$', label: 'US dollar ($)' },
  { symbol: '€', label: 'Euro (€)' },
  { symbol: '£', label: 'Pound sterling (£)' },
  { symbol: '¥', label: 'Japanese yen (¥)' },
  { symbol: '₹', label: 'Indian rupee (₹)' },
];

export const CATEGORIES = [
  { id: 'housing', name: 'Housing', color: '#1f6f68' },
  { id: 'groceries', name: 'Groceries', color: '#6d935c' },
  { id: 'utilities', name: 'Utilities', color: '#3f7f92' },
  { id: 'transport', name: 'Transport', color: '#c58a3a' },
  { id: 'subscriptions', name: 'Subscriptions', color: '#7d6b9e' },
  { id: 'dining', name: 'Dining out', color: '#c4694a' },
  { id: 'shopping', name: 'Shopping', color: '#a9825a' },
  { id: 'health', name: 'Health', color: '#4f8f7c' },
  { id: 'entertainment', name: 'Entertainment', color: '#a75d76' },
  { id: 'income', name: 'Income', color: '#2f7d5d', income: true },
];

const DEFAULT_BUDGETS = {
  housing: 1900,
  groceries: 650,
  utilities: 320,
  transport: 180,
  subscriptions: 45,
  dining: 250,
  shopping: 200,
  health: 120,
  entertainment: 90,
};

const GOAL_COLORS = ['#1f6f68', '#c58a3a', '#7d6b9e', '#a75d76'];

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const roundMoney = (value) => Math.round(value * 100) / 100;

function makeId(prefix) {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
}

function isDate(value) {
  if (typeof value !== 'string' || !ISO_DATE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00`);
  return !Number.isNaN(parsed.getTime());
}

function isTransaction(value) {
  return Boolean(
    value &&
      typeof value === 'object' &&
      typeof value.id === 'string' &&
      isDate(value.date) &&
      typeof value.description === 'string' &&
      value.description.trim() &&
      Number.isFinite(Number(value.amount)) &&
      Number(value.amount) > 0 &&
      CATEGORIES.some((category) => category.id === value.category),
  );
}

function isGoal(value) {
  return Boolean(
    value &&
      typeof value === 'object' &&
      typeof value.id === 'string' &&
      typeof value.name === 'string' &&
      value.name.trim() &&
      Number.isFinite(Number(value.target)) &&
      Number(value.target) > 0 &&
      Number.isFinite(Number(value.saved)) &&
      Number(value.saved) >= 0,
  );
}

// Seed dates are relative to the day the sample is created, so the dashboard
// always has a current month and a previous month to compare against.
function dateInMonth(monthsAgo, day) {
  const now = new Date();
  const target = new Date(now.getFullYear(), now.getMonth() - monthsAgo, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  const latestDay = monthsAgo === 0 ? Math.max(1, now.getDate()) : lastDay;
  return `${target.getFullYear()}-${pad2(target.getMonth() + 1)}-${pad2(Math.min(day, latestDay))}`;
}

function seedTransactions() {
  const rows = [
    [0, 1, 'Monthly salary — Northwind Studio', 4150, 'income'],
    [0, 1, 'Rent — Maple Court Apartments', 1875, 'housing'],
    [0, 2, 'Weekly shop — Green Basket Market', 96.4, 'groceries'],
    [0, 3, 'Electricity — City Power & Light', 128.75, 'utilities'],
    [0, 6, 'Dinner — Osteria Rossi', 82.5, 'dining'],
    [0, 8, 'Groceries — Green Basket Market', 143.2, 'groceries'],
    [0, 9, 'Netflix & Spotify', 27.98, 'subscriptions'],
    [0, 10, 'Gym — Riverside Fitness', 45, 'health'],
    [0, 12, 'Fuel — Beacon Service Station', 58.3, 'transport'],
    [0, 14, 'Freelance invoice — Atlas & Co.', 640, 'income'],
    [0, 15, 'Groceries — Green Basket Market', 184.9, 'groceries'],
    [0, 18, 'Household supplies — Target', 64.75, 'shopping'],
    [0, 20, 'Dinner — Little Owl', 67.8, 'dining'],
    [0, 21, 'Cinema — Rivoli Theatre', 32, 'entertainment'],
    [0, 23, 'Internet & phone — Fiberline', 119, 'utilities'],
    [0, 25, 'Fuel — Beacon Service Station', 52.6, 'transport'],
    [0, 26, 'Groceries — Green Basket Market', 89.75, 'groceries'],
    [1, 1, 'Monthly salary — Northwind Studio', 4150, 'income'],
    [1, 1, 'Rent — Maple Court Apartments', 1875, 'housing'],
    [1, 4, 'Groceries — Green Basket Market', 176.3, 'groceries'],
    [1, 7, 'Electricity & water — City Utilities', 156.2, 'utilities'],
    [1, 11, 'Dinner — Saffron Table', 94.1, 'dining'],
    [1, 14, 'Fuel — Beacon Service Station', 61.4, 'transport'],
    [1, 18, 'Groceries — Green Basket Market', 208.55, 'groceries'],
    [1, 22, 'Netflix & Spotify', 27.98, 'subscriptions'],
    [1, 27, 'Winter coat — Northline Outfitters', 112.4, 'shopping'],
  ];

  return rows.map(([monthsAgo, day, description, amount, category], index) => ({
    id: `seed-${index + 1}`,
    date: dateInMonth(monthsAgo, day),
    description,
    amount,
    category,
  }));
}

function seedGoals() {
  return [
    {
      id: 'goal-emergency',
      name: 'Emergency fund',
      target: 12000,
      saved: 7450,
      note: 'Six months of essentials, kept untouched.',
      color: '#1f6f68',
    },
    {
      id: 'goal-japan',
      name: 'Japan in spring',
      target: 5200,
      saved: 2180,
      note: 'Flights and two slow weeks in Kyoto.',
      color: '#c58a3a',
    },
    {
      id: 'goal-sofa',
      name: 'Living room sofa',
      target: 2400,
      saved: 960,
      note: 'The deep green sectional we keep circling back to.',
      color: '#7d6b9e',
    },
  ];
}

function defaultState() {
  return {
    version: VERSION,
    currency: '$',
    transactions: seedTransactions(),
    budgets: { ...DEFAULT_BUDGETS },
    goals: seedGoals(),
  };
}

function normalise(raw) {
  if (!raw || typeof raw !== 'object') return defaultState();

  const transactions = Array.isArray(raw.transactions)
    ? raw.transactions.filter(isTransaction).map((transaction) => ({
        id: String(transaction.id),
        date: transaction.date,
        description: String(transaction.description).trim().slice(0, 100),
        amount: roundMoney(Number(transaction.amount)),
        category: transaction.category,
      }))
    : [];

  const rawBudgets = raw.budgets && typeof raw.budgets === 'object' ? raw.budgets : {};
  const budgets = {};
  for (const category of CATEGORIES) {
    if (category.income) continue;
    const candidate = Number(rawBudgets[category.id]);
    budgets[category.id] =
      Number.isFinite(candidate) && candidate >= 0
        ? roundMoney(candidate)
        : DEFAULT_BUDGETS[category.id];
  }

  const goals = Array.isArray(raw.goals)
    ? raw.goals.filter(isGoal).map((goal, index) => ({
        id: String(goal.id),
        name: String(goal.name).trim().slice(0, 60),
        target: roundMoney(Number(goal.target)),
        saved: roundMoney(Math.max(0, Number(goal.saved))),
        note: typeof goal.note === 'string' ? goal.note.trim().slice(0, 120) : '',
        color: GOAL_COLORS.includes(goal.color) ? goal.color : GOAL_COLORS[index % GOAL_COLORS.length],
      }))
    : [];

  const currency = CURRENCIES.some((item) => item.symbol === raw.currency) ? raw.currency : '$';

  return { version: VERSION, currency, transactions, budgets, goals };
}

function readStored() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (error) {
    return null;
  }
}

function writeStored() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    // Private browsing can forbid storage. The app still works for this visit.
  }
}

const stored = readStored();
let state = stored ? normalise(stored) : defaultState();
if (!stored) writeStored();

const listeners = new Set();

export function getState() {
  return state;
}

export function onChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function notify() {
  for (const listener of listeners) listener(state);
}

function commit() {
  writeStored();
  notify();
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key !== STORAGE_KEY || !event.newValue) return;
    try {
      state = normalise(JSON.parse(event.newValue));
      notify();
    } catch (error) {
      // A malformed write from another tab is ignored; this tab keeps its state.
    }
  });
}

export function getCategory(id) {
  return (
    CATEGORIES.find((category) => category.id === id) || {
      id,
      name: 'Uncategorised',
      color: '#8a8a8a',
    }
  );
}

export function sortedTransactions() {
  return state.transactions
    .map((transaction, index) => ({ transaction, index }))
    .sort(
      (left, right) =>
        right.transaction.date.localeCompare(left.transaction.date) || left.index - right.index,
    )
    .map((entry) => entry.transaction);
}

export function monthsAvailable() {
  const months = new Set(state.transactions.map((transaction) => monthKey(transaction.date)));
  months.add(currentMonthKey());
  return [...months].sort().reverse();
}

export function transactionsForMonth(month) {
  return sortedTransactions().filter((transaction) => monthKey(transaction.date) === month);
}

export function totalsForMonth(month) {
  let income = 0;
  let expenses = 0;
  let incomeCount = 0;
  let expenseCount = 0;

  for (const transaction of transactionsForMonth(month)) {
    if (getCategory(transaction.category).income) {
      income += transaction.amount;
      incomeCount += 1;
    } else {
      expenses += transaction.amount;
      expenseCount += 1;
    }
  }

  const balance = income - expenses;
  const savingsRate = income > 0 ? Math.round((balance / income) * 1000) / 10 : 0;

  return {
    income: roundMoney(income),
    expenses: roundMoney(expenses),
    balance: roundMoney(balance),
    savingsRate,
    incomeCount,
    expenseCount,
    count: incomeCount + expenseCount,
  };
}

export function spendingByCategory(month) {
  const totals = new Map();
  for (const transaction of transactionsForMonth(month)) {
    const category = getCategory(transaction.category);
    if (category.income) continue;
    totals.set(category.id, (totals.get(category.id) || 0) + transaction.amount);
  }

  return [...totals.entries()]
    .map(([id, spent]) => ({ category: getCategory(id), spent: roundMoney(spent) }))
    .sort((left, right) => right.spent - left.spent);
}

export function budgetStatus(month) {
  return CATEGORIES.filter((category) => !category.income).map((category) => {
    const limit = Number(state.budgets[category.id]) || 0;
    const spent = roundMoney(
      transactionsForMonth(month)
        .filter((transaction) => transaction.category === category.id)
        .reduce((total, transaction) => total + transaction.amount, 0),
    );
    const percent = limit > 0 ? (spent / limit) * 100 : 0;
    return {
      category,
      limit,
      spent,
      remaining: roundMoney(limit - spent),
      percent,
      over: limit > 0 && spent > limit,
    };
  });
}

export function goalProgress(goal) {
  const percent = goal.target > 0 ? (goal.saved / goal.target) * 100 : 0;
  return {
    percent: Math.min(100, percent),
    remaining: Math.max(0, roundMoney(goal.target - goal.saved)),
    complete: goal.target > 0 && goal.saved >= goal.target,
  };
}

export function addTransaction({ date, description, amount, category }) {
  const value = roundMoney(Number(amount));
  const text = String(description ?? '').trim().slice(0, 100);
  if (!isDate(date) || !text || !Number.isFinite(value) || value <= 0) return null;
  if (!CATEGORIES.some((item) => item.id === category)) return null;

  const transaction = {
    id: makeId('tx'),
    date,
    description: text,
    amount: value,
    category,
  };
  state.transactions.unshift(transaction);
  commit();
  return transaction;
}

export function deleteTransaction(id) {
  const index = state.transactions.findIndex((transaction) => transaction.id === id);
  if (index === -1) return false;
  state.transactions.splice(index, 1);
  commit();
  return true;
}

export function setBudget(categoryId, limit) {
  if (!CATEGORIES.some((category) => category.id === categoryId && !category.income)) return false;
  const value = Number(limit);
  if (!Number.isFinite(value) || value < 0) return false;
  state.budgets[categoryId] = roundMoney(value);
  commit();
  return true;
}

export function addGoal({ name, target, saved = 0, note = '' }) {
  const cleanName = String(name ?? '').trim().slice(0, 60);
  const targetValue = roundMoney(Number(target));
  const savedValue = roundMoney(Number(saved === '' ? 0 : saved));
  if (!cleanName || !Number.isFinite(targetValue) || targetValue <= 0) return null;
  if (!Number.isFinite(savedValue) || savedValue < 0) return null;

  const goal = {
    id: makeId('goal'),
    name: cleanName,
    target: targetValue,
    saved: savedValue,
    note: String(note ?? '').trim().slice(0, 120),
    color: GOAL_COLORS[state.goals.length % GOAL_COLORS.length],
  };
  state.goals.push(goal);
  commit();
  return goal;
}

export function contributeToGoal(id, amount) {
  const goal = state.goals.find((item) => item.id === id);
  const value = Number(amount);
  if (!goal || !Number.isFinite(value) || value <= 0) return false;
  goal.saved = roundMoney(goal.saved + value);
  commit();
  return true;
}

export function setCurrency(symbol) {
  if (!CURRENCIES.some((item) => item.symbol === symbol)) return false;
  state.currency = symbol;
  commit();
  return true;
}

export function resetData() {
  state = defaultState();
  commit();
  return state;
}
