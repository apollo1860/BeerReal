import { useEffect, useRef } from 'react';
import { playerName } from '../../game/engine';
import type { AbcMini } from '../../game/types';
import { alarm, useMove, type MiniProps } from './common';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

export function AbcView({ view, mini, send }: MiniProps<AbcMini>) {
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

  return (
    <>
      <p className="card-text">{mini.category}</p>
      {mini.phase === 'play' ? (
        <>
          <p className={`mini-turn ${myTurn ? 'mine' : ''}`}>{myTurn ? '👉 Du bist dran!' : `${playerName(view, current)} ist dran`}</p>
          <p className="muted small">
            Nenn etwas zur Kategorie und tippe den Anfangsbuchstaben. Jeder Buchstabe geht nur einmal. Irgendwann klingelt der geheime Wecker – wer dann dran ist, trinkt so viele Schlücke, wie Buchstaben weg sind.
          </p>
        </>
      ) : (
        <p className="mini-alarm">⏰ Der Wecker klingelt bei {mini.loserId === view.me ? 'dir' : playerName(view, mini.loserId!)}!</p>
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
