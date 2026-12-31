import { useEffect, useLayoutEffect, useRef, useState } from 'react';

const MAX_CHARS = 3000;
const key = (room: string) => `beerreal:notes:${room}`;

export function loadNotes(room: string): string {
  try {
    const raw = localStorage.getItem(key(room));
    if (!raw) return '';
    const parsed = JSON.parse(raw) as unknown;
    // Früher: Liste von Absätzen
    if (Array.isArray(parsed)) return parsed.filter((x) => typeof x === 'string' && x.trim()).join('\n\n');
    return typeof parsed === 'string' ? parsed : '';
  } catch {
    return '';
  }
}

function saveNotes(room: string, text: string) {
  try {
    if (!text.trim()) localStorage.removeItem(key(room));
    else localStorage.setItem(key(room), JSON.stringify(text));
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

/**
 * Notizen: ein Feld nur für dich, auf diesem Handy gespeichert (z. B. für
 * Missionen, Punkte, Ideen). Wird beim Verlassen des Raums gelöscht.
 */
export function NotesSheet({ room, onClose }: { room: string; onClose: () => void }) {
  const [text, setText] = useState(() => loadNotes(room));
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => saveNotes(room, text), [room, text]);

  // Feld wächst mit dem Text
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [text]);

  return (
    <div className="camera notes">
      <div className="camera-top">
        <button className="icon-btn" aria-label="Schließen" onClick={onClose}>
          ✕
        </button>
        <span className="camera-title">Notizen</span>
        <span className="camera-drafts">
          {text && (
            <button className="note-clear" onClick={() => confirm('Notizen leeren?') && setText('')}>
              Leeren
            </button>
          )}
        </span>
      </div>
      <div className="notes-body">
        <p className="muted small">Nur du siehst deine Notizen. Sie bleiben auf diesem Handy und werden gelöscht, wenn du den Raum verlässt.</p>
        <textarea
          ref={ref}
          className="note-field"
          value={text}
          maxLength={MAX_CHARS}
          placeholder="Notiz …"
          autoFocus={!text}
          onChange={(e) => setText(e.target.value)}
        />
        <button className="btn primary big" onClick={onClose}>
          Fertig
        </button>
      </div>
    </div>
  );
}
