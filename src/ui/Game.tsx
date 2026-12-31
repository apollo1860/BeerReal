import { MiniIntro } from './MiniIntro';
import { CameraSheet, DraftsPanel, PhotoGallery, useRoomPhotos } from './Photos';
import { WhiteboardSheet } from './Whiteboard';
import { NotesSheet } from './Notes';
import { Tour, tourDone } from './Tour';
import { useEffect, useRef, useState, useCallback } from 'react';
import { useNow, useWakeLock } from '../hooks/useGame';
import type { ClientAction, PlayerView } from '../game/types';
import type { RoomConnection } from '../net/types';
import { Announcements } from './Announcements';
import { Logo } from './Brand';
import { BotConnection } from '../net/bots';
import { TestPanel } from './TestPanel';
import { MiniGameView } from './minigames/MiniGameView';
import { MINI_GAMES } from '../game/minigames';
import { offersPaused } from '../game/engine';
import { CardView } from './CardView';
import { TimerDock, useTimerDock } from './Timers';
import { DistributeSheet } from './DistributeSheet';
import { Feed } from './Feed';
import { MyOffer, OpenOffers } from './Offers';
import { Scoreboard } from './Scoreboard';
import { CollapsedMission, SecretMissionPanel, useCollapsed, useMissionSeen, NewMissionToast } from './SecretMission';
import { Ico } from './Icon';

interface Props {
  view: PlayerView;
  conn: RoomConnection;
  send: (action: ClientAction) => void;
  onLeave: () => void;
}

