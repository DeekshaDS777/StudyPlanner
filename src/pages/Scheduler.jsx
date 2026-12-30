import { useEffect, useMemo, useState } from 'react';
import API from '../api';
import { EditIcon, TrashIcon } from '../components/Icons';

const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const shortDays = {
  Monday: 'Mon',
  Tuesday: 'Tue',
  Wednesday: 'Wed',
  Thursday: 'Thu',
  Friday: 'Fri',
  Saturday: 'Sat',
  Sunday: 'Sun'
};
const dayOrder = { Monday: 1, Tuesday: 2, Wednesday: 3, Thursday: 4, Friday: 5, Saturday: 6, Sunday: 7 };
const hours = Array.from({ length: 13 }, (_, i) => 8 + i);
const dayToOffset = { Monday: 0, Tuesday: 1, Wednesday: 2, Thursday: 3, Friday: 4, Saturday: 5, Sunday: 6 };
const colorPresets = ['#1f5b57', '#b8403a', '#a86b1a', '#355c7d', '#6c567b', '#2f6f4e'];

const getWeekStart = (date = new Date()) => {
  const copy = new Date(date);
  const day = copy.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + diff);
  copy.setHours(0, 0, 0, 0);
  return copy;
};

const formatDate = (date) => date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

const isSameDate = (a, b) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

const getDayDate = (weekStart, day) => {
  const date = new Date(weekStart);
  date.setDate(date.getDate() + (dayToOffset[day] ?? 0));
  return date;
};

const nextHour = (time) => {
  const [h] = String(time || '08:00').split(':').map(Number);
  const hour = Number.isNaN(h) ? 8 : Math.min(h + 1, 21);
  return `${hour.toString().padStart(2, '0')}:00`;
};

const toMinutes = (time) => {
  const [h = 0, m = 0] = String(time || '').split(':').map(Number);
  return h * 60 + m;
};

const overlaps = (left, right) => toMinutes(left.start) < toMinutes(right.end) && toMinutes(left.end) > toMinutes(right.start);

const startsInHour = (event, hour) => {
  const startMins = toMinutes(event.start);
  return startMins >= hour * 60 && startMins < (hour + 1) * 60;
};

const padHour = (hour) => `${hour.toString().padStart(2, '0')}:00`;

