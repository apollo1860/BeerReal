import { useState } from 'react';
import { playerName, sips } from '../game/engine';
import type { ClientAction, Offer, PlayerView } from '../game/types';
import { Notification } from './Brand';
import { Countdown } from './Countdown';
import { Ico } from './Icon';

function Timer({ offer, now, paused, full }: { offer: Offer; now: number; paused: boolean; full?: boolean }) {
  if (paused) return <span className="countdown"><Ico e="⏸" /> pausiert</span>;
  return <Countdown until={offer.respondBy} now={now} total={full ? offer.respondBy - offer.issuedAt : undefined} />;
}

export function MyOffer({ offer, now, paused, send }: { offer: Offer; now: number; paused: boolean; send: (action: ClientAction) => void }) {
  if (offer.status === 'pending') {
    return (
      <section className="panel offer mine">
        <div className="kind-badge offer-badge"><Ico e="📣" /> Öffentlich · alle sehen das</div>
        <Notification
          title={offer.round > 1 ? `📈 Erhöhtes Angebot für dich (Runde ${offer.round})` : '📣 Neues Angebot für dich'}
          right={<Timer offer={offer} now={now} paused={paused} full />}
        />
        <p className="offer-text">{offer.text}</p>
      {offer.copy && <CopyBox text={offer.copy} />}
        <p className="reward">
          Belohnung: {sips(offer.reward)} verteilen
          {offer.fail && ` · Nicht geschafft: du trinkst ${sips(offer.fail.self)}${offer.fail.others ? `, alle anderen ${sips(offer.fail.others)}` : ''}`}
        </p>
        <div className="row">
          <button className="btn primary" onClick={() => send({ type: 'respondOffer', offerId: offer.id, accept: true })}>
            Annehmen
          </button>
          <button className="btn ghost" onClick={() => send({ type: 'respondOffer', offerId: offer.id, accept: false })}>
            Ablehnen
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="panel offer mine">
      <div className="kind-badge offer-badge"><Ico e="📣" /> Öffentlich · alle sehen das</div>
      <div className="offer-head">
        <span><Ico e="🤝" /> Angenommen – jetzt durchziehen!</span>
      </div>
      <p className="offer-text">{offer.text}</p>
      {offer.copy && <CopyBox text={offer.copy} />}
      <p className="reward">
        {offer.fail
          ? `Geschafft: ${sips(offer.reward)} verteilen. Nicht geschafft: du trinkst ${sips(offer.fail.self)}${offer.fail.others ? `, alle anderen ${sips(offer.fail.others)}` : ''}.`
          : `Danach darfst du ${sips(offer.reward)} verteilen. Kneifen = ${sips(offer.reward)} selbst trinken.`}
      </p>
      <div className="row">
        <button className="btn primary" onClick={() => send({ type: 'completeOffer', offerId: offer.id, done: true })}>
          <Ico e="✅" /> Erledigt
        </button>
        <button className="btn ghost" onClick={() => send({ type: 'completeOffer', offerId: offer.id, done: false })}>
          <Ico e="🐔" /> {offer.fail ? 'Nicht geschafft' : 'Gekniffen'}
        </button>
      </div>
    </section>
  );
}

/** Angebote der anderen – die sind öffentlich. */
export function OpenOffers({ view, now, paused }: { view: PlayerView; now: number; paused: boolean }) {
  const open = view.offers.filter((o) => o.playerId !== view.me && (o.status === 'pending' || o.status === 'accepted'));
  if (open.length === 0) return null;
  return (
    <section className="panel offers-open">
      <h3><Ico e="📣" /> Offene Angebote</h3>
      <ul className="offer-list">
        {open.map((o) => (
          <li key={o.id}>
            <div>
              <strong>{playerName(view, o.playerId)}</strong>{' '}
              {o.status === 'pending' ? 'überlegt noch' : 'hat angenommen'} · {sips(o.reward)}
              {o.status === 'pending' && (
                <>
                  {' '}
                  <Timer offer={o} now={now} paused={paused} />
                </>
              )}
            </div>
            <div className="muted">{o.text}</div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function CopyBox({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setDone(true);
    setTimeout(() => setDone(false), 2000);
  };
  return (
    <div className="copy-box">
      <p>„{text}“</p>
      <button className="btn small" onClick={copy}>
        {done ? '✓ Kopiert' : 'Prompt kopieren'}
      </button>
    </div>
  );
}
