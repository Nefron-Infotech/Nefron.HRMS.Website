import { createFreshState } from './data.js';

const STORAGE_KEY = 'nefron-hrms-state-v2';
const THEME_KEY = 'nefron-hrms-theme';

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createFreshState();
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.employees)) return createFreshState();
    return parsed;
  } catch {
    return createFreshState();
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota issues
  }
}

export function resetState() {
  const fresh = createFreshState();
  saveState(fresh);
  return fresh;
}

export function getTheme() {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function setTheme(theme) {
  const isDark = theme === 'dark';
  document.documentElement.classList.toggle('dark', isDark);
  const meta = document.getElementById('theme-color-meta');
  if (meta) meta.setAttribute('content', isDark ? '#000000' : '#FFFFFF');
  try {
    localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
  } catch {}
}

export function esc(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function initials(name) {
  const parts = String(name || '?').trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function avatarTone(id) {
  const sum = String(id || '').split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return `avatar-t${(sum % 4) + 1}`;
}

export function formatMoney(amount, currency = 'INR') {
  const n = Number(amount) || 0;
  if (currency === 'USD') {
    const usd = Math.round(n / 84);
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(usd);
  }
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n);
}

export function formatRawMoney(amount, currency = 'INR') {
  const n = Number(amount) || 0;
  return currency === 'USD'
    ? new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n)
    : new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n);
}

export function formatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso + 'T00:00:00');
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatShortDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso + 'T00:00:00');
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatDuration(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = String(Math.floor(totalSec / 3600)).padStart(2, '0');
  const m = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
  const s = String(totalSec % 60).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

export function calcWorkingDays(startIso, endIso) {
  const s = new Date(startIso + 'T00:00:00');
  const e = new Date(endIso + 'T00:00:00');
  if (Number.isNaN(s) || Number.isNaN(e) || e < s) return 0;
  let count = 0;
  const cur = new Date(s);
  while (cur <= e && count < 365) {
    const day = cur.getDay();
    if (day !== 0 && day !== 6) count++;
    cur.setDate(cur.getDate() + 1);
  }
  return Math.max(1, count);
}

export function exportCSV(filename, headers, rows) {
  const escapeCell = (v) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };
  const csv = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function nextEmployeeCode(employees) {
  const nums = employees
    .map((e) => parseInt(String(e.code || '').replace(/\D/g, ''), 10))
    .filter((n) => !Number.isNaN(n));
  const max = nums.length ? Math.max(...nums) : 1000;
  return `NF-${max + 1}`;
}

export function statusPillClass(status) {
  const s = String(status || '').toLowerCase();
  if (['active', 'present', 'approved', 'completed', 'on track', 'disbursed', 'hired'].includes(s)) return 'pill-ok';
  if (['pending', 'late', 'in review', 'at risk', 'onboarding', 'pre-boarding', 'screening', 'offer'].includes(s)) return 'pill-warn';
  if (['rejected', 'absent', 'inactive', 'terminated'].includes(s)) return 'pill-bad';
  if (['remote', 'on leave', 'interview', 'processed', 'hybrid'].includes(s)) return 'pill-accent';
  return '';
}

export function computePayrollSummary(state) {
  const taxRate = (Number(state.company.taxRate) || 0) / 100;
  const rows = state.employees.map((emp) => {
    const base = Number(emp.salary) || 0;
    const bonus = Number(state.payroll.adjustments[emp.id] || 0);
    const extraDed = Number(state.payroll.deductionsExtra[emp.id] || 0);
    const gross = base + bonus;
    const tax = Math.round(gross * taxRate);
    const net = Math.max(0, gross - tax - extraDed);
    return { emp, base, bonus, extraDed, gross, tax, net };
  });
  const totals = rows.reduce(
    (acc, r) => ({
      base: acc.base + r.base,
      bonus: acc.bonus + r.bonus,
      gross: acc.gross + r.gross,
      tax: acc.tax + r.tax + r.extraDed,
      net: acc.net + r.net,
    }),
    { base: 0, bonus: 0, gross: 0, tax: 0, net: 0 }
  );
  return { rows, totals };
}
