import { useState } from 'react';
import type { ToolComponentProps } from '../../types/tool';
import { Studio, useHistory, download, localDate } from './common';

type Item = { id: string; name: string; a: number; b: number; date: string; answer: string; stage: number };
const columns = ['Backlog', 'In progress', 'Done'];
export default function Planning({ tool: { slug } }: ToolComponentProps) {
  const inventory = slug === 'inventory-manager',
    grade = slug === 'gpa-calculator',
    study = slug === 'study-planner',
    deck = slug === 'flashcards',
    board = slug === 'kanban-board';
  const { value: items, change, actions } = useHistory<Item[]>([], 'jk_tracker_' + slug);
  const [editing, edit] = useState<Item>();
  const [revealed, reveal] = useState('');
  const label = inventory
    ? 'Product'
    : grade
      ? 'Course'
      : study
        ? 'Study session'
        : deck
          ? 'Question'
          : 'Task';
  const total = items.reduce((sum, r) => sum + r.a, 0);
  const points = items.reduce((sum, r) => sum + r.a * r.b, 0);
  const visible = study ? [...items].sort((a, b) => a.date.localeCompare(b.date)) : items;
  function update(item: Item) {
    change(items.map((r) => (r.id === item.id ? item : r)));
    edit(undefined);
    reveal('');
  }
  const summary = grade
    ? total
      ? 'GPA ' + (points / total).toFixed(2) + ' / 4.00 · ' + total + ' credits'
      : 'No credits yet'
    : inventory
      ? total + ' units · ' + items.filter((r) => r.a <= r.b).length + ' to reorder'
      : study
        ? items.reduce((n, r) => n + (r.stage ? 0 : r.a), 0) + ' minutes remaining'
        : deck
          ? items.filter((r) => !r.stage).length + ' to review'
          : items.filter((r) => r.stage === 2).length + ' of ' + items.length + ' complete';
  return (
    <Studio
      heading={summary}
      actions={
        <div
          onClick={() => {
            edit(undefined);
            reveal('');
          }}
        >
          {actions}
        </div>
      }
      preview={
        <>
          {!items.length && <p>Add a {label.toLowerCase()} to get started.</p>}
          {(board ? columns : ['']).map((title, i) => (
            <div key={title}>
              {board && <h3>{title}</h3>}
              {visible
                .filter((r) => !board || r.stage === i)
                .map((r) => (
                  <div className="studio-row" key={r.id}>
                    <div>
                      <strong>{r.name}</strong>
                      {inventory && (
                        <p>
                          {r.a} in stock · reorder at {r.b}
                          {r.a <= r.b ? ' · Low stock' : ''}
                        </p>
                      )}
                      {grade && (
                        <p>
                          {r.a} credits × {r.b} grade points
                        </p>
                      )}
                      {study && (
                        <p>
                          {r.date} · {r.a} min
                        </p>
                      )}
                      {deck && revealed === r.id && <p>{r.answer}</p>}
                    </div>
                    {board && (
                      <select
                        aria-label={'Move ' + r.name}
                        value={r.stage}
                        onChange={(e) => update({ ...r, stage: +e.target.value })}
                      >
                        {columns.map((c, j) => (
                          <option key={c} value={j}>
                            {c}
                          </option>
                        ))}
                      </select>
                    )}
                    {deck && (
                      <button onClick={() => reveal(revealed === r.id ? '' : r.id)}>
                        {revealed === r.id ? 'Hide' : 'Reveal'}
                      </button>
                    )}
                    {(deck || study) && (
                      <button
                        aria-pressed={!!r.stage}
                        onClick={() => update({ ...r, stage: r.stage ? 0 : 1 })}
                      >
                        {r.stage ? (deck ? 'Review again' : 'Reopen') : deck ? 'Learned' : 'Complete'}
                      </button>
                    )}
                    <button onClick={() => edit(r)}>Edit</button>
                    <button
                      onClick={() => {
                        change(items.filter((x) => x.id !== r.id));
                        edit(undefined);
                      }}
                    >
                      Remove
                    </button>
                  </div>
                ))}
            </div>
          ))}
        </>
      }
    >
      <form
        key={editing?.id ?? 'add'}
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const row = {
            id: editing?.id ?? crypto.randomUUID(),
            name: String(f.get('name')).trim(),
            answer: String(f.get('answer') ?? '').trim(),
            date: String(f.get('date') ?? ''),
            a: Number(f.get('a')),
            b: Number(f.get('b')),
            stage: editing?.stage ?? 0,
          };
          if (editing) update(row);
          else change([...items, row]);
          e.currentTarget.reset();
        }}
      >
        <label>
          {label}
          <input name="name" pattern=".*\S.*" required maxLength={240} defaultValue={editing?.name} />
        </label>
        {deck && (
          <label>
            Answer
            <textarea name="answer" required maxLength={2000} defaultValue={editing?.answer} />
          </label>
        )}
        {study && (
          <label>
            Date
            <input name="date" type="date" required defaultValue={editing?.date ?? localDate()} />
          </label>
        )}
        {(inventory || grade || study) && (
          <label>
            {inventory ? 'Quantity' : grade ? 'Credits' : 'Minutes'}
            <input
              name="a"
              type="number"
              min={inventory ? 0 : grade ? 0.01 : 1}
              max={study ? 1440 : 1000000}
              step={grade ? 0.01 : 1}
              required
              defaultValue={editing?.a}
            />
          </label>
        )}
        {(grade || inventory) && (
          <label>
            {grade ? 'Grade points (0–4)' : 'Reorder at'}
            <input
              name="b"
              type="number"
              min={0}
              max={grade ? 4 : 1000000}
              step={grade ? 0.01 : 1}
              required
              defaultValue={editing?.b}
            />
          </label>
        )}
        <button className="primary">{editing ? 'Save changes' : 'Add ' + label.toLowerCase()}</button>
        {editing && (
          <button type="button" onClick={() => edit(undefined)}>
            Cancel
          </button>
        )}
      </form>
      <small>Saved in this browser. Clearing site data removes these records.</small>
      <button
        disabled={!items.length}
        onClick={() => download(JSON.stringify(items, null, 2), slug + '.json', 'application/json')}
      >
        Export JSON
      </button>
    </Studio>
  );
}
