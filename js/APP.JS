/* ============================================================
   Expense & Budget Visualizer — APP.JS
   Zeni Jamir | CodingCamp 2026

   Optional Challenges implemented (3 of 5):
   1. Sort transactions by amount or category
   2. Monthly summary view
   3. Highlight spending over a set limit
   ============================================================ */

'use strict';

// ─── Constants ───────────────────────────────────────────────
const SPENDING_LIMIT = 200;   // Per-transaction highlight threshold ($)
const STORAGE_KEY    = 'zeni_transactions';
const CATS_KEY       = 'zeni_categories';
const THEME_KEY      = 'zeni_dark_mode';

const DEFAULT_CATEGORIES = ['Food', 'Transport', 'Entertainment', 'Shopping', 'Health', 'Other'];

// ─── State ───────────────────────────────────────────────────
let transactions = [];
let categories   = [];
let chartPie     = null;
let chartBar     = null;

// ─── Initialise ──────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
    loadData();
    bindEvents();
    applyTheme();
    renderAll();
});

// ─── Persistence ─────────────────────────────────────────────
function loadData() {
    try {
        transactions = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
        categories   = JSON.parse(localStorage.getItem(CATS_KEY))    || [...DEFAULT_CATEGORIES];
    } catch {
        transactions = [];
        categories   = [...DEFAULT_CATEGORIES];
    }
}

function saveData() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
    localStorage.setItem(CATS_KEY,    JSON.stringify(categories));
}

// ─── Event Binding ───────────────────────────────────────────
function bindEvents() {
    // Add transaction form
    document.getElementById('expense-form')
        .addEventListener('submit', handleAddTransaction);

    // Add custom category
    document.getElementById('add-category-btn')
        .addEventListener('click', handleAddCategory);

    // Sort dropdown
    document.getElementById('sort-options')
        .addEventListener('change', renderTransactionList);

    // Dark mode toggle
    document.getElementById('theme-toggle')
        .addEventListener('click', toggleTheme);

    // Tab navigation
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    // Month selector
    document.getElementById('month-select')
        .addEventListener('change', renderMonthlySummary);
}

// ─── Theme ───────────────────────────────────────────────────
function applyTheme() {
    const isDark = localStorage.getItem(THEME_KEY) === 'true';
    document.body.classList.toggle('dark-mode', isDark);
    updateThemeBtn(isDark);
}

function toggleTheme() {
    const isDark = document.body.classList.toggle('dark-mode');
    localStorage.setItem(THEME_KEY, isDark);
    updateThemeBtn(isDark);
    // Redraw charts so they pick up new colours
    renderPieChart();
    renderMonthlyChart(getSelectedMonth());
}

function updateThemeBtn(isDark) {
    const btn = document.getElementById('theme-toggle');
    btn.textContent = isDark ? '☀️ Light Mode' : '🌙 Dark Mode';
}

// ─── Tab Switching ───────────────────────────────────────────
function switchTab(tabId) {
    document.querySelectorAll('.tab-btn').forEach(b => {
        const active = b.dataset.tab === tabId;
        b.classList.toggle('active', active);
        b.setAttribute('aria-selected', active);
    });
    document.querySelectorAll('.tab-content').forEach(c => {
        c.classList.toggle('active', c.id === `tab-${tabId}`);
    });
    if (tabId === 'monthly') renderMonthlySummary();
}

// ─── Add Transaction ─────────────────────────────────────────
function handleAddTransaction(e) {
    e.preventDefault();

    const nameEl     = document.getElementById('item-name');
    const amountEl   = document.getElementById('amount');
    const categoryEl = document.getElementById('category');

    const name   = nameEl.value.trim();
    const amount = parseFloat(amountEl.value);
    const cat    = categoryEl.value;

    if (!name || isNaN(amount) || amount <= 0) {
        alert('Please fill in all fields with valid values.');
        return;
    }

    const transaction = {
        id:       Date.now(),
        name,
        amount,
        category: cat,
        date:     new Date().toISOString()
    };

    transactions.push(transaction);
    saveData();
    renderAll();
    e.target.reset();
    nameEl.focus();
}

// ─── Delete Transaction ──────────────────────────────────────
function deleteTransaction(id) {
    transactions = transactions.filter(t => t.id !== id);
    saveData();
    renderAll();
}

// ─── Add Custom Category ─────────────────────────────────────
function handleAddCategory() {
    const input = document.getElementById('new-category');
    const name  = input.value.trim();

    if (!name) { alert('Please enter a category name.'); return; }

    const normalised = name.charAt(0).toUpperCase() + name.slice(1);
    if (categories.includes(normalised)) {
        alert(`"${normalised}" already exists.`);
        return;
    }

    categories.push(normalised);
    saveData();
    populateCategoryDropdown();
    // Auto-select the new category
    document.getElementById('category').value = normalised;
    input.value = '';
}

