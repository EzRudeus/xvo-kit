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
      <span>Original</span>
      <span>{label}</span>
      <i style={{ left: value + '%' }}>
        <ArrowLeftRight size={34} aria-hidden />
      </i>
      <input
        type="range"
        aria-label="Split position"
        aria-valuetext={value + '% original'}
        min={0}
        max={100}
        value={value}
        onChange={(e) => onChange(e.target.valueAsNumber)}
      />
    </div>
  );
}
