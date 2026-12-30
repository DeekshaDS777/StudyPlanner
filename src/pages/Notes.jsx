import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import API from '../api';
import { PlusIcon, SearchIcon, TrashIcon } from '../components/Icons';

const presetTags = ['#math', '#science', '#english', '#history'];

const Notes = () => {
  const [searchParams] = useSearchParams();
  const [notes, setNotes] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [search, setSearch] = useState('');
  const [customTag, setCustomTag] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchNotes = async () => {
      try {
        const response = await API.get('/notes');
        const list = response.data || [];
        setNotes(list);
        const requestedId = searchParams.get('id');
        if (requestedId && list.some((item) => item._id === requestedId)) {
          setActiveId(requestedId);
        } else if (list.length) {
          setActiveId(list[0]._id);
        }
      } catch {
        setError('Could not load notes');
      } finally {
        setLoading(false);
      }
    };
    fetchNotes();
  }, [searchParams]);

  const activeNote = notes.find((note) => note._id === activeId) || notes[0] || null;

  const saveNote = async (update) => {
    if (!activeNote) return;
    try {
      setError('');
      const response = await API.put(`/notes/${activeNote._id}`, update);
      setNotes((prev) => prev.map((note) => (note._id === activeNote._id ? response.data : note)));
    } catch {
      setError('Unable to save note');
    }
  };

  const toggleTag = (tag) => {
    if (!activeNote) return;
    const current = activeNote.tags || [];
    const next = current.includes(tag) ? current.filter((item) => item !== tag) : [...current, tag];
    saveNote({ tags: next });
  };

  const addCustomTag = (e) => {
    e.preventDefault();
    if (!activeNote) return;
    const cleaned = customTag.trim().toLowerCase().replace(/\s+/g, '-');
    if (!cleaned) return;
    const formatted = cleaned.startsWith('#') ? cleaned : `#${cleaned}`;
    const current = activeNote.tags || [];
    if (!current.includes(formatted)) {
      saveNote({ tags: [...current, formatted] });
    }
    setCustomTag('');
  };

  const createNote = async () => {
    try {
      setError('');
      const response = await API.post('/notes', { title: 'Untitled note', body: '', tags: [] });
      setNotes((prev) => [response.data, ...prev]);
      setActiveId(response.data._id);
    } catch {
      setError('Could not create note');
    }
  };

  const deleteNote = async () => {
    if (!activeNote) return;
    try {
      setError('');
      const deletingId = activeNote._id;
      await API.delete(`/notes/${deletingId}`);
      setNotes((prev) => {
        const remaining = prev.filter((note) => note._id !== deletingId);
        setActiveId(remaining[0]?._id || null);
        return remaining;
      });
    } catch {
      setError('Could not delete note');
    }
  };

  const filteredNotes = useMemo(() => {
    const query = search.toLowerCase().trim();
    if (!query) return notes;
    return notes.filter((note) =>
      String(note.title || '').toLowerCase().includes(query) ||
      String(note.body || '').toLowerCase().includes(query) ||
      (note.tags || []).join(' ').toLowerCase().includes(query)
    );
  }, [notes, search]);

  const allTagsForActive = useMemo(() => {
    const current = activeNote?.tags || [];
    return Array.from(new Set([...presetTags, ...current]));
  }, [activeNote]);

  const wordCount = useMemo(() => {
    const text = String(activeNote?.body || '').trim();
    return text ? text.split(/\s+/).length : 0;
  }, [activeNote]);

  return (
    <div className="page-wrap">
      <header className="page-header">
        <div>
          <h1 className="page-title">Notes</h1>
          <p className="page-subtitle">Quick study sheets saved directly in your browser.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={createNote}>
          <PlusIcon size={15} />
          <span>New note</span>
        </button>
      </header>

      {error ? <div className="error-banner">{error}</div> : null}

      <section className="sheet notes-sheet">
        <aside className="notes-rail">
          <div className="notes-rail-head">
            <div className="search-wrap">
              <SearchIcon size={14} className="search-icon" />
              <input
                className="input search-input"
                placeholder="Search notes or tags"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search notes"
              />
            </div>
          </div>

          <div className="notes-list">
            {loading ? (
              <div className="loading-state" style={{ padding: '14px 10px' }}>Loading notes...</div>
            ) : filteredNotes.length ? (
              filteredNotes.map((note) => (
                <button
                  key={note._id}
                  type="button"
                  className={`note-list-item${note._id === activeNote?._id ? ' active' : ''}`}
                  onClick={() => setActiveId(note._id)}
                >
                  <span className="note-list-title">{note.title || 'Untitled note'}</span>
                  <span className="note-list-snippet">
                    {(note.body || '').replace(/\s+/g, ' ').trim() || 'No content yet'}
                  </span>
                  {(note.tags || []).length ? (
                    <span className="note-list-tags">
                      {note.tags.slice(0, 3).map((tag) => (
                        <span key={tag} className="note-list-tag">{tag}</span>
                      ))}
                    </span>
                  ) : null}
                </button>
              ))
            ) : (
              <div className="empty-state" style={{ padding: '18px 10px' }}>No matching notes.</div>
            )}
          </div>
        </aside>

        <div className="notes-canvas">
          {activeNote ? (
            <>
              <div className="note-title-row">
                <input
                  className="note-title-input"
                  value={activeNote.title}
                  onChange={(e) => saveNote({ title: e.target.value })}
                  placeholder="Note title"
                  aria-label="Note title"
                />
                <button
                  type="button"
                  className="btn btn-danger-ghost btn-icon"
                  onClick={deleteNote}
                  aria-label="Delete note"
                  title="Delete note"
                >
                  <TrashIcon size={16} />
                </button>
              </div>

              <div className="note-tags-bar">
                {allTagsForActive.map((tag) => {
                  const isActive = (activeNote.tags || []).includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      className={`tag-chip${isActive ? ' active' : ''}`}
                      onClick={() => toggleTag(tag)}
                    >
                      {tag}
                    </button>
                  );
                })}
                <form className="tag-add-form" onSubmit={addCustomTag}>
                  <input
                    className="tag-add-input"
                    value={customTag}
                    onChange={(e) => setCustomTag(e.target.value)}
                    placeholder="+ Add tag"
                    aria-label="Add custom tag"
                  />
                </form>
              </div>

              <textarea
                className="note-body-input"
                value={activeNote.body}
                onChange={(e) => saveNote({ body: e.target.value })}
                placeholder="Start writing your study note..."
                aria-label="Note body"
              />

              <div className="note-footer tabular">
                <span>{wordCount} {wordCount === 1 ? 'word' : 'words'}</span>
                <span>Updated {new Date(activeNote.updatedAt || activeNote.createdAt).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
              </div>
            </>
          ) : (
            <div className="empty-state" style={{ margin: 'auto' }}>
              <p>Select a note or create a new one.</p>
              <button type="button" className="btn btn-primary btn-sm" onClick={createNote}>
                <PlusIcon size={14} />
                <span>New note</span>
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

export default Notes;
