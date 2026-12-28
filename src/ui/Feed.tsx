import { useState } from 'react';
import type { PlayerView } from '../game/types';
import { Ico } from './Icon';

const OPEN_KEY = 'beerreal:feed-open';

const time = (at: number) => new Date(at).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });

/** „Was passiert ist“ – standardmäßig eingeklappt, zeigt dann nur das Neueste in einer Zeile. */
export function Feed({ view }: { view: PlayerView }) {
  const [open, setOpen] = useState(() => localStorage.getItem(OPEN_KEY) === '1');
  if (view.feed.length === 0) return null;
  const latest = view.feed[0];

  const toggle = () => {
    const next = !open;
    setOpen(next);
    try {
      localStorage.setItem(OPEN_KEY, next ? '1' : '0');
    } catch {
      // egal
    }
  };

  return (
    <section className={`panel feed-panel ${open ? 'open' : ''}`}>
      <button className="feed-toggle" aria-expanded={open} onClick={toggle}>
        <span className="feed-title">Was passiert ist</span>
        {!open && (
          <span className="feed-latest">
            <Ico e={latest.icon} /> {latest.text}
          </span>
        )}
        <span className="feed-chevron">{open ? '▴' : '▾'}</span>
      </button>
      {open && (
        <ul className="feed">
          {view.feed.slice(0, 15).map((f) => (
            <li key={f.id}>
              <span className="feed-icon"><Ico e={f.icon} /></span>
              <span>{f.text}</span>
              <time>{time(f.at)}</time>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
