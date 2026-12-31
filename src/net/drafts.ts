/**
 * Foto-Entwürfe: Fotos, die man mit der BeerReal-Kamera gemacht, aber noch nicht
 * geteilt hat. Sie liegen nur auf diesem Gerät (IndexedDB), pro Raum getrennt.
 */

export interface Draft {
  id: string;
  room: string;
  at: number;
  data: string;
}

const DB = 'beerreal';
const STORE = 'drafts';
let dbPromise: Promise<IDBDatabase> | null = null;
/** Falls IndexedDB fehlt (z. B. privater Modus): nur im Speicher */
const memory = new Map<string, Draft>();
const listeners = new Set<() => void>();

function db(): Promise<IDBDatabase> {
  dbPromise ??= new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new Error('no idb'));
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => {
      const store = req.result.createObjectStore(STORE, { keyPath: 'id' });
      store.createIndex('room', 'room');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function tx<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return db().then(
    (d) =>
      new Promise<T>((resolve, reject) => {
        const req = run(d.transaction(STORE, mode).objectStore(STORE));
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      }),
  );
}

const notify = () => listeners.forEach((l) => l());

export async function listDrafts(room: string): Promise<Draft[]> {
  try {
    const all = await tx<Draft[]>('readonly', (s) => s.index('room').getAll(room));
    return all.sort((a, b) => a.at - b.at);
  } catch {
    return [...memory.values()].filter((d) => d.room === room).sort((a, b) => a.at - b.at);
  }
}

export async function addDraft(room: string, data: string): Promise<void> {
  const draft: Draft = { id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, room, at: Date.now(), data };
  try {
    await tx('readwrite', (s) => s.put(draft));
  } catch {
    memory.set(draft.id, draft);
  }
  notify();
}

export async function removeDraft(id: string): Promise<void> {
  try {
    await tx('readwrite', (s) => s.delete(id));
  } catch {
    // egal
  }
  memory.delete(id);
  notify();
}

/** Alle eigenen Entwürfe eines Raums löschen (wenn man das Spiel verlässt) */
export async function clearDrafts(room: string): Promise<void> {
  const all = await listDrafts(room);
  await Promise.all(all.map((d) => removeDraft(d.id)));
}

export function onDraftsChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
