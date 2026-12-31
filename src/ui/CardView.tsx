import { CARD_KIND_HINTS, CARD_KIND_LABELS } from '../game/content/cards';
import { playerName, sips } from '../game/engine';
import type { ActiveCard, ClientAction, GameTimer, PlayerView } from '../game/types';
import { Shutter } from './Brand';
import { CardTimer } from './Timers';
import { useState } from 'react';
import { Ico } from './Icon';

/** Geheimer Kartenteil: nur die betroffene Person kann ihn lesen (gedrückt halten). */
function CardSecret({ view, secret, word }: { view: PlayerView; secret: NonNullable<ActiveCard['secret']>; word?: boolean }) {
  const [shown, setShown] = useState(false);
  if (secret.playerId !== view.me) {
    return (
      <div className="card-secret other">
        <Ico e="🤫" /> Nur {playerName(view, secret.playerId)} sieht auf dem Handy, {word ? 'welcher Begriff es ist' : 'um wen es geht'}.
      </div>
    );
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
      {shown ? <strong>{secret.text}</strong> : <span><Ico e="🤫" /> {word ? 'Dein Begriff' : 'Nur für dich'} – gedrückt halten zum Lesen</span>}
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
        {card.secret && (!card.activity?.outcome || card.secret.playerId === view.me) && (
          <CardSecret view={view} secret={card.secret} word={!!card.activity} />
        )}
        {card.activity && !card.activity.outcome && activityWaiting(view, card) ? (
          <div className="activity-start">
            <button className="btn primary big" onClick={() => send({ type: 'startTimer', timerId: card.timerId! })}>
              <Ico e="▶️" /> Starten
            </button>
            <p className="muted small">Erst wenn alle bereit sind – dann läuft die Zeit.</p>
          </div>
        ) : (
          <>
            {timer && !card.activity?.outcome && <CardTimer timer={timer} now={now} send={send} onDock={onDockTimer} />}
            {card.activity && <ActivityOutcome view={view} card={card} send={send} />}
          </>
        )}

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

/** Activity: Darsteller*in tippt an, wer es erraten hat – danach sehen alle den Begriff. */
/** Activity-Karte, deren Timer noch nicht gestartet wurde */
function activityWaiting(view: PlayerView, card: ActiveCard) {
  const t = (view.timers ?? []).find((x) => x.id === card.timerId);
  return !!t && t.endsAt === null;
}

function ActivityOutcome({ view, card, send }: { view: PlayerView; card: ActiveCard; send: (action: ClientAction) => void }) {
  const activity = card.activity!;
  const performer = playerName(view, activity.performerId);
  const word = card.secret?.text;
  if (activity.outcome) {
    const g = activity.outcome.guesserId;
    return (
      <div className="vote-result activity-result">
        {word && (
          <p className="muted small">
            Der Begriff war: <strong className="activity-word">{word}</strong>
          </p>
        )}
        {g ? (
          <>
            <strong>{playerName(view, g)}</strong> hat's erraten! {performer} und {playerName(view, g)} verteilen je {sips(card.sips)}.
          </>
        ) : (
          <>
            Keiner hat's erraten – <strong>{performer}</strong> trinkt {sips(card.sips)}.
          </>
        )}
      </div>
    );
  }
  const canReport = view.me === activity.performerId || view.me === view.hostId;
  if (!canReport) return <p className="muted small">{performer} tippt an, wer es erraten hat.</p>;
  return (
    <div className="activity-report">
      <p className="muted small">{view.me === activity.performerId ? 'Wer hat es erraten?' : `Für ${performer}: Wer hat es erraten?`}</p>
      <div className="vote-grid">
        {view.players
          .filter((p) => p.id !== activity.performerId)
          .map((p) => (
            <button key={p.id} className="btn" onClick={() => send({ type: 'activityResult', cardId: card.id, guesserId: p.id })}>
              {p.name}
            </button>
          ))}
        <button className="btn ghost" onClick={() => send({ type: 'activityResult', cardId: card.id, guesserId: null })}>
          Keiner
        </button>
      </div>
    </div>
  );
}