// ─── Populate Category Dropdown ──────────────────────────────
function populateCategoryDropdown() {
    const select = document.getElementById('category');
    const current = select.value;
    select.innerHTML = '';
    categories.forEach(cat => {
        const opt = document.createElement('option');
        opt.value = cat;
        opt.textContent = cat;
        select.appendChild(opt);
    });
    // Restore selection if still valid
    if (categories.includes(current)) select.value = current;
}

// ─── Render All ──────────────────────────────────────────────
function renderAll() {
    populateCategoryDropdown();
    renderBalance();
    renderTransactionList();
    renderPieChart();
}

// ─── Balance ─────────────────────────────────────────────────
function renderBalance() {
    const total = transactions.reduce((s, t) => s + t.amount, 0);
    document.getElementById('total-balance').textContent = formatCurrency(total);

    const noteEl = document.getElementById('limit-note');
    const overCount = transactions.filter(t => t.amount > SPENDING_LIMIT).length;
    if (overCount > 0) {
        noteEl.textContent = `⚠️ ${overCount} transaction${overCount > 1 ? 's' : ''} exceed the $${SPENDING_LIMIT} limit`;
    } else {
        noteEl.textContent = '';
    }
}

// ─── Transaction List ────────────────────────────────────────
function renderTransactionList() {
    const list    = document.getElementById('transaction-list');
    const emptyEl = document.getElementById('empty-msg');
    const sortBy  = document.getElementById('sort-options').value;

    let sorted = [...transactions];
    switch (sortBy) {
        case 'amount-high': sorted.sort((a, b) => b.amount - a.amount);                        break;
        case 'amount-low':  sorted.sort((a, b) => a.amount - b.amount);                        break;
        case 'category':    sorted.sort((a, b) => a.category.localeCompare(b.category));       break;
        case 'date-old':    sorted.sort((a, b) => new Date(a.date) - new Date(b.date));        break;
        default:            sorted.sort((a, b) => new Date(b.date) - new Date(a.date));        break; // date-new
    }

    list.innerHTML = '';

    if (sorted.length === 0) {
        emptyEl.classList.add('visible');
        return;
    }
    emptyEl.classList.remove('visible');

    sorted.forEach(t => {
        const over = t.amount > SPENDING_LIMIT;
        const li   = document.createElement('li');
        li.className = `transaction-item${over ? ' highlight-limit' : ''}`;
        li.setAttribute('data-id', t.id);

        li.innerHTML = `
            <div class="item-info">
                <span class="item-name" title="${escapeHtml(t.name)}">${escapeHtml(t.name)}</span>
                <div class="item-meta">
                    <span class="item-amount${over ? ' over-limit' : ''}">${formatCurrency(t.amount)}</span>
                    <span class="item-category">${escapeHtml(t.category)}</span>
                    <span class="item-date">${formatDate(t.date)}</span>
                    ${over ? '<span class="over-limit-badge">OVER LIMIT</span>' : ''}
                </div>
            </div>
            <button class="delete-btn" onclick="deleteTransaction(${t.id})" aria-label="Delete ${escapeHtml(t.name)}">Delete</button>
        `;
        list.appendChild(li);
    });
}

// ─── Pie Chart ───────────────────────────────────────────────
function renderPieChart() {
    const canvas   = document.getElementById('spending-chart');
    const emptyEl  = document.getElementById('chart-empty-msg');
    const ctx      = canvas.getContext('2d');

    // Build per-category totals (only categories with spending)
    const totals = {};
    transactions.forEach(t => {
        totals[t.category] = (totals[t.category] || 0) + t.amount;
    });

    const labels = Object.keys(totals);
    const data   = Object.values(totals);

    if (labels.length === 0) {
        canvas.style.display = 'none';
        emptyEl.classList.add('visible');
        if (chartPie) { chartPie.destroy(); chartPie = null; }
        return;
    }

    canvas.style.display = '';
    emptyEl.classList.remove('visible');

    if (chartPie) chartPie.destroy();

    chartPie = new Chart(ctx, {
        type: 'pie',
        data: {
            labels,
            datasets: [{
                data,
                backgroundColor: generateColors(labels.length),
                borderWidth: 2,
                borderColor: getComputedStyle(document.documentElement)
                    .getPropertyValue('--card-bg').trim() || '#fff'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        color: getComputedStyle(document.documentElement)
                            .getPropertyValue('--text').trim() || '#333',
                        padding: 14,
                        font: { size: 12 }
                    }
                },
                tooltip: {
                    callbacks: {
                        label: ctx => ` ${ctx.label}: ${formatCurrency(ctx.parsed)}`
                    }
                }
            }
        }
    });
}

