import { useEffect, useLayoutEffect, useRef, useState } from 'react';

const ITEM = 40; // Höhe einer Zeile in px
const VISIBLE = 5; // sichtbare Zeilen (ungerade, Mitte = Auswahl)

/** Drehrad wie bei der Uhr-App auf dem iPhone: wischen, einrasten, Mitte zählt. */
export function Wheel({
  values,
  value,
  onChange,
  unit,
  label,
}: {
  values: number[];
  value: number;
  onChange: (v: number) => void;
  unit: string;
  label: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState(() => Math.max(0, values.indexOf(value)));
  const settle = useRef<number | undefined>(undefined);
  const last = useRef(value);
  last.current = value;

  useLayoutEffect(() => {
    if (ref.current) ref.current.scrollTop = Math.max(0, values.indexOf(value)) * ITEM;
    // nur beim ersten Anzeigen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => () => window.clearTimeout(settle.current), []);

  const onScroll = () => {
    const el = ref.current;
    if (!el) return;
    const i = Math.min(values.length - 1, Math.max(0, Math.round(el.scrollTop / ITEM)));
    setPos(i);
    window.clearTimeout(settle.current);
    settle.current = window.setTimeout(() => {
      if (values[i] !== last.current) {
        last.current = values[i];
        onChange(values[i]);
        navigator.vibrate?.(5);
      }
    }, 80);
  };

  const pick = (i: number) => ref.current?.scrollTo({ top: i * ITEM, behavior: 'smooth' });

  return (
    <div className="wheel" style={{ height: ITEM * VISIBLE }}>
      <div
        ref={ref}
        className="wheel-scroll"
        role="listbox"
        aria-label={label}
        tabIndex={0}
        onScroll={onScroll}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') (e.preventDefault(), pick(Math.min(values.length - 1, pos + 1)));
          if (e.key === 'ArrowUp') (e.preventDefault(), pick(Math.max(0, pos - 1)));
        }}
        style={{ paddingBlock: ITEM * ((VISIBLE - 1) / 2) }}
      >
        {values.map((v, i) => {
          const d = Math.abs(i - pos);
          return (
            <div
              key={v}
              className={`wheel-item ${d === 0 ? 'selected' : ''}`}
              role="option"
              aria-selected={d === 0}
              style={{ height: ITEM, opacity: d === 0 ? 1 : Math.max(0.15, 0.6 - d * 0.18) }}
              onClick={() => pick(i)}
            >
              {v}
            </div>
          );
        })}
      </div>
      <span className="wheel-unit">{unit}</span>
    </div>
  );
}

/** Minuten + Sekunden, wie der Timer der Uhr-App. */
export function DurationPicker({ seconds, onChange }: { seconds: number; onChange: (s: number) => void }) {
  // Immer vom neuesten Wert ausgehen – beide Räder können kurz nacheinander melden
  const cur = useRef(seconds);
  cur.current = seconds;
  const set = (next: number) => {
    cur.current = next;
    onChange(next);
  };
  const min = Math.floor(seconds / 60);
  const sec = seconds % 60;
  return (
    <div className="duration-picker">
      <div className="wheel-band" style={{ height: ITEM, top: ITEM * ((VISIBLE - 1) / 2) }} />
      <Wheel label="Minuten" unit="Min" values={range(61)} value={min} onChange={(m) => set(m * 60 + (cur.current % 60))} />
      <Wheel label="Sekunden" unit="Sek" values={range(60)} value={sec} onChange={(s) => set(Math.floor(cur.current / 60) * 60 + s)} />
    </div>
  );
}

function range(n: number) {
  return Array.from({ length: n }, (_, i) => i);
}
