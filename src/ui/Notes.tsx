import { useEffect, useLayoutEffect, useRef, useState } from 'react';

export const NOTE_PARAGRAPHS = 4;
const MAX_CHARS = 600;
const key = (room: string) => `beerreal:notes:${room}`;

export function loadNotes(room: string): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(key(room)) ?? '[]') as unknown;
    const list = Array.isArray(raw) ? raw.map((x) => (typeof x === 'string' ? x : '')) : [];
    return Array.from({ length: NOTE_PARAGRAPHS }, (_, i) => list[i] ?? '');
  } catch {
    return Array(NOTE_PARAGRAPHS).fill('');
  }
}

function saveNotes(room: string, notes: string[]) {
  try {
    if (notes.every((n) => !n.trim())) localStorage.removeItem(key(room));
    else localStorage.setItem(key(room), JSON.stringify(notes));
  } catch {
    /* voll oder gesperrt – egal */
  }
}

/** Notizen dieses Raums löschen (beim Verlassen). */
export function clearNotes(room: string) {
  try {
    localStorage.removeItem(key(room));
  } catch {
    /* egal */
  }
}

export function hasNotes(room: string) {
  return loadNotes(room).some((n) => n.trim());
}

/** Textfeld, das mit dem Text mitwächst. */
function GrowingText({ value, onChange, placeholder, autoFocus }: { value: string; onChange: (v: string) => void; placeholder: string; autoFocus?: boolean }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);
  return (
    <textarea
      ref={ref}
      className="note-field"
      rows={3}
      value={value}
      maxLength={MAX_CHARS}
      placeholder={placeholder}
      autoFocus={autoFocus}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

/**
 * Notizen: bis zu 4 Absätze, nur auf diesem Handy gespeichert (z. B. für
 * Missionen, Punkte, Ideen). Werden beim Verlassen des Raums gelöscht.
 */
export function NotesSheet({ room, onClose }: { room: string; onClose: () => void }) {
  const [notes, setNotes] = useState(() => loadNotes(room));
  const first = useRef(notes.findIndex((n) => !n.trim()));

  useEffect(() => saveNotes(room, notes), [room, notes]);

  const set = (i: number, v: string) => setNotes((prev) => prev.map((n, j) => (j === i ? v : n)));
  const used = notes.filter((n) => n.trim()).length;

  return (
    <div className="camera notes">
      <div className="camera-top">
        <button className="icon-btn" aria-label="Schließen" onClick={onClose}>
          ✕
        </button>
        <span className="camera-title">Notizen</span>
        <span className="camera-drafts">
          {used}/{NOTE_PARAGRAPHS}
        </span>
      </div>
      <div className="notes-body">
        <p className="muted small">Nur du siehst deine Notizen. Sie bleiben auf diesem Handy und werden gelöscht, wenn du den Raum verlässt.</p>
        {notes.map((n, i) => (
          <div key={i} className="note-block">
            <div className="note-head">
              <span className="muted small">Absatz {i + 1}</span>
              {n && (
                <button className="note-clear" onClick={() => set(i, '')} aria-label={`Absatz ${i + 1} leeren`}>
                  Leeren
                </button>
              )}
            </div>
            <GrowingText value={n} onChange={(v) => set(i, v)} placeholder="Notiz …" autoFocus={i === first.current} />
          </div>
        ))}
        <button className="btn primary big" onClick={onClose}>
          Fertig
        </button>
      </div>
    </div>
  );
}
