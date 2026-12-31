import { useEffect, useRef, useState } from 'react';
import { playerName } from '../../game/engine';
import {
  CHALLENGE_CONFIG,
  MEMORY_SYMBOLS,
  formatDiff,
  formatValue,
  rankChallenge,
  solution,
} from '../../game/minigames/challenge';
import type { ChallengeMini, ChallengePuzzle } from '../../game/types';
import { Ico } from '../Icon';
import { Progress, useMove, type MiniProps } from './common';

/**
 * Addieren, Geld zählen, Memory, Bierglas füllen, Time Stop:
 * Alle spielen gleichzeitig auf dem eigenen Handy.
 */
export function ChallengeView(props: MiniProps<ChallengeMini>) {
  const { view, mini, send, now } = props;
  const move = useMove(mini, send);
  const isHost = view.me === view.hostId;
  const done = Object.keys(mini.answers).length;
  const mine = mini.answers[view.me];
  const submitted = typeof mine === 'number';

  if (mini.phase === 'result') return <ChallengeResult {...props} />;

  return (
    <>
      <p className="muted">{RULES[mini.kind]}</p>
      {submitted ? (
        <div className="ch-done">
          <Ico e="✅" /> Abgegeben – warte auf die anderen.
        </div>
      ) : (
        <Play puzzle={mini.puzzle} id={mini.id} onSubmit={(value) => move({ a: 'submit', value })} />
      )}
      <Progress done={done} total={view.players.length} what="fertig" />
      {mini.lastCallAt !== null && (
        <p className="ch-lastcall">Noch {Math.max(0, Math.ceil((mini.lastCallAt - now) / 1000))} s für den Letzten!</p>
      )}
      {isHost && done > 0 && (
        <button className="btn ghost" onClick={() => move({ a: 'resolve' })}>
          Jetzt auflösen
        </button>
      )}
    </>
  );
}

const RULES: Record<ChallengeMini['kind'], string> = {
  addition: `Du siehst ${CHALLENGE_CONFIG.showSeconds} Sekunden lang eine Rechnung. Danach das Ergebnis eintippen. Wer am weitesten daneben liegt, trinkt.`,
  money: `Du siehst ${CHALLENGE_CONFIG.showSeconds} Sekunden lang einen Haufen Münzen. Danach den Betrag eintippen. Wer am weitesten daneben liegt, trinkt.`,
  memory: `Finde alle ${CHALLENGE_CONFIG.memoryPairs} Paare so schnell wie möglich. Wer am längsten braucht, trinkt.`,
  beerfill: 'Halte das Glas gedrückt, um einzuschenken. Wer am weitesten von der Zielmenge weg ist, trinkt.',
  timestop: 'Starte die Uhr und stopp sie blind genau bei der Zielzeit. Wer am weitesten daneben liegt, trinkt.',
};

function Play({ puzzle, id, onSubmit }: { puzzle: ChallengePuzzle; id: string; onSubmit: (v: number) => void }) {
  switch (puzzle.kind) {
    case 'addition':
    case 'money':
      return <LookThenType puzzle={puzzle} id={id} onSubmit={onSubmit} />;
    case 'memory':
      return <MemoryGame puzzle={puzzle} id={id} onSubmit={onSubmit} />;
    case 'beerfill':
      return <BeerFill target={puzzle.target} onSubmit={onSubmit} />;
    case 'timestop':
      return <TimeStop target={puzzle.target} onSubmit={onSubmit} />;
  }
}

/** Merkt sich pro Runde, wann man gestartet hat (gegen „Neu laden und nochmal schauen“). */
function useStartedAt(id: string): [number | null, () => number] {
  const key = `beerreal:challenge:${id}`;
  const [at, setAt] = useState<number | null>(() => {
    try {
      const v = sessionStorage.getItem(key);
      return v ? Number(v) : null;
    } catch {
      return null;
    }
  });
  const start = () => {
    const t = Date.now();
    try {
      sessionStorage.setItem(key, String(t));
    } catch {
      // egal
    }
    setAt(t);
    return t;
  };
  return [at, start];
}

