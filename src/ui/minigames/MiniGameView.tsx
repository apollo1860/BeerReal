import { miniInfo } from '../../game/minigames';
import type { MiniGame } from '../../game/types';
import { Shutter } from '../Brand';
import { AbcView } from './Abc';
import { ChallengeView } from './Challenge';
import { GlasklarView } from './Glasklar';
import { HorsesView } from './Horses';
import { ImposterView } from './Imposter';
import { TimelineView } from './Timeline';
import { NumberDuelView } from './NumberDuel';
import { TwoMindsView } from './TwoMinds';
import { EhrenlosView } from './Ehrenlos';
import { MaexchenView } from './Maexchen';
import { ResultList, type MiniProps } from './common';
import { Ico } from '../Icon';

export function MiniGameView(props: MiniProps) {
  const { view, mini, send } = props;
  const info = miniInfo(mini.kind);
  return (
    <article className="post">
      <section className={`card mini mini-${mini.kind}`}>
        <div className="card-label">
          <Ico e={info.icon} /> Mini-Runde · {info.name}
        </div>
        <Body {...props} />
        {/* Glasklar und das Pferderennen zeigen die Abrechnung schon selbst */}
        {mini.result && mini.kind !== 'glasklar' && (
          <div className="mini-result-box">
            <p>
              <strong>{mini.result.text}</strong>
            </p>
            {mini.kind !== 'horses' && <ResultList view={view} result={mini.result} />}
          </div>
        )}
      </section>
      {mini.result && <Shutter label="Weiter mit Karten" onClick={() => send({ type: 'finishMini', miniId: mini.id })} />}
    </article>
  );
}

function Body(props: MiniProps) {
  const mini: MiniGame = props.mini;
  switch (mini.kind) {
    case 'imposter':
      return <ImposterView {...props} mini={mini} />;
    case 'abc':
      return <AbcView {...props} mini={mini} />;
    case 'glasklar':
      return <GlasklarView {...props} mini={mini} />;
    case 'timeline':
      return <TimelineView {...props} mini={mini} />;
    case 'horses':
      return <HorsesView {...props} mini={mini} />;
    case 'numberduel':
      return <NumberDuelView {...props} mini={mini} />;
    case 'twominds':
      return <TwoMindsView {...props} mini={mini} />;
    case 'ehrenlos':
      return <EhrenlosView {...props} mini={mini} />;
    case 'maexchen':
      return <MaexchenView {...props} mini={mini} />;
    default:
      return <ChallengeView {...props} mini={mini} />;
  }
}
