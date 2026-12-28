import { UpdateBanner } from './ui/UpdateBanner';
import { useEffect } from 'react';
import { useGame } from './hooks/useGame';
import { Game } from './ui/Game';
import { Home } from './ui/Home';
import { Lobby } from './ui/Lobby';
import { Logo } from './ui/Brand';
import { Scoreboard } from './ui/Scoreboard';
import { PhotoGallery, useRoomPhotos } from './ui/Photos';
import type { RoomConnection } from './net/types';
import type { PlayerView } from './game/types';

export function App() {
  const game = useGame();
  const { view, conn, error, clearError } = game;

  useEffect(() => {
    if (!error) return;
    const t = window.setTimeout(clearError, 4000);
    return () => window.clearTimeout(t);
  }, [error, clearError]);

  let screen;
  if (!conn || !view) {
    screen = <Home busy={game.busy} onCreate={game.createRoom} onJoin={game.joinRoom} onTest={game.startTest} />;
  } else if (!view.players.some((p) => p.id === view.me)) {
    screen = (
      <div className="screen center">
        <p>Du bist nicht mehr in diesem Raum.</p>
        <button className="btn" onClick={game.leave}>Zurück</button>
      </div>
    );
  } else if (view.phase === 'lobby') {
    screen = <Lobby view={view} conn={conn} send={game.send} onLeave={game.leave} />;
  } else if (view.phase === 'playing') {
    screen = <Game view={view} conn={conn} send={game.send} onLeave={game.leave} />;
  } else {
    screen = (
      <div className="screen">
        <h1 className="center"><Logo /></h1>
        <h2>Spiel vorbei!</h2>
        <Scoreboard view={view} />
        <EndPhotos conn={conn} view={view} />
        <button className="btn" onClick={game.leave}>Neues Spiel</button>
      </div>
    );
  }

  return (
    <>
      <UpdateBanner />
      {screen}
      {error && (
        <div className="toast" role="alert" onClick={clearError}>
          {error}
        </div>
      )}
    </>
  );
}

function EndPhotos({ conn, view }: { conn: RoomConnection; view: PlayerView }) {
  const [photos, store] = useRoomPhotos(conn);
  if (photos.length === 0) return null;
  return <PhotoGallery photos={photos} store={store} me={view.me} isHost={view.hostId === view.me} />;
}
