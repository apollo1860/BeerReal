import { useEffect, useMemo, useState } from 'react';
import { playerName, sips } from '../../game/engine';
import { HORSE_BETS, LANE_COLORS, LANE_TEXT, MAX_STAKE, betLabel, betWon, buildRace, possibleGain } from '../../game/minigames/horses';
import type { HorseBetType, HorsesMini } from '../../game/types';
import { Progress, useMove, type MiniProps } from './common';
import { Ico } from '../Icon';

const fmtOdd = (n: number) => n.toFixed(2).replace('.', ',');

export function HorsesView(props: MiniProps<HorsesMini>) {
  const { mini } = props;
  if (mini.phase === 'bet') return <Betting {...props} />;
  return <Race {...props} />;
}

function Betting({ view, mini, send }: MiniProps<HorsesMini>) {
  const move = useMove(mini, send);
  const isHost = view.hostId === view.me;
  const myBet = mini.bets[view.me] || null;
  const [pick, setPick] = useState<string | null>(myBet?.pick ?? null);
  const [stake, setStake] = useState(myBet?.stake ?? 2);
  const placed = Object.keys(mini.bets).length;

  return (
    <>
      <p className="card-text"><Ico e="🏇" /> {mini.race}</p>
      <p className="muted small">
        Tippe auf eine Quote. Gewinnt deine Wette, verteilst du Einsatz × Quote (max. 20). Verlierst du, trinkst du deinen Einsatz.
      </p>
      <table className="odds">
        <thead>
          <tr>
            <th />
            {(Object.keys(HORSE_BETS) as HorseBetType[]).map((t) => (
              <th key={t}>{HORSE_BETS[t]}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {mini.horses.map((h, i) => (
            <tr key={h.name}>
              <td>
                <span className="lane-chip" style={{ background: LANE_COLORS[i], color: LANE_TEXT[i] }}>
                  {i + 1}
                </span>{' '}
                {h.name}
              </td>
              {(Object.keys(HORSE_BETS) as HorseBetType[]).map((t) => {
                const key = `${t}${i}`;
                return (
                  <td key={key}>
                    <button className={`odd ${pick === key ? 'active' : ''}`} onClick={() => setPick(key)}>
                      {fmtOdd(mini.odds[key])}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="stake">
        <span>Einsatz</span>
        <button className="icon-btn small" disabled={stake <= 1} onClick={() => setStake(stake - 1)}>
          −
        </button>
        <strong>{sips(stake)}</strong>
        <button className="icon-btn small" disabled={stake >= MAX_STAKE} onClick={() => setStake(stake + 1)}>
          +
        </button>
      </div>
      {pick && (
        <p className="muted small">
          {betLabel(mini.horses, pick)} · möglicher Gewinn: {sips(possibleGain(mini.odds, { pick, stake }))} verteilen
        </p>
      )}
      <button className="btn primary" disabled={!pick} onClick={() => pick && move({ a: 'bet', pick, stake })}>
        {myBet ? 'Wette ändern' : 'Wette abgeben'}
      </button>
      {myBet && (
        <p className="mini-note">
          <Ico e="✅" /> {betLabel(mini.horses, myBet.pick)} mit {sips(myBet.stake)}
        </p>
      )}
      <Progress done={placed} total={view.players.length} what="haben gewettet" />
      {isHost && placed > 0 && placed < view.players.length && (
        <button className="btn ghost" onClick={() => move({ a: 'race' })}>
          Rennen jetzt starten
        </button>
      )}
    </>
  );
}

function Race({ view, mini, offset }: MiniProps<HorsesMini>) {
  const plan = useMemo(() => buildRace(mini.seed, mini.horses), [mini.seed, mini.horses]);
  const [t, setT] = useState(0);
  const finished = mini.phase === 'result';

  useEffect(() => {
    if (finished) {
      setT(plan.end);
      return;
    }
    let frame = 0;
    const loop = () => {
      setT((Date.now() + offset - (mini.raceStartAt ?? 0)) / 1000);
      frame = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(frame);
  }, [finished, plan, offset, mini.raceStartAt]);

  const note = [...plan.notes].reverse().find((n) => n.t <= t);
  const standing = plan.standing(Math.max(0, t));

  return (
    <>
      <p className="card-text"><Ico e="🏇" /> {mini.race}</p>
      <div className="track">
        {mini.horses.map((h, i) => {
          const x = Math.max(0, Math.min(1.06, plan.pos(i, Math.max(0, t))));
          return (
            <div key={h.name} className="lane">
              <span className="horse" style={{ left: `calc((100% - var(--horse-w)) * ${x / 1.06})` }}>
                <span className="lane-chip" style={{ background: LANE_COLORS[i], color: LANE_TEXT[i] }}>
                  {i + 1}
                </span>
                <Ico e="🏇" />
              </span>
            </div>
          );
        })}
        <span className="finish-line" />
      </div>
      <p className="mini-note">{t < 0 ? 'Gleich geht’s los …' : (note?.text ?? '')}</p>
      <ol className="mini-list standing">
        {standing.slice(0, 3).map((i) => (
          <li key={i}>{mini.horses[i].name}</li>
        ))}
      </ol>
      {finished && (
        <ul className="mini-list">
          {Object.entries(mini.bets).map(([pid, bet]) => {
            const won = betWon(bet.pick, mini.order ?? plan.order);
            return (
              <li key={pid}>
                <Ico e={won ? '🤑' : '🍺'} /> {pid === view.me ? 'Du' : playerName(view, pid)}: {betLabel(mini.horses, bet.pick)} ({sips(bet.stake)}) –{' '}
                {won ? `verteilt ${sips(possibleGain(mini.odds, bet))}` : `trinkt ${sips(bet.stake)}`}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
