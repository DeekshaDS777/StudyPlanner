import { useEffect, useState } from 'react';
import { Routes, Route, Navigate, NavLink, Link } from 'react-router-dom';
import Dashboard from './pages/Dashboard';
import Pomodoro from './pages/Pomodoro';
import Scheduler from './pages/Scheduler';
import Reminders from './pages/Reminders';
import Notes from './pages/Notes';
import API from './api';
import {
  BrandMark,
  LayoutIcon,
  TimerIcon,
  CalendarIcon,
  CheckCircleIcon,
  NotebookIcon
} from './components/Icons';
import './App.css';

const navItems = [
  { to: '/dashboard', label: 'Overview', icon: LayoutIcon },
  { to: '/pomodoro', label: 'Pomodoro', icon: TimerIcon },
  { to: '/scheduler', label: 'Scheduler', icon: CalendarIcon },
  { to: '/reminders', label: 'Reminders', icon: CheckCircleIcon },
  { to: '/notes', label: 'Notes', icon: NotebookIcon }
];

const formatCompactTime = (seconds) => {
  const safe = Math.max(0, Number(seconds) || 0);
  const mins = Math.floor(safe / 60).toString().padStart(2, '0');
  const secs = (safe % 60).toString().padStart(2, '0');
  return `${mins}:${secs}`;
};

function App() {
  const [liveTimer, setLiveTimer] = useState({ running: false, remainingSeconds: 0, deadlineAt: null, modeLabel: 'Focus' });
  const [displaySeconds, setDisplaySeconds] = useState(0);

  const syncTimer = async () => {
    try {
      const res = await API.get('/pomodoro');
      const data = res.data;
      setLiveTimer({
        running: Boolean(data.running),
        remainingSeconds: data.remainingSeconds || 0,
        deadlineAt: data.deadlineAt || null,
        modeLabel: data.mode?.label || 'Focus'
      });
      setDisplaySeconds(data.remainingSeconds || 0);
    } catch {
      // ignore background sync failures
    }
  };

  useEffect(() => {
    syncTimer();
    const handleUpdate = (event) => {
      if (!event?.detail?.scope || event.detail.scope === 'pomodoro') {
        syncTimer();
      }
    };
    window.addEventListener('student-planner:updated', handleUpdate);
    window.addEventListener('storage', syncTimer);
    return () => {
      window.removeEventListener('student-planner:updated', handleUpdate);
      window.removeEventListener('storage', syncTimer);
    };
  }, []);

  useEffect(() => {
    if (!liveTimer.running || !liveTimer.deadlineAt) {
      setDisplaySeconds(liveTimer.remainingSeconds);
      return;
    }
    const deadline = new Date(liveTimer.deadlineAt).getTime();
    const tick = () => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setDisplaySeconds(left);
      if (left <= 0) {
        syncTimer();
      }
    };
    tick();
    const id = setInterval(tick, 500);
    return () => clearInterval(id);
  }, [liveTimer.running, liveTimer.deadlineAt, liveTimer.remainingSeconds]);

  const todayLabel = new Date().toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric'
  });

  return (
    <div className="app-shell">
      <aside className="sidebar" aria-label="Main navigation">
        <div className="sidebar-brand">
          <span className="brand-mark-wrap">
            <BrandMark size={24} />
          </span>
          <span className="brand-text">Study Planner</span>
        </div>

        <nav className="sidebar-nav">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
            >
              <Icon size={17} />
              <span>{label}</span>
              {to === '/pomodoro' && liveTimer.running ? (
                <span className="nav-live-pill tabular">{formatCompactTime(displaySeconds)}</span>
              ) : null}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          {liveTimer.running ? (
            <Link to="/pomodoro" className="sidebar-focus-banner">
              <span className="live-dot" />
              <span className="sidebar-focus-text">{liveTimer.modeLabel}</span>
              <strong className="tabular">{formatCompactTime(displaySeconds)}</strong>
            </Link>
          ) : (
            <div className="sidebar-date tabular">{todayLabel}</div>
          )}
        </div>
      </aside>

      <main className="main-content">
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/pomodoro" element={<Pomodoro />} />
          <Route path="/scheduler" element={<Scheduler />} />
          <Route path="/reminders" element={<Reminders />} />
          <Route path="/notes" element={<Notes />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </main>
    </div>
  );
}

export default App;
