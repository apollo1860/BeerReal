import { useState } from 'react';
import { sips } from '../game/engine';
import type { ClientAction, SecretMission } from '../game/types';
import { Notification } from './Brand';
import { formatRemaining } from './Countdown';
import { Ico } from './Icon';

interface Props {
  mission: SecretMission;
  now: number;
  send: (action: ClientAction) => void;
  onCollapse: () => void;
}

/**
 * Bewusst unauffällig: Der Inhalt ist nur sichtbar, solange man den Finger
 * draufhält – so kann niemand über die Schulter mitlesen.
 */
export function SecretMissionPanel({ mission, now, send, onCollapse }: Props) {
  const [revealed, setRevealed] = useState(false);
  const [confirming, setConfirming] = useState<null | boolean>(null);

  const show = () => setRevealed(true);
  const hide = () => setRevealed(false);

  return (
    <section className="panel secret">
      <div className="kind-badge secret-badge"><Ico e="🤫" /> Geheim · nur du</div>
      <div className="secret-head">
        <Notification title="⚠️ Zeit für BeerReal. ⚠️" right={<span className="muted small">seit {formatRemaining(now - mission.issuedAt)}</span>}>
          <div className="muted small">Nur für dich. Kein Zeitlimit – lass dich nicht erwischen.</div>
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
            <strong><Ico e="🤫" /> Geheime Mission</strong>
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
          <button className="btn" onClick={() => send({ type: 'resolveMission', missionId: mission.id, success: confirming })}>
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
 * Eingeklappte Mission: schmale, neutrale Leiste an derselben Stelle –
 * verrät nichts über den Inhalt, ist aber gut wiederzufinden.
 */
export function CollapsedMission({ mission, now, onExpand }: { mission: SecretMission; now: number; onExpand: () => void }) {
  return (
    <button className="collapsed-mission" aria-label="Nachricht aufklappen" onClick={onExpand}>
      <span><Ico e="📩" /> Deine Nachricht</span>
      <span className="collapsed-time">seit {formatRemaining(now - mission.issuedAt)}</span>
      <span className="muted">▾</span>
    </button>
  );
}

/** Merkt sich pro Mission, ob sie eingeklappt ist (übersteht auch ein Neuladen). */
export function useCollapsed(missionId: string | undefined): [boolean, (v: boolean) => void] {
  const key = missionId ? `beerreal:collapsed:${missionId}` : null;
  const read = () => {
    try {
      return key ? sessionStorage.getItem(key) === '1' : false;
    } catch {
      return false;
    }
  };
  const [state, setState] = useState<{ key: string | null; value: boolean }>(() => ({ key, value: read() }));
  const value = state.key === key ? state.value : read();
  const set = (v: boolean) => {
    try {
      if (key) sessionStorage.setItem(key, v ? '1' : '0');
    } catch {
      // egal
    }
    setState({ key, value: v });
  };
  return [value, set];
}
