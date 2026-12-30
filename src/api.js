const WORKSPACE_KEY = 'studentPlannerWorkspace';
const LEGACY_DEMO_KEY = 'studentPlannerData:demo-user';
const SEED_FLAG = 'studentPlannerWorkspaceSeeded';

const RECENT_LIMIT = 8;
const EVENT_LIMIT = 20;
const DEFAULT_MODE = { key: 'work', label: 'Focus', minutes: 25 };

const createId = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
};

const createApiError = (message, status = 400) => {
  const err = new Error(message);
  err.response = { status, data: { error: message } };
  return err;
};

const clone = (value) => JSON.parse(JSON.stringify(value));

const formatLocalDate = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const readJson = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

const writeJson = (key, value) => {
  localStorage.setItem(key, JSON.stringify(value));
};

const createDefaultPomodoroState = () => ({
  mode: { ...DEFAULT_MODE },
  secondsRemaining: DEFAULT_MODE.minutes * 60,
  running: false,
  deadlineAt: null,
  activeSession: null,
  recentSessions: [],
  eventLog: [],
  updatedAt: new Date().toISOString()
});

const createStarterWorkspace = () => {
  const now = new Date();
  const tomorrow = new Date(now.getTime() + 86400000);
  const nowIso = now.toISOString();

  return {
    reminders: [
      {
        _id: createId(),
        title: 'Finish biology notes',
        date: formatLocalDate(now),
        time: '18:00',
        priority: 'high',
        category: 'Study',
        done: false,
        createdAt: nowIso
      },
      {
        _id: createId(),
        title: 'Buy stationery',
        date: formatLocalDate(tomorrow),
        time: '10:00',
        priority: 'low',
        category: 'Personal',
        done: false,
        createdAt: nowIso
      }
    ],
    notes: [
      {
        _id: createId(),
        title: 'Math Review',
        body: 'Integration rules:\n- product rule\n- chain rule\n- substitution for composite functions',
        tags: ['#math', '#review'],
        createdAt: nowIso,
        updatedAt: nowIso
      },
      {
        _id: createId(),
        title: 'History Themes',
        body: 'Industrial Revolution, World War II, and post-war independence movements.',
        tags: ['#history'],
        createdAt: nowIso,
        updatedAt: nowIso
      }
    ],
    events: [
      {
        _id: createId(),
        title: 'Chemistry Lab',
        day: 'Monday',
        start: '09:00',
        end: '10:30',
        color: '#b8403a',
        notes: 'Prepare reagents',
        createdAt: nowIso
      },
      {
        _id: createId(),
        title: 'Study Session',
        day: 'Wednesday',
        start: '14:00',
        end: '15:00',
        color: '#a86b1a',
        notes: 'Pomodoro cycles',
        createdAt: nowIso
      }
    ],
    pomodoro: createDefaultPomodoroState()
  };
};

const normalizeWorkspace = (stored) => ({
  reminders: Array.isArray(stored?.reminders) ? stored.reminders : [],
  notes: Array.isArray(stored?.notes) ? stored.notes : [],
  events: Array.isArray(stored?.events) ? stored.events : [],
  pomodoro: stored?.pomodoro
    ? { ...createDefaultPomodoroState(), ...stored.pomodoro }
    : createDefaultPomodoroState()
});

const getWorkspace = () => {
  const existing = readJson(WORKSPACE_KEY, null);
  if (existing && typeof existing === 'object') {
    return normalizeWorkspace(existing);
  }

  const legacy = readJson(LEGACY_DEMO_KEY, null);
  if (legacy && typeof legacy === 'object') {
    const migrated = normalizeWorkspace(legacy);
    writeJson(WORKSPACE_KEY, migrated);
    localStorage.setItem(SEED_FLAG, 'true');
    return migrated;
  }

  if (!localStorage.getItem(SEED_FLAG)) {
    const starter = createStarterWorkspace();
    writeJson(WORKSPACE_KEY, starter);
    localStorage.setItem(SEED_FLAG, 'true');
    return starter;
  }

  const empty = normalizeWorkspace(null);
  writeJson(WORKSPACE_KEY, empty);
  return empty;
};

const saveWorkspace = (data) => {
  writeJson(WORKSPACE_KEY, data);
};

const dispatchDataChange = (scope) => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('student-planner:updated', { detail: { scope } }));
  }
};

