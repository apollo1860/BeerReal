import { useEffect, useRef, useState } from 'react';
import type { ClientAction, GameTimer, PlayerView } from '../game/types';
import { Ico } from './Icon';

const HINT_KEY = 'beerreal:timer-hint';

function formatLeft(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  if (total < 60) return `${total}`;
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function durationLabel(ms: number) {
  const s = Math.round(ms / 1000);
  return s < 60 ? `${s} Sek.` : `${Math.round(s / 60)} Min.`;
}

/** Runder Timer: Ring läuft ab, in der Mitte die Restzeit. */
export function TimerRing({
  timer,
  now,
  size,
  onStart,
}: {
  timer: GameTimer;
  now: number;
  size: number;
  onStart?: () => void;
}) {
  const started = timer.endsAt !== null;
  const left = started ? timer.endsAt! - now : timer.durationMs;
  const done = started && left <= 0;
  const progress = started ? Math.max(0, Math.min(1, left / timer.durationMs)) : 1;
  const stroke = size > 80 ? 8 : 5;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;

  // Einmal vibrieren, wenn die Zeit um ist
  const buzzed = useRef(false);
  useEffect(() => {
    if (done && !buzzed.current) {
      buzzed.current = true;
      navigator.vibrate?.([200, 100, 200]);
    }
  }, [done]);

  return (
    <div
      className={`timer-ring ${done ? 'done' : ''} ${!started ? 'idle' : ''} ${left < 10_000 && !done && started ? 'urgent' : ''}`}
      style={{ width: size, height: size }}
      onClick={!started ? onStart : undefined}
      role={!started && onStart ? 'button' : undefined}
      aria-label={!started ? `${timer.label}: Timer starten` : `${timer.label}: noch ${formatLeft(left)}`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle className="timer-track" cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} />
        <circle
          className="timer-bar"
          cx={size / 2}
          cy={size / 2}
          r={r}
          strokeWidth={stroke}
          strokeDasharray={circ}
          strokeDashoffset={circ * (1 - progress)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div className="timer-center">
        {done ? (
          <strong>{size > 80 ? 'Zeit um!' : <Ico e="⏰" />}</strong>
        ) : started ? (
          <strong>{formatLeft(left)}</strong>
        ) : (
          <>
            <strong><Ico e="▶" /></strong>
            {size > 80 && <span>{durationLabel(timer.durationMs)}</span>}
          </>
        )}
      </div>
    </div>
  );
}

/**
 * Timer in der Karte. Lässt sich aus der Karte herausziehen – dann wandert er
 * nach oben in die Timer-Leiste und läuft dort weiter, auch bei der nächsten Karte.
 */
export function CardTimer({
  timer,
  now,
  send,
  onDock,
}: {
  timer: GameTimer;
  now: number;
  send: (a: ClientAction) => void;
  onDock: () => void;
}) {
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const [hint, setHint] = useState(() => {
    try {
      return localStorage.getItem(HINT_KEY) !== '1';
    } catch {
      return false;
    }
  });
  const closeHint = () => {
    setHint(false);
    try {
      localStorage.setItem(HINT_KEY, '1');
    } catch {
      // egal
    }
  };

  const onDown = (e: React.PointerEvent) => {
    start.current = { x: e.clientX, y: e.clientY };
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  };
  const onMove = (e: React.PointerEvent) => {
    if (!start.current) return;
    setDrag({ x: e.clientX - start.current.x, y: e.clientY - start.current.y });
  };
  const onUp = () => {
    const d = drag;
    start.current = null;
    setDrag(null);
    if (d && Math.hypot(d.x, d.y) > 60) {
      // Rausgezogen: ungestartete Timer starten dabei gleich mit
      if (timer.endsAt === null) send({ type: 'startTimer', timerId: timer.id });
      closeHint();
      onDock();
    } else if (timer.endsAt === null) {
      send({ type: 'startTimer', timerId: timer.id });
    }
  };

  return (
    <div className="card-timer">
      <div
        className={`card-timer-drag ${drag ? 'dragging' : ''}`}
        style={drag ? { transform: `translate(${drag.x}px, ${drag.y}px)` } : undefined}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={() => {
          start.current = null;
          setDrag(null);
        }}
      >
        <TimerRing timer={timer} now={now} size={112} />
      </div>
      <div className="card-timer-side">
        <span className="timer-label">{timer.label}</span>
        <span className="muted small">{timer.endsAt === null ? 'Antippen zum Starten' : 'Läuft für alle'}</span>
        <button className="btn ghost small" onClick={() => { closeHint(); onDock(); }}>
          <Ico e="↗" /> Rausziehen
        </button>
      </div>
      {hint && (
        <div className="timer-hint" onClick={closeHint}>
          <Ico e="💡" /> Zieh den Timer aus der Karte – er läuft oben weiter, auch wenn schon die nächste Karte dran ist. <u>Verstanden</u>
        </div>
      )}
    </div>
  );
}

/** Leiste oben mit allen herausgezogenen bzw. weiterlaufenden Timern. Ab 2 Timern mit Kurztext. */
export function TimerDock({ timers, now, send }: { timers: GameTimer[]; now: number; send: (a: ClientAction) => void }) {
  if (timers.length === 0) return null;
  const labels = timers.length >= 2;
  return (
    <div className="timer-dock">
      {timers.map((t) => (
        <div key={t.id} className="dock-item" title={t.text}>
          <TimerRing timer={t} now={now} size={54} onStart={() => send({ type: 'startTimer', timerId: t.id })} />
          {labels && <span className="dock-label">{t.label}</span>}
        </div>
      ))}
    </div>
  );
}

/** Welche Timer gerade in der Leiste stehen (statt in der Karte). Merkt sich, was ich rausgezogen habe. */
export function useTimerDock(view: PlayerView) {
  const [docked, setDocked] = useState<string[]>([]);
  const timers = view.timers ?? [];
  const cardTimerId = !view.mini && view.card?.timerId ? view.card.timerId : null;
  const inCard = cardTimerId && !docked.includes(cardTimerId) ? timers.find((t) => t.id === cardTimerId) ?? null : null;
  const dockTimers = timers.filter((t) => t.id !== inCard?.id && (t.endsAt !== null || docked.includes(t.id)));
  const dock = (id: string) => setDocked((d) => [...d.filter((x) => timers.some((t) => t.id === x)), id]);
  return { inCard, dockTimers, dock };
}
