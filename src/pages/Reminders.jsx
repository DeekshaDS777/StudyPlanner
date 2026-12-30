import { useEffect, useMemo, useState } from 'react';
import API from '../api';
import { CheckIcon, PlusIcon, TrashIcon } from '../components/Icons';

const priorityClass = (prio) => ({ high: 'badge-high', medium: 'badge-medium', low: 'badge-low' }[prio] || 'badge-medium');

const formatReminderDate = (value) => {
  if (!value) return 'No date';
  const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const parsed = match
    ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
    : new Date(value);
  return Number.isNaN(parsed.getTime())
    ? String(value)
    : parsed.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
};

const todayInputValue = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const Reminders = () => {
  const [reminders, setReminders] = useState([]);
  const [form, setForm] = useState({
    title: '',
    date: todayInputValue(),
    time: '18:00',
    priority: 'medium',
    category: 'Study'
  });
  const [filter, setFilter] = useState('open');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const getReminders = async () => {
      try {
        const response = await API.get('/reminders');
        setReminders(response.data || []);
      } catch {
        setError('Unable to load reminders');
      } finally {
        setLoading(false);
      }
    };
    getReminders();
  }, []);

  const addReminder = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.title.trim() || !form.date || !form.time) {
      setError('Enter a title, date, and time to add a reminder.');
      return;
    }
    try {
      const response = await API.post('/reminders', form);
      setReminders((prev) => [response.data, ...prev]);
      setForm((prev) => ({ ...prev, title: '' }));
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to add reminder');
    }
  };

  const toggleDone = async (item) => {
    try {
      setError('');
      const response = await API.put(`/reminders/${item._id}`, { done: !item.done });
      setReminders((prev) => prev.map((rem) => (rem._id === item._id ? response.data : rem)));
    } catch {
      setError('Unable to update reminder');
    }
  };

  const deleteReminder = async (id) => {
    try {
      setError('');
      await API.delete(`/reminders/${id}`);
      setReminders((prev) => prev.filter((rem) => rem._id !== id));
    } catch {
      setError('Unable to delete reminder');
    }
  };

  const counts = useMemo(() => ({
    all: reminders.length,
    open: reminders.filter((item) => !item.done).length,
    done: reminders.filter((item) => item.done).length,
    high: reminders.filter((item) => !item.done && item.priority === 'high').length
  }), [reminders]);

  const filtered = useMemo(() => {
    if (filter === 'open') return reminders.filter((item) => !item.done);
    if (filter === 'done') return reminders.filter((item) => item.done);
    if (filter === 'high') return reminders.filter((item) => !item.done && item.priority === 'high');
    return reminders;
  }, [reminders, filter]);

  const tabs = [
    { key: 'open', label: 'Open', count: counts.open },
    { key: 'high', label: 'High', count: counts.high },
    { key: 'done', label: 'Done', count: counts.done },
    { key: 'all', label: 'All', count: counts.all }
  ];

  return (
    <div className="page-wrap">
      <header className="page-header">
        <div>
          <h1 className="page-title">Reminders</h1>
          <p className="page-subtitle">Keep deadlines and errands visible without losing focus.</p>
        </div>
      </header>

      <form className="sheet reminder-composer" onSubmit={addReminder}>
        <div className="reminder-composer-top">
          <input
            className="input"
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            placeholder="Add a reminder..."
            aria-label="Reminder title"
          />
          <button className="btn btn-primary" type="submit">
            <PlusIcon size={15} />
            <span>Add reminder</span>
          </button>
        </div>
        <div className="reminder-composer-meta">
          <input
            className="input tabular"
            type="date"
            value={form.date}
            onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
            aria-label="Due date"
          />
          <input
            className="input tabular"
            type="time"
            value={form.time}
            onChange={(e) => setForm((f) => ({ ...f, time: e.target.value }))}
            aria-label="Due time"
          />
          <select
            className="select"
            value={form.priority}
            onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value }))}
            aria-label="Priority"
          >
            <option value="high">High priority</option>
            <option value="medium">Medium priority</option>
            <option value="low">Low priority</option>
          </select>
          <input
            className="input"
            value={form.category}
            onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
            placeholder="Category"
            aria-label="Category"
          />
        </div>
      </form>

      {error ? <div className="error-banner">{error}</div> : null}

      <section className="sheet">
        <div className="reminder-toolbar">
          <div className="segmented" role="tablist" aria-label="Filter reminders">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={filter === tab.key}
                className={`seg-btn${filter === tab.key ? ' active' : ''}`}
                onClick={() => setFilter(tab.key)}
              >
                {tab.label} <span className="tabular muted-text">{tab.count}</span>
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="loading-state">Loading reminders...</div>
        ) : filtered.length ? (
          <div className="row-list">
            {filtered.map((item) => (
              <div key={item._id} className={`reminder-row${item.done ? ' done' : ''}`}>
                <button
                  type="button"
                  className={`check-btn${item.done ? ' checked' : ''}`}
                  onClick={() => toggleDone(item)}
                  aria-label={item.done ? `Reopen ${item.title}` : `Complete ${item.title}`}
                >
                  {item.done ? <CheckIcon size={12} /> : null}
                </button>
                <div className="reminder-body">
                  <span className="reminder-title">{item.title}</span>
                  <div className="reminder-sub">
                    <span className="tabular">{formatReminderDate(item.date)} at {item.time}</span>
                    <span className="badge badge-neutral">{item.category}</span>
                  </div>
                </div>
                <span className={`badge ${priorityClass(item.priority)}`}>{item.priority}</span>
                <button
                  type="button"
                  className="btn btn-danger-ghost btn-icon"
                  onClick={() => deleteReminder(item._id)}
                  aria-label={`Delete ${item.title}`}
                >
                  <TrashIcon size={15} />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="empty-state">
            {filter === 'done'
              ? 'No completed reminders yet.'
              : filter === 'high'
                ? 'No open high-priority reminders.'
                : 'No reminders here. Add one above.'}
          </div>
        )}
      </section>
    </div>
  );
};

export default Reminders;
