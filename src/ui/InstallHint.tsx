import { useEffect, useState } from 'react';
import { Ico } from './Icon';

const KEY = 'beerreal:install-hint-dismissed';

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}

function standalone() {
  return window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
}

function isIos() {
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1);
}

/**
 * Tipp: BeerReal zum Home-Bildschirm hinzufügen – dann läuft es wie eine App
 * (ohne Browserleiste) und bleibt im Hintergrund zuverlässiger im Raum.
 */
export function InstallHint() {
  const [hidden, setHidden] = useState(() => {
    try {
      return standalone() || localStorage.getItem(KEY) === '1';
    } catch {
      return true;
    }
  });
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as InstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  const dismiss = () => {
    try {
      localStorage.setItem(KEY, '1');
    } catch {
      /* egal */
    }
    setHidden(true);
  };

  if (hidden) return null;
  const ios = isIos();
  if (!ios && !prompt && !/Android/.test(navigator.userAgent)) return null; // Desktop: kein Hinweis

  return (
    <section className="install-hint">
      <span className="install-icon"><Ico e="📱" /></span>
      <div className="grow">
        <strong>Tipp: Zum Home-Bildschirm hinzufügen</strong>
        <p className="muted small">
          {ios ? (
            <>
              Unten auf <Ico e="📤" /> <b>Teilen</b> tippen, dann <b>„Zum Home-Bildschirm“</b>. BeerReal läuft dann wie eine App – ohne
              Browserleiste.
            </>
          ) : prompt ? (
            'Dann läuft BeerReal wie eine App – ohne Browserleiste.'
          ) : (
            <>
              Im Browsermenü <b>⋮</b> auf <b>„Zum Startbildschirm hinzufügen“</b> tippen. BeerReal läuft dann wie eine App.
            </>
          )}
        </p>
        {prompt && (
          <button
            className="btn primary small"
            onClick={async () => {
              await prompt.prompt().catch(() => {});
              setPrompt(null);
              dismiss();
            }}
          >
            Hinzufügen
          </button>
        )}
      </div>
      <button className="icon-btn small" aria-label="Hinweis schließen" onClick={dismiss}>
        <Ico e="✕" />
      </button>
    </section>
  );
}
