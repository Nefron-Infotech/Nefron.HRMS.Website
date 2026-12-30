// Clean initial state for Nefron Infotech HRMS (zero demo records)
const now = new Date();
const pad = (n) => String(n).padStart(2, '0');
export const TODAY = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
export const CURRENT_CYCLE = now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
export const CURRENT_PAY_DATE = (() => {
  const last = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  return `${last.getFullYear()}-${pad(last.getMonth() + 1)}-${pad(last.getDate())}`;
})();

export const DEPARTMENTS = [
  'Engineering',
  'Design',
  'Product',
  'Operations',
  'People & HR',
  'Growth & Marketing',
  'Cybersecurity',
];

export const PIPELINE_STAGES = ['Applied', 'Screening', 'Interview', 'Offer', 'Hired'];

export const createFreshState = () => ({
  company: {
    name: 'Nefron Infotech',
    domain: 'nefroninfotech.com',
    hq: '',
    timezone: 'Asia/Kolkata (IST)',
    currency: 'INR',
    workHours: 8,
    taxRate: 12,
    leavePolicy: { annual: 18, sick: 10, casual: 6 },
  },
  currentUserId: null,
  attendanceSession: {
    clockedIn: false,
    clockInTime: null,
    workMode: 'Office',
    totalTodayMs: 0,
    logs: [],
  },
  employees: [],
  leaves: [],
  approvals: [],
  jobs: [],
  candidates: [],
  payroll: {
    cycle: CURRENT_CYCLE,
    stage: 'Draft',
    payDate: CURRENT_PAY_DATE,
    adjustments: {},
    deductionsExtra: {},
  },
  goals: [],
  reviews: [],
  onboarding: [],
  notifications: [],
  weeklyAttendance: [],
  schedule: [],
});
