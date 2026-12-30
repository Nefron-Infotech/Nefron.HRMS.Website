import { icons } from './icons.js';
import { DEPARTMENTS, PIPELINE_STAGES, TODAY } from './data.js';
import {
  loadState,
  saveState,
  resetState,
  getTheme,
  setTheme,
  esc,
  initials,
  avatarTone,
  formatMoney,
  formatDate,
  formatDuration,
  calcWorkingDays,
  exportCSV,
  nextEmployeeCode,
  statusPillClass,
  computePayrollSummary,
} from './store.js';
import {
  renderOverview,
  renderPeople,
  renderAttendance,
  renderLeave,
  renderRecruitment,
  renderPayroll,
  renderPerformance,
  renderOnboarding,
  renderSettings,
} from './views.js';

const TODAY_LABEL = new Date().toLocaleDateString('en-US', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
});

const NAV_GROUPS = [
  {
    label: 'Workspace',
    items: [
      { id: 'overview', label: 'Overview', icon: 'overview' },
      { id: 'people', label: 'People', icon: 'people' },
      { id: 'attendance', label: 'Attendance', icon: 'attendance' },
      { id: 'leave', label: 'Leave', icon: 'leave', badgeKey: 'pendingLeaves' },
    ],
  },
  {
    label: 'Operations',
    items: [
      { id: 'recruitment', label: 'Recruitment', icon: 'recruitment' },
      { id: 'payroll', label: 'Payroll', icon: 'payroll' },
      { id: 'performance', label: 'Performance', icon: 'performance' },
      { id: 'onboarding', label: 'Onboarding', icon: 'onboarding' },
    ],
  },
  {
    label: 'System',
    items: [{ id: 'settings', label: 'Settings', icon: 'settings' }],
  },
];

const VIEW_TITLES = {
  overview: ['Overview', TODAY_LABEL],
  people: ['People Directory', 'Employees, roles & reporting lines'],
  attendance: ['Attendance & Time', 'Live shift tracking & daily register'],
  leave: ['Leave Management', 'Balances, requests & team calendar'],
  recruitment: ['Recruitment', 'Hiring pipeline & open requisitions'],
  payroll: ['Payroll', 'Cycle processing, adjustments & payslips'],
  performance: ['Performance', 'Quarterly OKRs & review evaluations'],
  onboarding: ['Onboarding', 'Structured new-hire & pre-boarding checklists'],
  settings: ['Settings', 'Brand logos, policies & workspace data'],
};

let state = loadState();
let theme = getTheme();
setTheme(theme);

const now = new Date();
const ui = {
  view: 'overview',
  sidebarCollapsed: false,
  mobileOpen: false,
  peopleSearch: '',
  peopleDept: 'All',
  peopleStatus: 'All',
  peopleView: 'table',
  attFilter: 'All',
  leaveTab: 'Pending',
  calYear: now.getFullYear(),
  calMonth: now.getMonth(),
  jobFilter: 'All',
  paletteOpen: false,
  paletteQuery: '',
  paletteIndex: 0,
  dragCandId: null,
};

const appEl = document.getElementById('app');
const mainEl = document.getElementById('main-content');
const navEl = document.getElementById('sidebar-nav');
const titleEl = document.getElementById('page-title');
const subtitleEl = document.getElementById('page-subtitle');
const drawerRoot = document.getElementById('drawer-root');
const modalRoot = document.getElementById('modal-root');
const paletteRoot = document.getElementById('palette-root');
const toastRoot = document.getElementById('toast-root');
const notifPopover = document.getElementById('notif-popover');

function persist() {
  saveState(state);
}

function showToast(message, tone = 'info') {
  const el = document.createElement('div');
  el.className = `toast ${tone}`;
  el.innerHTML = `<span class="toast-dot"></span><span>${esc(message)}</span>`;
  toastRoot.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(6px)';
    el.style.transition = 'all 0.2s ease';
    setTimeout(() => el.remove(), 220);
  }, 2800);
}

function addNotification(text, view = 'overview') {
  state.notifications.unshift({
    id: 'n-' + Date.now(),
    text,
    time: 'Just now',
    unread: true,
    view,
  });
  state.notifications = state.notifications.slice(0, 12);
}

function initStaticIcons() {
  document.getElementById('sidebar-collapse-btn').innerHTML = icons.panelLeft;
  document.getElementById('mobile-menu-btn').innerHTML = icons.menu;
  document.getElementById('cmd-trigger-icon').innerHTML = icons.search;
  document.getElementById('notif-icon').innerHTML = icons.bell;
  document.getElementById('quick-add-icon').innerHTML = icons.plus;
  syncThemeIcons();
}

function syncThemeIcons() {
  const isDark = theme === 'dark';
  document.getElementById('theme-toggle-btn').innerHTML = isDark ? icons.sun : icons.moon;
  document.getElementById('sidebar-theme-icon').innerHTML = isDark ? icons.sun : icons.moon;
  document.getElementById('sidebar-theme-label').textContent = isDark ? 'Light mode' : 'Dark mode';
}

function toggleTheme(next) {
  theme = next || (theme === 'dark' ? 'light' : 'dark');
  setTheme(theme);
  syncThemeIcons();
  if (ui.view === 'settings') renderView();
  showToast(`Switched to ${theme} theme`, 'info');
}

function renderSidebar() {
  const pendingLeaves = state.leaves.filter((l) => l.status === 'Pending').length;
  navEl.innerHTML = NAV_GROUPS.map((group) => `
    <div class="nav-section-label">${esc(group.label)}</div>
    ${group.items.map((item) => {
      const badge = item.badgeKey === 'pendingLeaves' && pendingLeaves > 0
        ? `<span class="nav-badge warn">${pendingLeaves}</span>`
        : '';
      return `
        <button class="nav-item ${ui.view === item.id ? 'active' : ''}" data-nav="${item.id}" title="${esc(item.label)}">
          <span class="nav-icon">${icons[item.icon]}</span>
          <span class="nav-label">${esc(item.label)}</span>
          ${badge}
        </button>
      `;
    }).join('')}
  `).join('');

  const user = state.currentUserId
    ? state.employees.find((e) => e.id === state.currentUserId)
    : state.employees[0];
  const av = document.getElementById('user-avatar');
  if (user) {
    av.textContent = initials(user.name);
    av.className = `avatar avatar-sm ${avatarTone(user.id)}`;
    document.getElementById('user-name').textContent = user.name;
    document.getElementById('user-role').textContent = user.role;
  } else {
    av.textContent = initials(state.company.name || 'NI');
    av.className = 'avatar avatar-sm avatar-t1';
    document.getElementById('user-name').textContent = 'Admin';
    document.getElementById('user-role').textContent = 'HR Administrator';
  }
}

function renderNotifications() {
  const unreadCount = state.notifications.filter((n) => n.unread).length;
  document.getElementById('notif-badge').classList.toggle('hidden', unreadCount === 0);
  notifPopover.innerHTML = `
    <div class="card-header" style="padding:12px 16px">
      <strong class="ink" style="font-size:13px">Notifications ${unreadCount ? `(${unreadCount})` : ''}</strong>
      ${state.notifications.length ? `<button class="btn btn-ghost btn-xs" data-action="mark-all-read">Mark all read</button>` : ''}
    </div>
    <div style="max-height:300px;overflow-y:auto">
      ${state.notifications.length ? state.notifications.map((n) => `
        <button class="list-item" style="width:100%;text-align:left;padding:11px 16px;background:${n.unread ? 'var(--accent-soft)' : 'transparent'}" data-action="open-notif" data-id="${esc(n.id)}" data-view="${esc(n.view)}">
          <div>
            <div style="font-size:12.5px;color:var(--ink)">${esc(n.text)}</div>
            <div class="faint" style="font-size:11px;margin-top:2px">${esc(n.time)}</div>
          </div>
        </button>
      `).join('') : `<div class="empty-state" style="padding:28px 16px">No notifications yet.</div>`}
    </div>
  `;
}

