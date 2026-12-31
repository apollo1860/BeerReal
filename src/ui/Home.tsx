import { InstallHint } from './InstallHint';
import { useState } from 'react';
import { BOT_NAMES } from '../game/bots';
import { backend } from '../hooks/useGame';
import { Logo } from './Brand';
import { Ico } from './Icon';

interface Props {
  busy: boolean;
  onCreate: (name: string) => void;
  onJoin: (code: string, name: string) => void;
  onTest: (name: string, botNames: string[]) => void;
}

const NAME_KEY = 'beerreal:name';
const BOT_NAMES_KEY = 'beerreal:bot-names';

function loadBotNames(): string[] {
  try {
    const saved = JSON.parse(localStorage.getItem(BOT_NAMES_KEY) ?? '[]') as string[];
    return BOT_NAMES.map((d, i) => saved[i] || d);
  } catch {
    return [...BOT_NAMES];
  }
}

export function Home({ busy, onCreate, onJoin, onTest }: Props) {
  const [bots, setBots] = useState(3);
  const [botNames, setBotNames] = useState(loadBotNames);
  const [name, setName] = useState(() => localStorage.getItem(NAME_KEY) ?? '');
  const [code, setCode] = useState(() => new URLSearchParams(location.search).get('room')?.toUpperCase() ?? '');

  const remember = () => localStorage.setItem(NAME_KEY, name.trim());

  return (
    <div className="screen">
      <InstallHint />
      <div className="hero">
        <h1>
          <Logo size="lg" />
        </h1>
        <p className="tagline">Deine Freunde. Echt betrunken.</p>
        <p className="muted small">Das Trinkspiel mit geheimen Missionen · ab 2 Spielern · jede*r mit eigenem Handy</p>
      </div>

      <label className="field">
        <span>Dein Name</span>
        <input value={name} maxLength={20} onChange={(e) => setName(e.target.value)} placeholder="z. B. Alex" autoComplete="nickname" />
      </label>

      <section className="panel">
        <h3>Raum beitreten</h3>
        <div className="row">
          <input
            className="code-input"
            value={code}
            maxLength={5}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="CODE"
            autoCapitalize="characters"
          />
          <button
            className="btn"
            disabled={busy || !name.trim() || code.trim().length < 5}
            onClick={() => {
              remember();
              onJoin(code, name);
            }}
          >
            Beitreten
          </button>
        </div>
      </section>

      <div className="divider">oder</div>

      <button
        className="btn primary big"
        disabled={busy || !name.trim()}
        onClick={() => {
          remember();
          onCreate(name);
        }}
      >
        Neuen Raum erstellen
      </button>

      <details className="panel test-start">
        <summary><Ico e="🧪" /> Testmodus mit Bots</summary>
        <p className="muted small">
          Läuft nur auf diesem Handy, ohne Firebase. Die Bots spielen selbstständig mit. Du kannst in die Sicht jedes Spielers wechseln, die Zeit vorspulen und alles Geheime einsehen.
        </p>
        <div className="segmented">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} className={bots === n ? 'active' : ''} onClick={() => setBots(n)}>
              {n} {n === 1 ? 'Bot' : 'Bots'}
            </button>
          ))}
        </div>
        <div className="bot-names">
          {botNames.slice(0, bots).map((n, i) => (
            <input
              key={i}
              value={n}
              maxLength={20}
              aria-label={`Name von Bot ${i + 1}`}
              placeholder={BOT_NAMES[i]}
              onChange={(e) => setBotNames((all) => all.map((x, j) => (j === i ? e.target.value : x)))}
            />
          ))}
        </div>
        <button
          className="btn"
          disabled={busy || !name.trim()}
          onClick={() => {
            remember();
            localStorage.setItem(BOT_NAMES_KEY, JSON.stringify(botNames));
            onTest(name, botNames.slice(0, bots).map((n, i) => n.trim() || BOT_NAMES[i]));
          }}
        >
          Testspiel starten
        </button>
      </details>

      {backend.kind === 'local' ? (
        <p className="hint">
          <Ico e="🧪" /> Lokaler Testmodus (kein Firebase konfiguriert): Mitspielen geht nur im selben Browser – öffne weitere Tabs und tritt mit dem Code bei.
        </p>
      ) : (
        <p className="hint"><Ico e="📱" /> Alle öffnen diese Seite auf ihrem Handy und treten mit dem Code bei. Der Host sollte die App während des Spiels offen lassen.</p>
      )}
    </div>
  );
}
