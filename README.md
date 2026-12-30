# Smart Student Planner

Plan smarter. Study better.

Smart Student Planner is a standalone React + Vite productivity workspace with a calm, paper-inspired interface. It opens straight into your planner — no login page, backend server, or database required — and stores everything locally in your browser via `localStorage`.

## Core Features

- **Overview Dashboard**: Live focus timer, KPI summary, upcoming reminders with inline completion, month snapshot, and recent notes
- **Pomodoro Timer**: Focus (25m), Short Break (5m), and Long Break (15m) modes, task labels, persistent countdown synced across tabs, recent sessions, and activity log
- **Weekly Scheduler**: Color-coded timetable grid (`08:00–20:00`), click-to-edit blocks, multi-hour continuation styling, conflict detection, and stationery color swatches
- **Reminders**: Quick-add composer, priority badges, category labels, circular completion checkboxes, and filter tabs (`Open`, `High`, `Done`, `All`)
- **Notes**: Unified two-pane notebook with instant search, toggleable and custom tags, word count, and distraction-free editing

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React, Vite, React Router |
| Persistence | Browser `localStorage` (`client/src/api.js`) |
| Typography | Fraunces & Plus Jakarta Sans |

## Quick Start

```bash
cd client
npm install
npm run dev
```

Open http://localhost:5173

## Scripts

Run inside `client/`:

- `npm run dev` - Start Vite dev server
- `npm run build` - Build production assets
- `npm run preview` - Preview production build locally

## Project Structure

```text
StudyPlanner/
  client/
    index.html
    src/
      api.js                  # localStorage workspace store
      App.jsx                 # Sidebar shell & routes
      App.css                 # Layout & component styles
      index.css               # Design tokens & base styles
      components/
        Icons.jsx
        TimerRing.jsx
      pages/
        Dashboard.jsx
        Pomodoro.jsx
        Scheduler.jsx
        Reminders.jsx
        Notes.jsx
  README.md
```

## Notes on Local Storage

- All reminders, notes, events, and Pomodoro history live in the browser's `localStorage` on your device.
- Starter data is seeded once on first visit so you can explore right away.
- Clearing browser site data resets the workspace and re-seeds the starter data on the next load.
