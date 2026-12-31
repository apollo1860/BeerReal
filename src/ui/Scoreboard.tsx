import type { PlayerView } from '../game/types';
import { Ico } from './Icon';

export function Scoreboard({ view }: { view: PlayerView }) {
  const sorted = [...view.players].sort((a, b) => b.stats.sipsDrunk - a.stats.sipsDrunk);
  return (
    <div className="scoreboard">
      <table>
        <thead>
          <tr>
            <th>Spieler</th>
            <th title="getrunken"><Ico e="🍺" /></th>
            <th title="verteilt"><Ico e="🎁" /></th>
            <th title="Missionen geschafft / gescheitert"><Ico e="🕵️" /></th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((p) => (
            <tr key={p.id} className={p.id === view.me ? 'me' : ''}>
              <td>{p.name}</td>
              <td>{p.stats.sipsDrunk}</td>
              <td>{p.stats.sipsGiven}</td>
              <td>
                {p.stats.missionsWon}/{p.stats.missionsFailed}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="muted small">Gezählt werden nur Schlücke, die die App zuteilt.</p>
    </div>
  );
}
