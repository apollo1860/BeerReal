import { useEffect, useRef, useState } from 'react';
import { addDraft, listDrafts, onDraftsChange, removeDraft, type Draft } from '../net/drafts';
import type { Photo, PhotoStore } from '../net/photos';
import type { RoomConnection } from '../net/types';
import { Ico } from './Icon';

const MAX_SIDE = 1080;
const QUALITY = 0.72;

/** Zeichnet ein Bild verkleinert auf eine Canvas und gibt JPEG zurück. */
function toJpeg(source: CanvasImageSource, width: number, height: number, mirror = false): string {
  const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext('2d')!;
  if (mirror) {
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', QUALITY);
}

async function fileToJpeg(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return toJpeg(img, img.naturalWidth, img.naturalHeight);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function useRoomPhotos(conn: RoomConnection): [Photo[], PhotoStore] {
  const store = conn.photos();
  const [photos, setPhotos] = useState<Photo[]>([]);
  useEffect(() => store.subscribe(setPhotos), [store]);
  return [photos, store];
}

/** Eigene, noch nicht geteilte Fotos dieses Raums (nur auf diesem Gerät). */
export function useDrafts(room: string): Draft[] {
  const [drafts, setDrafts] = useState<Draft[]>([]);
  useEffect(() => {
    let alive = true;
    const load = () => void listDrafts(room).then((d) => alive && setDrafts(d));
    load();
    const off = onDraftsChange(load);
    return () => {
      alive = false;
      off();
    };
  }, [room]);
  return drafts;
}

/** Kamera: Live-Bild, Auslösen, Vorne/Hinten wechseln. Ohne Kamera-Zugriff: Foto-Auswahl des Handys. */
export function CameraSheet({ store, room, onClose }: { store: PhotoStore; room: string; onClose: () => void }) {
  const drafts = useDrafts(room);
  const [savedFlash, setSavedFlash] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [facing, setFacing] = useState<'environment' | 'user'>('environment');
  const [noCamera, setNoCamera] = useState(false);
  const [shot, setShot] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (shot) return;
    let stream: MediaStream | null = null;
    let cancelled = false;
    if (!navigator.mediaDevices?.getUserMedia) {
      setNoCamera(true);
      return;
    }
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1920 } }, audio: false })
      .then((s) => {
        if (cancelled) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        if (video.current) {
          video.current.srcObject = s;
          void video.current.play().catch(() => {});
        }
      })
      .catch(() => setNoCamera(true));
    return () => {
      cancelled = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [facing, shot]);

  const capture = () => {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    setShot(toJpeg(v, v.videoWidth, v.videoHeight, facing === 'user'));
  };

  const pickFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      setShot(await fileToJpeg(file));
    } catch {
      setError('Das Bild konnte nicht geladen werden.');
    }
  };

  /** Für später aufheben – Kamera bleibt offen für das nächste Foto */
  const keep = async () => {
    if (!shot) return;
    setBusy(true);
    try {
      await addDraft(room, shot);
      setShot(null);
      setSavedFlash(true);
      window.setTimeout(() => setSavedFlash(false), 1500);
    } catch {
      setError('Speichern hat nicht geklappt.');
    } finally {
      setBusy(false);
    }
  };

  const share = async () => {
    if (!shot) return;
    setBusy(true);
    setError(null);
    try {
      await store.add(shot);
      onClose();
    } catch (e) {
      console.error(e);
      setError('Hochladen hat nicht geklappt. Verbindung prüfen und nochmal versuchen.');
      setBusy(false);
    }
  };

  return (
    <div className="camera">
      <div className="camera-top">
        <button className="icon-btn" aria-label="Schließen" onClick={onClose}>
          ✕
        </button>
        <span className="camera-title">Foto für die Runde</span>
        <span className={`camera-drafts ${savedFlash ? 'flash' : ''}`} title="Noch nicht geteilte Fotos">
          {drafts.length > 0 ? `${drafts.length} für später` : ''}
        </span>
      </div>

      <div className="camera-view">
        {shot ? (
          <img src={shot} alt="Vorschau" />
        ) : noCamera ? (
          <div className="camera-nocam">
            <p>Kein Zugriff auf die Kamera.</p>
            <p className="muted small">Erlaube den Kamerazugriff in den Browser-Einstellungen – oder nimm ein Foto über das Handy auf.</p>
            <button className="btn primary" onClick={() => fileInput.current?.click()}>
              <Ico e="📷" /> Foto aufnehmen
            </button>
          </div>
        ) : (
          <video ref={video} playsInline muted className={facing === 'user' ? 'mirror' : ''} />
        )}
      </div>

      {error && <p className="camera-error">{error}</p>}

      <div className="camera-controls">
        {shot ? (
          <>
            <button className="btn ghost" disabled={busy} onClick={() => setShot(null)}>
              Nochmal
            </button>
            <button className="btn" disabled={busy} onClick={keep}>
              Für später
            </button>
            <button className="btn primary" disabled={busy} onClick={share}>
              {busy ? 'Lädt hoch …' : 'Teilen'}
            </button>
          </>
        ) : (
          <>
            <button className="icon-btn camera-side" aria-label="Aus der Galerie" onClick={() => fileInput.current?.click()}>
              <Ico e="🖼️" />
            </button>
            <button className="camera-shutter" aria-label="Auslösen" disabled={noCamera} onClick={capture} />
            <button
              className="icon-btn camera-side"
              aria-label="Kamera wechseln"
              disabled={noCamera}
              onClick={() => setFacing((f) => (f === 'user' ? 'environment' : 'user'))}
            >
              <Ico e="🔄" />
            </button>
          </>
        )}
      </div>
      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(e) => {
          void pickFile(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
    </div>
  );
}

/** Eigene Entwürfe: einzeln oder alle auf einmal teilen, oder löschen. Nur für einen selbst sichtbar. */
export function DraftsPanel({ store, room }: { store: PhotoStore; room: string }) {
  const drafts = useDrafts(room);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<Draft | null>(null);
  if (drafts.length === 0) return null;

  const shareOne = async (d: Draft) => {
    await store.add(d.data);
    await removeDraft(d.id);
  };
  const run = async (job: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await job();
    } catch (e) {
      console.error(e);
      setError('Hochladen hat nicht geklappt. Verbindung prüfen und nochmal versuchen.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel drafts">
      <div className="drafts-head">
        <strong>
          <Ico e="📷" /> Deine Fotos für später ({drafts.length})
        </strong>
        <span className="muted small">Nur du siehst sie, bis du sie teilst.</span>
      </div>
      <div className="photo-grid">
        {drafts.map((d) => (
          <button key={d.id} className="photo-thumb" onClick={() => setOpen(d)}>
            <img src={d.data} alt="Entwurf" />
          </button>
        ))}
      </div>
      {error && <p className="camera-error">{error}</p>}
      <button className="btn primary" disabled={busy} onClick={() => run(async () => { for (const d of drafts) await shareOne(d); })}>
        {busy ? 'Lädt hoch …' : drafts.length > 1 ? `Alle ${drafts.length} mit der Runde teilen` : 'Mit der Runde teilen'}
      </button>
      {open && (
        <div className="photo-viewer" onClick={() => setOpen(null)}>
          <img src={open.data} alt="Entwurf" />
          <div className="photo-viewer-bar" onClick={(e) => e.stopPropagation()}>
            <button className="btn ghost" disabled={busy} onClick={() => void removeDraft(open.id).then(() => setOpen(null))}>
              Löschen
            </button>
            <button className="btn primary" disabled={busy} onClick={() => run(() => shareOne(open)).then(() => setOpen(null))}>
              Teilen
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

const time = (at: number) => new Date(at).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });

/** Alle Fotos der Runde: Raster, antippen = groß ansehen. */
export function PhotoGallery({
  photos,
  store,
  me,
  isHost,
  collapsible = false,
}: {
  photos: Photo[];
  store: PhotoStore;
  me: string;
  isHost: boolean;
  collapsible?: boolean;
}) {
  const [open, setOpen] = useState(!collapsible);
  const [index, setIndex] = useState<number | null>(null);
  if (photos.length === 0 && collapsible) return null;
  const current = index !== null ? photos[index] : null;

  return (
    <section className="panel photos">
      <button className="photos-head" onClick={() => collapsible && setOpen(!open)}>
        <strong>
          <Ico e="📷" /> Fotos der Runde ({photos.length})
        </strong>
        {collapsible && <span className="muted">{open ? '▴' : '▾'}</span>}
      </button>
      {open &&
        (photos.length === 0 ? (
          <p className="muted small">Noch keine Fotos.</p>
        ) : (
          <div className="photo-grid">
            {photos.map((p, i) => (
              <button key={p.id} className="photo-thumb" onClick={() => setIndex(i)}>
                <img src={p.data} alt={`Foto von ${p.name}`} loading="lazy" />
                <span>{p.name}</span>
              </button>
            ))}
          </div>
        ))}

      {current && (
        <div className="photo-viewer" onClick={() => setIndex(null)}>
          <img src={current.data} alt={`Foto von ${current.name}`} onClick={(e) => e.stopPropagation()} />
          <div className="photo-viewer-bar" onClick={(e) => e.stopPropagation()}>
            <button className="icon-btn" aria-label="Vorheriges Foto" disabled={index === 0} onClick={() => setIndex(index! - 1)}>
              <Ico e="⬅️" />
            </button>
            <span className="grow center">
              <strong>{current.name}</strong> <span className="muted small">· {time(current.at)}</span>
              <br />
              <span className="muted small">Zum Speichern Bild gedrückt halten</span>
            </span>
            <button
              className="icon-btn"
              aria-label="Nächstes Foto"
              disabled={index === photos.length - 1}
              onClick={() => setIndex(index! + 1)}
            >
              <Ico e="➡️" />
            </button>
          </div>
          {(current.by === me || isHost) && (
            <button
              className="btn ghost small photo-delete"
              onClick={(e) => {
                e.stopPropagation();
                if (confirm('Foto für alle löschen?')) {
                  void store.remove(current.id);
                  setIndex(null);
                }
              }}
            >
              Löschen
            </button>
          )}
          <button className="icon-btn photo-close" aria-label="Schließen" onClick={() => setIndex(null)}>
            ✕
          </button>
        </div>
      )}
    </section>
  );
}