const normalizeTags = (tags) => {
  if (Array.isArray(tags)) {
    return Array.from(new Set(tags.map((tag) => String(tag).trim()).filter(Boolean)));
  }
  if (typeof tags === 'string') {
    return Array.from(new Set(tags.split(/\s+/).map((tag) => tag.trim()).filter(Boolean)));
  }
  return [];
};

const toMode = (input) => {
  const key = String(input?.key || DEFAULT_MODE.key);
  const label = String(input?.label || DEFAULT_MODE.label);
  const minutes = Number(input?.minutes || DEFAULT_MODE.minutes);
  return {
    key,
    label,
    minutes: Number.isFinite(minutes) && minutes > 0 ? minutes : DEFAULT_MODE.minutes
  };
};

const pushLog = (state, type, message) => {
  state.eventLog = [
    { id: createId(), type, message, at: new Date().toISOString() },
    ...(state.eventLog || [])
  ].slice(0, EVENT_LIMIT);
};

const completeIfExpired = (state) => {
  if (!state.running || !state.deadlineAt) return false;
  if (new Date(state.deadlineAt).getTime() > Date.now()) return false;

  const finishedAt = new Date().toISOString();
  const active = state.activeSession;
  const modeLabel = active?.mode || state.mode?.label || DEFAULT_MODE.label;

  if (active) {
    state.recentSessions = [
      {
        id: createId(),
        mode: modeLabel,
        task: active.task || '',
        startedAt: active.startedAt || finishedAt,
        finishedAt,
        durationSeconds: active.plannedSeconds || (state.mode?.minutes || DEFAULT_MODE.minutes) * 60
      },
      ...(state.recentSessions || [])
    ].slice(0, RECENT_LIMIT);
  }

  state.running = false;
  state.deadlineAt = null;
  state.secondsRemaining = 0;
  state.activeSession = null;
  pushLog(state, 'completed', `${modeLabel} session completed`);
  return true;
};

const getPomodoroResponse = (state) => {
  const remainingSeconds = state.running && state.deadlineAt
    ? Math.max(0, Math.ceil((new Date(state.deadlineAt).getTime() - Date.now()) / 1000))
    : state.secondsRemaining;

  return clone({
    mode: state.mode || { ...DEFAULT_MODE },
    running: Boolean(state.running),
    secondsRemaining: state.secondsRemaining,
    remainingSeconds,
    deadlineAt: state.deadlineAt || null,
    activeSession: state.activeSession || null,
    recentSessions: state.recentSessions || [],
    eventLog: state.eventLog || []
  });
};

const sortReminders = (reminders) =>
  [...reminders].sort((a, b) => {
    const dateDiff = String(a.date || '').localeCompare(String(b.date || ''));
    if (dateDiff !== 0) return dateDiff;
    return String(a.time || '').localeCompare(String(b.time || ''));
  });

const sortNotes = (notes) =>
  [...notes].sort(
    (a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0)
  );

const sortEvents = (events) =>
  [...events].sort((a, b) => {
    const dayDiff = String(a.day || '').localeCompare(String(b.day || ''));
    if (dayDiff !== 0) return dayDiff;
    return String(a.start || '').localeCompare(String(b.start || ''));
  });

const respond = (data) => ({ data: clone(data) });

const parsePath = (rawPath) => {
  const clean = String(rawPath || '').split('?')[0].replace(/\/+$/, '');
  return clean.startsWith('/') ? clean : `/${clean}`;
};

