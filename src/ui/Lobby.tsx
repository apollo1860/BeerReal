import { useState } from 'react';
import { InviteButton } from './InviteButton';
import { RoomQr } from './RoomQr';
import { Avatar, Logo } from './Brand';
import { BotConnection } from '../net/bots';
import type { RoomConnection } from '../net/types';
import { TestPanel } from './TestPanel';
import { MIN_PLAYERS, type ClientAction, type MiniKind, type PlayerView, type Tempo } from '../game/types';
import { MINI_GAMES } from '../game/minigames';
import { Ico, IconText } from './Icon';

interface Props {
  view: PlayerView;
  conn: RoomConnection;
  send: (action: ClientAction) => void;
  onLeave: () => void;
}

const TEMPOS: { id: Tempo; label: string; hint: string }[] = [
  { id: 'chill', label: '😌 Chillig', hint: 'Missionen alle 3–6 Min.' },
  { id: 'normal', label: '🍻 Normal', hint: 'alle 2–4 Min.' },
  { id: 'chaos', label: '🔥 Chaos', hint: 'alle 1–2 Min.' },
];

export function Lobby({ view, conn, send, onLeave }: Props) {
  const test = conn instanceof BotConnection ? conn : null;
  const isHost = view.hostId === view.me;
  const link = `${location.origin}${location.pathname}?room=${view.code}`;
  const missing = MIN_PLAYERS - view.players.length;
  const s = view.settings;

  return (
    <div className="screen">
      <h1 className="center"><Logo /></h1>
      {test && <TestPanel conn={test} view={view} now={Date.now()} />}

      {!test && (
        <section className="panel center">
          <div className="muted">Raumcode</div>
          <div className="room-code">{view.code}</div>
          <InviteButton link={link} code={view.code} />
          <RoomQr link={link} />
        </section>
      )}

      <section className="panel">
        <h3>Spieler ({view.players.length})</h3>
        <ul className="players">
          {view.players.map((p) => (
            <li key={p.id}>
              <Avatar name={p.name} me={p.id === view.me} />
              <span className="grow">{p.name}</span>
              {p.bot && <span className="badge"><Ico e="🤖" /> Bot</span>}
              {p.id === view.hostId && <span className="badge">Host</span>}
              {p.id === view.me && <span className="badge me">Du</span>}
              {p.bot && isHost && !test && (
                <button className="icon-btn small" aria-label={`${p.name} entfernen`} onClick={() => send({ type: 'removeBot', playerId: p.id })}>
                  ✕
                </button>
              )}
            </li>
          ))}
        </ul>
        {isHost && !test && <AddBot send={send} />}
        {missing > 0 && <p className="muted">Noch {missing} Spieler fehlen (mindestens {MIN_PLAYERS}).</p>}
      </section>

      <section className="panel">
        <h3>Einstellungen</h3>
        <div className="segmented">
          {TEMPOS.map((t) => (
            <button
              key={t.id}
              className={s.tempo === t.id ? 'active' : ''}
              disabled={!isHost}
              onClick={() => send({ type: 'updateSettings', settings: { tempo: t.id } })}
            >
              <IconText text={t.label} />
              <small>{t.hint}</small>
            </button>
          ))}
        </div>
        <Toggle label="🤫 Geheime Missionen" value={s.missionsEnabled} disabled={!isHost} onChange={(v) => send({ type: 'updateSettings', settings: { missionsEnabled: v } })} />
        <Toggle label="📣 Offene Angebote" value={s.offersEnabled} disabled={!isHost} onChange={(v) => send({ type: 'updateSettings', settings: { offersEnabled: v } })} />
        <Toggle label="🌶️ Spicy Inhalte" value={s.spicy} disabled={!isHost} onChange={(v) => send({ type: 'updateSettings', settings: { spicy: v } })} />
      </section>

      <details className="panel mini-panel">
        <summary>
          <h3>Mini-Runden</h3>
          <span className="muted small">
            {MINI_GAMES.filter((m) => (s.miniGames ?? []).includes(m.kind) && view.players.length >= m.minPlayers).length}/{MINI_GAMES.length} an
          </span>
        </summary>
        <p className="muted small">Ab und zu kommt statt einer Karte eine Runde aus einem dieser Spiele.</p>
        {MINI_GAMES.map((m) => {
          const on = (s.miniGames ?? []).includes(m.kind);
          const tooFew = view.players.length < m.minPlayers;
          const toggle = (v: boolean) => {
            const next: MiniKind[] = v ? [...(s.miniGames ?? []), m.kind] : (s.miniGames ?? []).filter((k) => k !== m.kind);
            send({ type: 'updateSettings', settings: { miniGames: next } });
          };
          return (
            <label key={m.kind} className={`toggle mini-toggle ${tooFew ? 'too-few' : ''}`}>
              <span>
                <span className="mini-name">
                  <Ico e={m.icon} /> {m.name}
                </span>
                <small className="muted">{tooFew ? `Erst ab ${m.minPlayers} Spielern möglich` : m.tagline}</small>
              </span>
              <input type="checkbox" checked={on && !tooFew} disabled={!isHost || tooFew} onChange={(e) => toggle(e.target.checked)} />
            </label>
          );
        })}
      </details>

      {isHost ? (
        <button className="btn primary big" disabled={missing > 0} onClick={() => send({ type: 'start' })}>
          Spiel starten
        </button>
      ) : (
        <p className="center muted">Warte, bis der Host das Spiel startet …</p>
      )}
      <button className="btn ghost" onClick={onLeave}>
        Raum verlassen
      </button>
    </div>
  );
}

function Toggle({ label, value, disabled, onChange }: { label: string; value: boolean; disabled: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="toggle">
      <span><IconText text={label} /></span>
      <input type="checkbox" checked={value} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

function AddBot({ send }: { send: Props['send'] }) {
  const [name, setName] = useState('');
  const add = () => {
    send({ type: 'addBot', name: name.trim() || undefined });
    setName('');
  };
  return (
    <div className="row add-bot">
      <input
        className="grow"
        placeholder="Bot-Name (optional)"
        maxLength={20}
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && add()}
      />
      <button className="btn ghost" onClick={add}>
        <Ico e="🤖" /> Bot hinzufügen
      </button>
    </div>
  );
}
