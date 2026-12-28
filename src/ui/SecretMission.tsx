import { useState } from 'react';
import { sips } from '../game/engine';
import type { ClientAction, SecretMission } from '../game/types';
import { Notification } from './Brand';
import { formatRemaining } from './Countdown';
import { Ico } from './Icon';

interface Props {
  /** null = gerade keine Mission. Das Fenster sieht trotzdem genauso aus. */
  mission: SecretMission | null;
  now: number;
  send: (action: ClientAction) => void;
  onCollapse: () => void;
}

/**
 * Das Fenster ist immer da (gleicher lila Rahmen, mit oder ohne Mission).
 * Der Missionstext ist nur sichtbar, solange man den Finger draufhält.
 */
export function SecretMissionPanel({ mission, now, send, onCollapse }: Props) {
  const [revealed, setRevealed] = useState(false);
  const [confirming, setConfirming] = useState<null | boolean>(null);
  const show = () => setRevealed(true);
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
          <span className="muted small">Sobald du eine bekommst, vibriert dein Handy und sie erscheint hier.</span>
        </div>
      </section>
    );
  }

  return (
    <section className="panel secret">
      <div className="kind-badge secret-badge"><Ico e="🤫" /> Geheim · nur du</div>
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
 * Eingeklappt: schmale, neutrale Leiste – immer gleich, egal ob gerade eine
 * Mission läuft (kein Zähler, keine Uhr).
 */
export function CollapsedMission({ onExpand }: { onExpand: () => void }) {
  return (
    <button className="collapsed-mission" aria-label="Nachricht aufklappen" onClick={onExpand}>
      <span><Ico e="📩" /> Deine Nachricht</span>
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