function renderClockChip() {
  const s = state.attendanceSession;
  const chip = document.getElementById('clock-chip');
  const label = document.getElementById('clock-chip-label');
  const elapsedMs = s.totalTodayMs + (s.clockedIn && s.clockInTime ? Date.now() - s.clockInTime : 0);
  chip.classList.toggle('is-in', s.clockedIn);
  label.textContent = s.clockedIn ? formatDuration(elapsedMs) : 'Clock In';

  const heroTimer = document.getElementById('live-shift-timer');
  if (heroTimer) heroTimer.textContent = formatDuration(elapsedMs);
  const attTimer = document.getElementById('att-live-timer');
  if (attTimer) attTimer.textContent = formatDuration(elapsedMs);
}

function renderView(keepFocusSelector = null) {
  const [title, subtitle] = VIEW_TITLES[ui.view] || VIEW_TITLES.overview;
  titleEl.textContent = title;
  subtitleEl.textContent = ui.view === 'overview' ? `${state.company.name} · ${subtitle}` : subtitle;

  let html = '';
  switch (ui.view) {
    case 'overview': html = renderOverview(state, ui); break;
    case 'people': html = renderPeople(state, ui); break;
    case 'attendance': html = renderAttendance(state, ui); break;
    case 'leave': html = renderLeave(state, ui); break;
    case 'recruitment': html = renderRecruitment(state, ui); break;
    case 'payroll': html = renderPayroll(state, ui); break;
    case 'performance': html = renderPerformance(state, ui); break;
    case 'onboarding': html = renderOnboarding(state, ui); break;
    case 'settings': html = renderSettings(state, theme); break;
    default: html = renderOverview(state, ui);
  }
  mainEl.innerHTML = html;

  if (keepFocusSelector) {
    const el = mainEl.querySelector(keepFocusSelector);
    if (el) {
      el.focus();
      const len = el.value?.length || 0;
      if (el.setSelectionRange) el.setSelectionRange(len, len);
    }
  }
  renderSidebar();
  renderNotifications();
  renderClockChip();
}

