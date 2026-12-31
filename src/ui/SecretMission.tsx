import { DurationPicker } from './Wheel';
import { useEffect, useRef, useState } from 'react';
import { sips } from '../game/engine';
import type { ClientAction, SecretMission } from '../game/types';
import { Notification } from './Brand';
import { formatRemaining } from './Countdown';
import { Ico } from './Icon';
import { alarm } from './minigames/common';

interface Props {
  /** null = gerade keine Mission. Das Fenster sieht trotzdem genauso aus. */
  mission: SecretMission | null;
  now: number;
  send: (action: ClientAction) => void;
  onCollapse: () => void;
  /** Mission ist neu und wurde noch nicht gelesen */
  isNew?: boolean;
  /** Wird beim ersten Lesen aufgerufen */
  onRead?: () => void;
}

/**
 * Das Fenster ist immer da (gleicher lila Rahmen, mit oder ohne Mission).
 * Der Missionstext ist nur sichtbar, solange man den Finger draufhält.
 */
export function SecretMissionPanel({ mission, now, send, onCollapse, isNew, onRead }: Props) {
  const [revealed, setRevealed] = useState(false);
  const [confirming, setConfirming] = useState<null | boolean>(null);
  const show = () => {
    setRevealed(true);
    onRead?.();
  };
  const hide = () => setRevealed(false);

  // Ohne Mission: gleicher Rahmen (aus der Ferne nicht zu unterscheiden),
  // aber drinnen klar „nichts zu tun“ – kein Gedrückthalten, keine Knöpfe.
  if (!mission) {
    return (
      <section className="panel secret">
        <div className="kind-badge secret-badge"><Ico e="🤫" /> Geheim · nur du</div>
        <div className="secret-head">
          <Notification title="Keine Mission">
            <div className="muted small">Gerade nichts zu tun.</div>
          </Notification>
          <button className="icon-btn small" aria-label="Einklappen" title="Einklappen" onClick={onCollapse}>
            ▴
          </button>
        </div>
        <div className="secret-empty">
          <strong>Aktuell keine geheime Mission</strong>
          <span className="muted small">Sobald du eine bekommst, erscheint oben ein Hinweis und sie steht hier.</span>
        </div>
      </section>
    );
  }

  return (
    <section id="secret-mission" className={`panel secret ${isNew ? 'is-new' : ''}`}>
      <div className="secret-badges">
        <div className="kind-badge secret-badge"><Ico e="🤫" /> Geheim · nur du</div>
        {isNew && <span className="new-badge">Neu</span>}
      </div>
      <div className="secret-head">
        <Notification title="⚠️ Zeit für BeerReal. ⚠️">
          <div className="muted small">Nur für dich. Lass dich nicht erwischen.</div>
        </Notification>
        <button className="icon-btn small" aria-label="Einklappen" title="Einklappen" onClick={onCollapse}>
          ▴
        </button>
      </div>

      <div
        className={`secret-body ${revealed ? 'revealed' : ''}`}
        onPointerDown={show}
        onPointerUp={hide}
        onPointerLeave={hide}
        onPointerCancel={hide}
        onContextMenu={(e) => e.preventDefault()}
      >
        {revealed ? (
          <>
            <strong>
              <Ico e="🤫" /> Geheime Mission <span className="muted small">· seit {formatRemaining(now - mission.issuedAt)}</span>
            </strong>
            <p>{mission.text}</p>
            <p className="muted">
              Geschafft: {sips(mission.reward)} verteilen · Aufgeben oder erwischt: {sips(mission.penalty)} trinken
            </p>
          </>
        ) : (
          <span className="muted">Gedrückt halten zum Lesen</span>
        )}
      </div>

      <SelfTimer mission={mission} now={now} send={send} />

      {confirming === null ? (
        <div className="row">
          <button className="btn" onClick={() => setConfirming(true)}>
            <Ico e="✅" /> Geschafft
          </button>
          <button className="btn ghost" onClick={() => setConfirming(false)}>
            <Ico e="🏳️" /> Aufgeben
          </button>
        </div>
      ) : (
        <div className="row">
          <span className="grow">{confirming
              ? 'Wirklich geschafft? Die Mission wird für alle aufgedeckt.'
              : `Aufgeben (oder erwischt)? Du trinkst ${sips(mission.penalty)}.`}</span>
          <button
            className="btn"
            onClick={() => {
              send({ type: 'resolveMission', missionId: mission.id, success: confirming });
              setConfirming(null);
            }}
          >
            Ja
          </button>
          <button className="btn ghost" onClick={() => setConfirming(null)}>
            Nein
          </button>
        </div>
      )}
    </section>
  );
}


/**
 * Eigener Timer – gibt es bei jeder Mission, nutzen muss man ihn nicht.
 * Normal: Dauer frei wählen, jederzeit abbrechen und neu starten.
 * Mit fester Dauer (z. B. „5 Minuten nur Ja“): nur ein Versuch.
 */
