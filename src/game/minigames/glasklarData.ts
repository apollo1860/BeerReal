import type { GlasklarQuestion } from './glasklar';

// Glasklar-Antworten liegen je Kategorie in public/glasklar/ und werden erst bei Bedarf geladen.
const categoryCache = new Map<string, Promise<GlasklarQuestion[]>>();
const loaded = new Map<string, GlasklarQuestion[]>();

export function loadGlasklarCategory(id: string): Promise<GlasklarQuestion[]> {
  if (!categoryCache.has(id)) {
    const promise = fetch(`${import.meta.env.BASE_URL}glasklar/${id}.json`).then((r) => {
      if (!r.ok) throw new Error(String(r.status));
      return r.json() as Promise<GlasklarQuestion[]>;
    });
    promise.then((qs) => loaded.set(id, qs)).catch(() => categoryCache.delete(id));
    categoryCache.set(id, promise);
  }
  return categoryCache.get(id)!;
}

/** Synchron: die Frage, falls ihre Kategorie schon geladen ist (sonst wird das Laden angestoßen). */
export function glasklarQuestionIfLoaded(categoryId: string, questionId: string): GlasklarQuestion | null | undefined {
  const qs = loaded.get(categoryId);
  if (!qs) {
    loadGlasklarCategory(categoryId).catch(() => {});
    return undefined;
  }
  return qs.find((q) => q.id === questionId) ?? null;
}