const API = {
  async get(rawPath) {
    const path = parsePath(rawPath);
    const data = getWorkspace();

    if (path === '/reminders') return respond(sortReminders(data.reminders));
    if (path === '/notes') return respond(sortNotes(data.notes));
    if (path === '/events') return respond(sortEvents(data.events));
    if (path === '/pomodoro') {
      if (completeIfExpired(data.pomodoro)) {
        data.pomodoro.updatedAt = new Date().toISOString();
        saveWorkspace(data);
        dispatchDataChange('pomodoro');
      }
      return { data: getPomodoroResponse(data.pomodoro) };
    }

    throw createApiError(`Unknown endpoint: GET ${path}`, 404);
  },

  async post(rawPath, body = {}) {
    const path = parsePath(rawPath);
    const data = getWorkspace();

    if (path === '/reminders') {
      const title = String(body.title || '').trim();
      const date = String(body.date || '').trim();
      const time = String(body.time || '').trim();
      if (!title || !date || !time) {
        throw createApiError('Title, date, and time are required', 400);
      }

      const reminder = {
        _id: createId(),
        title,
        date,
        time,
        priority: body.priority || 'medium',
        category: String(body.category || 'General').trim() || 'General',
        done: false,
        createdAt: new Date().toISOString()
      };
      data.reminders = [reminder, ...data.reminders];
      saveWorkspace(data);
      dispatchDataChange('reminders');
      return respond(reminder);
    }

    if (path === '/notes') {
      const title = String(body.title || '').trim() || 'Untitled note';
      const nowIso = new Date().toISOString();
      const note = {
        _id: createId(),
        title,
        body: String(body.body || ''),
        tags: normalizeTags(body.tags),
        createdAt: nowIso,
        updatedAt: nowIso
      };
      data.notes = [note, ...data.notes];
      saveWorkspace(data);
      dispatchDataChange('notes');
      return respond(note);
    }

    if (path === '/events') {
      const title = String(body.title || '').trim();
      const day = String(body.day || '').trim();
      const start = String(body.start || '').trim();
      const end = String(body.end || '').trim();
      if (!title || !day || !start || !end) {
        throw createApiError('Title, day, start, and end are required', 400);
      }

      const event = {
        _id: createId(),
        title,
        day,
        start,
        end,
        color: body.color || '#1f5b57',
        notes: String(body.notes || ''),
        createdAt: new Date().toISOString()
      };
      data.events = [...data.events, event];
      saveWorkspace(data);
      dispatchDataChange('events');
      return respond(event);
    }

    if (path.startsWith('/pomodoro/')) {
      const state = data.pomodoro;
      completeIfExpired(state);

      if (path === '/pomodoro/start') {
        const mode = toMode(body.mode || state.mode);
        const seconds = Number(body.seconds) > 0 ? Number(body.seconds) : mode.minutes * 60;
        const task = String(body.task || '').trim();
        state.mode = mode;
        state.secondsRemaining = seconds;
        state.running = true;
        state.deadlineAt = new Date(Date.now() + seconds * 1000).toISOString();
        state.activeSession = {
          mode: mode.label,
          task,
          startedAt: new Date().toISOString(),
          plannedSeconds: seconds
        };
        pushLog(state, 'started', `${mode.label} started`);
      } else if (path === '/pomodoro/pause') {
        if (state.running && state.deadlineAt) {
          state.secondsRemaining = Math.max(0, Math.ceil((new Date(state.deadlineAt).getTime() - Date.now()) / 1000));
          state.running = false;
          state.deadlineAt = null;
          pushLog(state, 'paused', `${state.mode.label} paused`);
        }
      } else if (path === '/pomodoro/resume') {
        if (!state.running && state.secondsRemaining > 0) {
          state.running = true;
          state.deadlineAt = new Date(Date.now() + state.secondsRemaining * 1000).toISOString();
          if (!state.activeSession) {
            state.activeSession = {
              mode: state.mode.label,
              task: '',
              startedAt: new Date().toISOString(),
              plannedSeconds: state.secondsRemaining
            };
          }
          pushLog(state, 'resumed', `${state.mode.label} resumed`);
        }
      } else if (path === '/pomodoro/mode') {
        const mode = toMode(body.mode);
        state.mode = mode;
        state.running = false;
        state.deadlineAt = null;
        state.secondsRemaining = mode.minutes * 60;
        state.activeSession = null;
        pushLog(state, 'mode-change', `Switched to ${mode.label}`);
      } else if (path === '/pomodoro/reset') {
        state.running = false;
        state.deadlineAt = null;
        state.secondsRemaining = (state.mode?.minutes || DEFAULT_MODE.minutes) * 60;
        state.activeSession = null;
        pushLog(state, 'reset', `${state.mode.label} reset`);
      } else if (path === '/pomodoro/skip') {
        const nextMode = toMode(body.nextMode || body.mode || DEFAULT_MODE);
        const previousLabel = state.mode?.label || DEFAULT_MODE.label;
        state.mode = nextMode;
        state.running = false;
        state.deadlineAt = null;
        state.secondsRemaining = nextMode.minutes * 60;
        state.activeSession = null;
        pushLog(state, 'skipped', `Skipped ${previousLabel} to ${nextMode.label}`);
      } else if (path === '/pomodoro/complete') {
        if (state.activeSession) {
          const finishedAt = new Date().toISOString();
          const active = state.activeSession;
          state.recentSessions = [
            {
              id: createId(),
              mode: active.mode || state.mode.label,
              task: active.task || '',
              startedAt: active.startedAt || finishedAt,
              finishedAt,
              durationSeconds: active.plannedSeconds || state.mode.minutes * 60
            },
            ...(state.recentSessions || [])
          ].slice(0, RECENT_LIMIT);

          state.running = false;
          state.deadlineAt = null;
          state.secondsRemaining = 0;
          state.activeSession = null;
          pushLog(state, 'completed', `${state.mode.label} session completed`);
        }
      } else {
        throw createApiError(`Unknown endpoint: POST ${path}`, 404);
      }

      state.updatedAt = new Date().toISOString();
      saveWorkspace(data);
      dispatchDataChange('pomodoro');
      return { data: getPomodoroResponse(state) };
    }

    throw createApiError(`Unknown endpoint: POST ${path}`, 404);
  },

  async put(rawPath, body = {}) {
    const path = parsePath(rawPath);
    const data = getWorkspace();

    const reminderMatch = path.match(/^\/reminders\/([^/]+)$/);
    if (reminderMatch) {
      const id = reminderMatch[1];
      const index = data.reminders.findIndex((item) => item._id === id);
      if (index === -1) throw createApiError('Reminder not found', 404);
      const updated = { ...data.reminders[index], ...body, _id: id };
      data.reminders[index] = updated;
      saveWorkspace(data);
      dispatchDataChange('reminders');
      return respond(updated);
    }

    const noteMatch = path.match(/^\/notes\/([^/]+)$/);
    if (noteMatch) {
      const id = noteMatch[1];
      const index = data.notes.findIndex((item) => item._id === id);
      if (index === -1) throw createApiError('Note not found', 404);
      const patch = { ...body };
      if (Object.prototype.hasOwnProperty.call(patch, 'tags')) {
        patch.tags = normalizeTags(patch.tags);
      }
      const updated = {
        ...data.notes[index],
        ...patch,
        _id: id,
        updatedAt: new Date().toISOString()
      };
      data.notes[index] = updated;
      saveWorkspace(data);
      dispatchDataChange('notes');
      return respond(updated);
    }

    const eventMatch = path.match(/^\/events\/([^/]+)$/);
    if (eventMatch) {
      const id = eventMatch[1];
      const index = data.events.findIndex((item) => item._id === id);
      if (index === -1) throw createApiError('Event not found', 404);
      const updated = { ...data.events[index], ...body, _id: id };
      data.events[index] = updated;
      saveWorkspace(data);
      dispatchDataChange('events');
      return respond(updated);
    }

    throw createApiError(`Unknown endpoint: PUT ${path}`, 404);
  },

  async delete(rawPath) {
    const path = parsePath(rawPath);
    const data = getWorkspace();

    const reminderMatch = path.match(/^\/reminders\/([^/]+)$/);
    if (reminderMatch) {
      const id = reminderMatch[1];
      const next = data.reminders.filter((item) => item._id !== id);
      if (next.length === data.reminders.length) throw createApiError('Reminder not found', 404);
      data.reminders = next;
      saveWorkspace(data);
      dispatchDataChange('reminders');
      return respond({ message: 'Reminder deleted' });
    }

    const noteMatch = path.match(/^\/notes\/([^/]+)$/);
    if (noteMatch) {
      const id = noteMatch[1];
      const next = data.notes.filter((item) => item._id !== id);
      if (next.length === data.notes.length) throw createApiError('Note not found', 404);
      data.notes = next;
      saveWorkspace(data);
      dispatchDataChange('notes');
      return respond({ message: 'Note deleted' });
    }

    const eventMatch = path.match(/^\/events\/([^/]+)$/);
    if (eventMatch) {
      const id = eventMatch[1];
      const next = data.events.filter((item) => item._id !== id);
      if (next.length === data.events.length) throw createApiError('Event not found', 404);
      data.events = next;
      saveWorkspace(data);
      dispatchDataChange('events');
      return respond({ message: 'Event deleted' });
    }

    throw createApiError(`Unknown endpoint: DELETE ${path}`, 404);
  }
};

export default API;
