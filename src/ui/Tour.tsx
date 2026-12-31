import { useEffect, useLayoutEffect, useState } from 'react';
import type { PlayerView } from '../game/types';
import { Ico } from './Icon';

const DONE_KEY = 'beerreal:tour-done';

export function tourDone() {
  try {
    return localStorage.getItem(DONE_KEY) === '1';
  } catch {
    return true;
  }
}

function markDone() {
  try {
    localStorage.setItem(DONE_KEY, '1');
  } catch {
    /* egal */
  }
}

interface Step {
  /** CSS-Selektor des Bereichs; ohne (oder nicht gefunden): Karte in der Mitte */
  target?: string;
  icon: string;
  title: string;
  text: string;
  when?: (view: PlayerView) => boolean;
}

const STEPS: Step[] = [
  {
    icon: '💡',
    title: 'Kurze Tour',
    text: 'In ein paar Schritten zeigen wir dir, was wo ist. Du kannst jederzeit überspringen – die Anleitung findest du später im Menü ☰.',
  },
  {
    target: '.post .card',
    icon: '🃏',
    title: 'Die Karte',
    text: 'Lest die Karte laut vor und macht, was draufsteht. Bei Abstimmungen und „Mehrheit gewinnt“ tippt jede*r auf dem eigenen Handy.',
  },
  {
    target: '.shutter-wrap',
    icon: '⏩',
    title: 'Nächste Karte',
    text: 'Alle dürfen weitertippen – egal auf welchem Handy. Mit „Zurück“ holt ihr die vorige Karte wieder.',
  },
  {
    target: '#secret-mission, .panel.secret',
    icon: '🤫',
    title: 'Geheime Mission',
    text: 'Ab und zu bekommst du hier eine geheime Mission – nur du siehst sie. Das Feld ist immer da, damit niemand an deinem Handy erkennt, ob du gerade eine hast. Schaffst du sie unbemerkt, verteilst du Schlücke, sonst trinkst du. Wenn du willst, kannst du dir dort einen Timer stellen.',
    when: (v) => v.settings.missionsEnabled,
  },
  {
    target: '.offers-open',
    icon: '📣',
    title: 'Offene Angebote',
    text: 'Angebote sehen alle. Wer eins annimmt und schafft, darf Schlücke verteilen. Wer ablehnt, gibt es weiter – oft mit mehr Schlücken für die nächste Person.',
    when: (v) => v.settings.offersEnabled,
  },
  {
    target: '.me-line',
    icon: '🍺',
    title: 'Dein Schluckzähler',
    text: 'Hier siehst du, wie viele Schlücke du schon getrunken hast. Wer wem wie viel verteilt, zählt die App mit.',
  },
  {
    target: '[aria-label="Foto machen"]',
    icon: '📷',
    title: 'Kamera',
    text: 'Fotos direkt mit der Runde teilen – oder „Für später“ aufheben, z. B. wenn eine Mission erst ein Foto von jeder Person verlangt. Dann alle auf einmal teilen.',
  },
  {
    target: '[aria-label="Whiteboard"]',
    icon: '✏️',
    title: 'Whiteboard',
    text: 'Zum Malen für Angebote und Missionen. Die Zeichnung kannst du wie ein Foto teilen oder für später aufheben.',
  },
  {
    target: '[aria-label="Notizen"]',
    icon: '📝',
    title: 'Notizen',
    text: 'Bis zu 4 Absätze für dich allein – z. B. für Missionen, Punkte oder Ideen. Sie bleiben auf deinem Handy und werden gelöscht, wenn du den Raum verlässt.',
  },
  {
    target: '[aria-label="Menü"]',
    icon: '☰',
    title: 'Menü',
    text: 'Punktestand, Raum verlassen und diese Anleitung. Zwischendurch kommen Mini-Runden, bei denen alle gleichzeitig mitspielen – der Host kann sie hier auch direkt starten.',
  },
  {
    target: '.exit-btn',
    icon: '🚪',
    title: 'Spiel beenden',
    text: 'Der Host beendet hier das Spiel für alle – danach gibt es die Auswertung. Alle anderen können hier den Raum verlassen.',
  },
  {
    target: '.feed-toggle',
    icon: '📜',
    title: 'Was passiert ist',
    text: 'Alles, was im Spiel passiert ist: wer verteilt hat, wer getrunken hat, welche Missionen geschafft wurden.',
  },
  {
    target: '.panel.photos',
    icon: '🖼️',
    title: 'Fotos der Runde',
    text: 'Alle geteilten Fotos und Zeichnungen. Sie werden gelöscht, sobald der Host das beendete Spiel verlässt – zum Behalten Foto öffnen und lange drücken.',
  },
  {
    icon: '🍻',
    title: 'Los geht’s!',
    text: 'Das war’s schon. Die Anleitung findest du jederzeit wieder im Menü ☰. Viel Spaß – und trinkt verantwortungsvoll.',
  },
];

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

function find(selector?: string): HTMLElement | null {
  if (!selector) return null;
  const el = document.querySelector<HTMLElement>(selector);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 ? el : null;
}

export function Tour({ view, onClose }: { view: PlayerView; onClose: () => void }) {
  const steps = STEPS.filter((s) => !s.when || s.when(view));
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const step = steps[Math.min(index, steps.length - 1)];
  const last = index >= steps.length - 1;

  const close = () => {
    markDone();
    onClose();
  };

  // Bereich ins Bild holen und mitverfolgen (Scrollen, Größe, Inhalt ändert sich)
  useLayoutEffect(() => {
    const el = find(step.target);
    if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    let frame = 0;
    const measure = () => {
      const now = find(step.target);
      if (!now) setRect(null);
      else {
        const r = now.getBoundingClientRect();
        setRect((old) =>
          old && old.top === r.top && old.left === r.left && old.width === r.width && old.height === r.height
            ? old
            : { top: r.top, left: r.left, width: r.width, height: r.height },
        );
      }
      frame = requestAnimationFrame(measure);
    };
    measure();
    return () => cancelAnimationFrame(frame);
  }, [step.target]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pad = 6;
  const vh = window.innerHeight;
  // Erklärung unter den Bereich – oder darüber, wenn unten kein Platz ist
  const below = rect ? vh - (rect.top + rect.height) > 240 || rect.top < 240 : false;
  const bubbleStyle = !rect
    ? undefined
    : below
      ? { top: Math.min(rect.top + rect.height + pad + 10, vh - 200) }
      : { bottom: vh - rect.top + pad + 10 };

  return (
    <div className="tour" role="dialog" aria-modal="true" aria-label="Anleitung">
      {rect ? (
        <div
          className="tour-spot"
          style={{ top: rect.top - pad, left: rect.left - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 }}
        />
      ) : (
        <div className="tour-dim" />
      )}
      <section className={`tour-bubble ${rect ? '' : 'centered'}`} style={bubbleStyle}>
        <div className="tour-head">
          <span className="tour-icon"><Ico e={step.icon} /></span>
          <h3>{step.title}</h3>
          <span className="muted small tour-count">
            {index + 1}/{steps.length}
          </span>
        </div>
        <p>{step.text}</p>
        <div className="tour-actions">
          {!last && (
            <button className="btn ghost small" onClick={close}>
              Überspringen
            </button>
          )}
          <span className="spacer" />
          {index > 0 && (
            <button className="btn ghost small" onClick={() => setIndex(index - 1)}>
              Zurück
            </button>
          )}
          <button className="btn primary small" onClick={() => (last ? close() : setIndex(index + 1))}>
            {last ? 'Los geht’s' : 'Weiter'}
          </button>
        </div>
      </section>
    </div>
  );
}
