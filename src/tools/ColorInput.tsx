import { useState } from 'react';

export function ColorInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (color: string) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const hex = /^#[a-f0-9]{6}$/i.test(value) ? value : '#000000';
  return (
    <span className="kit-color">
      <input
        type="color"
        aria-label={label + ' picker'}
        value={hex}
        onChange={(e) => {
          setDraft(null);
          onChange(e.target.value);
        }}
      />
      <input
        aria-label={label + ' hex'}
        type="text"
        spellCheck={false}
        maxLength={7}
        value={draft ?? value}
        onBlur={() => setDraft(null)}
        onChange={(e) => {
          const v = e.target.value;
          setDraft(v);
          if (/^#?[a-f0-9]{6}$/i.test(v)) onChange('#' + v.replace('#', ''));
        }}
      />
    </span>
  );
}
