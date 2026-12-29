import { useEffect, useState } from 'react';
import { miniInfo } from '../game/minigames';
import type { MiniKind } from '../game/types';
import { Ico } from './Icon';

const DURATION_MS = 1700;
const seenKey = (id: string) => `beerreal:mini-intro:${id}`;

/**
 * Kurzes Intro vor jeder Mini-Runde (ca. 1,7 s). Läuft pro Runde nur einmal –
 * auch nach dem Neuladen nicht nochmal. Antippen überspringt es.
 */
export function MiniIntro({ id, kind }: { id: string; kind: MiniKind }) {
  const [show, setShow] = useState(() => {
    try {
      return sessionStorage.getItem(seenKey(id)) !== '1';
    } catch {
      return true;
    }
  });

  useEffect(() => {
    if (!show) return;
    try {
      sessionStorage.setItem(seenKey(id), '1');
    } catch {
      // egal
    }
    navigator.vibrate?.([40, 60, 40]);
    const t = window.setTimeout(() => setShow(false), DURATION_MS);
    return () => window.clearTimeout(t);
  }, [id, show]);

  if (!show) return null;
  const info = miniInfo(kind);
  return (
    <div className="mini-intro" onClick={() => setShow(false)} role="status">
      <div className="mini-intro-rays" />
      <div className="mini-intro-kicker">Mini-Runde!</div>
      <div className="mini-intro-icon">
        <Ico e={info.icon} />
      </div>
      <div className="mini-intro-name">{info.name}</div>
      <div className="mini-intro-tagline">{info.tagline}</div>
    </div>
  );
}
