import { notify } from '../../state/notify';
import LedgerExtras, { shiftMonth, type Bill } from './LedgerExtras';
import './monthly.css';
import { useM52HeaderActions } from './batch-m5-2-ui';
import { useMemo, useState, type FormEvent } from 'react';
import {
  Download,
  Banknote,
  HeartPulse,
  ShoppingBasket,
  ReceiptText,
  Shapes,
  Plus,
  Pencil,
  Trash2,
} from 'lucide-react';
import { cents, totals } from './monthly-ledger.mjs';

export type Entry = {
  billId?: string;
  id: string;
  title: string;
  category: string;
  amount: number;
  date: string;
  task: boolean;
  done: boolean;
};
export type Month = {
  income?: number;
  bills?: Bill[];
  stopped?: string[];
  limits?: Record<string, number>;
  budget: number;
  currency: string;
  entries: Entry[];
};
export type Book = { months: Record<string, Month>; categories: string[] };
const key = 'jk_monthly_expenses_v1';
const defaults: Book = { months: {}, categories: ['Medical', 'Bills', 'Groceries', 'Miscellaneous'] };
const icons = [HeartPulse, ReceiptText, ShoppingBasket, Shapes];
const now = new Date();
const today = [
  now.getFullYear(),
  String(now.getMonth() + 1).padStart(2, '0'),
  String(now.getDate()).padStart(2, '0'),
].join('-');

function load() {
  try {
    const raw = localStorage.getItem(key);
    return { book: raw ? (JSON.parse(raw) as Book) : defaults, raw, blocked: false };
  } catch {
    return { book: defaults, raw: null, blocked: true };
  }
}

export default function MonthlyExpenses() {
  const [sample, showSample] = useState(false);
  return <MonthlyWorkspace key={String(sample)} sample={sample} toggle={() => showSample(!sample)} />;
}

function exampleBook(): Book {
  const period = today.slice(0, 7);
  const entries: Entry[] = [
    ['03', 'Weekly groceries', 'Groceries', 185000],
    ['06', 'Electricity', 'Bills', 126000],
    ['10', 'Dental checkup', 'Medical', 85000],
    ['15', 'Train pass', 'Miscellaneous', 62000],
    ['17', 'Pay internet bill', 'Bills', 0],
    ['20', 'Review savings', 'Miscellaneous', 0],
  ].map(([day, title, category, amount], i) => ({
    id: 'example-' + i,
    date: period + '-' + day,
    title: String(title),
    category: String(category),
    amount: Number(amount),
    task: amount === 0,
    done: i === 4,
  }));
  return {
    ...defaults,
    months: { [period]: { currency: 'INR', income: 3500000, budget: 1200000, entries } },
  };
}

