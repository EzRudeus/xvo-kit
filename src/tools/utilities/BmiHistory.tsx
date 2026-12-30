import { useState } from 'react';
import { download } from '../studio/common';

type Reading = {
  timestamp: string;
  heightCm: number;
  weightKg: number;
  bmi: number;
  ageMonths: number;
};

export function BmiHistory({ reading }: { reading: Omit<Reading, 'timestamp'> | null }) {
  const [entries, setEntries] = useState<Reading[]>([]);
  return (
    <details className="jk-surface p-4">
      <summary className="font-bold cursor-pointer">Measurement history ({entries.length})</summary>
      <p className="my-2 text-sm">
        Only added readings appear here. Download before leaving this tool or refreshing.
      </p>
      <div className="flex flex-wrap gap-2">
        <button
          className="px-3 py-2 min-h-10 rounded-md text-sm font-bold bg-[var(--bg)] border border-[var(--line)] disabled:opacity-50"
          disabled={!reading}
          onClick={() => {
            if (reading) setEntries([{ ...reading, timestamp: new Date().toISOString() }, ...entries]);
          }}
        >
          Add reading
        </button>
        <button
          className="px-3 py-2 min-h-10 rounded-md text-sm font-bold bg-[var(--bg)] border border-[var(--line)] disabled:opacity-50"
          disabled={!entries.length}
          onClick={() => {
            const rows = entries.map((r) =>
              [
                r.timestamp,
                r.ageMonths,
                r.heightCm.toFixed(2),
                r.weightKg.toFixed(2),
                r.bmi.toFixed(2),
              ].join(','),
            );
            download(
              ['Date (UTC),Age (months),Height (cm),Weight (kg),BMI', ...rows].join('\r\n'),
              'bmi-history.csv',
              'text/csv',
            );
          }}
        >
          Download history CSV
        </button>
        <button
          className="px-3 py-2 min-h-10 rounded-md text-sm font-bold bg-[var(--bg)] border border-[var(--line)] disabled:opacity-50"
          disabled={!entries.length}
          onClick={() => {
            if (confirm('Clear all readings from this session?')) setEntries([]);
          }}
        >
          Clear readings
        </button>
      </div>
      <ol className="my-2 space-y-2 max-h-64 overflow-auto">
        {entries.map((r, i) => (
          <li className="flex justify-between gap-2 items-center flex-wrap" key={i}>
            <div>
              <b>BMI {r.bmi.toFixed(1)}</b> · {r.heightCm.toFixed(1)} cm · {r.weightKg.toFixed(1)} kg
              <p className="text-xs">{new Date(r.timestamp).toLocaleString()}</p>
            </div>
            <button
              className="px-3 py-2 min-h-10 rounded-md text-sm font-bold bg-[var(--bg)] border border-[var(--line)] disabled:opacity-50"
              aria-label={'Remove reading ' + (i + 1)}
              onClick={() => setEntries(entries.filter((_, j) => j !== i))}
            >
              Remove
            </button>
          </li>
        ))}
      </ol>
    </details>
  );
}
