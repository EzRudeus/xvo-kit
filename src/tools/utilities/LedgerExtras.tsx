import { useState } from 'react';
import { cents, totals } from './monthly-ledger.mjs';
import type { Book, Month, Entry } from './MonthlyExpenses';
import '../studio/studio.css';
export type Bill = { id: string; title: string; day: number; category: string; amount: number };
export function shiftMonth(value: string, by: number) {
  const d = new Date(value + '-01T12:00:00Z');
  d.setUTCMonth(d.getUTCMonth() + by);
  return d.toISOString().slice(0, 7);
}
const colors = ['#4da88a', '#e3ad58', '#889bda', '#db8480', '#ac84c6', '#42afbf'];
export default function LedgerExtras({
  book,
  current,
  month,
  save,
  money,
  category,
  preview,
  today,
  unsaved,
}: {
  book: Book;
  current: Month;
  month: string;
  save: (next: Month, categories?: string[]) => boolean;
  money: (n: number) => string;
  category: string;
  preview: Entry[];
  today: string;
  unsaved: boolean;
}) {
  const [message, say] = useState(''),
    [format, select] = useState('csv'),
    [incoming, stage] = useState<Entry[]>([]);
  const spent = totals(preview, 0),
    income = current.income ?? 0;
  const years = Object.entries(book.months)
    .filter(([key, m]) => key.startsWith(month.slice(0, 4)) && m.currency === current.currency)
    .sort(([a], [b]) => a.localeCompare(b));
  const yearly = years.map(([key, m]) => ({
    month: key,
    income: m.income ?? 0,
    cost: totals(m.entries, 0).spent,
  }));
  const prior = book.months[shiftMonth(month, -1)];
  const peak = Math.max(1, ...yearly.flatMap((r) => [r.income, r.cost]));
  const sum = yearly.reduce((t, r) => ({ income: t.income + r.income, cost: t.cost + r.cost }), {
    income: 0,
    cost: 0,
  });
  const categories = Array.from(spent.categories);
  let angle = 0;
  const fill = categories
    .map(([, amount], i) => {
      const from = angle;
      angle += (amount / spent.spent) * 360;
      return colors[i % colors.length] + ' ' + from + 'deg ' + angle + 'deg';
    })
    .join(',');
  const plans = Object.entries(book.months)
    .filter(([key, m]) => key <= month && m.currency === current.currency)
    .flatMap(([, m]) => m.bills ?? []);
  const stopped = Object.entries(book.months)
    .filter(([key]) => key <= month)
    .flatMap(([, m]) => m.stopped ?? []);
  const active = plans.filter((b) => !stopped.includes(b.id));
  const due = (bill: Bill) =>
    month +
    '-' +
    String(
      Math.min(
        bill.day,
        new Date(shiftMonth(month, 1) + '-01T00:00:00Z').getTime() / 86400000 -
          new Date(month + '-01T00:00:00Z').getTime() / 86400000,
      ),
    ).padStart(2, '0');
  const paid = (b: Bill) => current.entries.some((r) => r.billId === b.id);
  const overdue = active.filter((b) => !paid(b) && due(b) <= today);
  function persist(next: Month, categories?: string[]) {
    const ok = save(next, categories);
    say(ok ? 'Updated.' : 'Could not save. Check storage or reload this tab.');
    return ok;
  }
  return (
    <div className="finance-panel">
      <div className="studio-summary">
        <div>
          Income<b>{money(income)}</b>
        </div>
        <div>
          Spent<b>{money(spent.spent)}</b>
        </div>
        <div>
          {income >= spent.spent ? 'Savings' : 'Shortfall'}
          <b>{money(Math.abs(income - spent.spent))}</b>
        </div>
      </div>
      <div className="studio-actions">
        <form
          className="studio-actions"
          key={JSON.stringify([category, income, current.limits?.[category], current.goal])}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            try {
              persist({
                ...current,
                income: cents(String(f.get('income'))),
                goal: cents(String(f.get('goal'))),
                limits: { ...current.limits, [category]: cents(String(f.get('limit'))) },
              });
            } catch (e) {
              say(String(e));
            }
          }}
        >
          <label>
            Monthly income
            <input required name="income" inputMode="decimal" defaultValue={income / 100} />
          </label>
          <label>
            {category} limit
            <input
              required
              name="limit"
              inputMode="decimal"
              defaultValue={(current.limits?.[category] ?? 0) / 100}
            />
          </label>
          <label>
            Savings goal
            <input name="goal" required inputMode="decimal" defaultValue={(current.goal ?? 0) / 100} />
          </label>
          <button>Save plan</button>
        </form>
      </div>
      {!!current.goal && (
        <label>
          Savings · {money(income - spent.spent)} of {money(current.goal)}
          <progress className="w-full" max={current.goal} value={Math.max(0, income - spent.spent)} />
        </label>
      )}
      {prior?.currency === current.currency && (
        <p>Change in spending since last month · {money(spent.spent - totals(prior.entries, 0).spent)}</p>
      )}
      <details>
        <summary>Daily spending</summary>
        {Array.from(new Set(preview.filter((r) => !r.task).map((r) => r.date)))
          .sort()
          .map((date) => (
            <p key={date}>
              {date} ·{' '}
              {money(
                totals(
                  preview.filter((r) => r.date === date),
                  0,
                ).spent,
              )}
            </p>
          ))}
        {!spent.spent && <p>No spending this month.</p>}
      </details>
      {overdue.length > 0 && (
        <p role="status">
          {!!current.goal && (
            <label>
              Savings · {money(income - spent.spent)} of {money(current.goal)}
              <progress className="w-full" max={current.goal} value={Math.max(0, income - spent.spent)} />
            </label>
          )}
          {prior?.currency === current.currency && (
            <p>Change in spending since last month · {money(spent.spent - totals(prior.entries, 0).spent)}</p>
          )}
          <details>
            <summary>Daily spending</summary>
            {Array.from(new Set(preview.filter((r) => !r.task).map((r) => r.date)))
              .sort()
              .map((date) => (
                <p key={date}>
                  {date} ·{' '}
                  {money(
                    totals(
                      preview.filter((r) => r.date === date),
                      0,
                    ).spent,
                  )}
                </p>
              ))}
            {!spent.spent && <p>No spending this month.</p>}
          </details>
          {overdue.length} due or overdue · {overdue.map((b) => b.title).join(', ')}
        </p>
      )}
      <details>
        <summary>Spending by category</summary>
        <div className="studio-actions">
          <div
            className="spending-ring"
            aria-hidden
            style={{ background: fill ? 'conic-gradient(' + fill + ')' : 'var(--line)' }}
          />
          <div>
            {book.categories.map((name) => {
              const amt = spent.categories.get(name) ?? 0,
                limit = current.limits?.[name] ?? 0;
              const idx = categories.findIndex(([k]) => k === name);
              return (
                <div key={name}>
                  <i style={{ background: idx < 0 ? 'var(--line)' : colors[idx % colors.length] }} /> {name} ·{' '}
                  {money(amt)} {limit > 0 && ' / ' + money(limit)}{' '}
                  {limit > 0 && amt > limit && ' · Over limit'}
                </div>
              );
            })}
          </div>
        </div>
      </details>
      <details open={overdue.length > 0 || undefined}>
        <summary>Recurring bills ({active.length})</summary>
        <small>
          Monthly reminders appear here when you open the month. Payments count only when marked paid. Shorter
          months use their last day.
        </small>
        {active.map((b) => (
          <div className="studio-row" key={b.id}>
            <div>
              {b.title} · {money(b.amount)} · {due(b)} {paid(b) ? ' · Paid' : due(b) <= today ? ' · Due' : ''}
            </div>
            {!paid(b) && (
              <button
                onClick={() =>
                  persist({
                    ...current,
                    entries: [
                      {
                        id: crypto.randomUUID(),
                        billId: b.id,
                        title: b.title,
                        category: b.category,
                        amount: b.amount,
                        task: false,
                        done: false,
                        date: due(b),
                      },
                      ...current.entries,
                    ],
                  })
                }
              >
                Mark paid
              </button>
            )}
            <button onClick={() => persist({ ...current, stopped: [...(current.stopped ?? []), b.id] })}>
              Stop from this month
            </button>
          </div>
        ))}
        <form
          className="studio-actions"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            try {
              const bill = {
                id: crypto.randomUUID(),
                category,
                title: String(f.get('bill')).trim(),
                day: Number(f.get('day')),
                amount: cents(String(f.get('amount'))),
              };
              if (!bill.title || !bill.amount) throw Error('Enter a bill name and a positive amount.');
              if (persist({ ...current, bills: [...(current.bills ?? []), bill] })) e.currentTarget.reset();
            } catch (error) {
              say(String(error));
            }
          }}
        >
          <label>
            Bill · {category}
            <input name="bill" required maxLength={100} />
          </label>
          <label>
            Amount
            <input required name="amount" inputMode="decimal" />
          </label>
          <label>
            Due day
            <input type="number" name="day" required min={1} max={31} />
          </label>
          <button>Add monthly bill</button>
        </form>
      </details>
      <details>
        <summary>
          {month.slice(0, 4)} annual summary · {current.currency}
        </summary>
        <small>Saved months in this currency only</small>
        {yearly.map((r) => (
          <div key={r.month}>
            <strong>{r.month}</strong>
            <label>
              Income · {money(r.income)}
              <progress style={{ accentColor: '#4da88a', width: '100%' }} max={peak} value={r.income} />
            </label>
            <label>
              Expenses · {money(r.cost)}
              <progress style={{ accentColor: '#e3ad58', width: '100%' }} max={peak} value={r.cost} />
            </label>
          </div>
        ))}
        <div className="studio-scroll">
          <table>
            <thead>
              <tr>
                <th>Month</th>
                <th>Income</th>
                <th>Expenses</th>
                <th>Net</th>
              </tr>
            </thead>
            <tbody>
              {[...yearly, { ...sum, month: 'Total' }].map((r) => (
                <tr key={r.month}>
                  <td>{r.month}</td>
                  <td>{money(r.income)}</td>
                  <td>{money(r.cost)}</td>
                  <td>{money(r.income - r.cost)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <details>
        <summary>Import and export · CSV / Excel</summary>
        <p>
          Use Date (YYYY-MM-DD), Description, Category and Amount. Import adds records to this month. Export
          uses saved records.
        </p>
        <div className="studio-actions">
          <select
            aria-label="Spreadsheet format"
            style={{ width: 'auto' }}
            value={format}
            onChange={(e) => select(e.target.value)}
          >
            <option value="csv">CSV</option>
            <option value="xlsx">Excel</option>
          </select>
          <button
            onClick={async () => {
              try {
                await (
                  await import('./ledger-io')
                ).writeLedger(current.entries, month, current.currency, format);
              } catch (e) {
                say(String(e));
              }
            }}
          >
            Download spreadsheet
          </button>
        </div>
        <label>
          Import spreadsheet
          <input
            type="file"
            accept=".csv,.xlsx"
            disabled={unsaved}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              stage([]);
              if (!file) return;
              try {
                stage(await (await import('./ledger-io')).readLedger(file, month, current.currency));
                say('Review rows before adding.');
              } catch (e) {
                say(String(e));
              }
            }}
          />
        </label>
        {incoming.length > 0 && (
          <>
            <p>
              {incoming.length} rows · {money(totals(incoming, 0).spent)} · Existing rows are kept. Duplicate
              rows will be added again.
            </p>
            <button
              onClick={() => {
                if (
                  persist(
                    { ...current, entries: [...current.entries, ...incoming] },
                    Array.from(new Set([...book.categories, ...incoming.map((r) => r.category)])),
                  )
                )
                  stage([]);
              }}
            >
              Confirm import
            </button>
            <button onClick={() => stage([])}>Cancel import</button>
          </>
        )}
      </details>
      {message && <p role="status">{message}</p>}
    </div>
  );
}