function MonthlyWorkspace({ sample, toggle }: { sample: boolean; toggle: () => void }) {
  const [store, setStore] = useState(() =>
    sample ? { book: exampleBook(), raw: null, blocked: true } : load(),
  );
  const [month, setMonth] = useState(today.slice(0, 7));
  const [category, choose] = useState('Medical');
  const [task, setTask] = useState(false);
  const [editing, edit] = useState<Entry>();
  const [status, say] = useState('');
  const [custom, showCustom] = useState(false);
  const [deleted, undo] = useState<Entry>();
  const { book } = store;
  const current = book.months[month] ?? { currency: 'INR', budget: 0, entries: [] };

  const formatter = new Intl.NumberFormat(undefined, { style: 'currency', currency: current.currency });
  const money = (n: number) => formatter.format(n / 100);
  const first = today.startsWith(month) ? today : month + '-01';
  const tasks = current.entries.filter((entry) => entry.task);
  const expenses = current.entries.filter((entry) => !entry.task);

  const [draft, setDraft] = useState<{ title: string; amount: string; date: string }>();
  const [budgetText, setBudgetText] = useState<string>();
  function startEdit(row?: Entry) {
    edit(row);
    setDraft(row ? { title: row.title, amount: String(row.amount / 100), date: row.date } : undefined);
  }
  function previewAmount(value: string | undefined, fallback: number) {
    if (value === undefined) return fallback;
    try {
      return cents(value);
    } catch {
      return fallback;
    }
  }
  const budget = previewAmount(budgetText, current.budget);
  const pending =
    draft && (editing || draft.title || draft.amount || draft.date !== first)
      ? {
          id: editing?.id ?? 'draft',
          title: draft.title || (task ? 'New task' : 'New expense'),
          category,
          date: draft.date,
          amount: task ? 0 : previewAmount(draft.amount, 0),
          task,
          done: editing?.done ?? false,
        }
      : undefined;
  const preview = pending
    ? [pending, ...current.entries.filter((x) => x.id !== pending.id)]
    : current.entries;
  const previewExpenses = preview.filter((x) => !x.task);
  const previewTasks = preview.filter((x) => x.task);
  const summary = totals(preview, budget);
  const unsaved = !!pending || budgetText !== undefined;
  const reportJson = JSON.stringify({
    month,
    currency: current.currency,
    budget: budget / 100,
    spent: summary.spent / 100,
    remaining: summary.remaining / 100,
    unsaved,
    entries: preview.map(({ amount, ...row }) => ({ ...row, amount: amount / 100 })),
  });
  const report = useMemo(() => JSON.parse(reportJson), [reportJson]);
  const copy = [
    month,
    'Budget ' + money(budget),
    'Spent ' + money(summary.spent),
    'Remaining ' + money(summary.remaining),
    ...preview.map((row) =>
      [row.date, row.category, row.title, row.task ? (row.done ? 'Done' : 'To-do') : money(row.amount)].join(
        ' · ',
      ),
    ),
  ].join('\n');
  useM52HeaderActions('monthly-expenses-' + month, copy, report, unsaved ? 'Unsaved preview' : month);

  const [past, back] = useState<Book[]>([]),
    [future, forward] = useState<Book[]>([]);
  const [reportTitle, titleReport] = useState('Monthly expenses');
  const [showTasks, includeTasks] = useState(true);
  function switchMonth(next: string) {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(next) || next.startsWith('0000')) return;
    if (unsaved && !confirm('Discard unsaved edits and switch month?')) return;
    setMonth(next);
    setBudgetText(undefined);
    startEdit();
    undo(undefined);
    say('');
    setPdfError('');
    back([]);
    forward([]);
  }
  function save(next: Month, categories = book.categories, history = false) {
    try {
      totals(next.entries, next.budget);
      const updated = { categories, months: { ...book.months, [month]: next } };
      if (!store.blocked && localStorage.getItem(key) !== store.raw) {
        say('Another tab changed your records. Reload before saving.');
        return false;
      }
      const raw = JSON.stringify(updated);
      if (!store.blocked) localStorage.setItem(key, raw);
      if (!history) {
        back([...past.slice(-19), book]);
        forward([]);
      }
      setStore({ book: updated, raw, blocked: store.blocked });
      if (!store.blocked) notify('Expenses saved in this browser.');
      say(
        sample
          ? 'Sample changes stay in this preview.'
          : store.blocked
            ? 'Session only. Storage is unavailable.'
            : 'Saved in this browser.',
      );
      return true;
    } catch {
      say('Could not save. Check available storage and the amounts.');
      return false;
    }
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    try {
      const title = String(data.get('title')).trim();
      const date = String(data.get('date'));
      if (!title || date.slice(0, 7) !== month) throw Error('Enter a name and a date in the selected month.');
      const amount = task ? 0 : cents(String(data.get('amount')));
      if (!task && amount === 0) throw Error('Expense amount must be positive.');
      const row = {
        billId: editing?.billId,
        id: editing?.id ?? crypto.randomUUID(),
        title,
        amount,
        category,
        task,
        date,
        done: editing?.done ?? false,
      };
      const entries = [row, ...current.entries.filter((x) => x.id !== row.id)].sort((a, b) =>
        b.date.localeCompare(a.date),
      );
      if (save({ ...current, entries })) {
        form.reset();
        startEdit();
      }
    } catch (error) {
      say(String(error));
    }
  }

  function renderList(rows: Entry[], label: string) {
    return (
      <section className="ledger-box">
        <h3>
          {label} <small>{rows.length}</small>
        </h3>
        {!rows.length && <p>No {label.toLowerCase()} this month.</p>}
        {rows.map((row) => (
          <div className="ledger-row" key={row.id}>
            {row.task && (
              <input
                type="checkbox"
                checked={row.done}
                aria-label={'Complete ' + row.title}
                onChange={() =>
                  save({
                    ...current,
                    entries: current.entries.map((x) => (x.id === row.id ? { ...x, done: !x.done } : x)),
                  })
                }
              />
            )}
            <div>
              <strong style={{ textDecoration: row.done ? 'line-through' : undefined }}>{row.title}</strong>
              <small>
                {row.date.slice(8)} · {row.category}
              </small>
            </div>
            {!row.task && <b>{money(row.amount)}</b>}
            <button
              aria-label={'Edit ' + row.title}
              onClick={() => {
                setTask(row.task);
                choose(row.category);
                startEdit(row);
                document.getElementById('monthly-form')?.scrollIntoView({ block: 'center' });
              }}
            >
              <Pencil size={15} />
            </button>
            <button
              aria-label={'Delete ' + row.title}
              onClick={() => {
                if (save({ ...current, entries: current.entries.filter((x) => x.id !== row.id) })) {
                  undo(row);
                  if (editing?.id === row.id) startEdit();
                }
              }}
            >
              <Trash2 size={15} />
            </button>
          </div>
        ))}
      </section>
    );
  }

  const period = new Date(month + '-01T12:00:00').toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
  const completed = previewTasks.filter((t) => t.done).length;
  const [downloading, setDownloading] = useState(false);
  const [pdfError, setPdfError] = useState('');
  async function downloadReport() {
    setPdfError('');
    if (budgetText !== undefined && previewAmount(budgetText, -1) < 0) {
      setPdfError('Check the monthly budget before downloading.');
      return;
    }
    if (
      pending &&
      (!draft?.title.trim() || !pending.date.startsWith(month) || (!task && pending.amount <= 0))
    ) {
      setPdfError('Complete the entry or cancel it before downloading.');
      return;
    }
    setDownloading(true);
    try {
      const { monthlyPdf } = await import('./monthly-pdf');
      const bytes = await monthlyPdf({
        period,
        currency: current.currency,
        budget,
        spent: summary.spent,
        rows: showTasks ? preview : previewExpenses,
        draft: unsaved,
        heading: reportTitle.trim() || 'Monthly expenses',
        sample,
      });
      const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = (sample ? 'sample-' : '') + 'expenses-' + month + (unsaved ? '-draft' : '') + '.pdf';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch {
      setPdfError('Could not create the PDF. Please try again.');
    } finally {
      setDownloading(false);
    }
  }
  const used = budget ? Math.round((summary.spent / budget) * 100) : 0;
  return (
    <div className="monthly-ledger">
      <div className="ledger-toolbar">
        <div>
          <div className="studio-actions">
            <button
              className="month-button"
              aria-label="Previous month"
              onClick={() => switchMonth(shiftMonth(month, -1))}
            >
              ←
            </button>
            <h2>{period}</h2>
            <button
              className="month-button"
              aria-label="Next month"
              onClick={() => switchMonth(shiftMonth(month, 1))}
            >
              →
            </button>
          </div>
          <p>
            {previewExpenses.length} {previewExpenses.length === 1 ? 'expense' : 'expenses'} · {completed} of{' '}
            {previewTasks.length} tasks done
          </p>
        </div>
        <div className="studio-actions">
          <button
            type="button"
            disabled={unsaved || !past.length}
            onClick={() => {
              const prev = past.at(-1)!;
              if (
                save(prev.months[month] ?? { budget: 0, currency: 'INR', entries: [] }, prev.categories, true)
              ) {
                forward([book, ...future]);
                back(past.slice(0, -1));
                choose(prev.categories[0]);
                undo(undefined);
              }
            }}
          >
            Undo
          </button>
          <button
            type="button"
            disabled={unsaved || !future.length}
            onClick={() => {
              const next = future[0];
              if (save(next.months[month], next.categories, true)) {
                back([...past, book]);
                forward(future.slice(1));
                undo(undefined);
              }
            }}
          >
            Redo
          </button>
        </div>
        <button
          className="month-button"
          disabled={downloading || (!sample && store.blocked)}
          onClick={() => {
            if (
              (sample || unsaved) &&
              !confirm(
                sample
                  ? 'Leave the example and discard sample edits?'
                  : 'Discard your unsaved draft and view the sample?',
              )
            )
              return;
            toggle();
          }}
        >
          {sample ? 'Back to my expenses' : 'Try sample'}
        </button>
        <button type="button" className="ledger-download" disabled={downloading} onClick={downloadReport}>
          <Download size={17} aria-hidden="true" />
          {downloading ? 'Creating PDF…' : 'Download A4 PDF'}
        </button>
      </div>
      {pdfError && <div role="alert">{pdfError}</div>}
      {sample && (
        <p className="sample-note">
          Sample month · Edit these entries or download a sample PDF. Your own records stay separate.
        </p>
      )}
      <details className="monthly-tools">
        <summary>Income, category limits, recurring bills &amp; spreadsheets</summary>
        <LedgerExtras
          key={month + current.currency}
          book={book}
          current={current}
          save={save}
          month={month}
          category={category}
          money={money}
          preview={preview}
          today={today}
          unsaved={unsaved}
        />
      </details>
      <div className="ledger-desk" onChange={() => setPdfError('')} onClick={() => setPdfError('')}>
        <div className="ledger-editor">
          <section className="ledger-box" id="monthly-form">
            <h3>Entry details</h3>
            <div className="ledger-switch" role="group" aria-label="Entry type">
              {['Expense', 'To-do'].map((label, i) => (
                <button
                  key={label}
                  className="jk-tactile-sm"
                  disabled={!!editing}
                  aria-pressed={task === Boolean(i)}
                  onClick={() => {
                    if (task !== Boolean(i)) {
                      setDraft(undefined);
                      setTask(Boolean(i));
                    }
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            <form
              key={month + (editing?.id ?? String(task))}
              onSubmit={submit}
              onChange={(e) => {
                const values = new FormData(e.currentTarget);
                setDraft({
                  title: String(values.get('title')),
                  amount: String(values.get('amount') ?? ''),
                  date: String(values.get('date')),
                });
              }}
            >
              <label>
                Category
                <select className="jk-select" value={category} onChange={(e) => choose(e.target.value)}>
                  {book.categories.map((name) => (
                    <option key={name}>{name}</option>
                  ))}
                </select>
              </label>
              <label>
                {task ? 'Task' : 'Description'}
                <input
                  className="jk-input"
                  name="title"
                  maxLength={100}
                  required
                  defaultValue={editing?.title}
                />
              </label>
              {!task && (
                <label>
                  Amount
                  <input
                    className="jk-input"
                    name="amount"
                    inputMode="decimal"
                    placeholder="0.00"
                    required
                    defaultValue={editing ? editing.amount / 100 : ''}
                  />
                </label>
              )}
              <label>
                {task ? 'Due date' : 'Date'}
                <input
                  className="jk-input"
                  name="date"
                  type="date"
                  required
                  defaultValue={editing?.date ?? first}
                />
              </label>
              <button className="ledger-primary jk-tactile-sm">
                {editing ? 'Save changes' : task ? 'Add task' : 'Add expense'}
              </button>
              {pending && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.form?.reset();
                    startEdit();
                  }}
                >
                  Cancel
                </button>
              )}
            </form>
          </section>

          {renderList(expenses, 'Expenses')}
          {renderList(tasks, 'Tasks')}
        </div>
        <section className="ledger-preview">
          <h3>
            Live preview <small>{unsaved ? 'Unsaved draft' : 'A4 · PDF'}</small>
          </h3>
          <article className="ledger-sheet">
            <div className="statement-kicker">
              XVOKIT &nbsp; / &nbsp; {sample ? 'SAMPLE' : 'MONTHLY FINANCE'}{' '}
              <span>{unsaved ? 'DRAFT' : month}</span>
            </div>
            <div className="ledger-heading">
              <h2>{reportTitle.trim() || 'Monthly expenses'}</h2>
              <span>
                {period}
                <br />
                {current.currency}
              </span>
            </div>
            <div className="ledger-summary">
              <div>
                Budget<b>{money(budget)}</b>
              </div>
              <div>
                Spent<b>{money(summary.spent)}</b>
              </div>
              <div>
                {summary.remaining < 0 ? 'Over budget' : 'Remaining'}
                <b>{money(Math.abs(summary.remaining))}</b>
              </div>
            </div>
            {budget > 0 && (
              <div className="ledger-meter">
                <div>
                  <span
                    style={{
                      width: Math.min(100, used) + '%',
                      background: summary.remaining < 0 ? '#b34329' : '#157558',
                    }}
                  />
                </div>
                {used}% of budget used
              </div>
            )}
            <table aria-label="Monthly expenses">
              <thead>
                <tr>
                  <th>Day</th>
                  <th>Description</th>
                  <th>Amount</th>
                </tr>
              </thead>
              <tbody>
                {!previewExpenses.length && (
                  <tr>
                    <td colSpan={3}>Add an expense to start your report.</td>
                  </tr>
                )}
                {previewExpenses.map((row) => (
                  <tr key={row.id} data-draft={row === pending}>
                    <td>{row.date.slice(8)}</td>
                    <td>
                      {row.title}
                      <span>{row.category}</span>
                    </td>
                    <td>{money(row.amount)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th colSpan={2}>Total spent</th>
                  <td>{money(summary.spent)}</td>
                </tr>
              </tfoot>
            </table>
            {showTasks && (
              <>
                <div className="ledger-check">
                  Tasks completed{' '}
                  <b>
                    {completed} / {previewTasks.length}
                  </b>
                </div>
                {previewTasks.map((row) => (
                  <p key={row.id} data-draft={row === pending}>
                    {row.done ? '☑' : '☐'} {row.title} · {row.date}
                  </p>
                ))}
              </>
            )}
          </article>
        </section>
        <section className="ledger-settings">
          <h3>Document</h3>
          <div className="report-options">
            <label>
              Report title
              <input maxLength={45} value={reportTitle} onChange={(e) => titleReport(e.target.value)} />
            </label>
            <label>
              <input type="checkbox" checked={showTasks} onChange={(e) => includeTasks(e.target.checked)} />{' '}
              Include tasks
            </label>
          </div>
          <h3>Monthly budget</h3>
          <label>
            Month
            <input
              className="jk-input"
              aria-label="Month"
              type="month"
              value={month}
              onChange={(e) => {
                const next = e.target.value;
                if (/^\d{4}-(0[1-9]|1[0-2])$/.test(next)) {
                  switchMonth(next);
                }
              }}
            />
          </label>
          <form
            className="ledger-budget"
            key={month + current.budget}
            onSubmit={(e) => {
              e.preventDefault();
              try {
                if (save({ ...current, budget: cents(String(new FormData(e.currentTarget).get('budget'))) }))
                  setBudgetText(undefined);
              } catch (error) {
                say(String(error));
              }
            }}
          >
            <label>
              Budget amount
              <input
                className="jk-input"
                name="budget"
                inputMode="decimal"
                required
                value={budgetText ?? current.budget / 100}
                onChange={(e) => setBudgetText(e.target.value)}
              />
            </label>
            <label>
              Currency
              <select
                className="jk-select"
                value={current.currency}
                disabled={expenses.length > 0 || !!current.bills?.length || !!current.income}
                onChange={(e) => save({ ...current, currency: e.target.value })}
              >
                {['INR', 'USD', 'EUR', 'GBP', 'CAD', 'AUD', 'AED', 'SGD'].map((code) => (
                  <option key={code}>{code}</option>
                ))}
              </select>
            </label>
            <button className="jk-tactile-sm">Set budget</button>
            {budgetText !== undefined && (
              <button type="button" onClick={() => setBudgetText(undefined)}>
                Reset budget
              </button>
            )}
          </form>

          <h3>Categories</h3>
          <div className="ledger-grid" role="group" aria-label="Choose category">
            {book.categories.map((name, i) => {
              const Icon = icons[i] ?? Banknote;
              return (
                <button key={name} aria-pressed={category === name} onClick={() => choose(name)}>
                  <Icon size={19} />
                  {name}
                  <strong>{money(summary.categories.get(name) ?? 0)}</strong>
                </button>
              );
            })}
            <button aria-expanded={custom} onClick={() => showCustom(!custom)}>
              <Plus size={19} />
              Custom category
            </button>
          </div>
          {custom && (
            <form
              className="ledger-budget"
              onSubmit={(e) => {
                e.preventDefault();
                const name = String(new FormData(e.currentTarget).get('category')).trim();
                if (!name || book.categories.some((c) => c.toLowerCase() === name.toLowerCase()))
                  return say('Choose a new category name.');
                if (save(current, [...book.categories, name])) {
                  choose(name);
                  showCustom(false);
                }
              }}
            >
              <label>
                Category name
                <input className="jk-input" name="category" maxLength={36} required />
              </label>
              <button>Add category</button>
            </form>
          )}
        </section>
      </div>
      <div className="ledger-foot">
        <span>
          {expenses.length} expenses · {money(summary.spent)}
        </span>
        <div role="status">
          {unsaved ? 'Preview includes unsaved changes. ' : ''}
          {status ||
            (sample
              ? 'Sample · Changes are temporary'
              : store.blocked
                ? 'Session only'
                : 'Stored in this browser')}
          {deleted && (
            <button
              onClick={() => {
                if (save({ ...current, entries: [deleted, ...current.entries] })) undo(undefined);
              }}
            >
              Undo delete
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
