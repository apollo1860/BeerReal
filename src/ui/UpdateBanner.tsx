import { useEffect, useState } from 'react';

const CHECK_MS = 60_000;

/**
 * Ein offener Tab lädt neue Versionen nicht von selbst. Wir fragen regelmäßig
 * /version.json ab und bieten bei einer neuen Version das Neuladen an
 * (der Spielstand bleibt erhalten – man ist danach wieder im selben Raum).
 */
export function UpdateBanner() {
  const [outdated, setOutdated] = useState(false);

  useEffect(() => {
    if (import.meta.env.DEV) return;
    let stopped = false;
    const check = async () => {
      try {
        const res = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) return;
        const { build } = (await res.json()) as { build?: string };
        if (!stopped && build && build !== __BUILD_ID__) setOutdated(true);
      } catch {
        // offline – egal
      }
    };
    void check();
    const t = window.setInterval(check, CHECK_MS);
    const onVisible = () => document.visibilityState === 'visible' && void check();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      stopped = true;
      window.clearInterval(t);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  if (!outdated) return null;
  return (
    <button className="update-banner" onClick={() => window.location.reload()}>
      Neue Version verfügbar · <strong>Neu laden</strong>
    </button>
  );
}
