import { useEffect, useRef } from 'react';
import { playerName } from '../../game/engine';
import type { AbcMini } from '../../game/types';
import { alarm, useMove, type MiniProps } from './common';
import { Ico, IconText } from '../Icon';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

/** Hochzählende Uhr wie im Original (00:00, 00:01 …) – wann sie explodiert, weiß niemand. */
function formatTime(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

export function AbcView({ view, mini, send, now }: MiniProps<AbcMini>) {
  const move = useMove(mini, send);
  const isHost = view.hostId === view.me;
  const current = mini.order[mini.turn % mini.order.length];
  const myTurn = current === view.me;
  const canTap = mini.phase === 'play' && (myTurn || isHost);

  // Wenn der Wecker klingelt: auf allen Handys Alarm
  const rang = useRef(mini.phase === 'result');
  useEffect(() => {
    if (mini.phase === 'result' && !rang.current) alarm();
    rang.current = mini.phase === 'result';
  }, [mini.phase]);

  // Nach dem Klingeln bleibt die Uhr auf der Explosionszeit stehen
  const elapsed = mini.phase === 'result' && mini.endsAt ? mini.endsAt - mini.startedAt : now - mini.startedAt;

  return (
    <>
      <div className={`abc-timer ${mini.phase === 'result' ? 'rang' : ''}`}><Ico e="⏱" /> {formatTime(elapsed)}</div>
      <p className="card-text">{mini.category}</p>
      {mini.phase === 'play' ? (
        <>
          <p className={`mini-turn ${myTurn ? 'mine' : ''}`}><IconText text={myTurn ? '👉 Du bist dran!' : `${playerName(view, current)} ist dran`} /></p>
          <p className="muted small">
            Nenn etwas zur Kategorie und tippe den Anfangsbuchstaben. Jeder Buchstabe geht nur einmal. Irgendwann klingelt der geheime Wecker – wer dann dran ist, trinkt so viele Schlücke, wie Buchstaben weg sind.
          </p>
        </>
      ) : (
        <p className="mini-alarm"><Ico e="⏰" /> Der Wecker klingelt bei {mini.loserId === view.me ? 'dir' : playerName(view, mini.loserId!)}!</p>
      )}
      <div className="letter-grid">
        {LETTERS.map((l) => (
          <button key={l} className="letter" disabled={!canTap || mini.used.includes(l)} onClick={() => move({ a: 'letter', letter: l })}>
            {l}
          </button>
        ))}
      </div>
      <p className="muted small">Weg: {mini.clicks} Buchstaben{isHost && !myTurn && mini.phase === 'play' ? ' · Als Host kannst du für alle tippen.' : ''}</p>
    </>
  );
}
