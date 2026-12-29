import './output-controls.css';

export function Choices<T extends string>({
  label,
  options,
  value,
  change,
  disabled,
}: {
  label: string;
  options: readonly T[];
  value: T;
  change: (v: T) => void;
  disabled?: (v: T) => boolean;
}) {
  return (
    <div className="output-choice" role="group" aria-label={label}>
      <strong>{label}</strong>
      <div>
        {options.map((v) => (
          <button
            type="button"
            key={v}
            disabled={disabled?.(v)}
            aria-pressed={v === value}
            onClick={() => change(v)}
          >
            {v}
          </button>
        ))}
      </div>
    </div>
  );
}