const Scheduler = () => {
  const [events, setEvents] = useState([]);
  const [selected, setSelected] = useState({
    title: '',
    day: 'Monday',
    start: '09:00',
    end: '10:00',
    color: colorPresets[0],
    notes: ''
  });
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const weekStart = useMemo(() => getWeekStart(), []);
  const today = useMemo(() => new Date(), []);

  useEffect(() => {
    const fetchEvents = async () => {
      try {
        const response = await API.get('/events');
        setEvents(response.data || []);
      } catch {
        setError('Could not load events');
      } finally {
        setLoading(false);
      }
    };
    fetchEvents();
  }, []);

  const resetForm = (day = 'Monday', start = '09:00') => {
    setSelected({ title: '', day, start, end: nextHour(start), color: colorPresets[0], notes: '' });
    setEditingId(null);
  };

  const hasConflict = (candidate, excludeId = null) =>
    events.some((event) => {
      if (excludeId && event._id === excludeId) return false;
      if (event.day !== candidate.day) return false;
      return overlaps(candidate, event);
    });

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    if (!selected.title.trim()) {
      setError('Add a title for this block.');
      return;
    }
    if (toMinutes(selected.end) <= toMinutes(selected.start)) {
      setError('End time must be later than start time.');
      return;
    }
    if (hasConflict(selected, editingId)) {
      setError('This time overlaps another block on the same day.');
      return;
    }

    const payload = {
      ...selected,
      title: selected.title.trim(),
      notes: selected.notes.trim()
    };

    try {
      if (editingId) {
        const response = await API.put(`/events/${editingId}`, payload);
        setEvents((prev) => prev.map((item) => (item._id === editingId ? response.data : item)));
      } else {
        const response = await API.post('/events', payload);
        setEvents((prev) => [...prev, response.data]);
      }
      resetForm(selected.day, selected.start);
    } catch {
      setError(editingId ? 'Failed to update event' : 'Failed to save event');
    }
  };

  const removeEvent = async (id) => {
    try {
      setError('');
      await API.delete(`/events/${id}`);
      setEvents((prev) => prev.filter((item) => item._id !== id));
      if (editingId === id) {
        resetForm(selected.day, selected.start);
      }
    } catch {
      setError('Failed to delete event');
    }
  };

  const onSelectEvent = (event) => {
    setSelected({
      title: event.title || '',
      day: event.day || 'Monday',
      start: event.start || '09:00',
      end: event.end || '10:00',
      color: event.color || colorPresets[0],
      notes: event.notes || ''
    });
    setEditingId(event._id);
    setError('');
  };

  const selectSlot = (day, start, cellEvents) => {
    if (cellEvents.length > 0) {
      onSelectEvent(cellEvents[0]);
      return;
    }
    setSelected((prev) => ({ ...prev, day, start, end: nextHour(start) }));
    setEditingId(null);
    setError('');
  };

  const eventMap = useMemo(() => {
    const grouped = days.reduce((acc, day) => ({ ...acc, [day]: [] }), {});
    events.forEach((event) => {
      if (grouped[event.day]) grouped[event.day].push(event);
    });
    return grouped;
  }, [events]);

  const slotMap = useMemo(() => {
    return hours.reduce((acc, hour) => {
      acc[hour] = days.reduce((dayAcc, day) => {
        const start = padHour(hour);
        const end = padHour(hour + 1);
        dayAcc[day] = (eventMap[day] || []).filter((event) => overlaps({ start, end }, event));
        return dayAcc;
      }, {});
      return acc;
    }, {});
  }, [eventMap]);

  const dayHeaders = useMemo(
    () => days.map((day) => {
      const date = getDayDate(weekStart, day);
      return { day, date, isToday: isSameDate(date, today) };
    }),
    [weekStart, today]
  );

  const weekLabel = useMemo(() => {
    const end = new Date(weekStart);
    end.setDate(end.getDate() + 6);
    return `${formatDate(weekStart)} – ${formatDate(end)}`;
  }, [weekStart]);

  const sortedEvents = useMemo(
    () => [...events].sort((a, b) => {
      const diff = (dayOrder[a.day] || 99) - (dayOrder[b.day] || 99);
      return diff !== 0 ? diff : String(a.start || '').localeCompare(String(b.start || ''));
    }),
    [events]
  );

  return (
    <div className="page-wrap">
      <header className="page-header">
        <div>
          <h1 className="page-title">Scheduler</h1>
          <p className="page-subtitle tabular">{weekLabel}</p>
        </div>
        <span className="badge badge-neutral tabular">{events.length} scheduled</span>
      </header>

      {error ? <div className="error-banner">{error}</div> : null}

      {loading ? (
        <div className="loading-state">Loading schedule...</div>
      ) : (
        <>
          <section className="sheet scheduler-grid-shell">
            <div className="week-table">
              <div className="wt-corner" />
              {dayHeaders.map(({ day, date, isToday }) => (
                <div key={day} className={`wt-day-head${isToday ? ' today' : ''}`}>
                  <span>{shortDays[day]}</span>
                  <span className="wt-day-date tabular">{date.getDate()}</span>
                </div>
              ))}

              {hours.map((hour) => (
                <div key={`row-${hour}`} className="wt-row">
                  <div className="wt-time tabular">{padHour(hour)}</div>
                  {days.map((day) => {
                    const start = padHour(hour);
                    const cellEvents = slotMap[hour][day] || [];
                    const startingEvents = cellEvents.filter((event) => startsInHour(event, hour));
                    const isSelected = selected.day === day && selected.start === start;

                    return (
                      <button
                        key={`${day}-${start}`}
                        type="button"
                        className={`wt-slot${isSelected ? ' selected' : ''}`}
                        onClick={() => selectSlot(day, start, cellEvents)}
                        title={cellEvents[0] ? `Edit ${cellEvents[0].title}` : `Schedule ${day} at ${start}`}
                      >
                        {startingEvents.length ? (
                          startingEvents.map((event) => (
                            <span
                              key={event._id}
                              className="wt-event-chip"
                              style={{ backgroundColor: event.color || colorPresets[0] }}
                            >
                              {event.title}
                            </span>
                          ))
                        ) : cellEvents.length ? (
                          <span
                            className="wt-event-cont"
                            style={{ backgroundColor: cellEvents[0].color || colorPresets[0] }}
                            aria-label={`Continues: ${cellEvents[0].title}`}
                          />
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </section>

          <div className="scheduler-bottom">
            <form className="sheet form-grid" onSubmit={handleSave}>
              <div className="sheet-header" style={{ marginBottom: 2 }}>
                <h2 className="sheet-title">{editingId ? 'Edit Block' : 'Add Block'}</h2>
                {editingId ? (
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => resetForm(selected.day, selected.start)}>
                    Cancel edit
                  </button>
                ) : null}
              </div>

              <div>
                <label className="field-label" htmlFor="event-title">Title</label>
                <input
                  id="event-title"
                  className="input"
                  placeholder="e.g. Organic Chemistry Lab"
                  value={selected.title}
                  onChange={(e) => setSelected((s) => ({ ...s, title: e.target.value }))}
                />
              </div>

              <div className="form-row-3">
                <div>
                  <label className="field-label" htmlFor="event-day">Day</label>
                  <select
                    id="event-day"
                    className="select"
                    value={selected.day}
                    onChange={(e) => setSelected((s) => ({ ...s, day: e.target.value }))}
                  >
                    {days.map((day) => <option key={day} value={day}>{day}</option>)}
                  </select>
                </div>
                <div>
                  <label className="field-label" htmlFor="event-start">Start</label>
                  <input
                    id="event-start"
                    type="time"
                    className="input tabular"
                    value={selected.start}
                    onChange={(e) => setSelected((s) => ({ ...s, start: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="field-label" htmlFor="event-end">End</label>
                  <input
                    id="event-end"
                    type="time"
                    className="input tabular"
                    value={selected.end}
                    onChange={(e) => setSelected((s) => ({ ...s, end: e.target.value }))}
                  />
                </div>
              </div>

              <div>
                <label className="field-label" htmlFor="event-notes">Notes</label>
                <input
                  id="event-notes"
                  className="input"
                  placeholder="Room, chapter, or prep notes"
                  value={selected.notes}
                  onChange={(e) => setSelected((s) => ({ ...s, notes: e.target.value }))}
                />
              </div>

              <div>
                <span className="field-label">Color</span>
                <div className="swatch-row">
                  {colorPresets.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      className={`swatch${selected.color.toLowerCase() === hex ? ' active' : ''}`}
                      style={{ backgroundColor: hex }}
                      onClick={() => setSelected((s) => ({ ...s, color: hex }))}
                      aria-label={`Select color ${hex}`}
                    />
                  ))}
                  <input
                    type="color"
                    className="color-input"
                    value={selected.color}
                    onChange={(e) => setSelected((s) => ({ ...s, color: e.target.value }))}
                    aria-label="Custom color"
                  />
                </div>
              </div>

              <div className="form-actions">
                <button className="btn btn-primary" type="submit">
                  {editingId ? 'Save changes' : 'Add to week'}
                </button>
                {editingId ? (
                  <button type="button" className="btn btn-danger-ghost" onClick={() => removeEvent(editingId)}>
                    <TrashIcon size={15} />
                    <span>Delete</span>
                  </button>
                ) : null}
              </div>
            </form>

            <section className="sheet">
              <div className="sheet-header">
                <h2 className="sheet-title">Weekly Blocks</h2>
              </div>
              {sortedEvents.length ? (
                <div className="row-list">
                  {sortedEvents.map((event) => (
                    <div key={event._id} className="row-item">
                      <span className="event-color-bar" style={{ backgroundColor: event.color || colorPresets[0] }} />
                      <div className="row-main">
                        <span className="row-title">{event.title}</span>
                        <span className="row-meta tabular">
                          {shortDays[event.day] || event.day} {event.start}–{event.end}
                          {event.notes ? ` · ${event.notes}` : ''}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon"
                        onClick={() => onSelectEvent(event)}
                        aria-label={`Edit ${event.title}`}
                      >
                        <EditIcon size={15} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger-ghost btn-icon"
                        onClick={() => removeEvent(event._id)}
                        aria-label={`Delete ${event.title}`}
                      >
                        <TrashIcon size={15} />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="empty-state">Click any slot on the calendar to add your first block.</div>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
};

export default Scheduler;