function navigate(viewId) {
  if (!VIEW_TITLES[viewId]) return;
  ui.view = viewId;
  ui.mobileOpen = false;
  appEl.classList.remove('mobile-open');
  notifPopover.classList.add('hidden');
  renderView();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

// ============================================================================
// OVERLAYS: DRAWERS & MODALS
// ============================================================================
function closeDrawer() {
  drawerRoot.classList.add('hidden');
  drawerRoot.setAttribute('aria-hidden', 'true');
  drawerRoot.innerHTML = '';
}

function closeModal() {
  modalRoot.classList.add('hidden');
  modalRoot.setAttribute('aria-hidden', 'true');
  modalRoot.innerHTML = '';
}

function openDrawer(title, bodyHtml, footerHtml = '') {
  drawerRoot.innerHTML = `
    <div class="overlay-scrim" data-close="drawer"></div>
    <aside class="drawer-panel" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="drawer-head">
        <h2 class="card-title" style="font-size:16px">${esc(title)}</h2>
        <button class="icon-btn" data-close="drawer" aria-label="Close">${icons.x}</button>
      </div>
      <div class="drawer-body">${bodyHtml}</div>
      ${footerHtml ? `<div class="drawer-foot">${footerHtml}</div>` : ''}
    </aside>
  `;
  drawerRoot.classList.remove('hidden');
  drawerRoot.setAttribute('aria-hidden', 'false');
}

function openModal(title, bodyHtml, footerHtml = '', wide = false) {
  modalRoot.innerHTML = `
    <div class="overlay-scrim" data-close="modal"></div>
    <div class="modal-center ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="modal-head">
        <h2 class="card-title" style="font-size:16px">${esc(title)}</h2>
        <button class="icon-btn" data-close="modal" aria-label="Close">${icons.x}</button>
      </div>
      <div class="modal-body">${bodyHtml}</div>
      ${footerHtml ? `<div class="modal-foot">${footerHtml}</div>` : ''}
    </div>
  `;
  modalRoot.classList.remove('hidden');
  modalRoot.setAttribute('aria-hidden', 'false');
}

function requireEmployeeFirst(reasonText) {
  if (state.employees.length > 0) return true;
  showToast(`Add an employee first to ${reasonText}`, 'warn');
  openAddEmployeeModal();
  return false;
}

function openEmployeeDrawer(empId) {
  const emp = state.employees.find((e) => e.id === empId);
  if (!emp) return;
  const cur = state.company.currency;
  const pillCls = statusPillClass(emp.status);
  openDrawer(
    'Employee Profile',
    `
      <div class="stack-lg">
        <div class="row" style="gap:14px">
          <div class="avatar avatar-lg ${avatarTone(emp.id)}">${esc(initials(emp.name))}</div>
          <div style="min-width:0;flex:1">
            <h3 class="ink" style="font-family:var(--font-display);font-size:19px;font-weight:700">${esc(emp.name)}</h3>
            <p class="muted" style="font-size:13px">${esc(emp.role)} · ${esc(emp.department)}</p>
            <div class="row-wrap" style="margin-top:8px">
              <span class="mono pill">${esc(emp.code)}</span>
              <span class="pill ${pillCls}"><span class="pill-dot"></span>${esc(emp.status)}</span>
              <span class="pill">${esc(emp.workMode)}</span>
            </div>
          </div>
        </div>

        <div class="grid-2" style="gap:12px;background:var(--bg-subtle);padding:14px;border-radius:var(--radius-md);border:1px solid var(--border)">
          <div><div class="meta-label">Email</div><div class="meta-val truncate" style="font-size:12.5px">${esc(emp.email)}</div></div>
          <div><div class="meta-label">Phone</div><div class="meta-val mono" style="font-size:12.5px">${esc(emp.phone || '—')}</div></div>
          <div><div class="meta-label">Location</div><div class="meta-val">${esc(emp.location || '—')}</div></div>
          <div><div class="meta-label">Reports To</div><div class="meta-val">${esc(emp.manager || '—')}</div></div>
          <div><div class="meta-label">Start Date</div><div class="meta-val mono">${formatDate(emp.startDate)}</div></div>
          <div><div class="meta-label">Monthly Salary</div><div class="meta-val mono">${formatMoney(emp.salary, cur)}</div></div>
        </div>

        <div>
          <div class="meta-label" style="margin-bottom:8px">Leave Balances</div>
          <div class="grid-3" style="gap:8px">
            <div class="card card-padded" style="padding:11px;text-align:center"><div class="mono ink" style="font-size:18px;font-weight:600">${emp.leaveBalance?.annual ?? state.company.leavePolicy.annual}</div><div class="faint" style="font-size:11px">Annual</div></div>
            <div class="card card-padded" style="padding:11px;text-align:center"><div class="mono ink" style="font-size:18px;font-weight:600">${emp.leaveBalance?.sick ?? state.company.leavePolicy.sick}</div><div class="faint" style="font-size:11px">Sick</div></div>
            <div class="card card-padded" style="padding:11px;text-align:center"><div class="mono ink" style="font-size:18px;font-weight:600">${emp.leaveBalance?.casual ?? state.company.leavePolicy.casual}</div><div class="faint" style="font-size:11px">Casual</div></div>
          </div>
        </div>

        <div>
          <div class="meta-label" style="margin-bottom:6px">Assigned Assets</div>
          <div class="row-wrap">${(emp.assets || []).length ? emp.assets.map((a) => `<span class="pill">${esc(a)}</span>`).join('') : '<span class="muted" style="font-size:12.5px">No assets assigned</span>'}</div>
        </div>

        <div class="field">
          <label for="emp-note-input">HR Notes</label>
          <textarea class="textarea" id="emp-note-input" placeholder="Add private HR notes...">${esc(emp.notes || '')}</textarea>
        </div>

        <div class="field">
          <label for="emp-status-select">Employment Status</label>
          <select class="select" id="emp-status-select">
            ${['Active', 'On Leave', 'Onboarding', 'Inactive'].map((s) => `<option value="${s}" ${emp.status === s ? 'selected' : ''}>${s}</option>`).join('')}
          </select>
        </div>
      </div>
    `,
    `
      <button class="btn btn-bad btn-sm" style="margin-right:auto" data-action="delete-employee" data-id="${esc(emp.id)}">${icons.trash} Remove</button>
      <button class="btn btn-secondary btn-sm" data-close="drawer">Close</button>
      <button class="btn btn-primary btn-sm" data-action="save-employee-drawer" data-id="${esc(emp.id)}">Save Changes</button>
    `
  );
}

function openCandidateDrawer(candId) {
  const c = state.candidates.find((x) => x.id === candId);
  if (!c) return;
  openDrawer(
    'Candidate Profile',
    `
      <div class="stack-lg">
        <div class="row" style="gap:14px">
          <div class="avatar avatar-lg ${avatarTone(c.id)}">${esc(initials(c.name))}</div>
          <div style="min-width:0;flex:1">
            <h3 class="ink" style="font-family:var(--font-display);font-size:19px;font-weight:700">${esc(c.name)}</h3>
            <p class="muted" style="font-size:13px">${esc(c.role)}</p>
            <div class="row-wrap" style="margin-top:8px">
              <span class="pill pill-accent">${esc(c.stage)}</span>
              <span class="mono pill pill-ok">${c.score}% match</span>
            </div>
          </div>
        </div>
        <div class="grid-2" style="gap:12px;background:var(--bg-subtle);padding:14px;border-radius:var(--radius-md);border:1px solid var(--border)">
          <div><div class="meta-label">Email</div><div class="meta-val truncate" style="font-size:12.5px">${esc(c.email)}</div></div>
          <div><div class="meta-label">Location</div><div class="meta-val">${esc(c.location || '—')}</div></div>
          <div><div class="meta-label">Department</div><div class="meta-val">${esc(c.department)}</div></div>
          <div><div class="meta-label">Applied</div><div class="meta-val mono">${formatDate(c.appliedAt)}</div></div>
        </div>
        <div class="field">
          <label for="cand-stage-sel">Pipeline Stage</label>
          <select class="select" id="cand-stage-sel">
            ${PIPELINE_STAGES.map((st) => `<option value="${st}" ${c.stage === st ? 'selected' : ''}>${st}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label for="cand-notes-input">Interview Notes</label>
          <textarea class="textarea" id="cand-notes-input" placeholder="Add screening or interview notes...">${esc(c.notes || '')}</textarea>
        </div>
      </div>
    `,
    `
      <button class="btn btn-bad btn-sm" style="margin-right:auto" data-action="delete-cand" data-id="${esc(c.id)}">Remove</button>
      <button class="btn btn-secondary btn-sm" data-close="drawer">Close</button>
      <button class="btn btn-primary btn-sm" data-action="save-cand-drawer" data-id="${esc(c.id)}">Save</button>
    `
  );
}

function openAddEmployeeModal() {
  openModal(
    'Add New Employee',
    `
      <form id="add-emp-form" class="form-grid">
        <div class="field"><label>Full Name *</label><input class="input" name="name" required placeholder="Employee full name" /></div>
        <div class="field"><label>Work Email *</label><input class="input" name="email" type="email" required placeholder="name@${esc(state.company.domain || 'company.com')}" /></div>
        <div class="field"><label>Role / Title *</label><input class="input" name="role" required placeholder="e.g. Software Engineer" /></div>
        <div class="field"><label>Department</label><select class="select" name="department">${DEPARTMENTS.map((d) => `<option>${d}</option>`).join('')}</select></div>
        <div class="field"><label>Phone</label><input class="input mono" name="phone" placeholder="+91 00000 00000" /></div>
        <div class="field"><label>Manager / Reports To</label><input class="input" name="manager" placeholder="Optional" /></div>
        <div class="field"><label>Location</label><input class="input" name="location" placeholder="City, Country" /></div>
        <div class="field"><label>Work Mode</label><select class="select" name="workMode"><option>Hybrid</option><option>Office</option><option>Remote</option></select></div>
        <div class="field"><label>Monthly Salary (${esc(state.company.currency)})</label><input class="input mono" name="salary" type="number" min="0" value="0" /></div>
        <div class="field"><label>Start Date</label><input class="input mono" name="startDate" type="date" value="${TODAY}" /></div>
      </form>
    `,
    `<button class="btn btn-secondary btn-sm" data-close="modal">Cancel</button><button class="btn btn-primary btn-sm" type="submit" form="add-emp-form">Create Employee</button>`
  );
}

function openRequestLeaveModal() {
  if (!requireEmployeeFirst('request leave')) return;
  openModal(
    'Request Leave',
    `
      <form id="request-leave-form" class="form-grid">
        <div class="field form-span-2">
          <label>Employee</label>
          <select class="select" name="employeeId">
            ${state.employees.map((e) => `<option value="${esc(e.id)}" ${e.id === state.currentUserId ? 'selected' : ''}>${esc(e.name)} (${esc(e.department)})</option>`).join('')}
          </select>
        </div>
        <div class="field"><label>Leave Type</label><select class="select" name="type"><option>Annual</option><option>Sick</option><option>Casual</option><option>Parental</option></select></div>
        <div class="field"><label>Coverage Person</label><input class="input" name="cover" placeholder="Teammate covering tasks" /></div>
        <div class="field"><label>Start Date *</label><input class="input mono" name="startDate" type="date" required value="${TODAY}" /></div>
        <div class="field"><label>End Date *</label><input class="input mono" name="endDate" type="date" required value="${TODAY}" /></div>
        <div class="field form-span-2"><label>Reason *</label><textarea class="textarea" name="reason" required placeholder="Brief context for your manager..."></textarea></div>
      </form>
    `,
    `<button class="btn btn-secondary btn-sm" data-close="modal">Cancel</button><button class="btn btn-primary btn-sm" type="submit" form="request-leave-form">Submit Request</button>`
  );
}

function openAddApprovalModal() {
  if (!requireEmployeeFirst('create a request')) return;
  openModal(
    'Add Action Request',
    `
      <form id="add-approval-form" class="form-grid">
        <div class="field">
          <label>Employee</label>
          <select class="select" name="employeeId">
            ${state.employees.map((e) => `<option value="${esc(e.id)}">${esc(e.name)}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label>Type</label>
          <select class="select" name="kind"><option>Expense</option><option>Regularization</option><option>Asset</option><option>Other</option></select>
        </div>
        <div class="field form-span-2"><label>Title *</label><input class="input" name="title" required placeholder="e.g. Travel reimbursement or late check-in" /></div>
        <div class="field form-span-2"><label>Details *</label><textarea class="textarea" name="detail" required placeholder="Amount, date, or brief context..."></textarea></div>
      </form>
    `,
    `<button class="btn btn-secondary btn-sm" data-close="modal">Cancel</button><button class="btn btn-primary btn-sm" type="submit" form="add-approval-form">Add to Queue</button>`
  );
}

function openAddScheduleModal() {
  openModal(
    'Add Schedule Event',
    `
      <form id="add-schedule-form" class="form-grid">
        <div class="field form-span-2"><label>Event Title *</label><input class="input" name="title" required placeholder="e.g. Team onboarding sync or interview panel" /></div>
        <div class="field"><label>Date &amp; Time *</label><input class="input" name="meta" required placeholder="e.g. Jan 10 · 11:00 AM" /></div>
        <div class="field"><label>Category</label><select class="select" name="tag"><option>Interview</option><option>Payroll</option><option>Onboarding</option><option>Performance</option><option>Meeting</option></select></div>
      </form>
    `,
    `<button class="btn btn-secondary btn-sm" data-close="modal">Cancel</button><button class="btn btn-primary btn-sm" type="submit" form="add-schedule-form">Add Event</button>`
  );
}

function openAddCandidateModal() {
  const roleField = state.jobs.length
    ? `<select class="select" name="role">${state.jobs.map((j) => `<option>${esc(j.title)}</option>`).join('')}</select>`
    : `<input class="input" name="role" required placeholder="e.g. Frontend Engineer" />`;
  openModal(
    'Add Candidate',
    `
      <form id="add-cand-form" class="form-grid">
        <div class="field"><label>Full Name *</label><input class="input" name="name" required placeholder="Candidate name" /></div>
        <div class="field"><label>Email *</label><input class="input" name="email" type="email" required placeholder="candidate@email.com" /></div>
        <div class="field"><label>Role *</label>${roleField}</div>
        <div class="field"><label>Department</label><select class="select" name="department">${DEPARTMENTS.map((d) => `<option>${d}</option>`).join('')}</select></div>
        <div class="field"><label>Location</label><input class="input" name="location" placeholder="City, Country" /></div>
        <div class="field"><label>Stage</label><select class="select" name="stage">${PIPELINE_STAGES.slice(0, 4).map((s) => `<option>${s}</option>`).join('')}</select></div>
        <div class="field"><label>Match Score (%)</label><input class="input mono" name="score" type="number" min="40" max="100" value="85" /></div>
        <div class="field form-span-2"><label>Notes</label><textarea class="textarea" name="notes" placeholder="Portfolio highlights or screening summary..."></textarea></div>
      </form>
    `,
    `<button class="btn btn-secondary btn-sm" data-close="modal">Cancel</button><button class="btn btn-primary btn-sm" type="submit" form="add-cand-form">Add to Pipeline</button>`
  );
}

function openAddJobModal() {
  openModal(
    'Create Open Role',
    `
      <form id="add-job-form" class="form-grid">
        <div class="field form-span-2"><label>Role Title *</label><input class="input" name="title" required placeholder="e.g. Mobile App Engineer" /></div>
        <div class="field"><label>Department</label><select class="select" name="department">${DEPARTMENTS.map((d) => `<option>${d}</option>`).join('')}</select></div>
        <div class="field"><label>Open Positions</label><input class="input mono" name="open" type="number" min="1" max="50" value="1" /></div>
      </form>
    `,
    `<button class="btn btn-secondary btn-sm" data-close="modal">Cancel</button><button class="btn btn-primary btn-sm" type="submit" form="add-job-form">Publish Role</button>`
  );
}

function openAddGoalModal() {
  const ownerField = state.employees.length
    ? `<select class="select" name="ownerId">${state.employees.map((e) => `<option value="${esc(e.id)}">${esc(e.name)}</option>`).join('')}</select>`
    : `<select class="select" name="ownerId"><option value="">Unassigned (Company)</option></select>`;
  openModal(
    'Add Objective / Goal',
    `
      <form id="add-goal-form" class="form-grid">
        <div class="field form-span-2"><label>Objective Title *</label><input class="input" name="title" required placeholder="e.g. Reduce onboarding ramp time by 25%" /></div>
        <div class="field"><label>Owner</label>${ownerField}</div>
        <div class="field"><label>Department</label><select class="select" name="department">${DEPARTMENTS.map((d) => `<option>${d}</option>`).join('')}</select></div>
        <div class="field form-span-2"><label>Due Date</label><input class="input mono" name="dueDate" type="date" value="${TODAY}" /></div>
      </form>
    `,
    `<button class="btn btn-secondary btn-sm" data-close="modal">Cancel</button><button class="btn btn-primary btn-sm" type="submit" form="add-goal-form">Create Goal</button>`
  );
}

function openAddReviewModal() {
  if (!requireEmployeeFirst('schedule a review')) return;
  openModal(
    'Add Performance Review',
    `
      <form id="add-review-form" class="form-grid">
        <div class="field">
          <label>Employee</label>
          <select class="select" name="employeeId">
            ${state.employees.map((e) => `<option value="${esc(e.id)}">${esc(e.name)}</option>`).join('')}
          </select>
        </div>
        <div class="field"><label>Reviewer Name</label><input class="input" name="reviewer" placeholder="Manager or peer name" /></div>
        <div class="field"><label>Cycle</label><input class="input" name="cycle" value="${esc(state.payroll.cycle)}" /></div>
        <div class="field"><label>Initial Status</label><select class="select" name="status"><option>Pending</option><option>Completed</option></select></div>
      </form>
    `,
    `<button class="btn btn-secondary btn-sm" data-close="modal">Cancel</button><button class="btn btn-primary btn-sm" type="submit" form="add-review-form">Add Review</button>`
  );
}

function openReviewModal(reviewId) {
  const rev = state.reviews.find((r) => r.id === reviewId);
  if (!rev) return;
  const emp = state.employees.find((e) => e.id === rev.employeeId);
  openModal(
    `Performance Review — ${emp?.name || ''}`,
    `
      <form id="review-form" data-id="${esc(rev.id)}" class="stack-md">
        <div class="field">
          <label>Overall Rating (1.0 – 5.0)</label>
          <input class="input mono" name="rating" type="number" step="0.1" min="1" max="5" required value="${rev.rating ?? 4.0}" />
        </div>
        <div class="field">
          <label>Reviewer Summary *</label>
          <textarea class="textarea" name="note" required placeholder="Key strengths, impact, and growth areas...">${esc(rev.note || '')}</textarea>
        </div>
      </form>
    `,
    `<button class="btn btn-secondary btn-sm" data-close="modal">Cancel</button><button class="btn btn-primary btn-sm" type="submit" form="review-form">Submit Evaluation</button>`
  );
}

function openAddOnboardingModal() {
  openModal(
    'Launch Onboarding Checklist',
    `
      <form id="add-ob-form" class="form-grid">
        <div class="field"><label>Employee Name *</label><input class="input" name="employeeName" required placeholder="New hire name" /></div>
        <div class="field"><label>Role *</label><input class="input" name="role" required placeholder="Role title" /></div>
        <div class="field"><label>Start Date</label><input class="input mono" name="startDate" type="date" value="${TODAY}" /></div>
        <div class="field"><label>Workflow Type</label><select class="select" name="type"><option>Onboarding</option><option>Pre-boarding</option></select></div>
      </form>
    `,
    `<button class="btn btn-secondary btn-sm" data-close="modal">Cancel</button><button class="btn btn-primary btn-sm" type="submit" form="add-ob-form">Launch Checklist</button>`
  );
}

function openPayslipModal(empId) {
  const { rows } = computePayrollSummary(state);
  const row = rows.find((r) => r.emp.id === empId);
  if (!row) return;
  const cur = state.company.currency;
  openModal(
    `Payslip · ${state.payroll.cycle}`,
    `
      <div class="payslip-box">
        <div class="payslip-brand-row">
          <div>
            <img src="./assets/logo-light.png" alt="${esc(state.company.name)}" class="payslip-logo logo-for-light" />
            <img src="./assets/logo-dark.png" alt="${esc(state.company.name)}" class="payslip-logo logo-for-dark" />
          </div>
          <div style="text-align:right">
            <div class="mono ink" style="font-size:12px;font-weight:600">${esc(state.payroll.cycle)}</div>
            <div class="muted" style="font-size:11px">Pay Date: ${formatDate(state.payroll.payDate)}</div>
          </div>
        </div>
        <div class="grid-2" style="gap:10px;margin-bottom:16px;font-size:12.5px">
          <div><div class="meta-label">Employee</div><div class="ink" style="font-weight:600">${esc(row.emp.name)}</div><div class="muted">${esc(row.emp.role)}</div></div>
          <div><div class="meta-label">Employee ID</div><div class="mono ink">${esc(row.emp.code)}</div><div class="muted">${esc(row.emp.department)}</div></div>
        </div>
        <table class="table" style="border:1px solid var(--border);border-radius:8px;overflow:hidden">
          <thead><tr><th>Component</th><th style="text-align:right">Amount</th></tr></thead>
          <tbody>
            <tr><td>Base Monthly Salary</td><td class="mono" style="text-align:right">${formatMoney(row.base, cur)}</td></tr>
            <tr><td>Performance Bonus / Adjustment</td><td class="mono" style="text-align:right">${formatMoney(row.bonus, cur)}</td></tr>
            <tr><td>Gross Earnings</td><td class="mono ink" style="text-align:right;font-weight:600">${formatMoney(row.gross, cur)}</td></tr>
            <tr><td class="muted">Tax / TDS Deduction (${state.company.taxRate}%)</td><td class="mono" style="text-align:right;color:var(--bad)">- ${formatMoney(row.tax, cur)}</td></tr>
            <tr style="background:var(--accent-soft)"><td><strong class="ink">Net Payable</strong></td><td class="mono" style="text-align:right;font-weight:700;color:var(--accent);font-size:15px">${formatMoney(row.net, cur)}</td></tr>
          </tbody>
        </table>
      </div>
    `,
    `<button class="btn btn-secondary btn-sm" data-close="modal">Close</button><button class="btn btn-primary btn-sm" onclick="window.print()">${icons.printer} Print / PDF</button>`,
    true
  );
}

// ============================================================================
// COMMAND PALETTE (⌘K / Ctrl+K)
// ============================================================================
function getPaletteItems(q) {
  const query = q.trim().toLowerCase();
  const actions = [
    { group: 'Quick Actions', label: 'Add New Employee', hint: 'Action', run: () => openAddEmployeeModal() },
    { group: 'Quick Actions', label: 'Create Open Role', hint: 'Action', run: () => openAddJobModal() },
    { group: 'Quick Actions', label: 'Add Candidate', hint: 'Action', run: () => openAddCandidateModal() },
    { group: 'Quick Actions', label: 'Request Leave', hint: 'Action', run: () => openRequestLeaveModal() },
    { group: 'Quick Actions', label: 'Add Goal', hint: 'Action', run: () => openAddGoalModal() },
    { group: 'Quick Actions', label: 'Launch Onboarding Checklist', hint: 'Action', run: () => openAddOnboardingModal() },
    { group: 'Quick Actions', label: 'Add Schedule Event', hint: 'Action', run: () => openAddScheduleModal() },
    { group: 'Quick Actions', label: `Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Theme`, hint: 'Theme', run: () => toggleTheme() },
    { group: 'Quick Actions', label: state.attendanceSession.clockedIn ? 'Clock Out' : 'Clock In', hint: 'Time', run: () => handleClockToggle() },
  ];
  const pages = Object.entries(VIEW_TITLES).map(([id, [label]]) => ({
    group: 'Pages',
    label,
    hint: 'Navigate',
    run: () => navigate(id),
  }));
  const people = state.employees.map((e) => ({
    group: 'People',
    label: `${e.name} — ${e.role}`,
    hint: e.code,
    run: () => openEmployeeDrawer(e.id),
  }));
  const all = [...actions, ...pages, ...people];
  return query ? all.filter((x) => x.label.toLowerCase().includes(query) || x.hint.toLowerCase().includes(query)) : all.slice(0, 14);
}

function renderPalette() {
  if (!ui.paletteOpen) {
    paletteRoot.classList.add('hidden');
    paletteRoot.setAttribute('aria-hidden', 'true');
    paletteRoot.innerHTML = '';
    return;
  }
  const items = getPaletteItems(ui.paletteQuery);
  ui.paletteIndex = Math.min(ui.paletteIndex, Math.max(0, items.length - 1));
  let lastGroup = '';
  paletteRoot.innerHTML = `
    <div class="overlay-scrim" data-close="palette"></div>
    <div class="palette-box" role="dialog" aria-modal="true" aria-label="Command palette">
      <div class="palette-input-row">
        <span class="muted">${icons.search}</span>
        <input class="palette-input" id="palette-input" type="text" placeholder="Search employees, pages, or actions..." value="${esc(ui.paletteQuery)}" autocomplete="off" />
        <kbd class="kbd">ESC</kbd>
      </div>
      <div class="palette-results">
        ${items.length ? items.map((it, idx) => {
          const header = it.group !== lastGroup ? `<div class="palette-group-label">${esc(it.group)}</div>` : '';
          lastGroup = it.group;
          return `${header}<button class="palette-item ${idx === ui.paletteIndex ? 'selected' : ''}" data-palette-idx="${idx}"><span>${esc(it.label)}</span><span class="mono faint" style="font-size:11px">${esc(it.hint)}</span></button>`;
        }).join('') : `<div class="empty-state">No results for "${esc(ui.paletteQuery)}"</div>`}
      </div>
    </div>
  `;
  paletteRoot.classList.remove('hidden');
  paletteRoot.setAttribute('aria-hidden', 'false');
  const inp = document.getElementById('palette-input');
  if (inp) {
    inp.focus();
    inp.setSelectionRange(inp.value.length, inp.value.length);
  }
}

function openPalette() {
  ui.paletteOpen = true;
  ui.paletteQuery = '';
  ui.paletteIndex = 0;
  renderPalette();
}

function closePalette() {
  ui.paletteOpen = false;
  renderPalette();
}

// ============================================================================
// MUTATION HANDLERS
// ============================================================================
function handleClockToggle() {
  const s = state.attendanceSession;
  const me = state.currentUserId ? state.employees.find((e) => e.id === state.currentUserId) : null;
  if (s.clockedIn) {
    const nowMs = Date.now();
    const diff = nowMs - (s.clockInTime || nowMs);
    s.totalTodayMs += diff;
    const inStr = new Date(s.clockInTime || nowMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
    const outStr = new Date(nowMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
    s.logs.unshift({
      date: TODAY,
      inTime: inStr,
      outTime: outStr,
      hours: formatDuration(diff).slice(0, 5).replace(':', 'h ') + 'm',
      mode: s.workMode,
      status: s.workMode === 'Remote' ? 'Remote' : 'Present',
    });
    s.clockedIn = false;
    s.clockInTime = null;
    showToast('Clocked out — shift logged', 'ok');
  } else {
    s.clockedIn = true;
    s.clockInTime = Date.now();
    if (me) {
      me.todayAttendance = s.workMode === 'Remote' ? 'Remote' : 'Present';
      me.checkIn = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
    }
    showToast(`Clocked in (${s.workMode})`, 'ok');
  }
  persist();
  renderView();
}

function handleQuickAdd() {
  if (ui.view === 'leave') return openRequestLeaveModal();
  if (ui.view === 'recruitment') return openAddCandidateModal();
  if (ui.view === 'performance') return openAddGoalModal();
  if (ui.view === 'onboarding') return openAddOnboardingModal();
  return openAddEmployeeModal();
}

// ============================================================================
// EVENT WIRING
// ============================================================================
document.getElementById('brand-home-btn').addEventListener('click', () => navigate('overview'));
document.getElementById('sidebar-collapse-btn').addEventListener('click', () => {
  ui.sidebarCollapsed = !ui.sidebarCollapsed;
  appEl.classList.toggle('sidebar-collapsed', ui.sidebarCollapsed);
});
document.getElementById('mobile-menu-btn').addEventListener('click', () => {
  ui.mobileOpen = true;
  appEl.classList.add('mobile-open');
});
document.getElementById('sidebar-backdrop').addEventListener('click', () => {
  ui.mobileOpen = false;
  appEl.classList.remove('mobile-open');
});
document.getElementById('theme-toggle-btn').addEventListener('click', () => toggleTheme());
document.getElementById('sidebar-theme-btn').addEventListener('click', () => toggleTheme());
document.getElementById('current-user-card').addEventListener('click', () => navigate('settings'));
document.getElementById('cmd-trigger').addEventListener('click', openPalette);
document.getElementById('clock-chip').addEventListener('click', handleClockToggle);
document.getElementById('quick-add-btn').addEventListener('click', handleQuickAdd);
document.getElementById('notif-btn').addEventListener('click', (e) => {
  e.stopPropagation();
  notifPopover.classList.toggle('hidden');
});

document.addEventListener('click', (e) => {
  if (!e.target.closest('.popover-anchor')) notifPopover.classList.add('hidden');

  const closeTarget = e.target.closest('[data-close]');
  if (closeTarget) {
    const kind = closeTarget.dataset.close;
    if (kind === 'drawer') closeDrawer();
    if (kind === 'modal') closeModal();
    if (kind === 'palette') closePalette();
    return;
  }

  const palBtn = e.target.closest('[data-palette-idx]');
  if (palBtn) {
    const items = getPaletteItems(ui.paletteQuery);
    const chosen = items[Number(palBtn.dataset.paletteIdx)];
    closePalette();
    if (chosen) chosen.run();
    return;
  }

  const navBtn = e.target.closest('[data-nav]');
  if (navBtn) {
    navigate(navBtn.dataset.nav);
    return;
  }

  const setBtn = e.target.closest('[data-set]');
  if (setBtn) {
    ui[setBtn.dataset.set] = setBtn.dataset.val;
    renderView();
    return;
  }

  const actEl = e.target.closest('[data-action]');
  if (!actEl) return;
  const action = actEl.dataset.action;
  const id = actEl.dataset.id;

  if (action === 'open-candidate' && e.target.closest('button')) return;

  switch (action) {
    case 'toggle-clock':
      handleClockToggle();
      break;
    case 'set-workmode':
      state.attendanceSession.workMode = actEl.dataset.mode;
      persist();
      renderView();
      break;
    case 'set-theme':
      toggleTheme(actEl.dataset.theme);
      break;
    case 'mark-all-read':
      state.notifications.forEach((n) => (n.unread = false));
      persist();
      renderNotifications();
      break;
    case 'open-notif': {
      const n = state.notifications.find((x) => x.id === id);
      if (n) n.unread = false;
      persist();
      navigate(actEl.dataset.view || 'overview');
      break;
    }
    case 'leave-decision': {
      const lv = state.leaves.find((l) => l.id === id);
      if (!lv) break;
      const decision = actEl.dataset.decision;
      lv.status = decision;
      const emp = state.employees.find((x) => x.id === lv.employeeId);
      if (decision === 'Approved' && emp && emp.leaveBalance) {
        const key = lv.type.toLowerCase();
        if (key in emp.leaveBalance) emp.leaveBalance[key] = Math.max(0, emp.leaveBalance[key] - lv.days);
        if (TODAY >= lv.startDate && TODAY <= lv.endDate) {
          emp.status = 'On Leave';
          emp.todayAttendance = 'On Leave';
        }
      }
      addNotification(`Leave request for ${emp?.name || 'employee'} ${decision.toLowerCase()}.`, 'leave');
      persist();
      renderView();
      showToast(`Leave ${decision.toLowerCase()}`, decision === 'Approved' ? 'ok' : 'warn');
      break;
    }
    case 'approval-decision': {
      const ap = state.approvals.find((a) => a.id === id);
      if (!ap) break;
      ap.status = actEl.dataset.decision;
      persist();
      renderView();
      showToast(`Request ${ap.status.toLowerCase()}`, ap.status === 'Approved' ? 'ok' : 'warn');
      break;
    }
    case 'open-add-approval':
      openAddApprovalModal();
      break;
    case 'open-add-schedule':
      openAddScheduleModal();
      break;
    case 'delete-schedule':
      state.schedule = state.schedule.filter((s) => s.id !== id);
      persist();
      renderView();
      showToast('Event removed', 'warn');
      break;
    case 'open-employee':
      openEmployeeDrawer(id);
      break;
    case 'open-add-employee':
      openAddEmployeeModal();
      break;
    case 'save-employee-drawer': {
      const emp = state.employees.find((x) => x.id === id);
      if (emp) {
        emp.notes = document.getElementById('emp-note-input').value.trim();
        emp.status = document.getElementById('emp-status-select').value;
        persist();
        closeDrawer();
        renderView();
        showToast(`Updated ${emp.name}`, 'ok');
      }
      break;
    }
    case 'delete-employee': {
      const emp = state.employees.find((x) => x.id === id);
      state.employees = state.employees.filter((x) => x.id !== id);
      if (state.currentUserId === id) state.currentUserId = state.employees[0]?.id || null;
      persist();
      closeDrawer();
      renderView();
      showToast(`Removed ${emp?.name || 'employee'}`, 'warn');
      break;
    }
    case 'open-request-leave':
      openRequestLeaveModal();
      break;
    case 'cal-prev':
      ui.calMonth -= 1;
      if (ui.calMonth < 0) { ui.calMonth = 11; ui.calYear -= 1; }
      renderView();
      break;
    case 'cal-next':
      ui.calMonth += 1;
      if (ui.calMonth > 11) { ui.calMonth = 0; ui.calYear += 1; }
      renderView();
      break;
    case 'open-add-candidate':
      openAddCandidateModal();
      break;
    case 'open-add-job':
      openAddJobModal();
      break;
    case 'open-candidate':
      openCandidateDrawer(id);
      break;
    case 'save-cand-drawer': {
      const c = state.candidates.find((x) => x.id === id);
      if (c) {
        c.stage = document.getElementById('cand-stage-sel').value;
        c.notes = document.getElementById('cand-notes-input').value.trim();
        persist();
        closeDrawer();
        renderView();
        showToast(`Saved ${c.name}`, 'ok');
      }
      break;
    }
    case 'delete-cand':
      state.candidates = state.candidates.filter((x) => x.id !== id);
      persist();
      closeDrawer();
      renderView();
      showToast('Candidate removed', 'warn');
      break;
    case 'advance-cand': {
      const c = state.candidates.find((x) => x.id === id);
      if (!c) break;
      const idx = PIPELINE_STAGES.indexOf(c.stage);
      if (idx < PIPELINE_STAGES.length - 1) {
        c.stage = PIPELINE_STAGES[idx + 1];
        persist();
        renderView();
        showToast(`${c.name} moved to ${c.stage}`, 'ok');
      }
      break;
    }
    case 'hire-to-employee': {
      const c = state.candidates.find((x) => x.id === id);
      if (!c) break;
      const code = nextEmployeeCode(state.employees);
      const newEmp = {
        id: 'emp-' + Date.now(),
        code,
        name: c.name,
        email: c.email,
        phone: '—',
        role: c.role,
        department: c.department,
        manager: '—',
        location: c.location || '—',
        workMode: 'Hybrid',
        startDate: TODAY,
        salary: 0,
        status: 'Onboarding',
        todayAttendance: 'Present',
        checkIn: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }),
        leaveBalance: { ...state.company.leavePolicy },
        assets: [],
        notes: c.notes || '',
      };
      state.employees.push(newEmp);
      if (!state.currentUserId) state.currentUserId = newEmp.id;
      state.candidates = state.candidates.filter((x) => x.id !== id);
      state.onboarding.unshift({
        id: 'ob-' + Date.now(),
        employeeId: newEmp.id,
        employeeName: newEmp.name,
        role: newEmp.role,
        startDate: TODAY,
        type: 'Onboarding',
        tasks: [
          { id: 't-' + Date.now() + '1', label: 'Signed offer letter & NDA collected', done: true },
          { id: 't-' + Date.now() + '2', label: 'Work email & SSO provisioned', done: false },
          { id: 't-' + Date.now() + '3', label: 'Laptop & equipment shipped', done: false },
          { id: 't-' + Date.now() + '4', label: 'Security & compliance orientation', done: false },
        ],
      });
      addNotification(`${c.name} converted to employee (${code}).`, 'people');
      persist();
      renderView();
      showToast(`${c.name} added to People (${code})`, 'ok');
      break;
    }
    case 'advance-payroll': {
      state.payroll.stage = actEl.dataset.next;
      addNotification(`${state.payroll.cycle} payroll moved to ${state.payroll.stage}.`, 'payroll');
      persist();
      renderView();
      showToast(`Payroll status: ${state.payroll.stage}`, 'ok');
      break;
    }
    case 'open-payslip':
      openPayslipModal(id);
      break;
    case 'open-add-goal':
      openAddGoalModal();
      break;
    case 'delete-goal':
      state.goals = state.goals.filter((g) => g.id !== id);
      persist();
      renderView();
      showToast('Goal deleted', 'warn');
      break;
    case 'open-add-review':
      openAddReviewModal();
      break;
    case 'open-review':
      openReviewModal(id);
      break;
    case 'delete-review':
      state.reviews = state.reviews.filter((r) => r.id !== id);
      persist();
      renderView();
      showToast('Review deleted', 'warn');
      break;
    case 'open-add-onboarding':
      openAddOnboardingModal();
      break;
    case 'delete-onboarding':
      state.onboarding = state.onboarding.filter((o) => o.id !== id);
      persist();
      renderView();
      showToast('Checklist removed', 'warn');
      break;
    case 'toggle-ob-task': {
      const ob = state.onboarding.find((o) => o.id === actEl.dataset.ob);
      const t = ob?.tasks.find((x) => x.id === actEl.dataset.task);
      if (t) {
        t.done = !t.done;
        persist();
        renderView();
      }
      break;
    }
    case 'export-people':
      exportCSV(
        'nefron-employees.csv',
        ['ID', 'Name', 'Email', 'Role', 'Department', 'Mode', 'Location', 'Status', 'Start Date'],
        state.employees.map((e) => [e.code, e.name, e.email, e.role, e.department, e.workMode, e.location, e.status, e.startDate])
      );
      showToast('Exported employees CSV', 'ok');
      break;
    case 'export-attendance':
      exportCSV(
        `nefron-attendance-${TODAY}.csv`,
        ['ID', 'Name', 'Department', 'Check-In', 'Status'],
        state.employees.map((e) => [e.code, e.name, e.department, e.checkIn, e.todayAttendance])
      );
      showToast('Exported attendance CSV', 'ok');
      break;
    case 'export-payroll': {
      const { rows } = computePayrollSummary(state);
      exportCSV(
        `nefron-payroll-${state.payroll.cycle.toLowerCase().replace(/\s+/g, '-')}.csv`,
        ['ID', 'Name', 'Base', 'Bonus', 'Gross', 'Tax', 'Net'],
        rows.map((r) => [r.emp.code, r.emp.name, r.base, r.bonus, r.gross, r.tax, r.net])
      );
      showToast('Exported payroll CSV', 'ok');
      break;
    }
    case 'export-json': {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'nefron-hrms-backup.json';
      a.click();
      URL.revokeObjectURL(url);
      showToast('JSON backup downloaded', 'ok');
      break;
    }
    case 'reset-data':
      state = resetState();
      renderView();
      showToast('All workspace data cleared', 'warn');
      break;
  }
});

// Input & Change events
document.addEventListener('input', (e) => {
  if (e.target.id === 'palette-input') {
    ui.paletteQuery = e.target.value;
    ui.paletteIndex = 0;
    renderPalette();
    return;
  }
  const key = e.target.dataset.input;
  if (key === 'peopleSearch') {
    ui.peopleSearch = e.target.value;
    renderView('[data-input="peopleSearch"]');
    return;
  }
  if (e.target.dataset.action === 'goal-progress') {
    const g = state.goals.find((x) => x.id === e.target.dataset.id);
    if (g) {
      g.progress = Number(e.target.value);
      g.status = g.progress >= 75 ? 'On Track' : g.progress >= 45 ? 'At Risk' : 'Pending';
      persist();
      renderView();
    }
  }
});

document.addEventListener('change', (e) => {
  const ch = e.target.dataset.change;
  if (ch) {
    ui[ch] = e.target.value;
    renderView();
    return;
  }
  if (e.target.dataset.action === 'override-att') {
    const emp = state.employees.find((x) => x.id === e.target.dataset.id);
    if (emp) {
      emp.todayAttendance = e.target.value;
      persist();
      renderView();
      showToast(`${emp.name} marked ${e.target.value}`, 'info');
    }
  }
  if (e.target.dataset.action === 'payroll-bonus') {
    state.payroll.adjustments[e.target.dataset.id] = Math.max(0, Number(e.target.value) || 0);
    persist();
    renderView();
    showToast('Payroll bonus recalculated', 'ok');
  }
});

// Form submissions
document.addEventListener('submit', (e) => {
  const form = e.target;
  if (!(form instanceof HTMLFormElement)) return;
  const fd = new FormData(form);

  if (form.id === 'add-emp-form') {
    e.preventDefault();
    const code = nextEmployeeCode(state.employees);
    const emp = {
      id: 'emp-' + Date.now(),
      code,
      name: String(fd.get('name')).trim(),
      email: String(fd.get('email')).trim(),
      phone: String(fd.get('phone') || '').trim() || '—',
      role: String(fd.get('role')).trim(),
      department: String(fd.get('department')),
      manager: String(fd.get('manager') || '').trim() || '—',
      location: String(fd.get('location') || '').trim() || '—',
      workMode: String(fd.get('workMode')),
      startDate: String(fd.get('startDate') || TODAY),
      salary: Number(fd.get('salary')) || 0,
      status: 'Active',
      todayAttendance: fd.get('workMode') === 'Remote' ? 'Remote' : 'Present',
      checkIn: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }),
      leaveBalance: { ...state.company.leavePolicy },
      assets: [],
      notes: '',
    };
    state.employees.unshift(emp);
    if (!state.currentUserId) state.currentUserId = emp.id;
    addNotification(`${emp.name} (${emp.code}) joined ${emp.department}.`, 'people');
    persist();
    closeModal();
    navigate('people');
    showToast(`Added ${emp.name} (${emp.code})`, 'ok');
  }

  if (form.id === 'request-leave-form') {
    e.preventDefault();
    const startDate = String(fd.get('startDate'));
    const endDate = String(fd.get('endDate'));
    const days = calcWorkingDays(startDate, endDate);
    if (days <= 0) {
      showToast('End date must be on or after start date', 'bad');
      return;
    }
    const employeeId = String(fd.get('employeeId'));
    const emp = state.employees.find((x) => x.id === employeeId);
    state.leaves.unshift({
      id: 'lv-' + Date.now(),
      employeeId,
      type: String(fd.get('type')),
      startDate,
      endDate,
      days,
      reason: String(fd.get('reason')).trim(),
      cover: String(fd.get('cover') || 'TBD'),
      status: 'Pending',
      submittedAt: TODAY,
    });
    addNotification(`${emp?.name || 'Employee'} requested ${days}d ${fd.get('type')} leave.`, 'leave');
    persist();
    closeModal();
    navigate('leave');
    showToast('Leave request submitted', 'ok');
  }

  if (form.id === 'add-approval-form') {
    e.preventDefault();
    const title = String(fd.get('title')).trim();
    state.approvals.unshift({
      id: 'ap-' + Date.now(),
      kind: String(fd.get('kind')),
      employeeId: String(fd.get('employeeId')),
      title,
      detail: String(fd.get('detail')).trim(),
      date: TODAY,
      status: 'Pending',
    });
    addNotification(`New ${fd.get('kind')} request: ${title}`, 'overview');
    persist();
    closeModal();
    renderView();
    showToast('Request added to Action Queue', 'ok');
  }

  if (form.id === 'add-schedule-form') {
    e.preventDefault();
    const title = String(fd.get('title')).trim();
    state.schedule.unshift({
      id: 'sc-' + Date.now(),
      title,
      meta: String(fd.get('meta')).trim(),
      tag: String(fd.get('tag')),
    });
    persist();
    closeModal();
    renderView();
    showToast('Event added to schedule', 'ok');
  }

  if (form.id === 'add-cand-form') {
    e.preventDefault();
    const role = String(fd.get('role')).trim();
    const job = state.jobs.find((j) => j.title === role);
    const name = String(fd.get('name')).trim();
    state.candidates.unshift({
      id: 'c-' + Date.now(),
      name,
      role,
      department: job?.department || String(fd.get('department') || 'Engineering'),
      stage: String(fd.get('stage')),
      score: Math.min(100, Math.max(40, Number(fd.get('score')) || 80)),
      email: String(fd.get('email')).trim(),
      location: String(fd.get('location') || '').trim() || '—',
      appliedAt: TODAY,
      notes: String(fd.get('notes') || '').trim(),
    });
    persist();
    closeModal();
    navigate('recruitment');
    showToast(`Added candidate ${name}`, 'ok');
  }

  if (form.id === 'add-job-form') {
    e.preventDefault();
    const title = String(fd.get('title')).trim();
    state.jobs.push({
      id: 'job-' + Date.now(),
      title,
      department: String(fd.get('department')),
      open: Number(fd.get('open')) || 1,
      type: 'Full-time',
    });
    persist();
    closeModal();
    renderView();
    showToast(`Published role: ${title}`, 'ok');
  }

  if (form.id === 'add-goal-form') {
    e.preventDefault();
    const ownerId = String(fd.get('ownerId') || '');
    const owner = ownerId ? state.employees.find((x) => x.id === ownerId) : null;
    state.goals.unshift({
      id: 'g-' + Date.now(),
      title: String(fd.get('title')).trim(),
      ownerId: ownerId || null,
      department: String(fd.get('department') || owner?.department || 'Operations'),
      progress: 0,
      dueDate: String(fd.get('dueDate') || TODAY),
      status: 'Pending',
    });
    persist();
    closeModal();
    renderView();
    showToast('New goal created', 'ok');
  }

  if (form.id === 'add-review-form') {
    e.preventDefault();
    state.reviews.unshift({
      id: 'r-' + Date.now(),
      employeeId: String(fd.get('employeeId')),
      reviewer: String(fd.get('reviewer') || '').trim() || 'Manager',
      cycle: String(fd.get('cycle') || state.payroll.cycle),
      rating: null,
      status: String(fd.get('status') || 'Pending'),
      note: '',
    });
    persist();
    closeModal();
    renderView();
    showToast('Performance review added', 'ok');
  }

  if (form.id === 'review-form') {
    e.preventDefault();
    const rev = state.reviews.find((r) => r.id === form.dataset.id);
    if (rev) {
      rev.rating = Math.min(5, Math.max(1, Number(fd.get('rating')) || 4));
      rev.note = String(fd.get('note')).trim();
      rev.status = 'Completed';
      persist();
      closeModal();
      renderView();
      showToast('Performance review submitted', 'ok');
    }
  }

  if (form.id === 'add-ob-form') {
    e.preventDefault();
    const name = String(fd.get('employeeName')).trim();
    state.onboarding.unshift({
      id: 'ob-' + Date.now(),
      employeeId: 'new-' + Date.now(),
      employeeName: name,
      role: String(fd.get('role')).trim(),
      startDate: String(fd.get('startDate') || TODAY),
      type: String(fd.get('type')),
      tasks: [
        { id: 't-' + Date.now() + '1', label: 'Signed offer letter & NDA collected', done: false },
        { id: 't-' + Date.now() + '2', label: 'Work email & SSO provisioned', done: false },
        { id: 't-' + Date.now() + '3', label: 'Laptop & equipment shipped', done: false },
        { id: 't-' + Date.now() + '4', label: 'Security & compliance orientation', done: false },
        { id: 't-' + Date.now() + '5', label: 'Manager 30-day check-in scheduled', done: false },
      ],
    });
    persist();
    closeModal();
    renderView();
    showToast(`Launched checklist for ${name}`, 'ok');
  }

  if (form.id === 'settings-form') {
    e.preventDefault();
    state.company.name = String(fd.get('name')).trim() || 'Nefron Infotech';
    state.company.domain = String(fd.get('domain')).trim();
    state.company.hq = String(fd.get('hq')).trim();
    state.company.currency = String(fd.get('currency'));
    state.company.taxRate = Math.max(0, Math.min(45, Number(fd.get('taxRate')) || 0));
    state.company.workHours = Number(fd.get('workHours')) || 8;
    state.company.leavePolicy.annual = Number(fd.get('annual')) || 18;
    state.company.leavePolicy.sick = Number(fd.get('sick')) || 10;
    document.title = `${state.company.name} — HRMS`;
    persist();
    renderView();
    showToast('Settings saved', 'ok');
  }
});

// Drag & Drop for Recruitment Kanban
document.addEventListener('dragstart', (e) => {
  const card = e.target.closest('.cand-card');
  if (!card) return;
  ui.dragCandId = card.dataset.candId;
  card.classList.add('dragging');
  e.dataTransfer.effectAllowed = 'move';
});
document.addEventListener('dragend', (e) => {
  const card = e.target.closest('.cand-card');
  if (card) card.classList.remove('dragging');
  document.querySelectorAll('.kanban-col.drag-over').forEach((c) => c.classList.remove('drag-over'));
});
document.addEventListener('dragover', (e) => {
  const col = e.target.closest('.kanban-col');
  if (!col || !ui.dragCandId) return;
  e.preventDefault();
  col.classList.add('drag-over');
});
document.addEventListener('dragleave', (e) => {
  const col = e.target.closest('.kanban-col');
  if (col && !col.contains(e.relatedTarget)) col.classList.remove('drag-over');
});
document.addEventListener('drop', (e) => {
  const col = e.target.closest('.kanban-col');
  if (!col || !ui.dragCandId) return;
  e.preventDefault();
  col.classList.remove('drag-over');
  const stage = col.dataset.stage;
  const c = state.candidates.find((x) => x.id === ui.dragCandId);
  ui.dragCandId = null;
  if (c && stage && c.stage !== stage) {
    c.stage = stage;
    persist();
    renderView();
    showToast(`${c.name} moved to ${stage}`, 'ok');
  }
});

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    ui.paletteOpen ? closePalette() : openPalette();
    return;
  }
  if (e.key === 'Escape') {
    if (ui.paletteOpen) closePalette();
    else if (!modalRoot.classList.contains('hidden')) closeModal();
    else if (!drawerRoot.classList.contains('hidden')) closeDrawer();
    notifPopover.classList.add('hidden');
    return;
  }
  if (ui.paletteOpen) {
    const items = getPaletteItems(ui.paletteQuery);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      ui.paletteIndex = (ui.paletteIndex + 1) % Math.max(1, items.length);
      renderPalette();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      ui.paletteIndex = (ui.paletteIndex - 1 + Math.max(1, items.length)) % Math.max(1, items.length);
      renderPalette();
    } else if (e.key === 'Enter' && items[ui.paletteIndex]) {
      e.preventDefault();
      const chosen = items[ui.paletteIndex];
      closePalette();
      chosen.run();
    }
  }
});

// Boot
initStaticIcons();
renderView();
setInterval(() => {
  if (state.attendanceSession.clockedIn) renderClockChip();
}, 1000);