function useTicker(active: boolean, ms = 100) {
  const [, setN] = useState(0);
  useEffect(() => {
    if (!active) return;
    const t = window.setInterval(() => setN((n) => n + 1), ms);
    return () => window.clearInterval(t);
  }, [active, ms]);
}

// ---------------------------------------------------------------- Addieren & Geld zählen

function LookThenType({
  puzzle,
  id,
  onSubmit,
}: {
  puzzle: Extract<ChallengePuzzle, { kind: 'addition' | 'money' }>;
  id: string;
  onSubmit: (v: number) => void;
}) {
  const [startedAt, start] = useStartedAt(id);
  const showMs = CHALLENGE_CONFIG.showSeconds * 1000;
  const left = startedAt === null ? showMs : Math.max(0, startedAt + showMs - Date.now());
  const showing = startedAt !== null && left > 0;
  useTicker(showing);

  if (startedAt === null) {
    return (
      <button className="btn primary big" onClick={start}>
        Start – {CHALLENGE_CONFIG.showSeconds} Sekunden
      </button>
    );
  }
  if (showing) {
    return (
      <div className="ch-look">
        <div className="ch-bar">
          <span style={{ width: `${(left / showMs) * 100}%` }} />
        </div>
        {puzzle.kind === 'addition' ? <Equation nums={puzzle.nums} /> : <Coins coins={puzzle.coins} />}
      </div>
    );
  }
  return <NumPad money={puzzle.kind === 'money'} onSubmit={onSubmit} />;
}

function Equation({ nums, total }: { nums: number[]; total?: number }) {
  return (
    <div className="ch-equation">
      {nums.map((n, i) => (
        <span key={i}>
          {i === 0 ? (n < 0 ? '−' : '') : n < 0 ? ' − ' : ' + '}
          {Math.abs(n)}
        </span>
      ))}
      {total !== undefined && <strong> = {total}</strong>}
    </div>
  );
}

const coinLabel = (v: number) => (v >= 100 ? `${v / 100}€` : `${v}`);
const coinClass = (v: number) => (v <= 5 ? 'copper' : v <= 50 ? 'gold' : v === 100 ? 'euro1' : 'euro2');
const coinSize: Record<number, number> = { 1: 34, 2: 38, 5: 42, 10: 40, 20: 44, 50: 48, 100: 46, 200: 50 };

function Coins({ coins }: { coins: number[] }) {
  return (
    <div className="ch-coins">
      {coins.map((v, i) => (
        <span key={i} className={`coin ${coinClass(v)}`} style={{ width: coinSize[v], height: coinSize[v] }}>
          {coinLabel(v)}
        </span>
      ))}
    </div>
  );
}

function NumPad({ money, onSubmit }: { money: boolean; onSubmit: (v: number) => void }) {
  const [raw, setRaw] = useState('');
  const [neg, setNeg] = useState(false);
  const digits = raw.replace(/^0+(?=\d)/, '');
  const value = (neg ? -1 : 1) * (Number(digits) || 0);
  const display = money
    ? `${Math.floor((Number(digits) || 0) / 100)},${String((Number(digits) || 0) % 100).padStart(2, '0')} €`
    : `${neg ? '−' : ''}${digits || '0'}`;
  const press = (d: string) => setRaw((r) => (r.length >= (money ? 5 : 4) ? r : r + d));
  return (
    <div className="ch-input">
      <div className="ch-display">{display}</div>
      <div className="numpad">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
          <button key={d} className="btn" onClick={() => press(d)}>
            {d}
          </button>
        ))}
        {money ? (
          <button className="btn" onClick={() => setRaw('')}>
            C
          </button>
        ) : (
          <button className="btn" onClick={() => setNeg((n) => !n)}>
            ±
          </button>
        )}
        <button className="btn" onClick={() => press('0')}>
          0
        </button>
        <button className="btn" onClick={() => setRaw((r) => r.slice(0, -1))} aria-label="Löschen">
          ⌫
        </button>
      </div>
      <button className="btn primary big" onClick={() => onSubmit(value)}>
        Abgeben
      </button>
    </div>
  );
}

