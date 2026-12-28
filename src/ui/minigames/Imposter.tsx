import { useState } from 'react';
import { playerName } from '../../game/engine';
import type { ImposterMini } from '../../game/types';
import { Progress, useMove, type MiniProps } from './common';
import { Ico, IconText } from '../Icon';

export function ImposterView({ view, mini, send }: MiniProps<ImposterMini>) {
  const move = useMove(mini, send);
  const isHost = view.hostId === view.me;
  const [text, setText] = useState('');
  const total = view.players.length;
  const answered = Object.keys(mini.answers).length;
  const myAnswer = mini.answers[view.me];

  if (mini.phase === 'answer') {
    return (
      <>
        <p className="muted small">Kategorie: {mini.category}</p>
        <p className="card-text">{mini.question || '…'}</p>
        <p className="muted small">Achtung: Eine Person hat eine andere Frage bekommen. Antwortet still – niemand sagt seine Frage laut!</p>
        {myAnswer ? (
          <p className="mini-note"><Ico e="✅" /> Deine Antwort: „{myAnswer}“</p>
        ) : (
          <form
            className="mini-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (text.trim()) move({ a: 'answer', text });
            }}
          >
            <input value={text} maxLength={120} placeholder="Deine Antwort" onChange={(e) => setText(e.target.value)} />
            <button className="btn primary" disabled={!text.trim()}>
              Abschicken
            </button>
          </form>
        )}
        <Progress done={answered} total={total} what="haben geantwortet" />
        {isHost && answered === 0 && (
          <button className="btn ghost" onClick={() => move({ a: 'reshuffle' })}>
            <Ico e="🔄" /> Neue Frage ziehen
          </button>
        )}
        {isHost && answered > 0 && answered < total && (
          <button className="btn ghost" onClick={() => move({ a: 'reveal' })}>
            Jetzt aufdecken
          </button>
        )}
      </>
    );
  }

  const answers = (
    <ul className="mini-list">
      {view.players.map((p) => (
        <li key={p.id}>
          <strong>{p.id === view.me ? 'Du' : p.name}:</strong> {mini.answers[p.id] || <span className="muted">(keine Antwort)</span>}
        </li>
      ))}
    </ul>
  );

  if (mini.phase === 'reveal') {
    return (
      <>
        <p className="muted small">Die richtige Frage war:</p>
        <p className="card-text">{mini.question}</p>
        {answers}
        <p className="muted small">Diskutiert: Wessen Antwort passt nicht? Wer war der Imposter?</p>
        {isHost ? (
          <button className="btn primary" onClick={() => move({ a: 'toVote' })}>
            Zur Abstimmung
          </button>
        ) : (
          <p className="muted small">Der Host startet gleich die Abstimmung.</p>
        )}
      </>
    );
  }

  if (mini.phase === 'vote') {
    const voted = Object.keys(mini.votes).length;
    const myVote = mini.votes[view.me];
    return (
      <>
        <p className="card-text">Wer war der Imposter?</p>
        {answers}
        <div className="vote-grid">
          {view.players
            .filter((p) => p.id !== view.me)
            .map((p) => (
              <button key={p.id} className={`btn ${myVote === p.id ? 'primary' : ''}`} onClick={() => move({ a: 'vote', targetId: p.id })}>
                {p.name}
              </button>
            ))}
        </div>
        <Progress done={voted} total={total} what="haben abgestimmt" />
        {isHost && voted > 0 && voted < total && (
          <button className="btn ghost" onClick={() => move({ a: 'resolve' })}>
            Jetzt auflösen
          </button>
        )}
      </>
    );
  }

  const imposter = mini.imposterId === view.me ? 'Du warst' : `${playerName(view, mini.imposterId)} war`;
  return (
    <>
      <p className="card-text">
        <IconText text={mini.caught ? '🎯 Enttarnt!' : '🎭 Durchgekommen!'} /> {imposter} der Imposter.
      </p>
      <p className="muted small">Frage der anderen: {mini.question}</p>
      <p className="muted small">Frage des Imposters: {mini.imposterQuestion}</p>
      <ul className="mini-list">
        {Object.entries(mini.votes).map(([voter, target]) => (
          <li key={voter}>
            {playerName(view, voter)} → {playerName(view, target)}
          </li>
        ))}
      </ul>
    </>
  );
}