function SelfTimer({ mission, now, send }: { mission: SecretMission; now: number; send: Props['send'] }) {
  const fixed = mission.selfTimer;
  const [choosing, setChoosing] = useState(false);
  const [confirmFixed, setConfirmFixed] = useState(false);
  const [pickSeconds, setPickSeconds] = useState(5 * 60);
  const started = mission.selfTimerStartedAt !== undefined && mission.timerSeconds !== undefined;
  const left = started ? mission.selfTimerStartedAt! + mission.timerSeconds! * 1000 - now : 0;
  const done = started && left <= 0;
  const wasRunning = useRef(started && left > 0);
  useEffect(() => {
    if (started && left > 0) wasRunning.current = true;
    if (done && wasRunning.current) {
      wasRunning.current = false;
      alarm();
    }
  }, [started, left, done]);

  const start = (seconds?: number) => {
    send({ type: 'startMissionTimer', missionId: mission.id, seconds });
    setChoosing(false);
    setConfirmFixed(false);
  };

  if (started) {
    return (
      <div className={`self-timer-run ${done ? 'done' : ''}`}>
        <Ico e="⏱" />
        <strong className="grow">{done ? 'Zeit um!' : `Noch ${formatRemaining(left)}`}</strong>
        {!fixed && (
          <button className="btn ghost small" onClick={() => send({ type: 'stopMissionTimer', missionId: mission.id })}>
            {done ? 'Weg' : 'Abbrechen'}
          </button>
        )}
      </div>
    );
  }

  if (fixed) {
    return confirmFixed ? (
      <div className="row self-timer">
        <span className="grow">Jetzt {formatRemaining(fixed * 1000)} starten? Nur ein Versuch.</span>
        <button className="btn primary" onClick={() => start()}>
          Los
        </button>
        <button className="btn ghost" onClick={() => setConfirmFixed(false)}>
          Noch nicht
        </button>
      </div>
    ) : (
      <button className="btn self-timer" onClick={() => setConfirmFixed(true)}>
        <Ico e="⏱" /> Timer starten ({formatRemaining(fixed * 1000)}) – wann du willst
      </button>
    );
  }

  return choosing ? (
    <div className="self-timer timer-picker">
      <DurationPicker seconds={pickSeconds} onChange={setPickSeconds} />
      <div className="timer-round-buttons">
        <button className="round-btn" onClick={() => setChoosing(false)}>
          Abbrechen
        </button>
        <button className="round-btn start" disabled={pickSeconds < 10} onClick={() => start(Math.min(3600, pickSeconds))}>
          Start
        </button>
      </div>
    </div>
  ) : (
    <button className="btn ghost self-timer" onClick={() => setChoosing(true)}>
      <Ico e="⏱" /> Timer stellen (optional)
    </button>
  );
}

/**
 * Eingeklappt: schmale, neutrale Leiste – immer gleich, egal ob gerade eine
 * Mission läuft (kein Zähler, keine Uhr).
 */
export function CollapsedMission({ onExpand, isNew }: { onExpand: () => void; isNew?: boolean }) {
  return (
    <button id="secret-mission" className={`collapsed-mission ${isNew ? 'is-new' : ''}`} aria-label="Nachricht aufklappen" onClick={onExpand}>
      <span><Ico e="📩" /> Deine Nachricht</span>
      {isNew && <span className="new-badge">Neu</span>}
      <span className="muted collapsed-time">▾</span>
    </button>
  );
}

const COLLAPSED_KEY = 'beerreal:mission-collapsed';

/** Merkt sich, ob das Missionsfenster eingeklappt ist (übersteht auch ein Neuladen). */
export function useCollapsed(): [boolean, (v: boolean) => void] {
  const [value, setValue] = useState(() => {
    try {
      return sessionStorage.getItem(COLLAPSED_KEY) === '1';
    } catch {
      return false;
    }
  });
  const set = (v: boolean) => {
    try {
      sessionStorage.setItem(COLLAPSED_KEY, v ? '1' : '0');
    } catch {
      // egal
    }
    setValue(v);
  };
  return [value, set];
}

/** Merkt sich, ob die aktuelle Mission schon einmal gelesen wurde. */
export function useMissionSeen(missionId: string | undefined): [boolean, () => void] {
  const key = missionId ? `beerreal:mission-seen:${missionId}` : null;
  const read = () => {
    try {
      return key ? sessionStorage.getItem(key) === '1' : true;
    } catch {
      return false;
    }
  };
  const [state, setState] = useState<{ key: string | null; seen: boolean }>(() => ({ key, seen: read() }));
  const seen = state.key === key ? state.seen : read();
  const mark = () => {
    if (!key || seen) return;
    try {
      sessionStorage.setItem(key, '1');
    } catch {
      // egal
    }
    setState({ key, seen: true });
  };
  return [seen, mark];
}

/**
 * Hinweis oben am Bildschirm, wenn eine neue Mission da ist – funktioniert
 * auch auf dem iPhone, wo Vibrieren nicht geht. Bewusst neutral formuliert.
 */
export function NewMissionToast({ onOpen, onClose }: { onOpen: () => void; onClose: () => void }) {
  useEffect(() => {
    const t = window.setTimeout(onClose, 10_000);
    return () => window.clearTimeout(t);
  }, [onClose]);
  return (
    <div className="mission-toast" role="status">
      <button className="mission-toast-main" onClick={onOpen}>
        <span className="mission-toast-icon"><Ico e="📩" /></span>
        <span>
          <strong>Neue Nachricht für dich</strong>
          <span className="muted small">Antippen zum Anzeigen</span>
        </span>
      </button>
      <button className="icon-btn small" aria-label="Schließen" onClick={onClose}>
        ✕
      </button>
    </div>
  );
}
