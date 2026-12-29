import { CARD_KIND_HINTS, CARD_KIND_LABELS } from '../game/content/cards';
import { playerName, sips } from '../game/engine';
import type { ActiveCard, ClientAction, GameTimer, PlayerView } from '../game/types';
import { Shutter } from './Brand';
import { CardTimer } from './Timers';
import { useState } from 'react';
import { Ico } from './Icon';

/** Geheimer Kartenteil: nur die betroffene Person kann ihn lesen (gedrückt halten). */
function CardSecret({ view, secret }: { view: PlayerView; secret: NonNullable<ActiveCard['secret']> }) {
  const [shown, setShown] = useState(false);
  if (secret.playerId !== view.me) {
    return <div className="card-secret other"><Ico e="🤫" /> Nur {playerName(view, secret.playerId)} sieht auf dem Handy, um wen es geht.</div>;
  }
  return (
    <div
      className={`card-secret mine ${shown ? 'revealed' : ''}`}
      onPointerDown={() => setShown(true)}
      onPointerUp={() => setShown(false)}
      onPointerLeave={() => setShown(false)}
      onPointerCancel={() => setShown(false)}
      onContextMenu={(e) => e.preventDefault()}
    >
      {shown ? <strong>{secret.text}</strong> : <span><Ico e="🤫" /> Nur für dich – gedrückt halten zum Lesen</span>}
    </div>
  );
}

interface Props {
  view: PlayerView;
  card: ActiveCard;
  send: (action: ClientAction) => void;
  now: number;
  /** Timer dieser Karte, solange er nicht herausgezogen wurde */
  timer: GameTimer | null;
  onDockTimer: () => void;
}

export function CardView({ view, card, send, now, timer, onDockTimer }: Props) {
  const label = CARD_KIND_LABELS[card.kind];
  const isVote = card.kind === 'vote';
  const votes = card.votes ?? {};
  const voted = Object.keys(votes).length;
  const myVote = votes[view.me];

  return (
    <article className="post">
      <section className={`card kind-${card.kind}`}>
        <div className="card-label">
          <Ico e={label.icon} /> {label.title} <span className="muted">#{card.number ?? view.cardsPlayed}</span>
        </div>
        <p className="card-text">{card.text}</p>
        {CARD_KIND_HINTS[card.kind] && <p className="muted small card-hint">{CARD_KIND_HINTS[card.kind]}</p>}
        {card.secret && <CardSecret view={view} secret={card.secret} />}
        {timer && <CardTimer timer={timer} now={now} send={send} onDock={onDockTimer} />}

      {isVote && !card.result && (
        <>
          <p className="muted">
            Stimmt ab! Wer die meisten Stimmen hat, trinkt {sips(card.sips)}. ({voted}/{view.players.length})
          </p>
          <div className="vote-grid">
            {view.players.map((p) => (
              <button
                key={p.id}
                className={`btn ${myVote === p.id ? 'primary' : ''}`}
                onClick={() => send({ type: 'vote', cardId: card.id, targetId: p.id })}
              >
                {p.name}
              </button>
            ))}
          </div>
          {voted > 0 && (
            <button className="btn ghost" onClick={() => send({ type: 'revealVotes', cardId: card.id })}>
              Jetzt auflösen
            </button>
          )}
        </>
      )}

      {card.kind === 'split' && card.options && !card.result && (
        <>
          <p className="muted">
            Tippt geheim eure Antwort – die Minderheit trinkt {sips(card.sips)}. ({voted}/{view.players.length})
          </p>
          <div className="split-grid">
            {card.options.map((o, i) => (
              <button
                key={i}
                className={`btn big ${myVote === String(i) ? 'primary' : ''}`}
                onClick={() => send({ type: 'vote', cardId: card.id, targetId: String(i) })}
              >
                {o}
              </button>
            ))}
          </div>
          {voted > 0 && (
            <button className="btn ghost" onClick={() => send({ type: 'revealVotes', cardId: card.id })}>
              Jetzt auflösen
            </button>
          )}
        </>
      )}

      {card.kind === 'split' && card.options && card.result && (
        <div className="vote-result">
          <div className="split-bars">
            {card.options.map((o, i) => {
              const n = card.result!.counts?.[i] ?? 0;
              const total = (card.result!.counts?.[0] ?? 0) + (card.result!.counts?.[1] ?? 0) || 1;
              return (
                <div key={i} className="split-bar">
                  <span className="split-fill" style={{ width: `${(n / total) * 100}%` }} />
                  <span className="split-label">
                    {o} · {n}
                  </span>
                </div>
              );
            })}
          </div>
          <strong>
            {card.result.loserIds.length === 0
              ? 'Alle einig – niemand trinkt!'
              : card.result.counts && card.result.counts[0] === card.result.counts[1]
                ? `Gleichstand – alle trinken ${sips(card.sips)}!`
                : `${card.result.loserIds.map((id) => playerName(view, id)).join(' & ')} ${card.result.loserIds.length > 1 ? 'trinken' : 'trinkt'} ${sips(card.sips)}!`}
          </strong>
          <ul className="muted">
            {Object.entries(votes).map(([voter, choice]) => (
              <li key={voter}>
                {playerName(view, voter)} → {card.options![Number(choice)]}
              </li>
            ))}
          </ul>
        </div>
      )}

      {isVote && card.result && (
        <div className="vote-result">
          <strong>{card.result.loserIds.map((id) => playerName(view, id)).join(' & ')}</strong>{' '}
          {card.result.loserIds.length > 1 ? 'trinken' : 'trinkt'} {sips(card.sips)}!
          <ul className="muted">
            {Object.entries(votes).map(([voter, target]) => (
              <li key={voter}>
                {playerName(view, voter)} → {playerName(view, target)}
              </li>
            ))}
          </ul>
        </div>
      )}

      </section>

      <div className="card-nav">
        <div className="back-wrap">
          <button
            className="back-btn"
            aria-label="Vorherige Karte"
            disabled={!view.cardBackCount}
            onClick={() => send({ type: 'prevCard', currentCardId: card.id })}
          >
            <Ico e="⬅️" />
          </button>
          <span className="shutter-label">Zurück</span>
        </div>
        <Shutter label="Nächste Karte" onClick={() => send({ type: 'nextCard', currentCardId: card.id })} />
        <span className="back-btn-spacer" />
      </div>
    </article>
  );
}
