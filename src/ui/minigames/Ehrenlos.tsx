import { useState } from 'react';
import { playerName } from '../../game/engine';
import type { EhrenlosMini } from '../../game/types';
import { Countdown } from '../Countdown';
import { Progress, useMove, type MiniProps } from './common';

const fmt = (n: number) => n.toLocaleString('de-DE');

export function EhrenlosView({ view, mini: m, send, now }: MiniProps<EhrenlosMini>) {
  const move = useMove(m, send);
  const [raw, setRaw] = useState('');
  const mine = m.answers[view.me];
  const done = Object.keys(m.answers).length;
  const isHost = view.me === view.hostId;

  if (m.result) {
    const rows = Object.entries(m.answers)
      .map(([id, v]) => ({ id, v, diff: Math.abs(v - m.answer) }))
      .sort((a, b) => a.diff - b.diff);
    return (
      <>
        <p className="card-text">{m.question}</p>
        <div className="eh-answer">
          <strong>
            {fmt(m.answer)} {m.unit}
          </strong>
          {m.note && <span className="muted small">{m.note}</span>}
        </div>
        <ol className="eh-rows">
          {rows.map((r) => (
            <li key={r.id} className={`${r.diff === rows[0].diff ? 'win' : ''} ${r.id === view.me ? 'me' : ''}`}>
              <span>{r.id === view.me ? 'Du' : playerName(view, r.id)}</span>
              <span>
                {fmt(r.v)} <small className="muted">({r.diff === 0 ? 'genau!' : `${fmt(r.diff)} daneben`})</small>
              </span>
            </li>
          ))}
        </ol>
      </>
    );
  }

  const value = raw === '' ? null : Number(raw);
  return (
    <>
      <p className="card-text">{m.question}</p>
      <p className="muted small">Alle schätzen geheim. Wer am nächsten dran ist, verteilt 2.</p>
      {typeof mine === 'number' ? (
        <p className="muted">
          Dein Tipp: <strong>{fmt(mine)} {m.unit}</strong> – warte auf die anderen …
        </p>
      ) : (
        <div className="duel-input">
          <div className="duel-field">
            <input
              inputMode="numeric"
              pattern="[0-9]*"
              placeholder="0"
              value={raw === '' ? '' : fmt(Number(raw))}
              onChange={(e) => setRaw(e.target.value.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 15))}
              aria-label="Deine Schätzung"
            />
            <span className="duel-unit">{m.unit}</span>
          </div>
          <button className="btn primary" disabled={value === null} onClick={() => value !== null && move({ a: 'submit', value })}>
            Schätzung abgeben
          </button>
        </div>
      )}
      <Progress done={done} total={view.players.length} what="haben geschätzt" />
      {m.lastCallAt && (
        <p className="muted small">
          Letzter Aufruf: noch <Countdown until={m.lastCallAt} now={now} />
        </p>
      )}
      {isHost && done > 0 && done < view.players.length && (
        <button className="btn ghost small" onClick={() => move({ a: 'resolve' })}>
          Jetzt auflösen
        </button>
      )}
    </>
  );
}
