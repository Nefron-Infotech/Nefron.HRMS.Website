# Nefron Infotech — HRMS

Minimal, responsive Human Resource Management System for **Nefron Infotech**, styled after the official brand palette and blueprint grid aesthetic (`https://nefronofficial.vercel.app/`).

## Features
- **Light & Dark Themes** with separate background-free transparent logos (`assets/logo-light.png`, `assets/logo-dark.png`) and monograms (`assets/mark-light.png`, `assets/mark-dark.png`)
- **Overview Dashboard** — live Clock-In/Out shift timer, KPI strip, one-click Action Queue, Upcoming Schedule, Attendance Trend chart, and department distribution
- **People Directory** — searchable/filterable table & grid views, employee slide-over drawer, Add Employee modal (`NF-XXXX`), and CSV export
- **Attendance & Time** — live timer, Office/Remote/Hybrid mode selector, daily register with inline status override, shift logs, and CSV export
- **Leave Management** — balance cards, Request Leave modal with working-day calculation, approval queue, and interactive Team Leave Calendar
- **Recruitment (ATS)** — 5-stage Kanban pipeline with drag-and-drop, candidate drawer, Convert to Employee workflow, and role/candidate creation modals
- **Payroll** — cycle pipeline (`Draft` → `In Review` → `Processed` → `Disbursed`), inline bonus adjustment with live recalculation, printable Payslip modal, and CSV export
- **Performance** — interactive OKR sliders, goal creation, and review evaluation queue
- **Onboarding** — interactive new-hire & pre-boarding checklists with live progress tracking
- **Command Palette (`⌘K` / `Ctrl+K`)**, notifications popover, JSON backup/restore, and full `localStorage` persistence

## Run Locally
No build step required:

```bash
python3 -m http.server 4173
```

Then open `http://localhost:4173`.
