import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import API from '../api';
import TimerRing from '../components/TimerRing';
import {
  ArrowRightIcon,
  CalendarIcon,
  CheckCircleIcon,
  CheckIcon,
  NotebookIcon,
  PauseIcon,
  PlayIcon,
  ResetIcon,
  SkipIcon,
  TimerIcon
} from '../components/Icons';

const weekDays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const monthWeekDays = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const jsDayToName = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const pomodoroModes = [
  { key: 'work', label: 'Focus', minutes: 25 },
  { key: 'short-break', label: 'Short Break', minutes: 5 },
  { key: 'long-break', label: 'Long Break', minutes: 15 }
];

const toMinutes = (time) => {
  const [h = 0, m = 0] = String(time || '').split(':').map(Number);
  return h * 60 + m;
};

const toDateTime = (dateValue, timeValue = '00:00') => {
  if (!dateValue) return null;
  const parsed = new Date(`${dateValue}T${timeValue}`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const formatSeconds = (value) => {
  const safe = Math.max(0, Number(value) || 0);
  const mins = Math.floor(safe / 60).toString().padStart(2, '0');
  const secs = (safe % 60).toString().padStart(2, '0');
  return `${mins}:${secs}`;
};

const priorityBadge = (priority) => {
  if (priority === 'high') return 'badge-high';
  if (priority === 'low') return 'badge-low';
  return 'badge-medium';
};

const Dashboard = () => {
  const [reminders, setReminders] = useState([]);
  const [notes, setNotes] = useState([]);
  const [events, setEvents] = useState([]);
  const [pomodoro, setPomodoro] = useState({
    mode: pomodoroModes[0],
    running: false,
    remainingSeconds: 1500,
    deadlineAt: null,
    activeSession: null
  });
  const [pomodoroSeconds, setPomodoroSeconds] = useState(1500);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const applyPomodoroState = (data) => {
    const remaining = Number.isFinite(data.remainingSeconds)
      ? data.remainingSeconds
      : (data.secondsRemaining ?? 1500);
    setPomodoro({
      mode: data.mode || pomodoroModes[0],
      running: Boolean(data.running),
      remainingSeconds: remaining,
      deadlineAt: data.deadlineAt || null,
      activeSession: data.activeSession || null
    });
    setPomodoroSeconds(remaining);
  };

  const fetchPomodoroState = async () => {
    const response = await API.get('/pomodoro');
    applyPomodoroState(response.data);
  };

  const loadAll = async () => {
    try {
      const [remindersRes, notesRes, eventsRes, pomodoroRes] = await Promise.allSettled([
        API.get('/reminders'),
        API.get('/notes'),
        API.get('/events'),
        fetchPomodoroState()
      ]);

      if (remindersRes.status === 'fulfilled') setReminders(remindersRes.value.data || []);
      if (notesRes.status === 'fulfilled') setNotes(notesRes.value.data || []);
      if (eventsRes.status === 'fulfilled') setEvents(eventsRes.value.data || []);

      if ([remindersRes, notesRes, eventsRes].every((item) => item.status === 'rejected')) {
        setError('Unable to load planner data');
      }
      if (pomodoroRes.status === 'rejected') {
        console.warn('Unable to load timer state');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    const handleSync = () => loadAll();
    window.addEventListener('storage', handleSync);
    return () => window.removeEventListener('storage', handleSync);
  }, []);

  useEffect(() => {
    if (!pomodoro.running || !pomodoro.deadlineAt) {
      setPomodoroSeconds(pomodoro.remainingSeconds);
      return;
    }

    const deadline = new Date(pomodoro.deadlineAt).getTime();
    const timer = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setPomodoroSeconds(remaining);
      if (remaining <= 0) {
        clearInterval(timer);
        fetchPomodoroState().catch(() => {
          setPomodoro((prev) => ({ ...prev, running: false, remainingSeconds: 0, deadlineAt: null }));
        });
      }
    }, 250);

    return () => clearInterval(timer);
  }, [pomodoro.running, pomodoro.deadlineAt, pomodoro.remainingSeconds]);

  const metrics = useMemo(() => {
    const openReminders = reminders.filter((item) => !item.done);
    const doneReminders = reminders.filter((item) => item.done);
    const highPriorityOpen = openReminders.filter((item) => item.priority === 'high');
    const scheduledMinutes = events.reduce((total, event) => {
      const duration = toMinutes(event.end) - toMinutes(event.start);
      return total + (duration > 0 ? duration : 0);
    }, 0);

    return {
      scheduledMinutes,
      openReminders: openReminders.length,
      doneReminders: doneReminders.length,
      highPriorityOpen: highPriorityOpen.length,
      notesCount: notes.length,
      eventsCount: events.length
    };
  }, [reminders, notes, events]);

  const nextReminders = useMemo(() => {
    return reminders
      .filter((item) => !item.done)
      .map((item) => ({ ...item, dt: toDateTime(item.date, item.time) }))
      .sort((a, b) => {
        const aTime = a.dt ? a.dt.getTime() : Number.MAX_SAFE_INTEGER;
        const bTime = b.dt ? b.dt.getTime() : Number.MAX_SAFE_INTEGER;
        return aTime - bTime;
      })
      .slice(0, 5);
  }, [reminders]);

  const eventsByDay = useMemo(() => {
    const grouped = weekDays.reduce((acc, day) => ({ ...acc, [day]: [] }), {});
    events.forEach((event) => {
      if (grouped[event.day]) grouped[event.day].push(event);
    });
    return grouped;
  }, [events]);

  const recentNotes = useMemo(() => {
    return [...notes]
      .sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0))
      .slice(0, 4);
  }, [notes]);

  const miniMonthCalendar = useMemo(() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const firstOfMonth = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const prevMonthDays = new Date(year, month, 0).getDate();
    const startOffset = firstOfMonth.getDay();

    const cells = Array.from({ length: 35 }, (_, index) => {
      let dayNumber;
      let monthOffset = 0;

      if (index < startOffset) {
        dayNumber = prevMonthDays - startOffset + index + 1;
        monthOffset = -1;
      } else if (index < startOffset + daysInMonth) {
        dayNumber = index - startOffset + 1;
      } else {
        dayNumber = index - (startOffset + daysInMonth) + 1;
        monthOffset = 1;
      }

      const cellDate = new Date(year, month + monthOffset, dayNumber);
      const dayEvents = eventsByDay[jsDayToName[cellDate.getDay()]] || [];
      const colors = Array.from(new Set(dayEvents.map((event) => event.color || '#1f5b57'))).slice(0, 3);
      const isCurrentMonth = monthOffset === 0;
      const isToday = isCurrentMonth && dayNumber === now.getDate();

      return {
        key: `${year}-${month + monthOffset}-${dayNumber}-${index}`,
        dayNumber,
        isCurrentMonth,
        isToday,
        colors,
        eventCount: dayEvents.length
      };
    });

    return {
      label: now.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }),
      cells
    };
  }, [eventsByDay]);

  const targetSeconds = (pomodoro.mode?.minutes || 25) * 60;

  const cyclePomodoroMode = () => {
    const current = pomodoro.mode?.key || 'work';
    const idx = pomodoroModes.findIndex((item) => item.key === current);
    return pomodoroModes[(idx + 1) % pomodoroModes.length];
  };

  const handlePomodoroToggle = async () => {
    try {
      let response;
      if (pomodoro.running) {
        response = await API.post('/pomodoro/pause');
      } else if (pomodoro.activeSession && pomodoroSeconds > 0 && pomodoroSeconds < targetSeconds) {
        response = await API.post('/pomodoro/resume');
      } else {
        response = await API.post('/pomodoro/start', {
          mode: pomodoro.mode,
          task: pomodoro.activeSession?.task || '',
          seconds: pomodoroSeconds > 0 ? pomodoroSeconds : targetSeconds
        });
      }
      applyPomodoroState(response.data);
    } catch {
      setError('Unable to update timer');
    }
  };

  const handlePomodoroReset = async () => {
    try {
      const response = await API.post('/pomodoro/reset');
      applyPomodoroState(response.data);
    } catch {
      setError('Unable to reset timer');
    }
  };

  const handlePomodoroSkip = async () => {
    try {
      const response = await API.post('/pomodoro/skip', { nextMode: cyclePomodoroMode() });
      applyPomodoroState(response.data);
    } catch {
      setError('Unable to switch timer mode');
    }
  };

  const handleToggleReminder = async (item) => {
    try {
      const response = await API.put(`/reminders/${item._id}`, { done: !item.done });
      setReminders((prev) => prev.map((entry) => (entry._id === item._id ? response.data : entry)));
    } catch {
      setError('Unable to update reminder');
    }
  };

  const todayHeading = new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric'
  });

  const hoursPlanned = Math.round((metrics.scheduledMinutes / 60) * 10) / 10;

  return (
    <div className="page-wrap">
      <header className="page-header">
        <div>
          <h1 className="page-title">Overview</h1>
          <p className="page-subtitle tabular">{todayHeading}</p>
        </div>
        <Link className="btn btn-primary" to="/pomodoro">
          <PlayIcon size={13} />
          <span>{pomodoro.running ? 'Open live timer' : 'Start focus session'}</span>
        </Link>
      </header>

      {error ? <div className="error-banner">{error}</div> : null}

      {loading ? (
        <div className="loading-state">Loading your workspace...</div>
      ) : (
        <>
          <section className="kpi-grid" aria-label="Weekly summary">
            <Link to="/scheduler" className="kpi-tile">
              <div className="kpi-top">
                <span>Planned time</span>
                <TimerIcon size={16} />
              </div>
              <div className="kpi-value-row">
                <strong className="kpi-value tabular">{hoursPlanned}h</strong>
                <span className="kpi-meta tabular">{metrics.scheduledMinutes} min/wk</span>
              </div>
            </Link>

            <Link to="/reminders" className="kpi-tile">
              <div className="kpi-top">
                <span>Open reminders</span>
                <CheckCircleIcon size={16} />
              </div>
              <div className="kpi-value-row">
                <strong className="kpi-value tabular">{metrics.openReminders}</strong>
                <span className={`kpi-meta tabular${metrics.highPriorityOpen > 0 ? ' alert' : ''}`}>
                  {metrics.highPriorityOpen > 0 ? `${metrics.highPriorityOpen} high priority` : `${metrics.doneReminders} done`}
                </span>
              </div>
            </Link>

            <Link to="/scheduler" className="kpi-tile">
              <div className="kpi-top">
                <span>Weekly blocks</span>
                <CalendarIcon size={16} />
              </div>
              <div className="kpi-value-row">
                <strong className="kpi-value tabular">{metrics.eventsCount}</strong>
                <span className="kpi-meta">Scheduled</span>
              </div>
            </Link>

            <Link to="/notes" className="kpi-tile">
              <div className="kpi-top">
                <span>Study notes</span>
                <NotebookIcon size={16} />
              </div>
              <div className="kpi-value-row">
                <strong className="kpi-value tabular">{metrics.notesCount}</strong>
                <span className="kpi-meta">Saved locally</span>
              </div>
            </Link>
          </section>

          <div className="dashboard-grid">
            <div className="dashboard-col">
              <section className="sheet">
                <div className="sheet-header">
                  <h2 className="sheet-title">Upcoming Reminders</h2>
                  <Link className="sheet-link" to="/reminders">
                    <span>View all</span>
                    <ArrowRightIcon size={13} />
                  </Link>
                </div>

                {nextReminders.length ? (
                  <div className="row-list">
                    {nextReminders.map((item) => (
                      <div key={item._id} className="row-item">
                        <button
                          type="button"
                          className={`check-btn${item.done ? ' checked' : ''}`}
                          onClick={() => handleToggleReminder(item)}
                          aria-label={`Mark ${item.title} as done`}
                        >
                          {item.done ? <CheckIcon size={12} /> : null}
                        </button>
                        <div className="row-main">
                          <span className="row-title">{item.title}</span>
                          <span className="row-meta tabular">
                            {item.dt ? item.dt.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'No due date'}
                          </span>
                        </div>
                        <span className={`badge ${priorityBadge(item.priority)}`}>{item.priority}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="empty-state">
                    <p>No pending reminders.</p>
                    <Link to="/reminders" className="btn btn-secondary btn-sm">Add reminder</Link>
                  </div>
                )}
              </section>

              <section className="sheet">
                <div className="sheet-header">
                  <h2 className="sheet-title">Month Snapshot</h2>
                  <Link className="sheet-link" to="/scheduler">
                    <span>Scheduler</span>
                    <ArrowRightIcon size={13} />
                  </Link>
                </div>
                <div className="mini-month-meta">
                  <strong>{miniMonthCalendar.label}</strong>
                  <span className="tabular">{metrics.eventsCount} weekly blocks</span>
                </div>
                <div className="mini-weekdays">
                  {monthWeekDays.map((label) => (
                    <span key={label}>{label}</span>
                  ))}
                </div>
                <div className="mini-grid">
                  {miniMonthCalendar.cells.map((cell) => (
                    <div
                      key={cell.key}
                      className={`mini-cell${cell.isCurrentMonth ? '' : ' outside'}${cell.isToday ? ' today' : ''}`}
                    >
                      <span className="mini-date tabular">{cell.dayNumber}</span>
                      {cell.colors.length ? (
                        <div className="mini-dots">
                          {cell.colors.map((color) => (
                            <span key={`${cell.key}-${color}`} className="mini-dot" style={{ backgroundColor: color }} />
                          ))}
                          {cell.eventCount > 3 ? <span className="mini-more">+{cell.eventCount - 3}</span> : null}
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              </section>
            </div>

            <div className="dashboard-col">
              <section className="sheet">
                <div className="sheet-header">
                  <h2 className="sheet-title">Focus Timer</h2>
                  <Link className="sheet-link" to="/pomodoro">
                    <span>Open</span>
                    <ArrowRightIcon size={13} />
                  </Link>
                </div>
                <div className="dash-pomodoro-body">
                  <TimerRing seconds={pomodoroSeconds} targetSeconds={targetSeconds} size={196} strokeWidth={9}>
                    <div className="ring-time tabular" style={{ fontSize: '2.35rem' }}>
                      {formatSeconds(pomodoroSeconds)}
                    </div>
                    <span className="ring-caption">{pomodoro.mode?.label || 'Focus'}</span>
                  </TimerRing>
                  <div className="dash-timer-actions">
                    <button type="button" className="btn btn-primary" onClick={handlePomodoroToggle}>
                      {pomodoro.running ? <PauseIcon size={14} /> : <PlayIcon size={14} />}
                      <span>{pomodoro.running ? 'Pause' : 'Start'}</span>
                    </button>
                    <button type="button" className="btn btn-secondary btn-icon" onClick={handlePomodoroReset} aria-label="Reset timer" title="Reset">
                      <ResetIcon size={15} />
                    </button>
                    <button type="button" className="btn btn-secondary btn-icon" onClick={handlePomodoroSkip} aria-label="Next mode" title="Skip to next mode">
                      <SkipIcon size={15} />
                    </button>
                  </div>
                </div>
              </section>

              <section className="sheet">
                <div className="sheet-header">
                  <h2 className="sheet-title">Recent Notes</h2>
                  <Link className="sheet-link" to="/notes">
                    <span>All notes</span>
                    <ArrowRightIcon size={13} />
                  </Link>
                </div>
                {recentNotes.length ? (
                  <div className="row-list">
                    {recentNotes.map((note) => (
                      <Link key={note._id} to={`/notes?id=${encodeURIComponent(note._id)}`} className="note-preview-link">
                        <div className="row-main">
                          <span className="row-title">{note.title || 'Untitled note'}</span>
                          <span className="note-preview-excerpt">
                            {(note.body || '').replace(/\s+/g, ' ').trim() || 'Empty note'}
                          </span>
                        </div>
                        <span className="row-meta tabular">
                          {new Date(note.updatedAt || note.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                        </span>
                      </Link>
                    ))}
                  </div>
                ) : (
                  <div className="empty-state">
                    <p>No notes yet.</p>
                    <Link to="/notes" className="btn btn-secondary btn-sm">Create note</Link>
                  </div>
                )}
              </section>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default Dashboard;
