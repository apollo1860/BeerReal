import { useState } from 'react';
import { playerName } from '../../game/engine';
import { DUEL_TOPICS, NUMBER_DUEL, formatDuelValue } from '../../game/minigames/numberduel';
import type { NumberDuelMini, PlayerId } from '../../game/types';
import { Ico } from '../Icon';
import { useMove, type MiniProps } from './common';

/** Gedrückt halten zum Ansehen – damit niemand vom Nachbarhandy abliest. */
function Hold({ label, children }: { label: string; children: React.ReactNode }) {
  const [shown, setShown] = useState(false);
  return (
    <div
      className={`card-secret mine ${shown ? 'revealed' : ''}`}
      onPointerDown={() => setShown(true)}
      onPointerUp={() => setShown(false)}
      onPointerLeave={() => setShown(false)}
      onPointerCancel={() => setShown(false)}
      onContextMenu={(e) => e.preventDefault()}
    >
      {shown ? children : <span><Ico e="🤫" /> {label} – gedrückt halten</span>}
    </div>
  );
}

function NumberInput({ topic, button, warn, onSubmit }: { topic: NumberDuelMini['topic']; button: string; warn?: string; onSubmit: (n: number) => void }) {
  const [raw, setRaw] = useState('');
  const [min, max] = NUMBER_DUEL.range[topic];
  const value = raw === '' ? null : Number(raw);
  const ok = value !== null && Number.isInteger(value) && value >= min && value <= max;
  return (
    <div className="duel-input">
      <div className="duel-field">
        <input
          inputMode="numeric"
          pattern="[0-9]*"
          value={raw === '' ? '' : Number(raw).toLocaleString('de-DE')}
          placeholder="0"
          onChange={(e) => setRaw(e.target.value.replace(/\D/g, '').slice(0, String(max).length))}
          aria-label={DUEL_TOPICS[topic].label}
        />
        <span className="duel-unit">{DUEL_TOPICS[topic].unit}</span>
      </div>
      {warn && <p className="muted small">{warn}</p>}
      <button className="btn primary" disabled={!ok} onClick={() => ok && onSubmit(value!)}>
        {button}
      </button>
    </div>
  );
}

function Rules({ topic }: { topic: NumberDuelMini['topic'] }) {
  const what = topic === 'age' ? 'ein Alter' : 'einen Betrag';
  const yours = topic === 'age' ? 'euer Alter' : 'euren Betrag';
  return (
    <ol className="duel-rules">
      <li>Gebt euch geheim {what}.</li>
      <li>Erratet {yours} mit max. {NUMBER_DUEL.maxQuestions} Fragen.</li>
      <li>Früh raten: richtig = gewonnen, falsch = verloren.</li>
      <li>Nach {NUMBER_DUEL.maxQuestions} Fragen raten beide – wer weiter weg ist, trinkt {NUMBER_DUEL.loserSips}.</li>
    </ol>
  );
}

