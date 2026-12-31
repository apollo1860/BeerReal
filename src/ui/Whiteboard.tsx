import { useEffect, useRef, useState } from 'react';
import { addDraft } from '../net/drafts';
import type { PhotoStore } from '../net/photos';
import { useDrafts } from './Photos';

interface Stroke {
  width: number;
  erase: boolean;
  points: [number, number][];
}

const PENS = [
  { label: 'Dünn', width: 3 },
  { label: 'Mittel', width: 7 },
  { label: 'Dick', width: 14 },
];
const ERASER_WIDTH = 28;
const MAX_SIDE = 1080;

/**
 * Whiteboard: mit Schwarz auf Weiß malen und das Bild in die Galerie der Runde
 * schicken – sofort oder „für später“ (wie bei der Kamera).
 */
export function WhiteboardSheet({ store, room, onClose }: { store: PhotoStore; room: string; onClose: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const strokes = useRef<Stroke[]>([]);
  const current = useRef<Stroke | null>(null);
  const [count, setCount] = useState(0);
  const [pen, setPen] = useState(1);
  const [erase, setErase] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmClose, setConfirmClose] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);
  const drafts = useDrafts(room);

  /** Punkte werden in Anteilen (0..1) gespeichert, damit Drehen/Größe egal ist. */
  const redraw = () => {
    const c = canvas.current;
    if (!c) return;
    paint(c, strokes.current, c.width, c.height);
  };

  useEffect(() => {
    const resize = () => {
      const c = canvas.current;
      const box = wrap.current?.getBoundingClientRect();
      if (!c || !box) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      c.width = Math.round(box.width * dpr);
      c.height = Math.round(box.height * dpr);
      c.style.width = `${box.width}px`;
      c.style.height = `${box.height}px`;
      redraw();
    };
    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);

  const pos = (e: React.PointerEvent): [number, number] => {
    const r = canvas.current!.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
  };

  const down = (e: React.PointerEvent) => {
    e.preventDefault();
    canvas.current!.setPointerCapture(e.pointerId);
    current.current = { width: erase ? ERASER_WIDTH : PENS[pen].width, erase, points: [pos(e)] };
    strokes.current.push(current.current);
    setCount(strokes.current.length);
    redraw();
  };
  const move = (e: React.PointerEvent) => {
    if (!current.current) return;
    current.current.points.push(pos(e));
    redraw();
  };
  const up = () => {
    current.current = null;
  };

  const undo = () => {
    strokes.current.pop();
    setCount(strokes.current.length);
    redraw();
  };
  const clear = () => {
    strokes.current = [];
    setCount(0);
    redraw();
  };

  const exportJpeg = () => {
    const c = canvas.current!;
    const scale = Math.min(1, MAX_SIDE / Math.max(c.width, c.height));
    const out = document.createElement('canvas');
    out.width = Math.round(c.width * scale);
    out.height = Math.round(c.height * scale);
    paint(out, strokes.current, out.width, out.height, c.width);
    return out.toDataURL('image/jpeg', 0.85);
  };

  const share = async () => {
    setBusy(true);
    setError(null);
    try {
      await store.add(exportJpeg());
      onClose();
    } catch (e) {
      console.error(e);
      setError('Hochladen hat nicht geklappt. Verbindung prüfen und nochmal versuchen.');
      setBusy(false);
    }
  };

  /** Für später aufheben – das Whiteboard wird leer für die nächste Zeichnung. */
  const keep = async () => {
    setBusy(true);
    try {
      await addDraft(room, exportJpeg());
      clear();
      setSavedFlash(true);
      window.setTimeout(() => setSavedFlash(false), 1500);
    } catch {
      setError('Speichern hat nicht geklappt.');
    } finally {
      setBusy(false);
    }
  };

  const close = () => (count > 0 ? setConfirmClose(true) : onClose());

  return (
    <div className="camera whiteboard">
      <div className="camera-top">
        <button className="icon-btn" aria-label="Schließen" onClick={close}>
          ✕
        </button>
        <span className="camera-title">Whiteboard</span>
        <span className={`camera-drafts ${savedFlash ? 'flash' : ''}`} title="Noch nicht geteilte Bilder">
          {drafts.length > 0 ? `${drafts.length} für später` : ''}
        </span>
      </div>

      <div className="wb-tools">
        {PENS.map((p, i) => (
          <button
            key={p.label}
            className={`chip wb-pen ${!erase && pen === i ? 'active' : ''}`}
            onClick={() => {
              setPen(i);
              setErase(false);
            }}
            aria-label={`Stift ${p.label}`}
          >
            <span className="wb-dot" style={{ width: p.width + 4, height: p.width + 4 }} />
          </button>
        ))}
        <button className={`chip ${erase ? 'active' : ''}`} onClick={() => setErase(true)}>
          Radierer
        </button>
        <span className="grow" />
        <button className="chip" disabled={count === 0} onClick={undo} aria-label="Rückgängig">
          ↶
        </button>
        <button className="chip" disabled={count === 0} onClick={clear}>
          Leeren
        </button>
      </div>

      <div className="wb-paper" ref={wrap}>
        <canvas
          ref={canvas}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onContextMenu={(e) => e.preventDefault()}
        />
        {count === 0 && <span className="wb-hint">Mit dem Finger malen</span>}
      </div>

      {error && <p className="camera-error">{error}</p>}

      <div className="camera-controls">
        {confirmClose ? (
          <>
            <span className="grow">Zeichnung verwerfen?</span>
            <button className="btn" onClick={onClose}>
              Verwerfen
            </button>
            <button className="btn ghost" onClick={() => setConfirmClose(false)}>
              Weiter malen
            </button>
          </>
        ) : (
          <>
            <button className="btn" disabled={busy || count === 0} onClick={keep}>
              Für später
            </button>
            <button className="btn primary" disabled={busy || count === 0} onClick={share}>
              {busy ? 'Lädt hoch …' : 'Teilen'}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

/** Weißer Hintergrund + alle Striche in Schwarz. refWidth: Breite, auf die sich die Strichstärke bezieht. */
function paint(c: HTMLCanvasElement, strokes: Stroke[], w: number, h: number, refWidth = w) {
  const ctx = c.getContext('2d')!;
  const k = (w / refWidth) * (Math.min(window.devicePixelRatio || 1, 3));
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, w, h);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const s of strokes) {
    ctx.strokeStyle = s.erase ? '#fff' : '#000';
    ctx.fillStyle = ctx.strokeStyle;
    ctx.lineWidth = s.width * k;
    const pts = s.points.map(([x, y]) => [x * w, y * h] as const);
    if (pts.length === 1) {
      ctx.beginPath();
      ctx.arc(pts[0][0], pts[0][1], ctx.lineWidth / 2, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i][0] + pts[i + 1][0]) / 2;
      const my = (pts[i][1] + pts[i + 1][1]) / 2;
      ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
    }
    const last = pts[pts.length - 1];
    ctx.lineTo(last[0], last[1]);
    ctx.stroke();
  }
}
