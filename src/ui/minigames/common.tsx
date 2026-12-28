import { playerName, sips } from '../../game/engine';
import type { ClientAction, MiniGame, MiniMove, MiniResult, PlayerView } from '../../game/types';
import { Ico } from '../Icon';

export interface MiniProps<M extends MiniGame = MiniGame> {
  view: PlayerView;
  mini: M;
  send: (action: ClientAction) => void;
  /** Uhrzeit, korrigiert um die Abweichung zur Serveruhr */
  now: number;
  /** wie viel die Serveruhr der lokalen voraus ist */
  offset: number;
}

export function useMove(mini: MiniGame, send: (action: ClientAction) => void) {
  return (move: MiniMove) => send({ type: 'mini', miniId: mini.id, move });
}

export function Progress({ done, total, what }: { done: number; total: number; what: string }) {
  return (
    <p className="muted small">
      {done}/{total} {what}
    </p>
  );
}

export function ResultList({ view, result }: { view: PlayerView; result: MiniResult }) {
  const drinkers = Object.entries(result.sips).filter(([, n]) => n > 0);
  const givers = Object.entries(result.give).filter(([, n]) => n > 0);
  if (drinkers.length === 0 && givers.length === 0) return <p className="muted">Niemand trinkt.</p>;
  return (
    <ul className="announce-sips mini-result">
      {drinkers.map(([id, n]) => (
        <li key={`d${id}`} className={id === view.me ? 'me' : ''}>
          <span>{id === view.me ? 'Du' : playerName(view, id)}</span>
          <strong><Ico e="🍺" /> {sips(n)}</strong>
        </li>
      ))}
      {givers.map(([id, n]) => (
        <li key={`g${id}`} className={id === view.me ? 'me' : ''}>
          <span>{id === view.me ? 'Du' : playerName(view, id)}</span>
          <strong>verteilt {sips(n)}</strong>
        </li>
      ))}
    </ul>
  );
}

/** Kurzer Alarm: Vibration + Piepser (z. B. wenn bei Von A bis Z der Wecker klingelt). */
export function alarm() {
  navigator.vibrate?.([200, 100, 200, 100, 400]);
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    const now = ctx.currentTime;
    [0, 0.35, 0.7, 1.05].forEach((offset) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.0001, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.3, now + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.25);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.3);
    });
    window.setTimeout(() => ctx.close().catch(() => {}), 2000);
  } catch {
    /* ohne Ton */
  }
}
