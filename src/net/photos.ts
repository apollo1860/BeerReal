import { get, onChildAdded, onChildRemoved, push, ref, remove, set, type Database } from 'firebase/database';
import type { PlayerId } from '../game/types';
import type { Session } from './types';

export interface Photo {
  id: string;
  by: PlayerId;
  name: string;
  at: number;
  /** JPEG als data:-URL (verkleinert) */
  data: string;
}

/**
 * Fotos der Runde. Bewusst getrennt vom Spielzustand: Bilder sind groß und
 * sollen nicht bei jeder Spielaktion neu übertragen werden.
 */
export interface PhotoStore {
  subscribe(listener: (photos: Photo[]) => void): () => void;
  add(data: string): Promise<void>;
  remove(id: string): Promise<void>;
  /** Alle Fotos der Runde löschen (Host, wenn das Spiel vorbei ist) */
  clear(): Promise<void>;
}

abstract class BaseStore implements PhotoStore {
  protected photos: Photo[] = [];
  private listeners = new Set<(photos: Photo[]) => void>();
  private started = false;

  constructor(protected session: Session) {}

  subscribe(listener: (photos: Photo[]) => void) {
    this.listeners.add(listener);
    if (!this.started) {
      this.started = true;
      this.start();
    }
    listener(this.photos);
    return () => this.listeners.delete(listener);
  }

  protected emit() {
    this.photos = [...this.photos].sort((a, b) => a.at - b.at);
    this.listeners.forEach((l) => l(this.photos));
  }

  protected abstract start(): void;
  abstract add(data: string): Promise<void>;
  abstract remove(id: string): Promise<void>;
  abstract clear(): Promise<void>;
}

/** Firebase: rooms/<code>/photos/<id> – jede*r schreibt eigene Fotos direkt. */
export class FirebasePhotos extends BaseStore {
  private unsubs: (() => void)[] = [];

  constructor(
    session: Session,
    private db: Database,
    private now: () => number,
  ) {
    super(session);
  }

  private path(id?: string) {
    return `rooms/${this.session.code}/photos${id ? `/${id}` : ''}`;
  }

  protected start() {
    this.unsubs.push(
      onChildAdded(ref(this.db, this.path()), (snap) => {
        const v = snap.val() as Omit<Photo, 'id'>;
        if (!v?.data || this.photos.some((p) => p.id === snap.key)) return;
        this.photos.push({ ...v, id: snap.key! });
        this.emit();
      }),
      onChildRemoved(ref(this.db, this.path()), (snap) => {
        this.photos = this.photos.filter((p) => p.id !== snap.key);
        this.emit();
      }),
    );
  }

  async add(data: string) {
    const node = push(ref(this.db, this.path()));
    await set(node, { by: this.session.playerId, name: this.session.name, at: this.now(), data });
  }

  async remove(id: string) {
    await remove(ref(this.db, this.path(id)));
  }

  /** Einzeln löschen – die Regeln erlauben dem Host das Löschen jedes Fotos. */
  async clear() {
    const snap = await get(ref(this.db, this.path()));
    const ids = Object.keys((snap.val() as Record<string, unknown> | null) ?? {});
    await Promise.all(ids.map((id) => remove(ref(this.db, this.path(id)))));
    this.photos = [];
    this.emit();
  }

  close() {
    this.unsubs.forEach((u) => u());
  }
}

export function clearLocalPhotos(code: string) {
  try {
    localStorage.removeItem(`beerreal:photos:${code}`);
  } catch {
    // egal
  }
}

/** Ohne Server (Tab-Modus, Testmodus): im Browser speichern, zwischen Tabs abgleichen. */
export class LocalPhotos extends BaseStore {
  private channel = new BroadcastChannel('beerreal-photos');
  private key: string;

  constructor(session: Session) {
    super(session);
    this.key = `beerreal:photos:${session.code}`;
    this.channel.onmessage = (e: MessageEvent<{ room: string }>) => {
      if (e.data?.room === this.session.code) this.load();
    };
  }

  private load() {
    try {
      this.photos = JSON.parse(localStorage.getItem(this.key) ?? '[]') as Photo[];
    } catch {
      this.photos = [];
    }
    this.emit();
  }

  private save() {
    try {
      localStorage.setItem(this.key, JSON.stringify(this.photos));
    } catch {
      throw new Error('Kein Platz mehr für Fotos auf diesem Gerät.');
    }
    this.channel.postMessage({ room: this.session.code });
    this.emit();
  }

  protected start() {
    this.load();
  }

  async add(data: string) {
    this.load();
    this.photos.push({ id: `ph-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, by: this.session.playerId, name: this.session.name, at: Date.now(), data });
    this.save();
  }

  async remove(id: string) {
    this.load();
    this.photos = this.photos.filter((p) => p.id !== id);
    this.save();
  }

  async clear() {
    this.photos = [];
    clearLocalPhotos(this.session.code);
    this.channel.postMessage({ room: this.session.code });
    this.emit();
  }

  close() {
    this.channel.close();
  }
}
