import { useRef, useState, useEffect } from 'react';
type Stroke = { color: string; points: number[][] };
export default function Pad({ board }: { board: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null),
    drawing = useRef<number | null>(null);
  const [lines, set] = useState<Stroke[]>([]),
    [color, ink] = useState('#23684e'),
    [count, step] = useState(0);
  const [text, write] = useState(''),
    [clips, keep] = useState<string[]>([]),
    [status, say] = useState('');
  useEffect(() => {
    const c = ref.current?.getContext('2d');
    if (!c) return;
    c.fillStyle = '#fff';
    c.fillRect(0, 0, 1280, 800);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.lineWidth = 5;
    for (const line of lines.slice(0, count)) {
      c.strokeStyle = line.color;
      c.beginPath();
      for (const [x, y] of line.points) c.lineTo(x, y);
      c.stroke();
    }
  }, [lines, count]);
  const key = board ? 'xvo_board' : 'xvo_notes';
  function store(mode: string) {
    try {
      if (mode === 'delete') localStorage.removeItem(key);
      else if (mode === 'save')
        localStorage.setItem(key, board ? JSON.stringify(lines.slice(0, count)) : text);
      else {
        const value = localStorage.getItem(key);
        if (value === null) return say('No saved draft');
        if (board) {
          const list = JSON.parse(value);
          set(list);
          step(list.length);
        } else write(value);
      }
      say(
        mode === 'save'
          ? 'Saved on this browser'
          : mode === 'delete'
            ? 'Saved draft deleted'
            : 'Draft restored',
      );
    } catch {
      say('Browser storage unavailable or full');
    }
  }
  function point(e: React.PointerEvent<HTMLCanvasElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    return [((e.clientX - r.left) * 1280) / r.width, ((e.clientY - r.top) * 800) / r.height];
  }
  return (
    <section>
      {board ? (
        <>
          <div className="flow-row">
            <input
              aria-label="Pen color"
              type="color"
              value={color}
              onChange={(e) => ink(e.target.value)}
            />
            <button disabled={!count} onClick={() => step(count - 1)}>
              Undo
            </button>
            <button disabled={count === lines.length} onClick={() => step(count + 1)}>
              Redo
            </button>
            <button
              onClick={() => {
                const a = document.createElement('a');
                a.href = ref.current!.toDataURL();
                a.download = 'xvokit.png';
                a.click();
              }}
            >
              Save PNG
            </button>
          </div>
          <canvas
            ref={ref}
            width={1280}
            height={800}
            style={{ touchAction: 'none', width: '100%', maxHeight: '58vh', cursor: 'crosshair' }}
            onPointerDown={(e) => {
              if (!e.isPrimary) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              drawing.current = e.pointerId;
              const [x, y] = point(e);
              set([
                ...lines.slice(0, count),
                {
                  color,
                  points: [
                    [x, y],
                    [x + 0.01, y],
                  ],
                },
              ]);
              step(count + 1);
            }}
            onLostPointerCapture={(e) => {
              if (e.pointerId === drawing.current) drawing.current = null;
            }}
            onPointerMove={(e) => {
              if (e.pointerId !== drawing.current) return;
              const p = point(e);
              set((prev) => {
                const last = prev[prev.length - 1];
                return [...prev.slice(0, -1), { ...last, points: [...last.points, p] }];
              });
            }}
          />
        </>
      ) : (
        <>
          <textarea
            aria-label="Notes"
            rows={10}
            placeholder="Write or paste here. Recent pastes disappear when you close."
            value={text}
            onChange={(e) => write(e.target.value)}
            onPaste={(e) => {
              const clip = e.clipboardData.getData('text');
              if (clip) keep([clip, ...clips].slice(0, 8));
            }}
          />
          <div className="flow-row">
            {clips.map((clip, i) => (
              <button key={i} onClick={() => write(text + '\n' + clip)}>
                + {clip.slice(0, 24)}
              </button>
            ))}
          </div>
        </>
      )}
      <div className="flow-row">
        <button onClick={() => store('save')}>Save draft locally</button>
        <button onClick={() => store('load')}>Restore</button>
        <button onClick={() => store('delete')}>Delete saved draft</button>
      </div>
      <small role="status">{status || 'Unsaved changes disappear on close.'}</small>
    </section>
  );
}
