import { useEffect, useRef } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import './comparison.css';

export function Comparison({
  before,
  after,
  value,
  onChange,
  label = 'Result',
}: {
  before: string;
  after: string;
  value: number;
  onChange: (position: number) => void;
  label?: string;
}) {
  return (
    <div data-testid="compare-stage" className="image-wipe" dir="ltr">
      <img draggable={false} src={after} alt="Processed image" />
      <div style={{ clipPath: 'inset(0 ' + (100 - value) + '% 0 0)' }}>
        <img draggable={false} src={before} alt="Original image" />
      </div>
      <SplitControl value={value} onChange={onChange} label={label} />
    </div>
  );
}

export function SplitControl({
  value,
  onChange,
  label = 'Result',
  pick,
}: {
  value: number;
  onChange: (value: number) => void;
  label?: string;
  pick?: (point: { clientX: number; clientY: number }) => void;
}) {
  const slider = useRef<HTMLInputElement>(null);
  const start = useRef<number | null>(null);

  const frame = useRef<number | null>(null);
  const latestX = useRef(0);
  function cancelMove() {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
  }
  useEffect(() => cancelMove, []);

  function move(clientX: number) {
    const rect = slider.current?.getBoundingClientRect();
    if (!rect?.width) return;
    onChange(Math.min(100, Math.max(0, Math.round(100 * (clientX - rect.left) / rect.width))));
  }

  return (
    <>
      <span>Original</span>
      <span>{label}</span>
      <i aria-hidden>
        <span style={{ left: value + '%' }} />
        <ArrowLeftRight size={32} style={{ left: 'clamp(22px, ' + value + '%, 100% - 22px)' }} />
      </i>
      <input
        ref={slider}
        className="compare-range"
        onPointerDown={(event) => {
          if (!event.isPrimary || event.button !== 0) return;
          event.preventDefault();
          event.currentTarget.focus({ preventScroll: true });
          event.currentTarget.setPointerCapture(event.pointerId);
          start.current = event.clientX;
          if (!pick) move(event.clientX);
        }}
        onPointerMove={(event) => {
          if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
          if (pick && start.current !== null && Math.abs(event.clientX - start.current) < 4) return;
          start.current = null;
          latestX.current = event.clientX;
          if (frame.current === null) {
            frame.current = requestAnimationFrame(() => {
              frame.current = null;
              move(latestX.current);
            });
          }
        }}
        onPointerUp={(event) => {
          if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
          cancelMove();
          if (pick && start.current !== null) pick(event);
          else move(event.clientX);
          start.current = null;
        }}
        onPointerCancel={cancelMove}
        onLostPointerCapture={cancelMove}
        type="range"
        aria-label="Split position"
        aria-valuetext={value + '% original'}
        min={0}
        max={100}
        value={value}
        onChange={(e) => onChange(e.target.valueAsNumber)}
      />
    </>
  );
}
