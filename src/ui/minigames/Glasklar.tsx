import { useEffect, useMemo, useState } from 'react';
import { GLASKLAR_CATEGORIES } from '../../game/content/glasklar';
import { playerName, sips } from '../../game/engine';
import {
  assessment,
  buildSearchIndex,
  drinkSips,
  isMiniSip,
  searchAnswers,
  type GlasklarQuestion,
} from '../../game/minigames/glasklar';
import type { GlasklarMini } from '../../game/types';
import { Countdown } from '../Countdown';
import { Progress, useMove, type MiniProps } from './common';

const categoryCache = new Map<string, Promise<GlasklarQuestion[]>>();

function loadCategory(id: string) {
  if (!categoryCache.has(id)) {
    const promise = fetch(`${import.meta.env.BASE_URL}glasklar/${id}.json`).then((r) => {
      if (!r.ok) throw new Error(String(r.status));
      return r.json() as Promise<GlasklarQuestion[]>;
    });
    promise.catch(() => categoryCache.delete(id));
    categoryCache.set(id, promise);
  }
  return categoryCache.get(id)!;
}

function useQuestion(categoryId: string, questionId: string) {
  const [question, setQuestion] = useState<GlasklarQuestion | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let alive = true;
    setQuestion(null);
    setError(false);
    loadCategory(categoryId)
      .then((qs) => alive && setQuestion(qs.find((q) => q.id === questionId) ?? null))
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, [categoryId, questionId]);
  return { question, error };
}

export function GlasklarView({ view, mini, send, now }: MiniProps<GlasklarMini>) {
  const move = useMove(mini, send);
  const cat = GLASKLAR_CATEGORIES.find((c) => c.id === mini.categoryId);
  const { question, error } = useQuestion(mini.categoryId, mini.questionId);
  const index = useMemo(() => (question ? buildSearchIndex(question) : null), [question]);
  const [query, setQuery] = useState('');
  const results = useMemo(() => (index && query.trim() ? searchAnswers(index, query) : []), [index, query]);
  const mine = mini.answers[view.me];
  const answered = Object.keys(mini.answers).length;

  if (mini.phase === 'result') {
    return (
      <>
        <p className="muted small">
          {cat?.icon} {cat?.name}
        </p>
        <p className="card-text">{mini.text}</p>
        <ul className="glass-list">
          {view.players.map((p) => {
            const sub = mini.answers[p.id];
            const fill = mini.fills?.[p.id]?.fill ?? 0;
            const n = drinkSips(fill);
            return (
              <li key={p.id} className={p.id === view.me ? 'me' : ''}>
                <span className="glass" aria-hidden>
                  <span style={{ height: `${Math.min(100, fill * 10)}%` }} />
                </span>
                <span className="grow">
                  <strong>{p.id === view.me ? 'Du' : p.name}</strong>
                  <br />
                  <span className="muted small">
                    {sub?.type === 'answer' ? sub.label : ''} · {assessment(mini.typ, sub)}
                    {mini.fills?.[p.id]?.bonus ? ` · +${mini.fills[p.id].bonus} gleiche Antwort` : ''}
                  </span>
                </span>
                <strong>{isMiniSip(fill) ? 'Mini-Schluck' : n > 0 ? `🍺 ${sips(n)}` : 'leer'}</strong>
              </li>
            );
          })}
        </ul>
      </>
    );
  }

  return (
    <>
      <p className="muted small">
        {cat?.icon} {cat?.name}
      </p>
      <p className="card-text">{mini.text}</p>
      <p className="muted small">Je offensichtlicher deine Antwort, desto voller dein Glas. Gleiche Antworten füllen extra.</p>
      {mine ? (
        <p className="mini-note">✅ Deine Antwort: {mine.type === 'answer' ? mine.label : 'Nichts passt'}</p>
      ) : (
        <>
          <input
            className="field"
            value={query}
            placeholder={question ? 'Antwort eintippen …' : error ? 'Fragen konnten nicht geladen werden' : 'Lade …'}
            disabled={!question}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query.trim() && results.length === 0 && question && <p className="muted small">Kein Treffer – ganzes Wort eintippen.</p>}
          <div className="suggestions">
            {results.map((r) => {
              const answer = question!.answers.find((a) => a.id === r.id)!;
              return (
                <button
                  key={r.id}
                  className="btn"
                  onClick={() => move({ a: 'glasklar', submission: { type: 'answer', answerId: r.id, label: answer.text, tier: answer.tier } })}
                >
                  {r.fuzzy ? 'Meintest du ' : ''}
                  {r.text}
                  {r.alias ? ` (${r.alias})` : ''}
                  {r.fuzzy ? '?' : ''}
                </button>
              );
            })}
          </div>
          <button className="btn ghost" onClick={() => confirm('Wirklich „Nichts passt“? Das füllt das Glas mit 3.') && move({ a: 'glasklar', submission: { type: 'nothing' } })}>
            Nichts passt
          </button>
        </>
      )}
      <Progress done={answered} total={view.players.length} what="haben geantwortet" />
      {mini.lastCallAt && (
        <p className="muted small">
          Letzte Chance für {view.players.filter((p) => !mini.answers[p.id]).map((p) => playerName(view, p.id)).join(', ')}:{' '}
          <Countdown until={mini.lastCallAt} now={now} />
        </p>
      )}
    </>
  );
}
