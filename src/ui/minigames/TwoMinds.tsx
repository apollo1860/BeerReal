import { playerName } from '../../game/engine';
import { TWO_MINDS, twoMindsTeam } from '../../game/minigames';
import type { PlayerId, TwoMindsMini } from '../../game/types';
import { Ico } from '../Icon';
import { useMove, type MiniProps } from './common';

export function TwoMindsView({ view, mini: m, send, now }: MiniProps<TwoMindsMini>) {
  const move = useMove(m, send);
  const myTeam = m.teams[0].includes(view.me) ? 0 : m.teams[1].includes(view.me) ? 1 : null;
  const names = (ids: PlayerId[]) => ids.map((id) => (id === view.me ? 'Du' : playerName(view, id))).join(', ');
  const isHost = view.me === view.hostId;

  const teams = (
    <div className="tm-teams">
      {([0, 1] as const).map((t) => (
        <div key={t} className={`tm-team ${!m.result && twoMindsTeam(m) === t ? 'active' : ''} ${myTeam === t ? 'mine' : ''}`}>
          <strong>
            Team {t + 1} · {m.hits[t]} <Ico e="🧠" />
          </strong>
          <span className="muted small">{names(m.teams[t])}</span>
        </div>
      ))}
    </div>
  );

  const history = m.log.length > 0 && (
    <ul className="tm-log">
      {m.log.map((l, i) => (
        <li key={i}>
          Team {l.team + 1}: {l.category} {l.same ? '✅' : '❌'}
        </li>
      ))}
    </ul>
  );

  if (m.result) {
    return (
      <>
        {teams}
        {history}
      </>
    );
  }

  const team = twoMindsTeam(m);
  const ours = myTeam === team;
  const turnOf = ours ? 'Ihr seid dran' : `Team ${team + 1} ist dran`;
  const left = m.revealedAt + TWO_MINDS.countdownMs - now;
  const count = Math.ceil(left / 1000);

  return (
    <>
      <p className="muted small">
        Kategorie ziehen, 3-2-1 – das Team sagt gleichzeitig etwas. Alle gleich? Das andere Team trinkt je {TWO_MINDS.sipsPerHit}.
      </p>
      {teams}
      <p className="tm-round">
        Runde {m.round + 1}/{m.rounds} · <strong>{turnOf}</strong>
      </p>
      {m.phase === 'ready' ? (
        <button className="btn primary big" onClick={() => move({ a: 'draw', round: m.round })}>
          Kategorie ziehen
        </button>
      ) : (
        <>
          <div className="tm-category">{m.category}</div>
          <div className={`tm-count ${left <= 0 ? 'go' : ''}`} key={count}>
            {left > 0 ? count : 'Jetzt!'}
          </div>
          {left <= 0 && (
            <>
              <p className="center">Hat Team {team + 1} dasselbe gesagt?</p>
              <div className="row">
                <button className="btn primary" onClick={() => move({ a: 'same', round: m.round, same: true })}>
                  Gleich ✅
                </button>
                <button className="btn" onClick={() => move({ a: 'same', round: m.round, same: false })}>
                  Verschieden ❌
                </button>
              </div>
            </>
          )}
        </>
      )}
      {history}
      {isHost && (
        <button className="btn ghost small" onClick={() => confirm('Runde jetzt abrechnen?') && move({ a: 'resolve' })}>
          Vorzeitig abrechnen
        </button>
      )}
    </>
  );
}
