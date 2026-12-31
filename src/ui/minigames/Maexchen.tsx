import { playerName } from '../../game/engine';
import { maexDecider, maexRoller } from '../../game/minigames';
import { MAEXCHEN, maexName, rollValue } from '../../game/minigames/maexchen';
import type { MaexchenMini, PlayerId } from '../../game/types';
import { useMove, type MiniProps } from './common';

const PIPS: Record<number, number[]> = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };

export function Dice({ dice }: { dice: [number, number] }) {
  return (
    <div className="mx-dice" aria-label={`Würfel: ${dice.join(' und ')}`}>
      {dice.map((n, i) => (
        <div key={i} className="mx-die">
          {PIPS[n].map((f) => (
            <i key={f} style={{ gridArea: `${Math.ceil(f / 3)} / ${((f - 1) % 3) + 1}` }} />
          ))}
        </div>
      ))}
    </div>
  );
}

export function MaexchenView({ view, mini: m, send }: MiniProps<MaexchenMini>) {
  const move = useMove(m, send);
  const name = (id: PlayerId) => (id === view.me ? 'Du' : playerName(view, id));
  const roller = maexRoller(m);
  const decider = maexDecider(m);
  const isHost = view.me === view.hostId;

  const log = m.log.length > 0 && (
    <ul className="mx-log">
      {m.log.map((l) => (
        <li key={l.round}>
          <strong>Runde {l.round + 1}:</strong> {l.text}
        </li>
      ))}
    </ul>
  );

  const rules = (
    <p className="muted small">
      Würfeln, heimlich ansehen, laut ansagen – höher als vorher, lügen erlaubt (tiefstapeln ja, hochstapeln wird bestraft). Die nächste Person glaubt und würfelt weiter oder deckt auf.
      <br />
      Lüge erwischt {MAEXCHEN.liarSips} · falsch aufgedeckt {MAEXCHEN.doubterSips} · Mäxchen geglaubt {MAEXCHEN.believeMaexchenSips} · echtes Mäxchen aufgedeckt{' '}
      {MAEXCHEN.doubtRealMaexchenSips}
    </p>
  );

  if (m.result) return <>{log}</>;

  const header = (
    <p className="mx-round">
      Runde {Math.min(m.round + 1, m.rounds)}/{m.rounds}
    </p>
  );

  let body: React.ReactNode;
  if (m.phase === 'reveal') {
    const last = m.log[m.log.length - 1];
    body = (
      <>
        {last?.dice && <Dice dice={last.dice} />}
        <p className="center">
          <strong>{last?.text}</strong>
        </p>
        <button className="btn primary big" onClick={() => move({ a: 'nextRound', round: m.round })}>
          Nächste Runde – {name(roller)} {roller === view.me ? 'fängst' : 'fängt'} an
        </button>
      </>
    );
  } else if (m.phase === 'roll') {
    body =
      roller === view.me ? (
        <button className="btn primary big" onClick={() => move({ a: 'roll', round: m.round })}>
          🎲 Würfeln
        </button>
      ) : (
        <p className="muted center">{name(roller)} würfelt …</p>
      );
  } else if (m.phase === 'announce') {
    if (roller === view.me && m.dice) {
      body = (
        <>
          <Dice dice={m.dice} />
          <p className="center">
            Du hast <strong>{maexName(rollValue(m.dice[0], m.dice[1]))}</strong>.
            <br />
            Sag laut an, was du willst – höher als vorher, lügen erlaubt.
          </p>
          <button className="btn primary big" onClick={() => move({ a: 'announced' })}>
            Angesagt – weiter an {name(decider)}
          </button>
          <button className="btn ghost" onClick={() => move({ a: 'blindRoll' })}>
            🙈 Blind neu würfeln & weitergeben
          </button>
          <p className="muted small center">Blind: Du würfelst nochmal, ohne hinzuschauen – sag trotzdem etwas an.</p>
        </>
      );
    } else {
      body = (
        <>
          <div className="mx-cup" aria-hidden="true" />
          <p className="muted center">{name(roller)} schaut unter den Becher und sagt gleich an …</p>
        </>
      );
    }
  } else if (m.phase === 'decide') {
    body = (
      <>
        <div className="mx-cup" aria-hidden="true" />
        <p className="mx-said">
          {name(roller)} hat angesagt{m.blind ? ' – blind gewürfelt!' : '.'}
        </p>
        {m.blind && <p className="muted small center">Diese Würfel hat noch niemand gesehen.</p>}
        {decider === view.me ? (
          <div className="mx-choices">
            <button className="btn primary" onClick={() => move({ a: 'believe' })}>
              Glauben & würfeln
            </button>
            <button className="btn" onClick={() => move({ a: 'believeMaexchen' })}>
              Mäxchen glauben (trink {MAEXCHEN.believeMaexchenSips})
            </button>
            <button className="btn" onClick={() => move({ a: 'doubt' })}>
              Aufdecken
            </button>
          </div>
        ) : (
          <p className="muted center">{name(decider)} entscheidet: glauben oder aufdecken?</p>
        )}
      </>
    );
  } else {
    // judge: aufgedeckt
    body = (
      <>
        {m.dice && <Dice dice={m.dice} />}
        <p className="mx-said">
          Aufgedeckt{m.blind ? ' (blind)' : ''}: <strong>{m.dice ? maexName(rollValue(m.dice[0], m.dice[1])) : ''}</strong>
        </p>
        <p className="center">Hat {name(roller)} hochgestapelt?</p>
        <p className="muted small center">
          Tiefstapeln ist erlaubt: Die Ansage stimmt, wenn der Wurf gleich hoch oder höher ist (61 gelegen, 54 gesagt = stimmt · Dreierpasch gesagt = gelogen).
          <br />
          Reihenfolge: Mäxchen › Pasch 66 … 11 › 65 … 31
        </p>
        <div className="row">
          <button className="btn primary" onClick={() => move({ a: 'judge', lied: true })}>
            Gelogen – {name(roller)} {roller === view.me ? 'trinkst' : 'trinkt'} {MAEXCHEN.liarSips}
          </button>
          <button className="btn" onClick={() => move({ a: 'judge', lied: false })}>
            Stimmte – {name(decider)} {decider === view.me ? 'trinkst' : 'trinkt'} {MAEXCHEN.doubterSips}
          </button>
        </div>
      </>
    );
  }

  const waiting = !m.order.includes(view.me);
  return (
    <>
      {rules}
      {header}
      {waiting && <p className="muted small center">Du bist neu dabei und spielst ab der nächsten Runde mit.</p>}
      {body}
      {log}
      {isHost && (
        <button className="btn ghost small" onClick={() => confirm('Mäxchen jetzt abrechnen?') && move({ a: 'resolve' })}>
          Vorzeitig abrechnen
        </button>
      )}
    </>
  );
}