export function NumberDuelView({ view, mini: m, send }: MiniProps<NumberDuelMini>) {
  const move = useMove(m, send);
  const [guessing, setGuessing] = useState(false);
  const [a, b] = m.duelists;
  const name = (id: PlayerId) => (id === view.me ? 'Du' : playerName(view, id));
  const topic = DUEL_TOPICS[m.topic];
  const fmt = (n: number) => formatDuelValue(m.topic, n);
  const isHost = view.me === view.hostId;

  const header = (
    <>
      <p className="card-text duel-title">
        {playerName(view, a)} gegen {playerName(view, b)}: {topic.label}
      </p>
    </>
  );

  // ---- Ergebnis
  if (m.result) {
    return (
      <>
        {header}
        <ul className="duel-summary">
          {m.duelists.map((id) => (
            <li key={id}>
              <strong>{playerName(view, id)}</strong>: Zahl {fmt(m.target[id])}
              {typeof m.guesses[id] === 'number' ? ` · Tipp ${fmt(m.guesses[id])}` : ''} · {m.asked[id]} Fragen
            </li>
          ))}
        </ul>
      </>
    );
  }

  const status = (
    <div className="duel-status">
      {m.duelists.map((id) => (
        <span key={id} className="chip static">
          {name(id)}: {m.phase === 'assign' ? (typeof m.target[id === a ? b : a] === 'number' ? 'Zahl vergeben' : 'wählt …') : `${m.asked[id]}/${NUMBER_DUEL.maxQuestions} Fragen`}
          {m.phase !== 'assign' && typeof m.guesses[id] === 'number' ? ' · hat geraten' : ''}
        </span>
      ))}
    </div>
  );

  const abort = isHost && (
    <button className="btn ghost small" onClick={() => confirm('Zahlen-Duell abbrechen?') && move({ a: 'resolve' })}>
      Abbrechen
    </button>
  );

  // ---- Zuschauer*innen
  if (!m.duelists.includes(view.me)) {
    return (
      <>
        {header}
        <Rules topic={m.topic} />
        {status}
        {Object.keys(m.target).length > 0 && (
          <Hold label="Beide Zahlen">
            <div className="duel-both">
              {m.duelists.map((id) => (
                <span key={id}>
                  {playerName(view, id)} muss erraten: <strong>{typeof m.target[id] === 'number' ? fmt(m.target[id]) : '…'}</strong>
                </span>
              ))}
            </div>
          </Hold>
        )}
        <p className="muted small">Du schaust zu. Pssst – nichts verraten!</p>
        {abort}
      </>
    );
  }

  // ---- Duellant*in
  const other = m.duelists[0] === view.me ? m.duelists[1] : m.duelists[0];
  const given = m.target[other];
  const myGuess = m.guesses[view.me];
  const asked = m.asked[view.me];
  const out = asked >= NUMBER_DUEL.maxQuestions;

  let body: React.ReactNode;
  if (m.phase === 'assign' && typeof given !== 'number') {
    body = (
      <>
        <p>
          Gib <strong>{playerName(view, other)}</strong> {m.topic === 'age' ? 'ein Alter' : 'einen Geldbetrag'}:
        </p>
        <NumberInput topic={m.topic} button="Festlegen" onSubmit={(value) => move({ a: 'assign', value })} />
      </>
    );
  } else if (m.phase === 'assign') {
    body = <p className="muted">Warte, bis {playerName(view, other)} dir eine Zahl gegeben hat …</p>;
  } else if (typeof myGuess === 'number') {
    body = (
      <p className="muted">
        Dein Tipp: <strong>{fmt(myGuess)}</strong> – warte auf {playerName(view, other)} …
      </p>
    );
  } else if (guessing || out || m.phase === 'final') {
    body = (
      <>
        <p>{out || m.phase === 'final' ? 'Deine Fragen sind durch – dein Tipp:' : 'Dein Tipp:'}</p>
        <NumberInput
          topic={m.topic}
          button="Tipp abgeben"
          warn={!out && m.phase === 'ask' ? 'Vor der 7. Frage: Falsch geraten = verloren!' : undefined}
          onSubmit={(value) => move({ a: 'duelGuess', value })}
        />
        {!out && m.phase === 'ask' && (
          <button className="btn ghost small" onClick={() => setGuessing(false)}>
            Doch weiter fragen
          </button>
        )}
      </>
    );
  } else {
    body = (
      <>
        <div className="duel-counter">
          <span>
            Deine Fragen: <strong>{asked}/{NUMBER_DUEL.maxQuestions}</strong>
          </span>
          <button className="btn primary" onClick={() => move({ a: 'asked' })}>
            Frage gestellt +1
          </button>
        </div>
        <button className="btn ghost" onClick={() => setGuessing(true)}>
          Jetzt raten
        </button>
        <p className="muted small">z. B. „{topic.examples[asked % topic.examples.length]}“</p>
      </>
    );
  }

  return (
    <>
      {header}
      <Rules topic={m.topic} />
      {status}
      {typeof given === 'number' && <Hold label={`Deine Zahl für ${playerName(view, other)}`}>{<strong>{fmt(given)}</strong>}</Hold>}
      {body}
      {abort}
    </>
  );
}
