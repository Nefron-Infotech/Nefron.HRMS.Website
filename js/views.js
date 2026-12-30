import { icons } from './icons.js';
import { DEPARTMENTS, PIPELINE_STAGES, TODAY } from './data.js';
import {
  esc,
  initials,
  avatarTone,
  formatMoney,
  formatDate,
  formatShortDate,
  formatDuration,
  statusPillClass,
  computePayrollSummary,
} from './store.js';

const getEmp = (state, id) => state.employees.find((e) => e.id === id);

const pill = (label) => `<span class="pill ${statusPillClass(label)}"><span class="pill-dot"></span>${esc(label)}</span>`;

function avatar(name, id, size = '') {
  return `<div class="avatar ${size} ${avatarTone(id)}">${esc(initials(name))}</div>`;
}

// ============================================================================
// 1. OVERVIEW
// ============================================================================
export function renderOverview(state) {
  const user = state.currentUserId ? getEmp(state, state.currentUserId) : state.employees[0];
  const hasEmployees = state.employees.length > 0;
  const presentCount = state.employees.filter((e) => ['Present', 'Remote', 'Late'].includes(e.todayAttendance)).length;
  const remoteCount = state.employees.filter((e) => e.todayAttendance === 'Remote').length;
  const pendingLeaves = state.leaves.filter((l) => l.status === 'Pending');
  const pendingApprovals = state.approvals.filter((a) => a.status === 'Pending');
  const totalPending = pendingLeaves.length + pendingApprovals.length;
  const { totals } = computePayrollSummary(state);
  const cur = state.company.currency;

  const session = state.attendanceSession;
  const elapsedMs = session.totalTodayMs + (session.clockedIn && session.clockInTime ? Date.now() - session.clockInTime : 0);

  // Unified action queue
  const queueItems = [
    ...pendingLeaves.map((l) => {
      const emp = getEmp(state, l.employeeId);
      return `
        <div class="list-item">
          <div class="list-item-main">
            ${avatar(emp?.name || 'Employee', l.employeeId, 'avatar-sm')}
            <div style="min-width:0">
              <div class="list-item-title">${esc(emp?.name || 'Unknown')} <span class="pill pill-accent" style="margin-left:6px">${esc(l.type)} Leave</span></div>
              <div class="list-item-sub">${esc(formatShortDate(l.startDate))}${l.endDate !== l.startDate ? ` – ${esc(formatShortDate(l.endDate))}` : ''} · ${l.days}d · ${esc(l.reason)}</div>
            </div>
          </div>
          <div class="row" style="gap:6px;flex-shrink:0">
            <button class="btn btn-ok btn-xs" data-action="leave-decision" data-id="${esc(l.id)}" data-decision="Approved">${icons.check} Approve</button>
            <button class="btn btn-bad btn-xs" data-action="leave-decision" data-id="${esc(l.id)}" data-decision="Rejected">Decline</button>
          </div>
        </div>
      `;
    }),
    ...pendingApprovals.map((a) => {
      const emp = getEmp(state, a.employeeId);
      return `
        <div class="list-item">
          <div class="list-item-main">
            ${avatar(emp?.name || 'Employee', a.employeeId, 'avatar-sm')}
            <div style="min-width:0">
              <div class="list-item-title">${esc(a.title)} <span class="pill" style="margin-left:6px">${esc(a.kind)}</span></div>
              <div class="list-item-sub">${esc(emp?.name || '')} · ${esc(a.detail)}</div>
            </div>
          </div>
          <div class="row" style="gap:6px;flex-shrink:0">
            <button class="btn btn-ok btn-xs" data-action="approval-decision" data-id="${esc(a.id)}" data-decision="Approved">${icons.check} Approve</button>
            <button class="btn btn-bad btn-xs" data-action="approval-decision" data-id="${esc(a.id)}" data-decision="Rejected">Decline</button>
          </div>
        </div>
      `;
    }),
  ];

  // Department distribution
  const deptCounts = DEPARTMENTS.map((dept) => ({
    dept,
    count: state.employees.filter((e) => e.department === dept).length,
  })).filter((d) => d.count > 0).sort((a, b) => b.count - a.count);
  const maxDept = Math.max(1, ...deptCounts.map((d) => d.count));

  // Weekly attendance bar chart: show live bar when employees exist, else clean empty state
  const liveOffice = state.employees.filter((e) => e.todayAttendance === 'Present' || e.todayAttendance === 'Late').length;
  const liveLeave = state.employees.filter((e) => e.todayAttendance === 'On Leave').length;
  const chartData = state.weeklyAttendance.length
    ? state.weeklyAttendance
    : hasEmployees
      ? [{ day: 'Today', present: liveOffice, remote: remoteCount, leave: liveLeave }]
      : [];

  const maxBar = chartData.length ? Math.max(...chartData.map((w) => w.present + w.remote + w.leave), 1) : 1;
  const barChartSvg = chartData.length
    ? `
      <svg viewBox="0 0 420 156" width="100%" height="156" role="img" aria-label="Attendance distribution">
        ${[0, 0.5, 1].map((t) => {
          const y = 122 - t * 98;
          return `<line x1="8" y1="${y}" x2="412" y2="${y}" stroke="var(--border)" stroke-dasharray="${t === 0 ? '' : '3 3'}" />`;
        }).join('')}
        ${chartData.map((w, i) => {
          const step = chartData.length === 1 ? 0 : Math.min(56, 360 / chartData.length);
          const x = chartData.length === 1 ? 190 : 22 + i * step;
          const barW = chartData.length === 1 ? 40 : 28;
          const hP = (w.present / maxBar) * 96;
          const hR = (w.remote / maxBar) * 96;
          const hL = (w.leave / maxBar) * 96;
          const yP = 122 - hP;
          const yR = yP - hR;
          const yL = yR - hL;
          return `
            <g>
              <rect x="${x}" y="${yP}" width="${barW}" height="${hP}" rx="3" fill="var(--chart-office)" />
              <rect x="${x}" y="${yR}" width="${barW}" height="${Math.max(0, hR - 1)}" rx="2" fill="var(--chart-remote)" />
              ${hL > 0 ? `<rect x="${x}" y="${yL}" width="${barW}" height="${Math.max(0, hL - 1)}" rx="2" fill="var(--chart-leave)" opacity="0.85" />` : ''}
              <text x="${x + barW / 2}" y="142" text-anchor="middle" font-size="11" fill="var(--ink-muted)" font-family="var(--font-mono)">${esc(w.day)}</text>
            </g>
          `;
        }).join('')}
      </svg>
    `
    : `<div class="empty-state" style="padding:36px 16px"><strong>No attendance data yet</strong>Add employees and track check-ins to populate this chart.<div><button class="btn btn-secondary btn-xs" style="margin-top:12px" data-action="open-add-employee">${icons.userPlus} Add Employee</button></div></div>`;

  const attendancePct = hasEmployees ? Math.round((presentCount / state.employees.length) * 100) : 0;

  return `
    <div class="stack-lg view-animate">
      <!-- Nefron Blueprint Hero Banner -->
      <section class="overview-hero">
        <div>
          <div class="hero-eyebrow">${esc(state.company.name)} · People Operations</div>
          <h2 class="hero-title">${user ? `Welcome back, ${esc(user.name.split(' ')[0])}.` : `Welcome to ${esc(state.company.name)}.`}</h2>
          <p class="hero-sub">${
            hasEmployees
              ? `${presentCount} of ${state.employees.length} team members active today · ${totalPending} ${totalPending === 1 ? 'request needs' : 'requests need'} your review.`
              : `Your workspace is fresh and ready. Add your first team member to start managing people, leave, and payroll.`
          }</p>
          ${!hasEmployees ? `
            <div class="row-wrap" style="margin-top:14px">
              <button class="btn btn-sm" style="background:#ffffff;color:#10253d;border-color:#ffffff;font-weight:600" data-action="open-add-employee">${icons.userPlus} Add First Employee</button>
              <button class="btn btn-sm" style="background:transparent;color:#ffffff;border-color:rgba(255,255,255,0.35)" data-action="open-add-job">${icons.plus} Create Open Role</button>
              <button class="btn btn-sm" style="background:transparent;color:#ffffff;border-color:rgba(255,255,255,0.35)" data-action="open-add-schedule">${icons.plus} Add Event</button>
            </div>
          ` : ''}
        </div>
        <div class="shift-panel">
          <div>
            <div class="shift-caption">${session.clockedIn ? `Shift running · ${esc(session.workMode)}` : 'Today’s shift'}</div>
            <div class="shift-time" id="live-shift-timer">${formatDuration(elapsedMs)}</div>
          </div>
          <button class="btn ${session.clockedIn ? 'btn-bad' : 'btn-primary'} btn-sm" data-action="toggle-clock">
            ${session.clockedIn ? `${icons.square} Clock Out` : `${icons.play} Clock In`}
          </button>
        </div>
      </section>

      <!-- KPI Strip -->
      <section class="grid-4">
        <div class="kpi-card">
          <div class="kpi-top"><span>Total Headcount</span><span class="kpi-icon">${icons.people}</span></div>
          <div class="kpi-value">${state.employees.length}</div>
          <div class="kpi-foot">${hasEmployees ? `${state.employees.filter((e) => e.status === 'Onboarding').length} onboarding` : `<button class="btn btn-ghost btn-xs" style="padding:0;height:auto;color:var(--accent)" data-action="open-add-employee">${icons.plus} Add employee</button>`}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top"><span>Present Today</span><span class="kpi-icon">${icons.attendance}</span></div>
          <div class="kpi-value">${presentCount}<span style="font-size:16px;color:var(--ink-muted);font-weight:500"> / ${state.employees.length}</span></div>
          <div class="kpi-foot">${hasEmployees ? `<span class="delta-accent">${attendancePct}% attendance</span> · ${remoteCount} remote` : 'No check-ins recorded yet'}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top"><span>Pending Approvals</span><span class="kpi-icon">${icons.leave}</span></div>
          <div class="kpi-value">${totalPending}</div>
          <div class="kpi-foot"><span class="${totalPending > 0 ? 'delta-warn' : 'muted'}">${pendingLeaves.length} leave</span> · ${pendingApprovals.length} ops requests</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top"><span>Payroll · ${esc(state.payroll.cycle.split(' ')[0])}</span><span class="kpi-icon">${icons.payroll}</span></div>
          <div class="kpi-value" style="font-size:23px">${formatMoney(totals.net, cur)}</div>
          <div class="kpi-foot">${pill(state.payroll.stage)} <span>Due ${formatShortDate(state.payroll.payDate)}</span></div>
        </div>
      </section>

      <!-- Action Queue & Upcoming -->
      <section class="grid-main-side">
        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Action Queue</h3>
              <p class="card-desc">One-click approvals across leave, attendance, and expenses</p>
            </div>
            <div class="row" style="gap:8px">
              <span class="pill ${totalPending ? 'pill-warn' : 'pill-ok'}">${totalPending} open</span>
              <button class="btn btn-secondary btn-xs" data-action="open-add-approval">${icons.plus} Add Request</button>
            </div>
          </div>
          ${queueItems.length
            ? `<div>${queueItems.join('')}</div>`
            : `<div class="empty-state"><strong>No pending requests</strong>Leave, regularization, and expense requests will appear here.</div>`}
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Upcoming Schedule</h3>
              <p class="card-desc">Key people &amp; payroll milestones</p>
            </div>
            <button class="btn btn-secondary btn-xs" data-action="open-add-schedule">${icons.plus} Add Event</button>
          </div>
          ${state.schedule.length ? `
            <div>
              ${state.schedule.map((item) => `
                <div class="list-item">
                  <div style="min-width:0;flex:1">
                    <div class="list-item-title truncate">${esc(item.title)}</div>
                    <div class="list-item-sub">${esc(item.meta)}</div>
                  </div>
                  <div class="row" style="gap:6px;flex-shrink:0">
                    <span class="pill pill-accent">${esc(item.tag)}</span>
                    <button class="icon-btn" style="width:26px;height:26px" data-action="delete-schedule" data-id="${esc(item.id)}" title="Remove event" aria-label="Remove event">${icons.x}</button>
                  </div>
                </div>
              `).join('')}
            </div>
          ` : `<div class="empty-state"><strong>No upcoming events</strong>Add interviews, payroll dates, or team milestones.<div><button class="btn btn-secondary btn-xs" style="margin-top:12px" data-action="open-add-schedule">${icons.plus} Add Event</button></div></div>`}
        </div>
      </section>

      <!-- Analytics Row -->
      <section class="grid-main-side">
        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Attendance Trend</h3>
              <p class="card-desc">Live overview across office, remote, and leave</p>
            </div>
            <div class="row" style="gap:12px;font-size:11.5px;color:var(--ink-muted)">
              <span class="row" style="gap:5px"><span style="width:9px;height:9px;border-radius:2px;background:var(--chart-office);display:inline-block"></span>Office</span>
              <span class="row" style="gap:5px"><span style="width:9px;height:9px;border-radius:2px;background:var(--chart-remote);display:inline-block"></span>Remote</span>
              <span class="row" style="gap:5px"><span style="width:9px;height:9px;border-radius:2px;background:var(--chart-leave);display:inline-block"></span>Leave</span>
            </div>
          </div>
          <div class="card-padded" style="padding-top:12px">${barChartSvg}</div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Team by Department</h3>
              <p class="card-desc">Headcount distribution</p>
            </div>
            <button class="btn btn-ghost btn-xs" data-nav="people">Directory ${icons.arrowRight}</button>
          </div>
          ${deptCounts.length ? `
            <div class="card-padded stack-sm">
              ${deptCounts.map(({ dept, count }) => `
                <div>
                  <div class="row-between" style="font-size:12.5px;margin-bottom:5px">
                    <span class="ink" style="font-weight:500">${esc(dept)}</span>
                    <span class="mono muted">${count}</span>
                  </div>
                  <div class="progress">
                    <div class="progress-fill" style="width:${Math.round((count / maxDept) * 100)}%"></div>
                  </div>
                </div>
              `).join('')}
            </div>
          ` : `<div class="empty-state"><strong>No departments populated yet</strong>Add team members to see headcount breakdown.<div><button class="btn btn-primary btn-xs" style="margin-top:12px" data-action="open-add-employee">${icons.userPlus} Add Employee</button></div></div>`}
        </div>
      </section>
    </div>
  `;
}

