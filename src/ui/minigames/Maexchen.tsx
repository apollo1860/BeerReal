import { playerName } from '../../game/engine';
import { maexDecider, maexRoller } from '../../game/minigames';
import { MAEXCHEN, MAEX_VALUES, maexName, maexRank, rollValue } from '../../game/minigames/maexchen';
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
      Würfeln, heimlich ansehen, höher ansagen – lügen erlaubt. Die nächste Person glaubt und würfelt weiter oder deckt auf.
      <br />
      Lüge erwischt {MAEXCHEN.liarSips} · falsch aufgedeckt {MAEXCHEN.doubterSips} · Mäxchen geglaubt {MAEXCHEN.believeMaexchenSips} · echtes Mäxchen aufgedeckt{' '}
      {MAEXCHEN.doubtRealMaexchenSips}
    </p>
  );

  if (m.result) return <>{log}</>;

  const header = (
    <p className="mx-round">
      Runde {Math.min(m.round + 1, m.rounds)}/{m.rounds}
      {m.toBeat !== null && (
        <>
          {' '}
          · zu schlagen: <strong>{maexName(m.toBeat)}</strong>
        </>
      )}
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
      const actual = rollValue(m.dice[0], m.dice[1]);
      const options = MAEX_VALUES.filter((v) => m.toBeat === null || maexRank(v) > maexRank(m.toBeat)).reverse();
      body = (
        <>
          <Dice dice={m.dice} />
          <p className="center">
            Du hast <strong>{maexName(actual)}</strong>. Was sagst du an?
          </p>
          <div className="mx-options">
            {options.map((v) => (
              <button key={v} className={`chip ${v === actual ? 'active' : ''}`} onClick={() => move({ a: 'announce', value: v })}>
                {maexName(v)}
              </button>
            ))}
          </div>
          {m.toBeat !== null && maexRank(actual) <= maexRank(m.toBeat) && <p className="muted small center">Zu niedrig – jetzt musst du lügen 😏</p>}
        </>
      );
    } else {
      body = (
        <>
          <div className="mx-cup" aria-hidden="true" />
          <p className="muted center">{name(roller)} schaut unter den Becher …</p>
        </>
      );
    }
  } else {
    // decide
    const said = m.announced !== null ? maexName(m.announced) : '';
    body = (
      <>
        <div className="mx-cup" aria-hidden="true" />
        <p className="mx-said">
          {name(roller)} {roller === view.me ? 'sagst' : 'sagt'}: <strong>{said}</strong>
        </p>
        {decider === view.me ? (
          <div className="row">
            <button className="btn primary" onClick={() => move({ a: 'believe' })}>
              {m.announced === 21 ? `Glauben (trink ${MAEXCHEN.believeMaexchenSips})` : 'Glauben & würfeln'}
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
  }

  return (
    <>
      {rules}
      {header}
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
