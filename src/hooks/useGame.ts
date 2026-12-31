import { clearNotes } from '../ui/Notes';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ClientAction, PlayerView } from '../game/types';
import { firebaseBackend, perTabIdentity } from '../net/firebase';
import { firebaseEnabled } from '../net/firebaseConfig';
import { localBackend } from '../net/local';
import { TEST_CODE, clearTestRoom, createTestRoom, resumeTestRoom } from '../net/bots';
import { clearDrafts } from '../net/drafts';
import type { GameBackend, RoomConnection, Session } from '../net/types';

export const backend: GameBackend = firebaseEnabled ? firebaseBackend : localBackend;
const SESSION_KEY = 'beerreal:session';
/** Nach so langer Zeit ohne Spiel nicht mehr automatisch in den alten Raum */
const SESSION_MAX_AGE_MS = 16 * 60 * 60_000;
const RETRY_MS = 3000;

/**
 * Mit Firebase bleibt die Sitzung auf dem Gerät (localStorage): Beendet iOS die App im
 * Hintergrund, geht es beim nächsten Öffnen im selben Raum weiter. Lokal/Testmodus
 * und mit ?tab: pro Tab (sessionStorage).
 */
function sessionStore(): Storage {
  return backend.kind === 'firebase' && !perTabIdentity() ? localStorage : sessionStorage;
}

function loadSession(): Session | null {
  try {
    const raw = sessionStore().getItem(SESSION_KEY) ?? sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as Session & { savedAt?: number };
    if (data.savedAt && Date.now() - data.savedAt > SESSION_MAX_AGE_MS) return null;
    return data;
  } catch {
    return null;
  }
}

function saveSession(session: Session | null) {
  try {
    if (session) sessionStore().setItem(SESSION_KEY, JSON.stringify({ ...session, savedAt: Date.now() }));
    else {
      sessionStore().removeItem(SESSION_KEY);
      sessionStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // egal
  }
}

/** Fehler, bei denen ein neuer Versuch nichts bringt */
const isFinal = (message: string) => /abgelaufen|existiert nicht|nicht gefunden|vorbei|voll|Namen gibt es/i.test(message);

export function useGame() {
  const [conn, setConn] = useState<RoomConnection | null>(null);
  const [view, setView] = useState<PlayerView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(() => loadSession() !== null);
  /** Wiederverbinden nach Reload/App-Neustart läuft (mit erneuten Versuchen) */
  const [reconnecting, setReconnecting] = useState<Session | null>(null);
  const connRef = useRef<RoomConnection | null>(null);

  const attach = useCallback((next: RoomConnection) => {
    connRef.current?.close();
    connRef.current = next;
    saveSession(next.session);
    next.subscribe(setView);
    next.onError(setError);
    setConn(next);
  }, []);

  const run = useCallback(
    async (fn: () => Promise<RoomConnection>) => {
      setBusy(true);
      setError(null);
      try {
        attach(await fn());
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        setBusy(false);
      }
    },
    [attach],
  );

  // Nach Reload / App-Neustart wieder verbinden – bei Netzproblemen immer wieder versuchen
  useEffect(() => {
    const session = loadSession();
    if (!session) return;
    let stopped = false;
    let timer = 0;
    const attempt = () => {
      window.clearTimeout(timer);
      if (stopped || connRef.current) return;
      (session.code === TEST_CODE ? Promise.resolve().then(() => resumeTestRoom(session)) : backend.resume(session))
        .then((c) => {
          if (stopped) return c.close();
          setReconnecting(null);
          setBusy(false);
          attach(c);
        })
        .catch((err: unknown) => {
          if (stopped) return;
          const message = err instanceof Error ? err.message : String(err);
          if (session.code === TEST_CODE || isFinal(message)) {
            saveSession(null);
            setReconnecting(null);
            setBusy(false);
            if (session.code !== TEST_CODE) setError(message);
            return;
          }
          setReconnecting(session);
          setBusy(false);
          timer = window.setTimeout(attempt, RETRY_MS);
        });
    };
    const now = () => {
      if (document.visibilityState === 'visible') attempt();
    };
    cancelRetry.current = () => {
      stopped = true;
      window.clearTimeout(timer);
      saveSession(null);
      setReconnecting(null);
    };
    attempt();
    window.addEventListener('online', attempt);
    document.addEventListener('visibilitychange', now);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      window.removeEventListener('online', attempt);
      document.removeEventListener('visibilitychange', now);
      connRef.current?.close();
    };
  }, [attach]);
  const cancelRetry = useRef<() => void>(() => {});

  const send = useCallback((action: ClientAction) => connRef.current?.send(action), []);

  const leave = useCallback(() => {
    const c = connRef.current;
    if (c) {
      // Eigene, nie geteilte Fotos dieses Raums weg. Verlässt der Host, ist das Spiel für
      // alle vorbei – dann werden auch die Fotos der Runde gelöscht, sie bleiben nicht gespeichert.
      void clearDrafts(c.session.code);
      clearNotes(c.session.code);
      if (c.session.isHost) void c.photos().clear().catch(console.error);
    }
    connRef.current?.send({ type: 'leave' });
    if (connRef.current?.session.code === TEST_CODE) clearTestRoom();
    connRef.current?.close();
    connRef.current = null;
    saveSession(null);
    setConn(null);
    setView(null);
  }, []);

  return {
    conn,
    view,
    error,
    busy,
    reconnecting,
    cancelReconnect: () => cancelRetry.current(),
    clearError: () => setError(null),
    createRoom: (name: string) => run(() => backend.createRoom(name)),
    joinRoom: (code: string, name: string) => run(() => backend.joinRoom(code, name)),
    startTest: (name: string, botNames: string[]) => run(async () => createTestRoom(name, botNames)),
    send,
    leave,
  };
}

/** Aktuelle Zeit (sekündlich), optional korrigiert um die Abweichung zur Serveruhr. */
export function useNow(offset = 0, intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(t);
  }, [intervalMs]);
  return now + offset;
}

/** Bildschirm während des Spiels anlassen (sonst schläft v. a. der Host ein). */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;
    const acquire = () => {
      if (document.visibilityState !== 'visible') return;
      navigator.wakeLock
        .request('screen')
        .then((l) => {
          if (cancelled) l.release();
          else lock = l;
        })
        .catch(() => {});
    };
    acquire();
    document.addEventListener('visibilitychange', acquire);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', acquire);
      lock?.release().catch(() => {});
    };
  }, [active]);
}
