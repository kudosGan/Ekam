import { useEffect, useRef, useState } from 'react';
import { Download, Eraser, Trash2 } from 'lucide-react';
import { proDrawSeg, proEmit, useProState, type Stroke } from './store';
import './Whiteboard.css';

const COLORS = ['#111827', '#dc2626', '#2563eb', '#16a34a', '#d97706', '#9333ea'];
const SIZES = [3, 6, 12];
const BG = '#ffffff';

function paint(ctx: CanvasRenderingContext2D, w: number, h: number, strokes: Stroke[]) {
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, w, h);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const s of strokes) {
    ctx.strokeStyle = s.color;
    ctx.fillStyle = s.color;
    ctx.lineWidth = s.w;
    if (s.pts.length === 2) {
      ctx.beginPath();
      ctx.arc(s.pts[0] * w, s.pts[1] * h, s.w / 2, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    ctx.beginPath();
    ctx.moveTo(s.pts[0] * w, s.pts[1] * h);
    for (let i = 2; i < s.pts.length; i += 2) ctx.lineTo(s.pts[i] * w, s.pts[i + 1] * h);
    ctx.stroke();
  }
}

const sid = () => Math.random().toString(36).slice(2, 12) + Date.now().toString(36);

/** Shared whiteboard: everyone can draw, the host / co-hosts can clear it. */
export default function Whiteboard({ amMod }: { amMod: boolean }) {
  const { strokes } = useProState();
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [color, setColor] = useState(COLORS[0]);
  const [width, setWidth] = useState(SIZES[0]);
  const [erase, setErase] = useState(false);
  const cur = useRef<{ sid: string; color: string; w: number; pending: number[]; last: number[] | null; timer: number } | null>(null);

  // Keep the canvas 16:9 and as wide as the panel allows.
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth;
      const h = Math.min(Math.round((w * 9) / 16), el.clientHeight || Infinity);
      setSize({ w: Math.round((h * 16) / 9), h });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const c = canvas.current;
    const ctx = c?.getContext('2d');
    if (c && ctx && size.w) paint(ctx, size.w, size.h, strokes);
  }, [strokes, size]);

  const flush = () => {
    const s = cur.current;
    if (!s || s.pending.length === 0) return;
    const pts = s.last ? [...s.last, ...s.pending] : s.pending;
    proDrawSeg({ sid: s.sid, color: s.color, w: s.w, pts });
    s.last = s.pending.slice(-2);
    s.pending = [];
  };
  const point = (e: React.PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    const clamp = (n: number) => Math.min(1, Math.max(0, n));
    return [clamp((e.clientX - r.left) / r.width), clamp((e.clientY - r.top) / r.height)];
  };
  const down = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const c = erase ? BG : color;
    cur.current = { sid: sid(), color: c, w: erase ? width * 3 : width, pending: point(e), last: null, timer: window.setInterval(flush, 50) };
    flush();
  };
  const move = (e: React.PointerEvent) => cur.current?.pending.push(...point(e));
  const up = () => {
    const s = cur.current;
    if (!s) return;
    flush();
    window.clearInterval(s.timer);
    cur.current = null;
  };
  useEffect(() => () => (cur.current ? window.clearInterval(cur.current.timer) : undefined), []);

  const save = () =>
    canvas.current?.toBlob((b) => {
      if (!b) return;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(b);
      a.download = 'ekam-whiteboard.png';
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    });

  return (
    <div className="wb">
      <div className="wb__tools">
        {COLORS.map((c) => (
          <button
            key={c}
            className={`wb__swatch ${!erase && color === c ? 'is-on' : ''}`}
            style={{ background: c }}
            onClick={() => {
              setColor(c);
              setErase(false);
            }}
            aria-label={`Colour ${c}`}
          />
        ))}
        <button className={`wb__tool ${erase ? 'is-on' : ''}`} onClick={() => setErase(!erase)} aria-label="Eraser" title="Eraser">
          <Eraser size={16} />
        </button>
        <span className="wb__sep" />
        {SIZES.map((s) => (
          <button key={s} className={`wb__tool ${width === s ? 'is-on' : ''}`} onClick={() => setWidth(s)} aria-label={`Pen size ${s}`}>
            <span className="wb__dot" style={{ width: s + 2, height: s + 2 }} />
          </button>
        ))}
        <span className="wb__grow" />
        <button className="wb__tool" onClick={save} aria-label="Save as image" title="Save as image">
          <Download size={16} />
        </button>
        {amMod && (
          <button className="wb__tool" onClick={() => window.confirm('Clear the whiteboard for everyone?') && proEmit('pro:wb-clear')} aria-label="Clear board" title="Clear for everyone">
            <Trash2 size={16} />
          </button>
        )}
      </div>
      <div ref={wrap} className="wb__stage">
        <canvas
          ref={canvas}
          width={size.w}
          height={size.h}
          className="wb__canvas"
          style={{ width: size.w, height: size.h }}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
        />
      </div>
    </div>
  );
}
