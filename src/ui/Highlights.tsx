import type { Player, PlayerStats, PlayerView } from '../game/types';
import { Ico, IconText } from './Icon';

type Stat = keyof PlayerStats;

interface Award {
  icon: string;
  title: string;
  stat: Stat;
  /** z. B. „17 Schlücke getrunken“ */
  line: (n: number) => string;
  /** wenigster statt meister Wert */
  lowest?: boolean;
}

const s = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

const AWARDS: Award[] = [
  { icon: '🍺', title: 'Schluckspecht', stat: 'sipsDrunk', line: (n) => `${s(n, 'Schluck', 'Schlücke')} getrunken` },
  { icon: '🎁', title: 'Großzügigste Seele', stat: 'sipsGiven', line: (n) => `${s(n, 'Schluck', 'Schlücke')} verteilt` },
  { icon: '🕵️', title: 'Meisterspion', stat: 'missionsWon', line: (n) => `${s(n, 'geheime Mission', 'geheime Missionen')} geschafft` },
  { icon: '🚨', title: 'Auffälligste Person', stat: 'missionsFailed', line: (n) => `${s(n, 'Mission', 'Missionen')} verbockt` },
  { icon: '🤝', title: 'Macht alles mit', stat: 'offersDone', line: (n) => `${s(n, 'Angebot', 'Angebote')} durchgezogen` },
  { icon: '🐔', title: 'Größter Kneifer', stat: 'offersChickened', line: (n) => `${n}× gekniffen` },
  { icon: '😌', title: 'Am nüchternsten', stat: 'sipsDrunk', lowest: true, line: (n) => (n === 0 ? 'keinen einzigen Schluck' : `nur ${s(n, 'Schluck', 'Schlücke')}`) },
];

const val = (p: Player, stat: Stat) => p.stats[stat] ?? 0;

/** Gewinner (bei Gleichstand alle); null, wenn keiner punktet. */
function winners(players: Player[], a: Award): { names: string[]; n: number } | null {
  if (players.length < 2) return null;
  const values = players.map((p) => val(p, a.stat));
  const n = a.lowest ? Math.min(...values) : Math.max(...values);
  if (!a.lowest && n <= 0) return null;
  const best = players.filter((p) => val(p, a.stat) === n);
  // „Am nüchternsten“ nur, wenn es wirklich jemanden heraushebt
  if (a.lowest && (best.length === players.length || Math.max(...values) === 0)) return null;
  if (best.length > 3) return null;
  return { names: best.map((p) => p.name), n };
}

function duration(ms: number) {
  const min = Math.round(ms / 60000);
  if (min < 60) return `${min} Min`;
  return `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')} min`;
}

/** Spielende: große Highlight-Karten zum Abfotografieren. */
export function Highlights({ view }: { view: PlayerView }) {
  const humans = view.players.filter((p) => !p.bot);
  const pool = humans.length >= 2 ? humans : view.players;
  const total = view.players.reduce((sum, p) => sum + p.stats.sipsDrunk, 0);
  const secretWins = view.missions.filter((m) => m.status === 'success');
  const name = (id: string) => view.players.find((p) => p.id === id)?.name ?? 'Jemand';
  const tiles = [
    view.startedAt && view.endedAt ? { icon: '⏱', value: duration(view.endedAt - view.startedAt), label: 'gespielt' } : null,
    { icon: '🃏', value: String(view.cardsPlayed), label: 'Karten' },
    { icon: '🍺', value: String(total), label: 'Schlücke' },
    { icon: '🤫', value: String(secretWins.length), label: 'Missionen geschafft' },
  ].filter((t) => t !== null);

  return (
    <section className="highlights">
      <h2>
        <Ico e="🏆" /> Highlights
      </h2>
      <div className="hl-tiles">
        {tiles.map((t) => (
          <div key={t.label} className="hl-tile">
            <Ico e={t.icon} />
            <strong>{t.value}</strong>
            <span className="muted small">{t.label}</span>
          </div>
        ))}
      </div>
      <div className="hl-awards">
        {AWARDS.map((a) => {
          const w = winners(pool, a);
          return w ? (
            <div key={a.title} className={`hl-award ${w.names.includes(view.players.find((p) => p.id === view.me)?.name ?? '') ? 'me' : ''}`}>
              <span className="hl-icon"><Ico e={a.icon} /></span>
              <div>
                <div className="hl-title">{a.title}</div>
                <div className="hl-name">{w.names.join(' & ')}</div>
                <div className="muted small">{a.line(w.n)}</div>
              </div>
            </div>
          ) : null;
        })}
      </div>
      {secretWins.length > 0 && (
        <div className="hl-secrets">
          <h3>
            <Ico e="🤫" /> Das lief heimlich
          </h3>
          <ul>
            {secretWins.map((m) => (
              <li key={m.id}>
                <strong>{name(m.playerId)}</strong>: <IconText text={m.text} />
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="muted small center">
        <Ico e="📸" /> Screenshot machen und in die Gruppe schicken!
      </p>
    </section>
  );
}
