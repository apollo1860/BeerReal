import { useEffect, useRef, useState } from 'react';
import { playerName } from '../../game/engine';
import { timelineCorrect } from '../../game/minigames';
import type { SongCard, TimelineMini } from '../../game/types';
import { Progress, useMove, type MiniProps } from './common';
import { findPreview } from './music';
import { Ico, IconText } from '../Icon';

const LABEL = { earlier: '⬅️ Früher', later: 'Später ➡️' } as const;

export function TimelineView({ view, mini, send }: MiniProps<TimelineMini>) {
  const move = useMove(mini, send);
  const isHost = view.hostId === view.me;
  const prev = mini.songs[mini.index - 1];
  const current = mini.songs[mini.index];
  const revealed = mini.phase !== 'guess';
  const guessed = Object.keys(mini.guesses).length;
  const myGuess = mini.guesses[view.me];
  const correct = revealed && current ? timelineCorrect(mini) : null;

  return (
    <>
      <p className="muted small">
        Lied {mini.index} von {mini.rounds} · Wer falsch liegt, trinkt einen Schluck.
      </p>
      {prev && <SongRow song={prev} label="Lied davor" />}
      {revealed && current ? (
        <SongRow song={current} label="Dieses Lied" highlight />
      ) : (
        <div className="song mystery">
          <span className="song-year">?</span>
          <span className="grow">Erschien das Lied, das gerade läuft, früher oder später als {prev?.year}?</span>
        </div>
      )}

      {isHost && mini.phase === 'guess' && current && current.title && <HostPlayer song={current} />}
      {!isHost && mini.phase === 'guess' && <p className="muted small"><Ico e="🔊" /> Die Musik läuft beim Host.</p>}

      {mini.phase === 'guess' && (
        <>
          <div className="row">
            {(['earlier', 'later'] as const).map((g) => (
              <button key={g} className={`btn ${myGuess === g ? 'primary' : ''}`} onClick={() => move({ a: 'guess', guess: g })}>
                <IconText text={LABEL[g]} />
              </button>
            ))}
          </div>
          <Progress done={guessed} total={view.players.length} what="haben getippt" />
          {isHost && guessed > 0 && (
            <button className="btn ghost" onClick={() => move({ a: 'reveal' })}>
              Jetzt auflösen
            </button>
          )}
        </>
      )}

      {mini.phase === 'reveal' && correct && (
        <>
          <p className="mini-note">
            Richtig war: <strong><IconText text={LABEL[correct]} /></strong>
          </p>
          <ul className="mini-list">
            {view.players.map((p) => {
              const g = mini.guesses[p.id];
              return (
                <li key={p.id}>
                  <Ico e={g === correct ? '✅' : '🍺'} /> {p.id === view.me ? 'Du' : p.name}: {g ? <IconText text={LABEL[g]} /> : 'nicht getippt'}
                </li>
              );
            })}
          </ul>
          {mini.result ? null : isHost ? (
            <button className="btn primary" onClick={() => move({ a: 'next' })}>
              {mini.index >= mini.rounds ? 'Zum Ergebnis' : 'Nächstes Lied'}
            </button>
          ) : (
            <p className="muted small">Der Host spielt gleich das nächste Lied.</p>
          )}
        </>
      )}

      {mini.result && (
        <ul className="mini-list">
          {mini.songs.map((s, i) => (
            <li key={i}>
              <strong>{s.year}</strong> {s.title} – {s.artist}
            </li>
          ))}
          {Object.entries(mini.tally).map(([id, n]) => (
            <li key={id} className="muted small">
              {playerName(view, id)}: {n} falsch
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function SongRow({ song, label, highlight }: { song: SongCard; label: string; highlight?: boolean }) {
  return (
    <div className={`song ${highlight ? 'highlight' : ''}`}>
      <span className="song-year">{song.year}</span>
      <span className="grow">
        <span className="muted small">{label}</span>
        <br />
        {song.title} – {song.artist}
      </span>
    </div>
  );
}

// Ein Audio-Element für alle Lieder: einmal per Tippen freigeschaltet, spielt es danach auch auf iPhones weiter.
let sharedAudio: HTMLAudioElement | null = null;
const audio = () => (sharedAudio ??= new Audio());

function HostPlayer({ song }: { song: SongCard }) {
  const [state, setState] = useState<'loading' | 'ready' | 'playing' | 'missing' | 'offline'>('loading');
  const key = `${song.artist}|${song.title}`;
  const keyRef = useRef(key);
  keyRef.current = key;

  useEffect(() => {
    const a = audio();
    a.pause();
    setState('loading');
    findPreview(song)
      .then((hit) => {
        if (keyRef.current !== key) return;
        if (!hit) return setState('missing');
        a.src = hit.preview;
        a.loop = false;
        a.play()
          .then(() => setState('playing'))
          .catch(() => setState('ready'));
      })
      .catch(() => keyRef.current === key && setState('offline'));
    const onEnd = () => setState('ready');
    a.addEventListener('ended', onEnd);
    return () => {
      a.removeEventListener('ended', onEnd);
      a.pause();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const toggle = () => {
    const a = audio();
    if (state === 'playing') {
      a.pause();
      setState('ready');
    } else {
      a.play()
        .then(() => setState('playing'))
        .catch(() => setState('ready'));
    }
  };

  if (state === 'loading') return <p className="muted small"><Ico e="🎵" /> Lade Musik …</p>;
  if (state === 'missing') return <p className="muted small"><Ico e="😕" /> Für dieses Lied gibt es keinen Ausschnitt. Ratet trotzdem – oder löst auf.</p>;
  if (state === 'offline') return <p className="muted small"><Ico e="📵" /> Musik konnte nicht geladen werden (Internet?).</p>;
  return (
    <>
      <button className="btn primary" onClick={toggle}>
        <IconText text={state === 'playing' ? '⏸ Pause' : '▶️ Musik abspielen'} />
      </button>
      <p className="muted small">Die Musik läuft auf deinem Handy – mach laut!</p>
    </>
  );
}
