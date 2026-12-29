import { useState } from 'react';
import type { ToolComponentProps } from '../../types/tool';
import { Studio, download, localDate, useHistory } from './common';
type Row = {
  id: string;
  date: string;
  name: string;
  amount: number;
  second: number;
  third: number;
  frequency: string;
  time: string;
  marks: string[];
};
type Data = { rows: Row[]; goal: number; currency: string };
const types: Record<string, string[]> = {
  'subscription-manager': ['Subscription', 'Price'],
  'sip-tracker': ['Fund', 'Contribution', 'Current value of this contribution'],
  'habit-tracker': ['Habit'],
  'daily-planner': ['Task'],
  'water-intake': ['Drink', 'Water (ml)'],
  'nutrition-planner': ['Meal', 'Calories (kcal)', 'Protein (g)'],
  'body-measurements': ['Note', 'Weight (kg)', 'Waist (cm)', 'Chest (cm)'],
};
const fmt = (v: number) => v.toLocaleString(undefined, { maximumFractionDigits: 2 });
export default function Tracker({ tool: { slug } }: ToolComponentProps) {
  const [label, ...fields] = types[slug];
  const {
    value: v,
    actions,
    change,
  } = useHistory<Data>({ rows: [], currency: 'INR', goal: 2000 }, 'jk_tracker_' + slug);
  const [day, date] = useState(localDate()),
    [editing, edit] = useState<Row>();
  const sub = slug === 'subscription-manager',
    sip = slug === 'sip-tracker',
    habit = slug === 'habit-tracker',
    plan = slug === 'daily-planner',
    water = slug === 'water-intake',
    body = slug === 'body-measurements';
  const daily = plan || water || slug === 'nutrition-planner';
  const view = v.rows
    .filter((r) => (daily ? r.date === day : habit ? r.date <= day : true))
    .sort((a, b) =>
      plan ? a.time.localeCompare(b.time) : sub ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date),
    );
  const total = view.reduce((n, r) => n + r.amount / (r.frequency === 'Annual' ? 12 : 1), 0);
  const second = view.reduce((n, r) => n + r.second, 0);
  function streak(r: Row) {
    let d = new Date(day + 'T12:00:00'),
      n = 0;
    const marks = new Set(r.marks);
    while (marks.has(localDate(d))) {
      n++;
      d.setDate(d.getDate() - 1);
    }
    return n;
  }
  const summary = sub
    ? { Monthly: total, Yearly: total * 12 }
    : sip
      ? { Invested: total, Current: second, 'Gain / loss': second - total }
      : habit || plan
        ? { Done: view.filter((r) => r.marks.includes(day)).length, Total: view.length }
        : water
          ? { 'Water (ml)': total, 'Remaining (ml)': Math.max(0, v.goal - total) }
          : body
            ? {
                Records: view.length,
                'Weight change (kg)': view.length ? view[0].amount - view[view.length - 1].amount : 0,
              }
            : { Calories: total, 'Protein (g)': second };
  function update(rows: Row[]) {
    change({ ...v, rows });
    edit(undefined);
  }
  function toggle(r: Row) {
    update(
      v.rows.map((x) =>
        x.id !== r.id
          ? x
          : { ...x, marks: x.marks.includes(day) ? x.marks.filter((m) => m !== day) : [...x.marks, day] },
      ),
    );
  }
  return (
    <Studio
      heading={daily || habit ? day : 'Overview'}
      actions={<div onClick={() => edit(undefined)}>{actions}</div>}
      preview={
        <>
          <div className="studio-summary">
            {Object.entries(summary).map(([name, n]) => (
              <div key={name}>
                {name}
                <b>
                  {sub || sip ? v.currency + ' ' : ''}
                  {fmt(n as number)}
                </b>
              </div>
            ))}
          </div>
          {water && <progress className="w-full" max={v.goal || 1} value={total} />}
          {!view.length && <p>{daily ? 'No entries on this date.' : 'Add an entry to get started.'}</p>}
          {view.map((r) => (
            <div className="studio-row" key={r.id}>
              {(plan || habit) && (
                <input
                  type="checkbox"
                  aria-label={'Complete ' + r.name}
                  checked={r.marks.includes(day)}
                  onChange={() => toggle(r)}
                />
              )}
              <div>
                <strong>{r.name}</strong>
                <br />
                <small>
                  {plan ? r.time : r.date} {sub && r.date <= localDate() ? ' · Renewal due' : ''}{' '}
                  {r.frequency} {habit && ' · ' + streak(r) + ' day streak'}
                </small>
                {fields.map((f, i) => (
                  <div key={f}>
                    {f} · {fmt([r.amount, r.second, r.third][i])}
                  </div>
                ))}
              </div>
              <button
                onClick={() => {
                  edit(r);
                  document.getElementById('track-form')?.scrollIntoView({ block: 'center' });
                }}
              >
                Edit
              </button>
              <button onClick={() => update(v.rows.filter((x) => x.id !== r.id))}>Remove</button>
            </div>
          ))}
          <button onClick={() => download(JSON.stringify(v, null, 2), slug + '.json', 'application/json')}>
            Export records
          </button>
        </>
      }
    >
      {(sip || sub) && (
        <label>
          Currency
          <select
            disabled={v.rows.length > 0}
            value={v.currency}
            onChange={(e) => change({ ...v, currency: e.target.value })}
          >
            {['INR', 'USD', 'EUR', 'GBP', 'CAD', 'AUD', 'AED', 'SGD'].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
      )}
      {water && (
        <label>
          Daily goal (ml)
          <input
            type="number"
            min="1"
            value={v.goal || ''}
            onChange={(e) => change({ ...v, goal: Math.max(0, Number(e.target.value)) })}
          />
        </label>
      )}
      <label>
        {daily || habit ? 'View date' : sub ? 'Next renewal' : 'Record date'}
        <input
          type="date"
          required
          value={editing?.date ?? day}
          onChange={(e) => {
            if (e.target.value) editing ? edit({ ...editing, date: e.target.value }) : date(e.target.value);
          }}
        />
      </label>
      <form
        id="track-form"
        key={editing?.id ?? day}
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget,
            f = new FormData(form);
          const row: Row = {
            id: editing?.id ?? crypto.randomUUID(),
            date: editing?.date ?? day,
            name: String(f.get('name')).trim(),
            amount: Number(f.get('0')),
            second: Number(f.get('1')),
            third: Number(f.get('2')),
            time: String(f.get('time') ?? ''),
            frequency: String(f.get('frequency') ?? ''),
            marks: editing?.marks ?? [],
          };
          if (plan && editing?.marks.length) row.marks = [row.date];
          update([row, ...v.rows.filter((x) => x.id !== row.id)]);
          date(row.date);
          form.reset();
        }}
      >
        <label>
          {label}
          <input
            name="name"
            required
            pattern=".*\S.*"
            maxLength={100}
            defaultValue={editing?.name ?? (water ? 'Water' : body ? 'Measurements' : '')}
          />
        </label>
        {plan && (
          <label>
            Time
            <input type="time" name="time" required defaultValue={editing?.time ?? '09:00'} />
          </label>
        )}
        {fields.map((f, i) => (
          <label key={f}>
            {f}
            <input
              name={String(i)}
              required
              type="number"
              step="0.01"
              min={i === 0 && slug !== 'nutrition-planner' ? 0.01 : 0}
              max="1000000000000"
              defaultValue={
                editing ? [editing.amount, editing.second, editing.third][i] : water ? 250 : undefined
              }
            />
          </label>
        ))}
        {sub && (
          <label>
            Billing cycle
            <select name="frequency" defaultValue={editing?.frequency}>
              <option>Monthly</option>
              <option>Annual</option>
            </select>
          </label>
        )}
        <button className="primary">{editing ? 'Save changes' : 'Add ' + label.toLowerCase()}</button>
        {editing && (
          <button type="button" onClick={() => edit(undefined)}>
            Cancel
          </button>
        )}
      </form>
      <small>
        Saved in this browser. {sip ? 'Enter a separate value per contribution in the same currency.' : ''}
      </small>
    </Studio>
  );
}
