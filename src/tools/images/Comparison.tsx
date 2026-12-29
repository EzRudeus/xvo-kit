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
      <img src={after} alt="Processed image" />
      <div style={{ clipPath: 'inset(0 ' + (100 - value) + '% 0 0)' }}>
        <img src={before} alt="Original image" />
      </div>
      <SplitControl value={value} onChange={onChange} label={label} />
    </div>
  );
}

export function SplitControl({
  value,
  onChange,
  label = 'Result',
  pick = false,
}: {
  value: number;
  onChange: (value: number) => void;
  label?: string;
  pick?: boolean;
}) {
  return (
    <>
      <span>Original</span>
      <span>{label}</span>
      <i
        style={{ left: value + '%' }}
        onPointerDown={(e) => {
          if (pick) {
            e.currentTarget.setPointerCapture(e.pointerId);
            e.preventDefault();
          }
        }}
        onPointerMove={(e) => {
          if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
          const rect = e.currentTarget.parentElement!.getBoundingClientRect();
          onChange(Math.min(100, Math.max(0, Math.round((100 * (e.clientX - rect.left)) / rect.width))));
        }}
      >
        <ArrowLeftRight size={34} aria-hidden />
      </i>
      <input
        style={pick ? { pointerEvents: 'none' } : undefined}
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
