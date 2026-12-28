import { useState } from 'react';
import { Ico } from './Icon';

/** Alter Weg, falls die Zwischenablage-API fehlt oder blockiert ist. */
function legacyCopy(text: string): boolean {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  ta.setSelectionRange(0, text.length);
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  ta.remove();
  return ok;
}

/**
 * Einladen: Auf dem Handy öffnet sich das Teilen-Menü (WhatsApp & Co.),
 * sonst wird kopiert. Klappt beides nicht, steht der Link zum Abschreiben da.
 */
export function InviteButton({ link, code }: { link: string; code: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'shared' | 'failed'>('idle');
  const canShare = typeof navigator.share === 'function';

  const flash = (s: typeof state) => {
    setState(s);
    if (s !== 'failed') window.setTimeout(() => setState('idle'), 2500);
  };

  const copy = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(link);
        return flash('copied');
      }
    } catch {
      // weiter mit dem alten Weg
    }
    flash(legacyCopy(link) ? 'copied' : 'failed');
  };

  const share = async () => {
    try {
      await navigator.share({ title: 'BeerReal', text: `Komm in meine BeerReal-Runde! Code: ${code}`, url: link });
      flash('shared');
    } catch (e) {
      // Abgebrochen → nichts tun; anderer Fehler → kopieren
      if ((e as Error)?.name !== 'AbortError') void copy();
    }
  };

  return (
    <div className="invite">
      <div className="row invite-buttons">
        {canShare && (
          <button className="btn primary" onClick={share}>
            <Ico e="📤" /> Einladen
          </button>
        )}
        <button className="btn ghost" onClick={copy}>
          <Ico e={state === 'copied' ? '✅' : '🔗'} /> {state === 'copied' ? 'Link kopiert!' : 'Link kopieren'}
        </button>
      </div>
      {state === 'failed' && (
        <div className="invite-fallback">
          <span className="muted small">Kopieren ging nicht – Link gedrückt halten und kopieren:</span>
          <input readOnly value={link} onFocus={(e) => e.currentTarget.select()} />
        </div>
      )}
    </div>
  );
}