export function Game({ view, conn, send, onLeave }: Props) {
  const now = useNow(conn.clockOffset());
  useWakeLock(true);
  const [menu, setMenu] = useState(false);
  const [exitOpen, setExitOpen] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(() => !tourDone());
  const [boardOpen, setBoardOpen] = useState(false);
  const [photos, photoStore] = useRoomPhotos(conn);
  const me = view.players.find((p) => p.id === view.me)!;
  const isHost = view.hostId === view.me;

  const mission = view.missions.find((m) => m.playerId === view.me && m.status === 'active') ?? null;
  const myOffer = view.offers.find((o) => o.playerId === view.me && (o.status === 'pending' || o.status === 'accepted')) ?? null;
  const distribution = view.distributions.find((d) => d.playerId === view.me) ?? null;
  const [missionCollapsed, setMissionCollapsed] = useCollapsed();
  const [missionSeen, markMissionSeen] = useMissionSeen(mission?.id);
  const missionIsNew = !!mission && !missionSeen;
  const [toastClosedFor, setToastClosedFor] = useState<string | null>(null);
  const showMissionToast = missionIsNew && toastClosedFor !== mission!.id;
  const closeMissionToast = useCallback(() => setToastClosedFor(mission?.id ?? null), [mission?.id]);
  const openMission = () => {
    setMissionCollapsed(false);
    markMissionSeen();
    closeMissionToast();
    window.setTimeout(() => document.getElementById('secret-mission')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
  };
  const timerDock = useTimerDock(view);
  const ruleTimers = (view.timers ?? []).filter(
    (t) => t.kind === 'rule' && t.endsAt !== null && (t.pausedLeft != null || t.endsAt > now) && (view.mini || t.cardId !== view.card?.id),
  );

  // Unauffällig vibrieren, wenn etwas Neues für mich da ist
  useBuzz(mission?.id, [80, 60, 80]);
  useBuzz(myOffer?.status === 'pending' ? `${myOffer.id}-${myOffer.round}` : undefined, [150]);

  const disconnected = !conn.session.isHost && Date.now() - conn.lastSeen() > 30_000;
  const offline = useOfflineFor(conn, 5000);

  return (
    <div className="screen game">
      <header className="topbar">
        <div className="topbar-side">
          <button className="icon-btn exit-btn" aria-label="Spiel beenden" title="Spiel beenden" onClick={() => setExitOpen(true)}>
            <Ico e="🚪" />
          </button>
          <span className="code-chip">{view.code}</span>
        </div>
        <div className="topbar-center">
          <Logo size="sm" />
          <span className="me-line">
            {me.name} · <Ico e="🍺" /> {me.stats.sipsDrunk}
          </span>
        </div>
        <div className="topbar-side right">
          <button className="icon-btn" aria-label="Notizen" title="Notizen" onClick={() => setNotesOpen(true)}>
            <Ico e="📝" />
          </button>
          <button className="icon-btn" aria-label="Whiteboard" title="Whiteboard" onClick={() => setBoardOpen(true)}>
            <Ico e="✏️" />
          </button>
          <button className="icon-btn" aria-label="Foto machen" title="Foto machen" onClick={() => setCameraOpen(true)}>
            <Ico e="📷" />
          </button>
          <button className="icon-btn" aria-label="Menü" onClick={() => setMenu(!menu)}>
            <Ico e="☰" />
          </button>
        </div>
      </header>

      {conn instanceof BotConnection && <TestPanel conn={conn} view={view} now={now} />}

      {offline ? (
        <div className="warning">
          <Ico e="⚠️" /> Keine Internetverbindung – das Spiel läuft weiter, du bist gleich automatisch zurück.
        </div>
      ) : (
        disconnected && (
          <div className="warning">
            <Ico e="⚠️" /> Der Host ist gerade nicht in der App. Sobald der Host zurück ist, geht es genau hier weiter – eure Eingaben gehen nicht verloren.
          </div>
        )
      )}

      {menu && (
        <section className="panel">
          <Scoreboard view={view} />
          {isHost && (!view.mini || view.mini.result) && (
            <div className="mini-start">
              <h3>Mini-Runde jetzt starten</h3>
              <div className="chips">
                {MINI_GAMES.filter((m) => view.players.length >= m.minPlayers).map((m) => (
                  <button
                    key={m.kind}
                    className="btn"
                    onClick={() => {
                      send({ type: 'startMini', kind: m.kind });
                      setMenu(false);
                    }}
                  >
                    <Ico e={m.icon} /> {m.name}
                  </button>
                ))}
              </div>
            </div>
          )}
          {isHost && (
            <button className="btn danger" onClick={() => confirm('Spiel für alle beenden?') && send({ type: 'end' })}>
              Spiel beenden
            </button>
          )}
          {isHost && import.meta.env.DEV && (
            <div className="row">
              <button className="btn ghost" onClick={() => send({ type: 'debugSpawn', what: 'mission' })}>
                <Ico e="🧪" /> Mission jetzt
              </button>
              <button className="btn ghost" onClick={() => send({ type: 'debugSpawn', what: 'offer' })}>
                <Ico e="🧪" /> Angebot jetzt
              </button>
            </div>
          )}
          <button
            className="btn ghost"
            onClick={() => {
              setMenu(false);
              setTourOpen(true);
            }}
          >
            <Ico e="💡" /> Anleitung
          </button>
          <button className="btn ghost" onClick={() => confirm('Raum wirklich verlassen?') && onLeave()}>
            Raum verlassen
          </button>
        </section>
      )}

      {/* Immer da – auch ohne Mission, damit ein Blick aufs Handy nichts verrät */}
      {!view.settings.missionsEnabled && !mission ? null : missionCollapsed ? (
        <CollapsedMission
          isNew={missionIsNew}
          onExpand={() => {
            setMissionCollapsed(false);
            markMissionSeen();
          }}
        />
      ) : (
        <SecretMissionPanel
          key={mission?.id ?? 'none'}
          mission={mission}
          now={now}
          send={send}
          isNew={missionIsNew}
          onRead={() => {
            markMissionSeen();
            closeMissionToast();
          }}
          onCollapse={() => setMissionCollapsed(true)}
        />
      )}
      {myOffer && <MyOffer offer={myOffer} now={now} paused={offersPaused(view)} send={send} />}

      <TimerDock timers={timerDock.dockTimers} now={now} send={send} />

      {ruleTimers.length > 0
        ? ruleTimers.map((t) => (
            <div key={t.id} className="rule-chip">
              <Ico e="📜" /> <span>{t.text.replace(/^Neue Regel[^:]*:\s*/, '')}</span>
            </div>
          ))
        : view.rule &&
          !view.timers && (
            <div className="rule-chip">
              <Ico e="📜" /> <span>{view.rule.text.replace(/^Neue Regel[^:]*:\s*/, '')}</span>
            </div>
          )}

      {(view.effects ?? []).filter((e) => e.cardId !== view.card?.id).map((e) => (
        <div key={e.id} className="rule-chip effect-chip">
          <Ico e="⏳" /> <span>{e.label} · {e.end === 'nextRule' ? 'bis zur nächsten Regel' : 'bis zur nächsten Karte'}</span>
        </div>
      ))}
      {(view.notices ?? []).map((n) => (
        <div key={n.id} className="notice-banner" role="status">
          <Ico e={n.icon} /> <span>{n.text}</span>
        </div>
      ))}

      {view.mini ? (
        <>
          <MiniIntro key={view.mini.id} id={view.mini.id} kind={view.mini.kind} />
          <MiniGameView view={view} mini={view.mini} send={send} now={now} offset={conn.clockOffset()} />
        </>
      ) : (
        view.card && (
          <CardView
            view={view}
            card={view.card}
            send={send}
            now={now}
            timer={timerDock.inCard}
            onDockTimer={() => view.card?.timerId && timerDock.dock(view.card.timerId)}
          />
        )
      )}

      <OpenOffers view={view} now={now} paused={offersPaused(view)} />
      <Feed view={view} />
      <DraftsPanel store={photoStore} room={view.code} />
      <PhotoGallery photos={photos} store={photoStore} me={view.me} isHost={isHost} collapsible />

      {tourOpen && !view.mini && <Tour view={view} onClose={() => setTourOpen(false)} />}
      {notesOpen && <NotesSheet room={view.code} onClose={() => setNotesOpen(false)} />}
      {boardOpen && <WhiteboardSheet store={photoStore} room={view.code} onClose={() => setBoardOpen(false)} />}
      {cameraOpen && <CameraSheet store={photoStore} room={view.code} onClose={() => setCameraOpen(false)} />}
      {exitOpen && (
        <div className="sheet-backdrop" onClick={() => setExitOpen(false)}>
          <section className="sheet exit-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="distribute-icon"><Ico e="🚪" /></div>
            {isHost ? (
              <>
                <h3>Spiel für alle beenden?</h3>
                <p className="muted">Alle sehen danach die Auswertung. Das lässt sich nicht rückgängig machen.</p>
                <button
                  className="btn danger big"
                  onClick={() => {
                    setExitOpen(false);
                    send({ type: 'end' });
                  }}
                >
                  Spiel für alle beenden
                </button>
              </>
            ) : (
              <>
                <h3>Spiel beenden</h3>
                <p className="muted">
                  Nur {view.players.find((p) => p.id === view.hostId)?.name ?? 'der Host'} (hat den Raum erstellt) kann das Spiel für alle
                  beenden. Du kannst den Raum aber selbst verlassen.
                </p>
              </>
            )}
            <button className="btn ghost" onClick={() => onLeave()}>
              Nur ich verlasse den Raum
            </button>
            <button className="btn ghost" onClick={() => setExitOpen(false)}>
              Weiterspielen
            </button>
          </section>
        </div>
      )}
      {showMissionToast && <NewMissionToast onOpen={openMission} onClose={closeMissionToast} />}
      <Announcements view={view} autoCloseMs={conn instanceof BotConnection ? 2500 : undefined} />
      {distribution && <DistributeSheet key={distribution.id} view={view} distribution={distribution} send={send} />}
    </div>
  );
}

function useBuzz(key: string | undefined, pattern: number[]) {
  const last = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (key && key !== last.current) navigator.vibrate?.(pattern);
    last.current = key;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}

/** true, wenn die Verbindung schon länger als ms weg ist (kurze Aussetzer nicht anzeigen). */
function useOfflineFor(conn: RoomConnection, ms: number) {
  const since = useRef<number | null>(null);
  const online = conn.isOnline();
  if (online) since.current = null;
  else since.current ??= Date.now();
  return !online && since.current !== null && Date.now() - since.current > ms;
}