// ─── Monthly Summary ─────────────────────────────────────────
function populateMonthSelect() {
    const select = document.getElementById('month-select');
    const months = getAvailableMonths();

    select.innerHTML = '';
    if (months.length === 0) {
        const opt = document.createElement('option');
        opt.textContent = 'No data';
        select.appendChild(opt);
        return;
    }

    months.forEach(m => {
        const opt = document.createElement('option');
        opt.value = m;
        opt.textContent = formatMonthLabel(m);
        select.appendChild(opt);
    });
}

function getAvailableMonths() {
    const set = new Set(transactions.map(t => t.date.slice(0, 7))); // "YYYY-MM"
    return [...set].sort().reverse();
}

function getSelectedMonth() {
    return document.getElementById('month-select').value;
}

function renderMonthlySummary() {
    populateMonthSelect();
    const month = getSelectedMonth();
    const statsEl   = document.getElementById('monthly-stats');
    const emptyEl   = document.getElementById('monthly-empty-msg');

    const monthTx = transactions.filter(t => t.date.startsWith(month));

    if (monthTx.length === 0) {
        statsEl.innerHTML = '';
        emptyEl.classList.add('visible');
        if (chartBar) { chartBar.destroy(); chartBar = null; }
        document.getElementById('monthly-chart').style.display = 'none';
        return;
    }

    emptyEl.classList.remove('visible');
    document.getElementById('monthly-chart').style.display = '';

    const total   = monthTx.reduce((s, t) => s + t.amount, 0);
    const highest = Math.max(...monthTx.map(t => t.amount));
    const count   = monthTx.length;
    const avg     = total / count;

    statsEl.innerHTML = `
        <div class="stat-box">
            <div class="stat-label">TOTAL SPENT</div>
            <div class="stat-value">${formatCurrency(total)}</div>
        </div>
        <div class="stat-box">
            <div class="stat-label">TRANSACTIONS</div>
            <div class="stat-value">${count}</div>
        </div>
        <div class="stat-box">
            <div class="stat-label">AVERAGE</div>
            <div class="stat-value">${formatCurrency(avg)}</div>
        </div>
        <div class="stat-box">
            <div class="stat-label">HIGHEST</div>
            <div class="stat-value${highest > SPENDING_LIMIT ? ' danger' : ''}">${formatCurrency(highest)}</div>
        </div>
    `;

    renderMonthlyChart(month);
}

function renderMonthlyChart(month) {
    const canvas = document.getElementById('monthly-chart');
    if (!canvas || !month) return;

    const monthTx = transactions.filter(t => t.date.startsWith(month));
    if (monthTx.length === 0) return;

    // Group by category
    const totals = {};
    monthTx.forEach(t => {
        totals[t.category] = (totals[t.category] || 0) + t.amount;
    });

    const labels = Object.keys(totals);
    const data   = Object.values(totals);
    const colors = generateColors(labels.length);

    const textColor = getComputedStyle(document.documentElement)
        .getPropertyValue('--text').trim() || '#333';
    const gridColor = getComputedStyle(document.documentElement)
        .getPropertyValue('--border').trim() || '#e2e8f0';

    if (chartBar) chartBar.destroy();

    chartBar = new Chart(canvas.getContext('2d'), {
        type: 'bar',
        data: {
            labels,
            datasets: [{
                label: 'Spending ($)',
                data,
                backgroundColor: colors,
                borderRadius: 6,
                borderSkipped: false
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: ctx => ` ${formatCurrency(ctx.parsed.y)}`
                    }
                }
            },
            scales: {
                x: {
                    ticks: { color: textColor },
                    grid:  { color: gridColor }
                },
                y: {
                    beginAtZero: true,
                    ticks: {
                        color: textColor,
                        callback: v => `$${v}`
                    },
                    grid: { color: gridColor }
                }
            }
        }
    });
}

// ─── Helpers ─────────────────────────────────────────────────
function formatCurrency(n) {
    return '$' + n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function formatDate(iso) {
    return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatMonthLabel(ym) {
    const [year, month] = ym.split('-');
    const d = new Date(year, parseInt(month) - 1, 1);
    return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

function escapeHtml(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

// Generate a palette of distinct colours
function generateColors(n) {
    const palette = [
        '#3b82f6', '#22c55e', '#f59e0b', '#ef4444',
        '#8b5cf6', '#06b6d4', '#ec4899', '#14b8a6',
        '#f97316', '#6366f1'
    ];
    const colors = [];
    for (let i = 0; i < n; i++) {
        colors.push(palette[i % palette.length]);
    }
    return colors;
}
