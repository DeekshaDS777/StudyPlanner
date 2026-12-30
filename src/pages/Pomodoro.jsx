import { useEffect, useMemo, useRef, useState } from 'react';
import API from '../api';
import TimerRing from '../components/TimerRing';
import { PauseIcon, PlayIcon, ResetIcon, SkipIcon } from '../components/Icons';

const presets = [
  { key: 'work', label: 'Focus', minutes: 25 },
  { key: 'short-break', label: 'Short Break', minutes: 5 },
  { key: 'long-break', label: 'Long Break', minutes: 15 }
];

const RECENT_LIMIT = 8;
const EVENT_LIMIT = 20;

const formatTime = (seconds) => {
  const safe = Math.max(0, Number(seconds) || 0);
  const mins = Math.floor(safe / 60).toString().padStart(2, '0');
  const secs = (safe % 60).toString().padStart(2, '0');
  return `${mins}:${secs}`;
};

const formatDateTime = (isoValue) => {
  if (!isoValue) return '--';
  return new Date(isoValue).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

const resolveMode = (modeValue) => {
  const found = presets.find((item) => item.key === modeValue?.key);
  if (found) {
    return { ...found, label: found.label, minutes: modeValue?.minutes || found.minutes };
  }
  return {
    key: modeValue?.key || presets[0].key,
    label: modeValue?.label || presets[0].label,
    minutes: modeValue?.minutes || presets[0].minutes
  };
};

const Pomodoro = () => {
  const [mode, setMode] = useState(presets[0]);
  const [seconds, setSeconds] = useState(presets[0].minutes * 60);
  const [running, setRunning] = useState(false);
  const [deadlineTs, setDeadlineTs] = useState(null);
  const [recentSessions, setRecentSessions] = useState([]);
  const [eventLog, setEventLog] = useState([]);
  const [activeSession, setActiveSession] = useState(null);
  const [task, setTask] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const completingRef = useRef(false);

  const targetSeconds = mode.minutes * 60;

  const applyState = (data) => {
    const nextMode = resolveMode(data.mode);
    setMode(nextMode);
    setRunning(Boolean(data.running));
    setDeadlineTs(data.deadlineAt ? new Date(data.deadlineAt).getTime() : null);
    setSeconds(Number.isFinite(data.remainingSeconds) ? data.remainingSeconds : (data.secondsRemaining ?? nextMode.minutes * 60));
    setRecentSessions((data.recentSessions || []).slice(0, RECENT_LIMIT).map((entry, idx) => ({ ...entry, id: entry.id || `${entry.finishedAt}-${idx}` })));
    setEventLog((data.eventLog || []).slice(0, EVENT_LIMIT).map((entry, idx) => ({ ...entry, id: entry.id || `${entry.at}-${idx}` })));
    setActiveSession(data.activeSession || null);
    if (data.activeSession?.task) {
      setTask(data.activeSession.task);
    }
  };

  const fetchPomodoroState = async () => {
    try {
      setError('');
      const response = await API.get('/pomodoro');
      applyState(response.data);
    } catch {
      setError('Unable to load timer state');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPomodoroState();
    const handleStorage = () => fetchPomodoroState();
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const completeSession = async () => {
    if (completingRef.current) return;
    completingRef.current = true;
    try {
      const response = await API.post('/pomodoro/complete');
      applyState(response.data);
    } catch {
      setError('Unable to save completed session');
    } finally {
      completingRef.current = false;
    }
  };

  useEffect(() => {
    if (!running || !deadlineTs) return;

    const timer = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((deadlineTs - Date.now()) / 1000));
      setSeconds(remaining);
      if (remaining <= 0) {
        clearInterval(timer);
        setRunning(false);
        setDeadlineTs(null);
        completeSession();
      }
    }, 250);

    return () => clearInterval(timer);
  }, [running, deadlineTs]);

  const cycleMode = () => {
    const idx = presets.findIndex((item) => item.key === mode.key);
    return presets[(idx + 1) % presets.length];
  };

  const toggleTimer = async () => {
    try {
      setError('');
      let response;
      if (running) {
        response = await API.post('/pomodoro/pause');
      } else if (activeSession && seconds > 0 && seconds < targetSeconds) {
        response = await API.post('/pomodoro/resume');
      } else {
        response = await API.post('/pomodoro/start', {
          mode,
          task: task.trim(),
          seconds: seconds > 0 ? seconds : targetSeconds
        });
      }
      applyState(response.data);
    } catch {
      setError('Unable to update timer');
    }
  };

  const handleReset = async () => {
    try {
      setError('');
      const response = await API.post('/pomodoro/reset');
      applyState(response.data);
    } catch {
      setError('Unable to reset timer');
    }
  };

  const handleSkip = async () => {
    try {
      setError('');
      const response = await API.post('/pomodoro/skip', { nextMode: cycleMode() });
      applyState(response.data);
      setTask('');
    } catch {
      setError('Unable to skip mode');
    }
  };

  const switchMode = async (nextMode) => {
    if (nextMode.key === mode.key) return;
    try {
      setError('');
      const response = await API.post('/pomodoro/mode', { mode: nextMode });
      applyState(response.data);
    } catch {
      setError('Unable to switch mode');
    }
  };

  const completionPct = useMemo(() => {
    const elapsed = targetSeconds - seconds;
    return Math.min(100, Math.max(0, Math.round((elapsed / targetSeconds) * 100)));
  }, [seconds, targetSeconds]);

  const totalLoggedMinutes = useMemo(
    () => recentSessions.reduce((sum, entry) => sum + Math.round((entry.durationSeconds || 0) / 60), 0),
    [recentSessions]
  );

  return (
    <div className="page-wrap">
      <header className="page-header">
        <div>
          <h1 className="page-title">Pomodoro</h1>
          <p className="page-subtitle">Stay on one task at a time with timed focus blocks.</p>
        </div>
        <div className="segmented" role="tablist" aria-label="Timer mode">
          {presets.map((item) => (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={item.key === mode.key}
              className={`seg-btn${item.key === mode.key ? ' active' : ''}`}
              onClick={() => switchMode(item)}
            >
              {item.label} <span className="tabular muted-text">{item.minutes}m</span>
            </button>
          ))}
        </div>
      </header>

      {error ? <div className="error-banner">{error}</div> : null}

      {loading ? (
        <div className="loading-state">Loading timer...</div>
      ) : (
        <div className="pomodoro-layout">
          <section className="sheet pomodoro-stage">
            <TimerRing seconds={seconds} targetSeconds={targetSeconds} size={264} strokeWidth={11}>
              <div className="ring-time tabular" style={{ fontSize: '3.4rem' }}>
                {formatTime(seconds)}
              </div>
              <span className="ring-caption">
                {running ? `${mode.label} running` : activeSession ? `${mode.label} paused` : mode.label}
              </span>
            </TimerRing>

            <div className="pomodoro-controls">
              <button type="button" className="btn btn-primary" onClick={toggleTimer}>
                {running ? <PauseIcon size={15} /> : <PlayIcon size={15} />}
                <span>{running ? 'Pause' : activeSession && seconds > 0 && seconds < targetSeconds ? 'Resume' : 'Start'}</span>
              </button>
              <button type="button" className="btn btn-secondary" onClick={handleReset}>
                <ResetIcon size={15} />
                <span>Reset</span>
              </button>
              <button type="button" className="btn btn-secondary" onClick={handleSkip}>
                <SkipIcon size={15} />
                <span>Skip</span>
              </button>
            </div>

            <div className="pomodoro-task-field">
              <label className="field-label" htmlFor="pomodoro-task-input">Current task</label>
              <input
                id="pomodoro-task-input"
                className="input"
                value={task}
                onChange={(e) => setTask(e.target.value)}
                placeholder="What are you working on?"
              />
            </div>
          </section>

          <aside className="pomodoro-side">
            <section className="sheet">
              <div className="sheet-header">
                <h2 className="sheet-title">Current Session</h2>
                <span className={`badge ${running ? 'badge-accent' : 'badge-neutral'}`}>
                  {running ? 'Running' : activeSession ? 'Paused' : 'Ready'}
                </span>
              </div>
              <div className="session-status-bar">
                <div className="mini-stat">
                  <span>Progress</span>
                  <strong className="tabular">{completionPct}%</strong>
                </div>
                <div className="mini-stat">
                  <span>Remaining</span>
                  <strong className="tabular">{formatTime(seconds)}</strong>
                </div>
                <div className="mini-stat">
                  <span>Recent total</span>
                  <strong className="tabular">{totalLoggedMinutes}m</strong>
                </div>
              </div>
            </section>

            <section className="sheet">
              <div className="sheet-header">
                <h2 className="sheet-title">Recent Sessions</h2>
                <span className="muted-text tabular">{recentSessions.length}</span>
              </div>
              {recentSessions.length ? (
                <div className="log-list">
                  {recentSessions.map((entry) => (
                    <div key={entry.id} className="log-row">
                      <div className="log-row-main">
                        <strong>{entry.task || entry.mode}</strong>
                        <span>{entry.mode} · {formatDateTime(entry.finishedAt)}</span>
                      </div>
                      <span className="badge badge-neutral tabular">{Math.round((entry.durationSeconds || 0) / 60)}m</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="empty-state">Complete a timer to log your first session.</div>
              )}
            </section>

            <section className="sheet">
              <div className="sheet-header">
                <h2 className="sheet-title">Activity</h2>
              </div>
              {eventLog.length ? (
                <div className="log-list">
                  {eventLog.slice(0, 8).map((entry) => (
                    <div key={entry.id} className="log-row">
                      <strong>{entry.message}</strong>
                      <span className="tabular">{formatDateTime(entry.at)}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="empty-state">Timer activity will appear here.</div>
              )}
            </section>
          </aside>
        </div>
      )}
    </div>
  );
};

export default Pomodoro;
