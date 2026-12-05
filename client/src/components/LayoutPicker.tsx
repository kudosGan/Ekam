import { useEffect, useRef, useState } from 'react';

export interface LayoutOption {
  id: string;
  label: string;
}

/** Tiny schematic of each layout: filled boxes are video tiles. */
function LayoutIcon({ id, size = 36 }: { id: string; size?: number }) {
  const r = (x: number, y: number, w: number, h: number, hi = false) => (
    <rect key={`${x}-${y}-${w}-${h}`} x={x} y={y} width={w} height={h} rx="1.5" fill="currentColor" opacity={hi ? 1 : 0.55} stroke="#0b0b0b" strokeWidth="0.8" />
  );
  const shapes: Record<string, JSX.Element[]> = {
    auto: [r(2, 3, 11, 8), r(15, 3, 11, 8), r(2, 13, 11, 8), r(15, 13, 11, 8, true)],
    uniform: [r(1, 3, 8, 7), r(10, 3, 8, 7), r(19, 3, 8, 7), r(1, 12, 8, 7), r(10, 12, 8, 7), r(19, 12, 8, 7)],
    fill: [r(1, 2, 13, 20), r(15, 2, 12, 9), r(15, 12, 12, 10)],
    active: [r(1, 2, 26, 14, true), r(1, 18, 7, 5), r(10, 18, 7, 5), r(19, 18, 7, 5)],
    flexible: [r(1, 2, 26, 14, true), r(1, 18, 7, 5), r(10, 18, 7, 5), r(19, 18, 7, 5)],
    speaker: [r(1, 2, 19, 20, true), r(22, 2, 5, 6), r(22, 9, 5, 6), r(22, 16, 5, 6)],
    bottom: [r(1, 2, 26, 15, true), r(1, 19, 8, 4), r(10, 19, 8, 4), r(19, 19, 8, 4)],
    float: [r(1, 2, 26, 21, true), r(15, 15, 5, 6), r(21, 15, 5, 6)],
  };
  return (
    <svg width={size} height={(size * 25) / 28} viewBox="0 0 28 25" aria-hidden>
      {shapes[id] ?? shapes.auto}
      {id === 'flexible' && <circle cx="24" cy="5" r="2.2" fill="#0b0b0b" stroke="currentColor" strokeWidth="1" />}
    </svg>
  );
}

interface Props {
  value: string;
  options: LayoutOption[];
  onChange: (id: string) => void;
}

export default function LayoutPicker({ value, options, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', away);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);
  const current = options.find((o) => o.id === value);

  return (
    <div ref={box} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={`Layout: ${current?.label ?? ''}`}
        aria-expanded={open}
        title={current?.label ?? 'Layout'}
        className="flex items-center rounded-lg border border-white/10 bg-black/60 px-2 py-1.5 text-white backdrop-blur hover:bg-black/80"
      >
        <LayoutIcon id={value} size={22} />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 mt-2 grid w-72 grid-cols-3 gap-2 rounded-xl border border-white/10 bg-neutral-900/95 p-2 shadow-xl backdrop-blur">
          {options.map((o) => (
            <button
              key={o.id}
              role="menuitemradio"
              aria-checked={o.id === value}
              onClick={() => {
                onChange(o.id);
                setOpen(false);
              }}
              title={o.label}
              className={`flex flex-col items-center gap-1 rounded-lg border p-2 text-[10px] leading-tight text-white ${
                o.id === value ? 'border-blue-500 bg-blue-500/20' : 'border-transparent hover:bg-white/10'
              }`}
            >
              <LayoutIcon id={o.id} />
              <span className="text-center">{o.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
