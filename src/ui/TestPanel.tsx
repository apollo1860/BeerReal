import { useState } from 'react';
import { raceWinner } from '../game/bots';
import { MISSION_TEMPLATES } from '../game/content/missions';
import { missionsLeft, playerName, sips } from '../game/engine';
import { MINI_GAMES } from '../game/minigames';
import type { GameState, PlayerView } from '../game/types';
import type { BotConnection, BotSpeed } from '../net/bots';
import { formatRemaining } from './Countdown';

const SPEEDS: { id: BotSpeed; label: string }[] = [
  { id: 'slow', label: '🐢 Langsam' },
  { id: 'normal', label: '🚶 Normal' },
  { id: 'fast', label: '⚡ Schnell' },
];

/** Werkzeugleiste für den Testmodus mit Bots. */
export function TestPanel({ conn, view, now }: { conn: BotConnection; view: PlayerView; now: number }) {
  const [open, setOpen] = useState(true);
  const s = conn.fullState();
  const playing = s.phase === 'playing';

  return (
    <section className="panel test-panel">
      <button className="test-head" onClick={() => setOpen(!open)}>
        <span>🧪 Testmodus</span>
        <span className="muted small">
          als {view.me === conn.me ? 'du selbst' : playerName(s, view.me)}
          {conn.autopilot ? ' · Autopilot' : ''} {open ? '▴' : '▾'}
        </span>
      </button>
      {open && (
        <>
          <div className="test-row">
            <span className="muted small">Spielen als</span>
            <div className="chips">
              {s.players.map((p) => (
                <button key={p.id} className={`chip ${view.me === p.id ? 'active' : ''}`} onClick={() => conn.control(p.id)}>
                  {p.id === conn.me ? '👤' : '🤖'} {p.name}
                </button>
              ))}
            </div>
          </div>
          {s.phase === 'lobby' && (
            <div className="chips">
              <button className="chip" onClick={() => conn.addBot()}>
                ＋ Bot
              </button>
              {s.players
                .filter((p) => conn.isBot(p.id))
                .map((p) => (
                  <button key={p.id} className="chip" onClick={() => conn.removeBot(p.id)}>
                    ✕ {p.name}
                  </button>
                ))}
            </div>
          )}
          <div className="test-row">
            <span className="muted small">Bots</span>
            <div className="chips">
              {SPEEDS.map((sp) => (
                <button key={sp.id} className={`chip ${conn.speed === sp.id ? 'active' : ''}`} onClick={() => conn.setSpeed(sp.id)}>
                  {sp.label}
                </button>
              ))}
              <button className={`chip ${conn.autopilot ? 'active' : ''}`} onClick={() => conn.setAutopilot(!conn.autopilot)}>
                🤖 Autopilot {conn.autopilot ? 'an' : 'aus'}
              </button>
            </div>
          </div>
          {playing && (
            <>
              <div className="test-row">
                <span className="muted small">Zeit</span>
                <div className="chips">
                  {[
                    ['+30 s', 30_000],
                    ['+1 Min', 60_000],
                    ['+5 Min', 300_000],
                  ].map(([label, ms]) => (
                    <button key={label} className="chip" onClick={() => conn.warp(ms as number)}>
                      ⏩ {label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="test-row">
                <span className="muted small">Auslösen</span>
                <div className="chips">
                  <button className="chip" onClick={() => conn.actAs(conn.me, { type: 'debugSpawn', what: 'mission' })}>
                    🤫 Mission
                  </button>
                  <button className="chip" onClick={() => conn.actAs(conn.me, { type: 'debugSpawn', what: 'offer' })}>
                    📣 Angebot
                  </button>
                  {MINI_GAMES.filter((m) => s.players.length >= m.minPlayers).map((m) => (
                    <button
                      key={m.kind}
                      className="chip"
                      title={m.name}
                      aria-label={`Mini-Runde ${m.name}`}
                      onClick={() => conn.actAs(conn.me, { type: 'startMini', kind: m.kind })}
                    >
                      {m.icon}
                    </button>
                  ))}
                </div>
              </div>
              <Secrets s={s} now={now} />
            </>
          )}
        </>
      )}
    </section>
  );
}

/** Alles, was im echten Spiel geheim ist – zum Nachprüfen der Logik. */
function Secrets({ s, now }: { s: GameState; now: number }) {
  const missions = s.missions.filter((m) => m.status === 'active');
  const offers = s.offers.filter((o) => o.status === 'pending' || o.status === 'accepted');
  const paused = s.offersPausedAt !== null && s.offersPausedAt !== undefined;
  const m = s.mini;

  return (
    <details className="test-secrets">
      <summary>👁️ Alles sehen (auch Geheimes)</summary>
      <ul>
        {missions.map((mi) => (
          <li key={mi.id}>
            🤫 <strong>{playerName(s, mi.playerId)}</strong>: „{mi.text}“ – noch {formatRemaining(mi.deadline - now)}, +{mi.reward} / −{mi.penalty}
          </li>
        ))}
        {offers.map((o) => (
          <li key={o.id}>
            📣 <strong>{playerName(s, o.playerId)}</strong> ({o.status === 'pending' ? `Runde ${o.round}` : 'angenommen'}): „{o.text}“ – {sips(o.reward)},
            noch {o.escalationsLeft}× erhöhbar
            {o.status === 'pending' && (paused ? ', ⏸ pausiert' : `, ${formatRemaining(o.respondBy - now)}`)}
          </li>
        ))}
        {s.distributions.map((d) => (
          <li key={d.id}>
            🍺 <strong>{playerName(s, d.playerId)}</strong> muss {sips(d.sips)} verteilen
          </li>
        ))}
        {m && !m.result && m.kind === 'imposter' && (
          <li>
            🕵️ Imposter: <strong>{playerName(s, m.imposterId)}</strong> – „{m.imposterQuestion}“
          </li>
        )}
        {m && !m.result && m.kind === 'abc' && <li>⏰ Wecker klingelt in {formatRemaining(m.endsAt - now)}</li>}
        {m && !m.result && m.kind === 'timeline' && (
          <li>
            🎵 Läuft: {m.songs[m.index].title} – {m.songs[m.index].artist} ({m.songs[m.index].year})
          </li>
        )}
        {m && !m.result && m.kind === 'horses' && <li>🏇 Gewinnt: {raceWinner(s)}</li>}
        <li className="muted">
          Nächste Mission {s.nextMissionAt ? `in ${formatRemaining(s.nextMissionAt - now)}` : '–'} ({missionsLeft(s)} von{' '}
          {s.settings.spicy ? MISSION_TEMPLATES.length : MISSION_TEMPLATES.filter((t) => !t.spicy).length} noch übrig) · nächstes Angebot{' '}
          {s.nextOfferAt ? `in ${formatRemaining(s.nextOfferAt - now)}` : '–'}
          {paused ? ' (pausiert)' : ''} · Mini-Runde nach Karte {s.nextMiniAt ?? '–'} (jetzt {s.cardsPlayed})
        </li>
      </ul>
    </details>
  );
}