// ---------------------------------------------------------------- Memory

function MemoryGame({
  puzzle,
  id,
  onSubmit,
}: {
  puzzle: Extract<ChallengePuzzle, { kind: 'memory' }>;
  id: string;
  onSubmit: (v: number) => void;
}) {
  const [startedAt, start] = useStartedAt(id);
  const [open, setOpen] = useState<number[]>([]);
  const [found, setFound] = useState<number[]>([]);
  const [wrong, setWrong] = useState(false);
  const sent = useRef(false);
  const limit = CHALLENGE_CONFIG.memoryLimitSeconds;
  const elapsed = startedAt === null ? 0 : (Date.now() - startedAt) / 1000;
  useTicker(startedAt !== null, 200);

  const pairs = found.length / 2;
  const finish = (seconds: number, pairsFound: number) => {
    if (sent.current) return;
    sent.current = true;
    const missing = CHALLENGE_CONFIG.memoryPairs - pairsFound;
    onSubmit(seconds + missing * CHALLENGE_CONFIG.memoryMissingPenalty);
  };

  useEffect(() => {
    if (startedAt !== null && elapsed >= limit) finish(limit, pairs);
  });

  if (startedAt === null) {
    return (
      <button className="btn primary big" onClick={start}>
        Start
      </button>
    );
  }

  const flip = (i: number) => {
    if (wrong || open.includes(i) || found.includes(i) || open.length >= 2) return;
    const next = [...open, i];
    setOpen(next);
    if (next.length < 2) return;
    const [a, b] = next;
    if (puzzle.deck[a] === puzzle.deck[b]) {
      const nowFound = [...found, a, b];
      window.setTimeout(() => {
        setFound(nowFound);
        setOpen([]);
        if (nowFound.length === puzzle.deck.length) finish((Date.now() - startedAt) / 1000, nowFound.length / 2);
      }, 250);
    } else {
      setWrong(true);
      window.setTimeout(() => {
        setOpen([]);
        setWrong(false);
      }, 700);
    }
  };

  return (
    <div className="ch-memory">
      <div className="ch-memory-head">
        <span>
          {pairs}/{CHALLENGE_CONFIG.memoryPairs} Paare
        </span>
        <strong>{Math.min(elapsed, limit).toFixed(1).replace('.', ',')} s</strong>
      </div>
      <div className="memory-grid">
        {puzzle.deck.map((sym, i) => {
          const shown = open.includes(i) || found.includes(i);
          return (
            <button
              key={i}
              className={`memory-card ${shown ? 'shown' : ''} ${found.includes(i) ? 'found' : ''} ${wrong && open.includes(i) ? 'wrong' : ''}`}
              onClick={() => flip(i)}
              aria-label={shown ? sym : 'verdeckte Karte'}
            >
              {shown ? (
                <span style={{ color: MEMORY_COLORS[MEMORY_SYMBOLS.indexOf(sym) % MEMORY_COLORS.length] }}>
                  <Ico e={sym} />
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const MEMORY_COLORS = ['#ffd60a', '#ff9f0a', '#30d158', '#64d2ff', '#bf5af2', '#ff453a', '#ff6482', '#ac8e68', '#5e5ce6'];

// ---------------------------------------------------------------- Bierglas füllen

function BeerFill({ target, onSubmit }: { target: number; onSubmit: (v: number) => void }) {
  const [fill, setFill] = useState(0);
  const [holding, setHolding] = useState(false);
  const fillRef = useRef(0);
  const last = useRef(0);

  useEffect(() => {
    if (!holding) return;
    let raf = 0;
    last.current = performance.now();
    const step = (t: number) => {
      const dt = (t - last.current) / 1000;
      last.current = t;
      fillRef.current = Math.min(CHALLENGE_CONFIG.beerMax, fillRef.current + dt * CHALLENGE_CONFIG.beerRate);
      setFill(fillRef.current);
      if (fillRef.current >= CHALLENGE_CONFIG.beerMax) setHolding(false);
      else raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [holding]);

  const stop = () => setHolding(false);
  return (
    <div className="ch-beer">
      <div className="ch-target">
        Ziel: <strong>{formatValue('beerfill', target)}</strong>
      </div>
      <div
        className={`beer-glass ${holding ? 'pouring' : ''} ${fill > 0 ? 'filled' : ''}`}
        onPointerDown={(e) => {
          e.preventDefault();
          (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
          setHolding(true);
        }}
        onPointerUp={stop}
        onPointerCancel={stop}
        onPointerLeave={stop}
        onContextMenu={(e) => e.preventDefault()}
      >
        <span className="beer-stream" />
        {/* Bier steigt sichtbar, mit Schaumkrone und Blasen */}
        <span className="beer-inner">
          <span className="beer-liquid" style={{ height: `${(fill / CHALLENGE_CONFIG.beerMax) * 100}%` }}>
            <span className="beer-head" />
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <span key={i} className="beer-bubble" style={{ left: `${14 + i * 14}%`, animationDelay: `${(i * 0.23) % 0.9}s` }} />
            ))}
          </span>
        </span>
        <span className="beer-scale">1 l</span>
      </div>
      <p className="muted small">
        {holding ? 'Läuft …' : fill > 0 ? 'Loslassen und nochmal halten zum Nachschenken.' : 'Gedrückt halten zum Einschenken.'}
      </p>
      <button className="btn primary big" disabled={holding || fill === 0} onClick={() => onSubmit(fillRef.current)}>
        Fertig
      </button>
    </div>
  );
}

// ---------------------------------------------------------------- Time Stop

function TimeStop({ target, onSubmit }: { target: number; onSubmit: (v: number) => void }) {
  const [startAt, setStartAt] = useState<number | null>(null);
  return (
    <div className="ch-timestop">
      <div className="ch-target">
        Ziel: <strong>{formatValue('timestop', target)}</strong>
      </div>
      <div className={`ts-face ${startAt !== null ? 'running' : ''}`}>
        <Ico e="⏱" />
        <span>{startAt !== null ? 'Läuft … (verdeckt)' : 'Bereit'}</span>
      </div>
      {startAt === null ? (
        <button className="btn primary big" onClick={() => setStartAt(performance.now())}>
          Start
        </button>
      ) : (
        <button className="btn danger big" onClick={() => onSubmit((performance.now() - startAt) / 1000)}>
          Stopp
        </button>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Ergebnis

function ChallengeResult({ view, mini }: MiniProps<ChallengeMini>) {
  const ranking = rankChallenge(
    mini,
    view.players.map((p) => p.id),
  );
  const p = mini.puzzle;
  return (
    <div className="ch-result">
      {p.kind === 'addition' && <Equation nums={p.nums} total={solution(p)} />}
      {p.kind === 'money' && (
        <>
          <Coins coins={p.coins} />
          <p className="ch-solution">
            Richtig: <strong>{formatValue('money', solution(p))}</strong>
          </p>
        </>
      )}
      {(p.kind === 'beerfill' || p.kind === 'timestop') && (
        <p className="ch-solution">
          Ziel: <strong>{formatValue(p.kind, p.target)}</strong>
        </p>
      )}
      <ol className="ch-ranking">
        {ranking.rows.map((r) => (
          <li
            key={r.id}
            className={`${ranking.winners.includes(r.id) ? 'win' : ''} ${ranking.losers.includes(r.id) ? 'lose' : ''} ${r.id === view.me ? 'me' : ''}`}
          >
            <span>{r.id === view.me ? 'Du' : playerName(view, r.id)}</span>
            <span>{r.value === null ? 'nichts abgegeben' : formatValue(mini.kind, r.value)}</span>
            {mini.kind !== 'memory' && <span className="muted">{r.diff === null ? '' : formatDiff(mini.kind, r.diff)}</span>}
          </li>
        ))}
      </ol>
    </div>
  );
}