// ============================================================================
// 2. PEOPLE (EMPLOYEE DIRECTORY)
// ============================================================================
export function renderPeople(state, ui) {
  const q = (ui.peopleSearch || '').trim().toLowerCase();
  const deptFilter = ui.peopleDept || 'All';
  const statusFilter = ui.peopleStatus || 'All';
  const mode = ui.peopleView || 'table';

  const filtered = state.employees.filter((e) => {
    const matchQ = !q || [e.name, e.role, e.code, e.email, e.department, e.location].some((v) => String(v).toLowerCase().includes(q));
    const matchD = deptFilter === 'All' || e.department === deptFilter;
    const matchS = statusFilter === 'All' || e.status === statusFilter;
    return matchQ && matchD && matchS;
  });

  return `
    <div class="stack-md view-animate">
      <div class="toolbar">
        <div class="row-wrap" style="flex:1">
          <div class="search-box">
            <span class="search-ico">${icons.search}</span>
            <input class="input" type="text" placeholder="Search name, ID, role, email..." value="${esc(ui.peopleSearch || '')}" data-input="peopleSearch" />
          </div>
          <select class="select select-inline" data-change="peopleDept">
            <option value="All">All departments</option>
            ${DEPARTMENTS.map((d) => `<option value="${esc(d)}" ${deptFilter === d ? 'selected' : ''}>${esc(d)}</option>`).join('')}
          </select>
          <select class="select select-inline" data-change="peopleStatus">
            <option value="All">All statuses</option>
            ${['Active', 'On Leave', 'Onboarding', 'Inactive'].map((s) => `<option value="${s}" ${statusFilter === s ? 'selected' : ''}>${s}</option>`).join('')}
          </select>
        </div>

        <div class="row">
          <div class="tabs">
            <button class="tab ${mode === 'table' ? 'active' : ''}" data-set="peopleView" data-val="table" title="Table view">${icons.list}</button>
            <button class="tab ${mode === 'grid' ? 'active' : ''}" data-set="peopleView" data-val="grid" title="Grid view">${icons.grid}</button>
          </div>
          ${state.employees.length ? `<button class="btn btn-secondary btn-sm" data-action="export-people">${icons.download} Export</button>` : ''}
          <button class="btn btn-primary btn-sm" data-action="open-add-employee">${icons.userPlus} Add Employee</button>
        </div>
      </div>

      ${!state.employees.length ? `
        <div class="card empty-state" style="padding:56px 24px">
          <div class="kpi-icon" style="margin:0 auto 14px;width:44px;height:44px">${icons.people}</div>
          <strong style="font-size:16px">Your directory is empty</strong>
          <p style="max-width:380px;margin:4px auto 18px">Add your first employee to start tracking attendance, leave balances, payroll, and performance reviews.</p>
          <button class="btn btn-primary btn-sm" data-action="open-add-employee">${icons.userPlus} Add First Employee</button>
        </div>
      ` : mode === 'table' ? `
        <div class="card">
          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>ID</th>
                  <th>Department</th>
                  <th>Work Mode</th>
                  <th>Location</th>
                  <th>Status</th>
                  <th style="text-align:right">Joined</th>
                </tr>
              </thead>
              <tbody>
                ${filtered.length ? filtered.map((e) => `
                  <tr class="clickable" data-action="open-employee" data-id="${esc(e.id)}">
                    <td>
                      <div class="person-cell">
                        ${avatar(e.name, e.id)}
                        <div style="min-width:0">
                          <div class="person-name truncate">${esc(e.name)}</div>
                          <div class="person-sub truncate">${esc(e.role)}</div>
                        </div>
                      </div>
                    </td>
                    <td class="mono muted">${esc(e.code)}</td>
                    <td>${esc(e.department)}</td>
                    <td><span class="pill">${esc(e.workMode)}</span></td>
                    <td class="muted">${esc(e.location)}</td>
                    <td>${pill(e.status)}</td>
                    <td class="mono muted" style="text-align:right">${formatShortDate(e.startDate)}</td>
                  </tr>
                `).join('') : `<tr><td colspan="7"><div class="empty-state"><strong>No matches found</strong>Try adjusting your search or department filter.</div></td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      ` : `
        <div class="grid-3">
          ${filtered.length ? filtered.map((e) => `
            <div class="emp-card" data-action="open-employee" data-id="${esc(e.id)}">
              <div class="row-between">
                <div class="row" style="min-width:0">
                  ${avatar(e.name, e.id)}
                  <div style="min-width:0">
                    <div class="person-name truncate">${esc(e.name)}</div>
                    <div class="person-sub truncate">${esc(e.role)}</div>
                  </div>
                </div>
                ${pill(e.status)}
              </div>
              <div class="emp-card-meta">
                <div><div class="meta-label">Department</div><div class="meta-val truncate">${esc(e.department)}</div></div>
                <div><div class="meta-label">ID</div><div class="meta-val mono">${esc(e.code)}</div></div>
                <div><div class="meta-label">Location</div><div class="meta-val truncate">${esc(e.location)}</div></div>
                <div><div class="meta-label">Mode</div><div class="meta-val">${esc(e.workMode)}</div></div>
              </div>
            </div>
          `).join('') : `<div class="card empty-state" style="grid-column:1/-1"><strong>No matches found</strong>Try clearing your filters.</div>`}
        </div>
      `}

      ${state.employees.length ? `<div class="muted" style="font-size:12px">Showing <span class="mono ink">${filtered.length}</span> of <span class="mono">${state.employees.length}</span> employees</div>` : ''}
    </div>
  `;
}

// ============================================================================
// 3. ATTENDANCE & TIME
// ============================================================================
export function renderAttendance(state, ui) {
  const session = state.attendanceSession;
  const elapsedMs = session.totalTodayMs + (session.clockedIn && session.clockInTime ? Date.now() - session.clockInTime : 0);
  const filter = ui.attFilter || 'All';

  const count = (st) => state.employees.filter((e) => e.todayAttendance === st).length;
  const filtered = state.employees.filter((e) => filter === 'All' || e.todayAttendance === filter);

  return `
    <div class="stack-lg view-animate">
      <div class="grid-main-side">
        <div class="card card-padded row-between" style="gap:20px">
          <div>
            <div class="muted" style="font-size:11.5px;text-transform:uppercase;letter-spacing:0.08em;font-weight:600">Personal Time Tracker · ${TODAY}</div>
            <div class="mono ink" id="att-live-timer" style="font-size:32px;font-weight:600;margin-top:6px;letter-spacing:-0.02em">${formatDuration(elapsedMs)}</div>
            <div class="muted" style="font-size:12.5px;margin-top:4px">${session.clockedIn ? `Clocked in at ${new Date(session.clockInTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · ${esc(session.workMode)}` : 'Not currently clocked in'}</div>
          </div>
          <div class="stack-sm" style="align-items:flex-end">
            <div class="tabs">
              ${['Office', 'Remote', 'Hybrid'].map((m) => `
                <button class="tab ${session.workMode === m ? 'active' : ''}" data-action="set-workmode" data-mode="${m}">${m}</button>
              `).join('')}
            </div>
            <button class="btn ${session.clockedIn ? 'btn-bad' : 'btn-primary'}" data-action="toggle-clock" style="min-width:160px">
              ${session.clockedIn ? `${icons.square} Clock Out` : `${icons.play} Clock In`}
            </button>
          </div>
        </div>

        <div class="grid-2" style="gap:12px">
          <div class="kpi-card" style="padding:14px 16px"><div class="kpi-top"><span>Office</span></div><div class="kpi-value" style="font-size:24px">${count('Present')}</div></div>
          <div class="kpi-card" style="padding:14px 16px"><div class="kpi-top"><span>Remote</span></div><div class="kpi-value" style="font-size:24px">${count('Remote')}</div></div>
          <div class="kpi-card" style="padding:14px 16px"><div class="kpi-top"><span>Late</span></div><div class="kpi-value" style="font-size:24px">${count('Late')}</div></div>
          <div class="kpi-card" style="padding:14px 16px"><div class="kpi-top"><span>On Leave</span></div><div class="kpi-value" style="font-size:24px">${count('On Leave')}</div></div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Today’s Attendance Register</h3>
            <p class="card-desc">Quick inline status correction for managers &amp; HR</p>
          </div>
          <div class="row-wrap">
            <div class="tabs">
              ${['All', 'Present', 'Remote', 'Late', 'On Leave', 'Absent'].map((st) => `
                <button class="tab ${filter === st ? 'active' : ''}" data-set="attFilter" data-val="${st}">${st}</button>
              `).join('')}
            </div>
            ${state.employees.length
              ? `<button class="btn btn-secondary btn-sm" data-action="export-attendance">${icons.download} CSV</button>`
              : `<button class="btn btn-primary btn-sm" data-action="open-add-employee">${icons.userPlus} Add Employee</button>`}
          </div>
        </div>
        ${!state.employees.length ? `
          <div class="empty-state"><strong>No employees registered yet</strong>Add team members to track daily attendance.<div><button class="btn btn-primary btn-xs" style="margin-top:12px" data-action="open-add-employee">${icons.userPlus} Add First Employee</button></div></div>
        ` : `
          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Department</th>
                  <th>Check-In</th>
                  <th>Status</th>
                  <th style="text-align:right">Quick Override</th>
                </tr>
              </thead>
              <tbody>
                ${filtered.length ? filtered.map((e) => `
                  <tr>
                    <td>
                      <div class="person-cell">
                        ${avatar(e.name, e.id, 'avatar-sm')}
                        <div>
                          <div class="person-name">${esc(e.name)}</div>
                          <div class="person-sub mono">${esc(e.code)}</div>
                        </div>
                      </div>
                    </td>
                    <td>${esc(e.department)}</td>
                    <td class="mono muted">${esc(e.checkIn || '—')}</td>
                    <td>${pill(e.todayAttendance)}</td>
                    <td style="text-align:right">
                      <select class="select select-inline" style="height:30px;min-width:120px;font-size:12px" data-action="override-att" data-id="${esc(e.id)}">
                        ${['Present', 'Remote', 'Late', 'On Leave', 'Absent'].map((s) => `<option value="${s}" ${e.todayAttendance === s ? 'selected' : ''}>${s}</option>`).join('')}
                      </select>
                    </td>
                  </tr>
                `).join('') : `<tr><td colspan="5"><div class="empty-state">No employees with status "${esc(filter)}".</div></td></tr>`}
              </tbody>
            </table>
          </div>
        `}
      </div>

      <div class="card">
        <div class="card-header">
          <h3 class="card-title">Recent Shift Logs</h3>
          <span class="muted" style="font-size:12px">Your personal timesheet history</span>
        </div>
        ${session.logs.length ? `
          <div class="table-wrap">
            <table class="table">
              <thead><tr><th>Date</th><th>Check-In</th><th>Check-Out</th><th>Mode</th><th>Total Hours</th><th>Status</th></tr></thead>
              <tbody>
                ${session.logs.map((l) => `
                  <tr>
                    <td class="mono">${formatDate(l.date)}</td>
                    <td class="mono muted">${esc(l.inTime)}</td>
                    <td class="mono muted">${esc(l.outTime)}</td>
                    <td>${esc(l.mode)}</td>
                    <td class="mono ink" style="font-weight:500">${esc(l.hours)}</td>
                    <td>${pill(l.status)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        ` : `<div class="empty-state"><strong>No shift logs recorded yet</strong>Click <strong>Clock In</strong> above to start tracking your shift.</div>`}
      </div>
    </div>
  `;
}

// ============================================================================
// 4. LEAVE MANAGEMENT
// ============================================================================
export function renderLeave(state, ui) {
  const user = state.currentUserId ? getEmp(state, state.currentUserId) : state.employees[0];
  const tab = ui.leaveTab || 'Pending';
  const filtered = state.leaves.filter((l) => tab === 'All' || l.status === tab);

  const now = new Date();
  const calYear = ui.calYear ?? now.getFullYear();
  const calMonth = ui.calMonth ?? now.getMonth();
  const firstDay = new Date(calYear, calMonth, 1);
  const startOffset = firstDay.getDay();
  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
  const monthLabel = firstDay.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const cells = [];
  for (let i = 0; i < 42; i++) {
    const dayNum = i - startOffset + 1;
    if (dayNum < 1 || dayNum > daysInMonth) {
      cells.push(`<div class="cal-cell outside"></div>`);
      continue;
    }
    const iso = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
    const isToday = iso === TODAY;
    const events = state.leaves.filter((l) => l.status !== 'Rejected' && iso >= l.startDate && iso <= l.endDate);
    cells.push(`
      <div class="cal-cell ${isToday ? 'today' : ''}">
        <div class="cal-day-num">${dayNum}</div>
        ${events.slice(0, 2).map((ev) => {
          const emp = getEmp(state, ev.employeeId);
          return `<div class="cal-event ${ev.status === 'Pending' ? 'pending' : ''}" title="${esc(emp?.name)} — ${esc(ev.type)} (${esc(ev.status)})">${esc(emp?.name.split(' ')[0] || '')} · ${esc(ev.type)}</div>`;
        }).join('')}
        ${events.length > 2 ? `<div class="faint" style="font-size:10px">+${events.length - 2} more</div>` : ''}
      </div>
    `);
  }

  const pol = state.company.leavePolicy;
  const bal = user?.leaveBalance || { ...pol };

  return `
    <div class="stack-lg view-animate">
      <div class="row-between">
        <p class="muted" style="font-size:13px">Track leave balances, review requests, and view team availability.</p>
        <div class="row">
          ${!state.employees.length ? `<button class="btn btn-secondary btn-sm" data-action="open-add-employee">${icons.userPlus} Add Employee</button>` : ''}
          <button class="btn btn-primary btn-sm" data-action="open-request-leave">${icons.plus} Request Leave</button>
        </div>
      </div>

      <section class="grid-3">
        ${[
          { label: 'Annual Leave Policy', rem: bal.annual, max: pol.annual },
          { label: 'Sick Leave Policy', rem: bal.sick, max: pol.sick },
          { label: 'Casual Leave Policy', rem: bal.casual, max: pol.casual },
        ].map((b) => `
          <div class="kpi-card">
            <div class="kpi-top"><span>${b.label}</span><span class="mono muted">${b.rem} / ${b.max}d</span></div>
            <div class="kpi-value">${b.rem} <span style="font-size:14px;color:var(--ink-muted);font-weight:500">days</span></div>
            <div class="progress"><div class="progress-fill" style="width:${Math.min(100, Math.round((b.rem / Math.max(1, b.max)) * 100))}%"></div></div>
          </div>
        `).join('')}
      </section>

      <div class="card">
        <div class="card-header">
          <h3 class="card-title">Leave Requests</h3>
          <div class="tabs">
            ${['Pending', 'Approved', 'Rejected', 'All'].map((t) => {
              const cnt = t === 'All' ? state.leaves.length : state.leaves.filter((l) => l.status === t).length;
              return `<button class="tab ${tab === t ? 'active' : ''}" data-set="leaveTab" data-val="${t}">${t} <span class="mono muted" style="font-size:11px;margin-left:3px">${cnt}</span></button>`;
            }).join('')}
          </div>
        </div>
        ${filtered.length ? `
          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr><th>Employee</th><th>Type</th><th>Dates</th><th>Days</th><th>Reason</th><th>Status</th><th style="text-align:right">Actions</th></tr>
              </thead>
              <tbody>
                ${filtered.map((l) => {
                  const emp = getEmp(state, l.employeeId);
                  return `
                    <tr>
                      <td><div class="person-cell">${avatar(emp?.name || 'Emp', l.employeeId, 'avatar-sm')}<div><div class="person-name">${esc(emp?.name || 'Unknown')}</div><div class="person-sub">${esc(emp?.department || '')}</div></div></div></td>
                      <td><span class="pill">${esc(l.type)}</span></td>
                      <td class="mono muted" style="white-space:nowrap">${formatShortDate(l.startDate)}${l.endDate !== l.startDate ? ` – ${formatShortDate(l.endDate)}` : ''}</td>
                      <td class="mono">${l.days}d</td>
                      <td class="muted" style="max-width:240px">${esc(l.reason)}</td>
                      <td>${pill(l.status)}</td>
                      <td style="text-align:right;white-space:nowrap">
                        ${l.status === 'Pending' ? `
                          <button class="btn btn-ok btn-xs" data-action="leave-decision" data-id="${esc(l.id)}" data-decision="Approved">${icons.check} Approve</button>
                          <button class="btn btn-bad btn-xs" data-action="leave-decision" data-id="${esc(l.id)}" data-decision="Rejected">Decline</button>
                        ` : `<span class="faint" style="font-size:12px">Reviewed</span>`}
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        ` : `<div class="empty-state"><strong>No ${esc(tab.toLowerCase())} leave requests</strong>${state.employees.length ? 'Submit a request to get started.' : 'Add employees first to submit and approve leave requests.'}<div><button class="btn btn-secondary btn-xs" style="margin-top:12px" data-action="open-request-leave">${icons.plus} Request Leave</button></div></div>`}
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Team Leave Calendar</h3>
            <p class="card-desc">Approved and pending time off across ${esc(state.company.name)}</p>
          </div>
          <div class="row" style="gap:6px">
            <button class="icon-btn" data-action="cal-prev" title="Previous month">${icons.chevronLeft}</button>
            <span class="ink" style="font-weight:600;min-width:130px;text-align:center">${esc(monthLabel)}</span>
            <button class="icon-btn" data-action="cal-next" title="Next month">${icons.chevronRight}</button>
          </div>
        </div>
        <div class="cal-grid">
          ${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => `<div class="cal-head">${d}</div>`).join('')}
          ${cells.join('')}
        </div>
      </div>
    </div>
  `;
}

// ============================================================================
// 5. RECRUITMENT (KANBAN PIPELINE)
// ============================================================================
export function renderRecruitment(state, ui) {
  const roleFilter = ui.jobFilter || 'All';
  const cands = state.candidates.filter((c) => roleFilter === 'All' || c.role === roleFilter);
  const openCount = state.jobs.reduce((acc, j) => acc + (Number(j.open) || 0), 0);

  return `
    <div class="stack-md view-animate">
      <div class="row-between">
        <div class="row-wrap">
          <span class="pill pill-accent">${state.jobs.length} Open Roles</span>
          <span class="pill">${openCount} Positions</span>
          <span class="pill pill-ok">${state.candidates.length} Candidates</span>
          ${state.jobs.length ? `
            <select class="select select-inline" style="height:32px;font-size:12.5px" data-change="jobFilter">
              <option value="All">All open roles</option>
              ${state.jobs.map((j) => `<option value="${esc(j.title)}" ${roleFilter === j.title ? 'selected' : ''}>${esc(j.title)}</option>`).join('')}
            </select>
          ` : ''}
        </div>
        <div class="row">
          <button class="btn btn-secondary btn-sm" data-action="open-add-job">${icons.plus} New Role</button>
          <button class="btn btn-primary btn-sm" data-action="open-add-candidate">${icons.userPlus} Add Candidate</button>
        </div>
      </div>

      ${!state.jobs.length && !state.candidates.length ? `
        <div class="card card-padded row-between" style="background:var(--accent-soft);border-color:var(--accent-soft-strong)">
          <div>
            <strong class="ink" style="font-size:13.5px">Start your hiring pipeline</strong>
            <p class="muted" style="font-size:12.5px">Publish your first open role or add candidates directly to any stage below.</p>
          </div>
          <div class="row">
            <button class="btn btn-secondary btn-xs" data-action="open-add-job">${icons.plus} Create Role</button>
            <button class="btn btn-primary btn-xs" data-action="open-add-candidate">${icons.userPlus} Add Candidate</button>
          </div>
        </div>
      ` : ''}

      <div class="kanban-board">
        ${PIPELINE_STAGES.map((stage, sIdx) => {
          const items = cands.filter((c) => c.stage === stage);
          return `
            <div class="kanban-col" data-stage="${esc(stage)}">
              <div class="kanban-col-head">
                <span class="kanban-col-title">${esc(stage)}</span>
                <div class="row" style="gap:4px">
                  <span class="kanban-count">${items.length}</span>
                  ${sIdx === 0 ? `<button class="icon-btn" style="width:22px;height:22px" data-action="open-add-candidate" title="Add candidate">${icons.plus}</button>` : ''}
                </div>
              </div>
              ${items.map((c) => `
                <div class="cand-card" draggable="true" data-cand-id="${esc(c.id)}" data-action="open-candidate" data-id="${esc(c.id)}">
                  <div class="row-between" style="align-items:flex-start">
                    <div style="min-width:0">
                      <div class="person-name truncate">${esc(c.name)}</div>
                      <div class="person-sub truncate">${esc(c.role)}</div>
                    </div>
                    <span class="mono pill pill-accent" style="font-size:10.5px;height:20px">${c.score}%</span>
                  </div>
                  <div class="row-between" style="font-size:11.5px;color:var(--ink-muted)">
                    <span class="truncate">${esc(c.location)}</span>
                    <span class="mono">${formatShortDate(c.appliedAt)}</span>
                  </div>
                  <div class="row-between" style="padding-top:6px;border-top:1px solid var(--border)">
                    ${sIdx < PIPELINE_STAGES.length - 1
                      ? `<button class="btn btn-secondary btn-xs" style="flex:1" data-action="advance-cand" data-id="${esc(c.id)}">Advance ${icons.arrowRight}</button>`
                      : `<button class="btn btn-ok btn-xs" style="flex:1" data-action="hire-to-employee" data-id="${esc(c.id)}">${icons.userPlus} Convert to Employee</button>`}
                  </div>
                </div>
              `).join('')}
              ${!items.length ? `<div class="faint" style="font-size:12px;text-align:center;padding:24px 8px;border:1px dashed var(--border-strong);border-radius:var(--radius-md)">Drop candidate here</div>` : ''}
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

// ============================================================================
// 6. PAYROLL
// ============================================================================
export function renderPayroll(state) {
  const cur = state.company.currency;
  const { rows, totals } = computePayrollSummary(state);
  const stages = ['Draft', 'In Review', 'Processed', 'Disbursed'];
  const curIdx = stages.indexOf(state.payroll.stage);

  const nextAction =
    state.payroll.stage === 'Draft' ? { label: 'Submit for Review', next: 'In Review' }
    : state.payroll.stage === 'In Review' ? { label: 'Process Payroll', next: 'Processed' }
    : state.payroll.stage === 'Processed' ? { label: 'Approve & Disburse', next: 'Disbursed' }
    : null;

  return `
    <div class="stack-lg view-animate">
      <div class="card card-padded row-between" style="gap:18px">
        <div class="stack-sm">
          <div class="row" style="gap:10px">
            <h3 class="card-title" style="font-size:17px">${esc(state.payroll.cycle)} Pay Run</h3>
            ${pill(state.payroll.stage)}
          </div>
          <div class="pipeline-steps">
            ${stages.map((st, idx) => `
              <span class="pipeline-step ${idx < curIdx ? 'done' : idx === curIdx ? 'current' : ''}">
                ${idx < curIdx ? icons.check : `<span class="mono">${idx + 1}</span>`} ${st}
              </span>
            `).join('')}
          </div>
        </div>
        <div class="row-wrap">
          ${rows.length ? `<button class="btn btn-secondary btn-sm" data-action="export-payroll">${icons.download} Export CSV</button>` : ''}
          ${rows.length
            ? (nextAction
                ? `<button class="btn btn-primary btn-sm" data-action="advance-payroll" data-next="${nextAction.next}">${nextAction.label} ${icons.arrowRight}</button>`
                : `<button class="btn btn-secondary btn-sm" data-action="advance-payroll" data-next="Draft">${icons.rotate} Reset Cycle</button>`)
            : `<button class="btn btn-primary btn-sm" data-action="open-add-employee">${icons.userPlus} Add Employee</button>`}
        </div>
      </div>

      <section class="grid-4">
        <div class="kpi-card"><div class="kpi-top"><span>Gross Payroll</span></div><div class="kpi-value" style="font-size:23px">${formatMoney(totals.gross, cur)}</div><div class="kpi-foot">Incl. <span class="mono">${formatMoney(totals.bonus, cur)}</span> bonus</div></div>
        <div class="kpi-card"><div class="kpi-top"><span>Tax &amp; Deductions</span></div><div class="kpi-value" style="font-size:23px">${formatMoney(totals.tax, cur)}</div><div class="kpi-foot">Flat ${state.company.taxRate}% TDS rate</div></div>
        <div class="kpi-card"><div class="kpi-top"><span>Net Disbursement</span></div><div class="kpi-value" style="font-size:23px;color:var(--accent)">${formatMoney(totals.net, cur)}</div><div class="kpi-foot">Pay date ${formatShortDate(state.payroll.payDate)}</div></div>
        <div class="kpi-card"><div class="kpi-top"><span>Employees Included</span></div><div class="kpi-value">${rows.length}</div><div class="kpi-foot">${rows.length ? 'Included in active cycle' : 'Add staff to run payroll'}</div></div>
      </section>

      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Itemized Payroll Register</h3>
            <p class="card-desc">Adjust bonuses inline — net pay recalculates automatically</p>
          </div>
          <span class="mono muted" style="font-size:12px">Currency: ${esc(cur)}</span>
        </div>
        ${rows.length ? `
          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th style="text-align:right">Base Salary</th>
                  <th style="text-align:right">Bonus / Adj.</th>
                  <th style="text-align:right">Tax (${state.company.taxRate}%)</th>
                  <th style="text-align:right">Net Pay</th>
                  <th style="text-align:right">Payslip</th>
                </tr>
              </thead>
              <tbody>
                ${rows.map(({ emp, base, bonus, tax, net }) => `
                  <tr>
                    <td>
                      <div class="person-cell">
                        ${avatar(emp.name, emp.id, 'avatar-sm')}
                        <div><div class="person-name">${esc(emp.name)}</div><div class="person-sub">${esc(emp.role)}</div></div>
                      </div>
                    </td>
                    <td class="mono" style="text-align:right">${formatMoney(base, cur)}</td>
                    <td style="text-align:right">
                      <input class="inline-num-input" type="number" step="500" min="0" value="${bonus}" data-action="payroll-bonus" data-id="${esc(emp.id)}" aria-label="Bonus for ${esc(emp.name)}" />
                    </td>
                    <td class="mono muted" style="text-align:right">${formatMoney(tax, cur)}</td>
                    <td class="mono ink" style="text-align:right;font-weight:600">${formatMoney(net, cur)}</td>
                    <td style="text-align:right">
                      <button class="btn btn-secondary btn-xs" data-action="open-payslip" data-id="${esc(emp.id)}">${icons.printer} Slip</button>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        ` : `<div class="empty-state" style="padding:44px 20px"><strong>No employees in this pay run</strong>Add employees with their monthly salary to calculate taxes, bonuses, and payslips automatically.<div><button class="btn btn-primary btn-sm" style="margin-top:14px" data-action="open-add-employee">${icons.userPlus} Add First Employee</button></div></div>`}
      </div>
    </div>
  `;
}

// ============================================================================
// 7. PERFORMANCE & GOALS
// ============================================================================
export function renderPerformance(state) {
  const avgProg = state.goals.length
    ? Math.round(state.goals.reduce((acc, g) => acc + g.progress, 0) / state.goals.length)
    : 0;
  const completedReviews = state.reviews.filter((r) => r.status === 'Completed').length;

  return `
    <div class="stack-lg view-animate">
      <section class="grid-3">
        <div class="kpi-card"><div class="kpi-top"><span>OKR Attainment</span></div><div class="kpi-value">${avgProg}%</div><div class="progress"><div class="progress-fill" style="width:${avgProg}%"></div></div></div>
        <div class="kpi-card"><div class="kpi-top"><span>Active Goals</span></div><div class="kpi-value">${state.goals.length}</div><div class="kpi-foot">${state.goals.length ? `${state.goals.filter((g) => g.progress >= 75).length} on track · ${state.goals.filter((g) => g.status === 'At Risk').length} at risk` : 'Create your first objective'}</div></div>
        <div class="kpi-card"><div class="kpi-top"><span>Reviews Completed</span></div><div class="kpi-value">${completedReviews} / ${state.reviews.length}</div><div class="kpi-foot">${state.reviews.length ? 'Cycle in progress' : 'No reviews scheduled'}</div></div>
      </section>

      <div class="card">
        <div class="card-header">
          <div><h3 class="card-title">Company &amp; Team Objectives</h3><p class="card-desc">Drag sliders to update real-time progress</p></div>
          <button class="btn btn-primary btn-sm" data-action="open-add-goal">${icons.plus} Add Goal</button>
        </div>
        ${state.goals.length ? `
          <div>
            ${state.goals.map((g) => {
              const owner = getEmp(state, g.ownerId);
              return `
                <div class="list-item" style="flex-wrap:wrap">
                  <div class="list-item-main" style="min-width:240px">
                    ${avatar(owner?.name || 'Team', g.ownerId || g.id, 'avatar-sm')}
                    <div>
                      <div class="list-item-title">${esc(g.title)}</div>
                      <div class="list-item-sub">${esc(owner?.name || 'Unassigned')} · ${esc(g.department)} · Due ${formatShortDate(g.dueDate)}</div>
                    </div>
                  </div>
                  <div class="row" style="gap:10px;min-width:260px">
                    <input type="range" min="0" max="100" value="${g.progress}" class="slider" style="width:120px" data-action="goal-progress" data-id="${esc(g.id)}" />
                    <span class="mono ink" style="width:38px;text-align:right;font-weight:600">${g.progress}%</span>
                    ${pill(g.status)}
                    <button class="icon-btn" style="width:28px;height:28px" data-action="delete-goal" data-id="${esc(g.id)}" title="Delete goal" aria-label="Delete goal">${icons.trash}</button>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        ` : `<div class="empty-state"><strong>No goals added yet</strong>Set quarterly objectives and track team progress in real time.<div><button class="btn btn-primary btn-xs" style="margin-top:12px" data-action="open-add-goal">${icons.plus} Add First Goal</button></div></div>`}
      </div>

      <div class="card">
        <div class="card-header">
          <div><h3 class="card-title">Performance Reviews</h3><p class="card-desc">Manager &amp; peer evaluation queue</p></div>
          <button class="btn btn-primary btn-sm" data-action="open-add-review">${icons.plus} Add Review</button>
        </div>
        ${state.reviews.length ? `
          <div class="table-wrap">
            <table class="table">
              <thead><tr><th>Employee</th><th>Reviewer</th><th>Rating</th><th>Summary</th><th>Status</th><th style="text-align:right">Action</th></tr></thead>
              <tbody>
                ${state.reviews.map((r) => {
                  const emp = getEmp(state, r.employeeId);
                  return `
                    <tr>
                      <td><div class="person-cell">${avatar(emp?.name || 'Emp', r.employeeId, 'avatar-sm')}<div><div class="person-name">${esc(emp?.name || 'Unknown')}</div><div class="person-sub">${esc(emp?.role || '')}</div></div></div></td>
                      <td class="muted">${esc(r.reviewer || '—')}</td>
                      <td class="mono ink" style="font-weight:600">${r.rating ? `${r.rating.toFixed(1)} / 5.0` : '—'}</td>
                      <td class="muted" style="max-width:260px">${esc(r.note || 'Awaiting evaluation')}</td>
                      <td>${pill(r.status)}</td>
                      <td style="text-align:right;white-space:nowrap">
                        <button class="btn ${r.status === 'Pending' ? 'btn-primary' : 'btn-secondary'} btn-xs" data-action="open-review" data-id="${esc(r.id)}">${r.status === 'Pending' ? 'Submit Review' : 'Edit'}</button>
                        <button class="icon-btn" style="width:26px;height:26px;vertical-align:middle" data-action="delete-review" data-id="${esc(r.id)}" title="Delete review" aria-label="Delete review">${icons.trash}</button>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        ` : `<div class="empty-state"><strong>No performance reviews yet</strong>Schedule manager evaluations once you add team members.<div><button class="btn btn-secondary btn-xs" style="margin-top:12px" data-action="open-add-review">${icons.plus} Add Review</button></div></div>`}
      </div>
    </div>
  `;
}

// ============================================================================
// 8. ONBOARDING & OFFBOARDING
// ============================================================================
export function renderOnboarding(state) {
  return `
    <div class="stack-lg view-animate">
      <div class="row-between">
        <p class="muted" style="font-size:13px">Structured checklists for seamless new-hire ramp-up and equipment provisioning.</p>
        <button class="btn btn-primary btn-sm" data-action="open-add-onboarding">${icons.plus} Launch Checklist</button>
      </div>

      ${state.onboarding.length ? `
        <div class="grid-2">
          ${state.onboarding.map((ob) => {
            const done = ob.tasks.filter((t) => t.done).length;
            const total = Math.max(1, ob.tasks.length);
            const pct = Math.round((done / total) * 100);
            return `
              <div class="card">
                <div class="card-header">
                  <div class="row" style="min-width:0">
                    ${avatar(ob.employeeName, ob.id)}
                    <div style="min-width:0">
                      <div class="card-title truncate">${esc(ob.employeeName)}</div>
                      <div class="card-desc truncate">${esc(ob.role)} · Start ${formatShortDate(ob.startDate)}</div>
                    </div>
                  </div>
                  <div class="row" style="gap:6px">
                    ${pill(pct === 100 ? 'Completed' : ob.type)}
                    <button class="icon-btn" style="width:28px;height:28px" data-action="delete-onboarding" data-id="${esc(ob.id)}" title="Delete checklist" aria-label="Delete checklist">${icons.trash}</button>
                  </div>
                </div>
                <div class="card-padded stack-sm">
                  <div class="row-between" style="font-size:12px">
                    <span class="muted">Checklist progress</span>
                    <span class="mono ink" style="font-weight:600">${done} / ${ob.tasks.length} (${pct}%)</span>
                  </div>
                  <div class="progress"><div class="progress-fill ${pct === 100 ? 'ok' : ''}" style="width:${pct}%"></div></div>
                  <div style="margin-top:8px">
                    ${ob.tasks.map((t) => `
                      <div class="check-item ${t.done ? 'checked' : ''}" role="checkbox" aria-checked="${t.done}" tabindex="0" data-action="toggle-ob-task" data-ob="${esc(ob.id)}" data-task="${esc(t.id)}">
                        <span class="check-box">${t.done ? icons.check : ''}</span>
                        <span class="check-label" style="font-size:13px">${esc(t.label)}</span>
                      </div>
                    `).join('')}
                  </div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      ` : `
        <div class="card empty-state" style="padding:52px 24px">
          <div class="kpi-icon" style="margin:0 auto 14px;width:44px;height:44px">${icons.onboarding}</div>
          <strong style="font-size:16px">No active checklists</strong>
          <p style="max-width:380px;margin:4px auto 18px">Launch an onboarding or pre-boarding checklist for a new hire to track laptops, accounts, and orientation.</p>
          <button class="btn btn-primary btn-sm" data-action="open-add-onboarding">${icons.plus} Launch First Checklist</button>
        </div>
      `}
    </div>
  `;
}

// ============================================================================
// 9. SETTINGS (SHOWCASING BOTH TRANSPARENT LOGOS)
// ============================================================================
export function renderSettings(state, theme) {
  const c = state.company;
  return `
    <div class="stack-lg view-animate" style="max-width:860px">
      <!-- Theme & Separate Transparent Logos -->
      <div class="card card-padded stack-md">
        <div>
          <h3 class="card-title">Appearance &amp; Brand Logos</h3>
          <p class="card-desc">Nefron Infotech displays separate background-free logo assets for light and dark themes.</p>
        </div>
        <div class="grid-2">
          <button class="theme-choice ${theme === 'light' ? 'active' : ''}" data-action="set-theme" data-theme="light">
            <div class="theme-swatch light-swatch">
              <img src="./assets/logo-light.png" alt="Nefron Infotech light theme logo" />
            </div>
            <div class="theme-choice-foot">
              <span>Light Theme</span>
              <span class="pill ${theme === 'light' ? 'pill-accent' : ''}">${theme === 'light' ? 'Active' : 'Select'}</span>
            </div>
          </button>

          <button class="theme-choice ${theme === 'dark' ? 'active' : ''}" data-action="set-theme" data-theme="dark">
            <div class="theme-swatch dark-swatch">
              <img src="./assets/logo-dark.png" alt="Nefron Infotech dark theme logo" />
            </div>
            <div class="theme-choice-foot">
              <span>Dark Theme</span>
              <span class="pill ${theme === 'dark' ? 'pill-accent' : ''}">${theme === 'dark' ? 'Active' : 'Select'}</span>
            </div>
          </button>
        </div>
      </div>

      <!-- Company & Policies -->
      <form class="card card-padded stack-md" id="settings-form">
        <div>
          <h3 class="card-title">Company &amp; HR Policies</h3>
          <p class="card-desc">Changes apply immediately across payroll, directory, and leave modules.</p>
        </div>
        <div class="form-grid">
          <div class="field">
            <label for="st-name">Company Name</label>
            <input class="input" id="st-name" name="name" value="${esc(c.name)}" />
          </div>
          <div class="field">
            <label for="st-domain">Domain</label>
            <input class="input" id="st-domain" name="domain" value="${esc(c.domain)}" />
          </div>
          <div class="field">
            <label for="st-hq">Headquarters</label>
            <input class="input" id="st-hq" name="hq" value="${esc(c.hq)}" placeholder="e.g. Kochi, Kerala, India" />
          </div>
          <div class="field">
            <label for="st-currency">Payroll Currency</label>
            <select class="select" id="st-currency" name="currency">
              <option value="INR" ${c.currency === 'INR' ? 'selected' : ''}>INR (₹)</option>
              <option value="USD" ${c.currency === 'USD' ? 'selected' : ''}>USD ($)</option>
            </select>
          </div>
          <div class="field">
            <label for="st-tax">Flat Tax / TDS Rate (%)</label>
            <input class="input mono" id="st-tax" name="taxRate" type="number" min="0" max="45" value="${c.taxRate}" />
          </div>
          <div class="field">
            <label for="st-hours">Standard Workday (hrs)</label>
            <input class="input mono" id="st-hours" name="workHours" type="number" min="4" max="12" value="${c.workHours}" />
          </div>
          <div class="field">
            <label for="st-annual">Annual Leave Allocation</label>
            <input class="input mono" id="st-annual" name="annual" type="number" min="0" max="60" value="${c.leavePolicy.annual}" />
          </div>
          <div class="field">
            <label for="st-sick">Sick Leave Allocation</label>
            <input class="input mono" id="st-sick" name="sick" type="number" min="0" max="30" value="${c.leavePolicy.sick}" />
          </div>
        </div>
        <div class="row" style="justify-content:flex-end">
          <button class="btn btn-primary btn-sm" type="submit">Save Settings</button>
        </div>
      </form>

      <!-- Workspace Data -->
      <div class="card card-padded row-between">
        <div>
          <h3 class="card-title">Workspace Data</h3>
          <p class="card-desc">All data is stored locally in your browser. Export a JSON backup or clear all records.</p>
        </div>
        <div class="row">
          <button class="btn btn-secondary btn-sm" data-action="export-json">${icons.download} Backup JSON</button>
          <button class="btn btn-bad btn-sm" data-action="reset-data">${icons.trash} Clear All Data</button>
        </div>
      </div>
    </div>
  `;
}
