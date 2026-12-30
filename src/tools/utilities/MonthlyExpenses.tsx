import { readBook } from './ledger-backup';
import { download } from '../studio/common';
import { notify } from '../../state/notify';
import LedgerExtras, { shiftMonth, type Bill } from './LedgerExtras';
import './monthly.css';
import { useM52HeaderActions } from './batch-m5-2-ui';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Download,
  Printer,
  RotateCcw,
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
  goal?: number;
  notes?: string;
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
  const [revision, reset] = useState(0);
  return (
    <MonthlyWorkspace
      key={String(sample) + revision}
      sample={sample}
      toggle={() => showSample(!sample)}
      reset={() => reset(revision + 1)}
    />
  );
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

function MonthlyWorkspace({
  sample,
  toggle,
  reset,
}: {
  sample: boolean;
  toggle: () => void;
  reset: () => void;
}) {
  const [store, setStore] = useState(() =>
    sample ? { book: exampleBook(), raw: null, blocked: true } : load(),
  );
  const [month, setMonth] = useState(today.slice(0, 7));
  const [category, choose] = useState('Medical');
  const [adding, setAdding] = useState(false);
  const [accent, setAccent] = useState('#ff5c89');
  const [printUrl, print] = useState('');
  useEffect(
    () => () => {
      if (printUrl) URL.revokeObjectURL(printUrl);
    },
    [printUrl],
  );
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
    setAdding(false);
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
    ? editing
      ? current.entries.map((x) => (x.id === editing.id ? pending : x))
      : [pending, ...current.entries]
    : current.entries;
  const previewExpenses = preview.filter((x) => !x.task);
  const previewTasks = preview.filter((x) => x.task);
  const summary = totals(preview, budget);
  const unsaved = !!pending || budgetText !== undefined;
  const reportJson = JSON.stringify({
    month,
    currency: current.currency,
    budget: budget / 100,
    income: (current.income ?? 0) / 100,
    netSavings: ((current.income ?? 0) - summary.spent) / 100,
    spent: summary.spent / 100,
    remaining: summary.remaining / 100,
    unsaved,
    notes: current.notes,
    entries: preview.map(({ amount, ...row }) => ({ ...row, amount: amount / 100 })),
  });
  const report = useMemo(() => JSON.parse(reportJson), [reportJson]);
  const copy = [
    month,
    'Income ' + money(current.income ?? 0),
    'Net savings ' + money((current.income ?? 0) - summary.spent),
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
  function save(next: Month, categories = book.categories, history = false, quiet = false) {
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
      if (!quiet && !store.blocked) notify('Expenses saved in this browser.');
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

  function renderList(rows: Entry[], isTask: boolean) {
    const kind = isTask ? 'task' : 'expense';
    const creating = !editing && ((adding && task === isTask) || (!adding && !isTask && !rows.length));
    const items = creating ? [undefined, ...rows] : rows;
    return (
      <section className="ledger-box">
        <div className="ledger-bar">
          <h3>
            {isTask ? 'To-do list' : 'Expenses'} ({rows.length})
          </h3>
          <button
            className="mint"
            disabled={!!pending}
            onClick={() => {
              setTask(isTask);
              setAdding(true);
              requestAnimationFrame(() =>
                document.querySelector<HTMLInputElement>('#monthly-form [name=title]')?.focus(),
              );
            }}
          >
            <Plus size={15} />
            Add {kind}
          </button>
        </div>
        {items.map((row, i) => {
          const active = row ? editing?.id === row.id : creating;
          const locked = !active && !!pending;
          function begin() {
            if (!row || active || locked) return;
            setTask(isTask);
            choose(row.category);
            startEdit(row);
          }
          return (
            <form
              className="entry-card"
              id={active ? 'monthly-form' : undefined}
              key={month + (row?.id ?? kind)}
              onSubmit={(e) => (active ? submit(e) : e.preventDefault())}
              onChange={(e) => {
                const data = new FormData(e.currentTarget);
                if (!active) begin();
                setTask(isTask);
                choose(String(data.get('category')));
                setDraft({
                  title: String(data.get('title')),
                  amount: String(data.get('amount') ?? ''),
                  date: String(data.get('date')),
                });
              }}
            >
              <div className="ledger-bar">
                <strong>
                  {row ? (isTask ? 'Task' : 'Item') + ' #' + (i + (creating ? 0 : 1)) : 'New ' + kind}
                </strong>
                {row && (
                  <div className="ledger-actions">
                    {row.task && (
                      <label className="inline-check">
                        <input
                          type="checkbox"
                          checked={row.done}
                          aria-label={'Complete ' + row.title}
                          disabled={!!pending}
                          onChange={(e) => {
                            e.stopPropagation();
                            save({
                              ...current,
                              entries: current.entries.map((x) =>
                                x.id === row.id ? { ...x, done: !x.done } : x,
                              ),
                            });
                          }}
                        />
                        Done
                      </label>
                    )}
                    <button
                      type="button"
                      disabled={locked}
                      aria-label={'Edit ' + row.title}
                      onClick={(e) => {
                        begin();
                        e.currentTarget.form?.querySelector<HTMLInputElement>('input[name=title]')?.focus();
                      }}
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      disabled={locked}
                      aria-label={'Delete ' + row.title}
                      onClick={() => {
                        if (save({ ...current, entries: current.entries.filter((x) => x.id !== row.id) })) {
                          undo(row);
                          if (active) startEdit();
                        }
                      }}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                )}
              </div>
              <div className="ledger-pair">
                <label>
                  {isTask ? 'Task' : 'Description'}
                  <input
                    disabled={locked}
                    name="title"
                    required
                    maxLength={100}
                    placeholder={isTask ? 'Pay electricity bill' : 'e.g. Weekly groceries'}
                    value={active ? (draft?.title ?? '') : (row?.title ?? '')}
                    onChange={() => {}}
                  />
                </label>
                {!isTask && (
                  <label>
                    Amount
                    <input
                      name="amount"
                      inputMode="decimal"
                      disabled={locked}
                      placeholder="0.00"
                      required
                      value={active ? (draft?.amount ?? '') : row ? row.amount / 100 : ''}
                      onChange={() => {}}
                    />
                  </label>
                )}
                <label>
                  {isTask ? 'Due date' : 'Date'}
                  <input
                    name="date"
                    disabled={locked}
                    type="date"
                    required
                    value={active ? (draft?.date ?? first) : row?.date}
                    onChange={() => {}}
                  />
                </label>
                <label>
                  Category
                  <select
                    name="category"
                    disabled={locked}
                    value={active ? category : row?.category}
                    onChange={() => {}}
                  >
                    {book.categories.map((name) => (
                      <option key={name}>{name}</option>
                    ))}
                  </select>
                </label>
              </div>
              {active && (
                <div className="ledger-actions">
                  <button className="mint" type="submit">
                    {row ? 'Save changes' : 'Save ' + kind}
                  </button>
                  {(pending || adding) && (
                    <button type="button" onClick={() => startEdit()}>
                      Cancel
                    </button>
                  )}
                </div>
              )}
            </form>
          );
        })}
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
  async function downloadReport(printing = false) {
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
        accent,
        notes: current.notes,
        income: current.income,
      });
      const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }));
      if (printing) {
        print(url);
        return;
      }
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

  const amountLeft = summary.remaining < 0 ? 'Over budget' : 'Remaining';
  return (
    <div className="monthly-ledger" style={{ '--report-color': accent } as React.CSSProperties}>
      <div className="ledger-toolbar jk-surface">
        <div className="ledger-actions">
          <button className="yellow" disabled={downloading} onClick={() => downloadReport()}>
            <Download size={16} />
            {downloading ? 'Preparing…' : 'Download PDF'}
          </button>
          <button className="sky" disabled={downloading} onClick={() => downloadReport(true)}>
            <Printer size={16} />
            Print A4
          </button>
          {sample && (
            <button
              onClick={() => {
                if (confirm('Reset the sample month?')) reset();
              }}
            >
              <RotateCcw size={14} />
              Reset sample
            </button>
          )}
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
        </div>
        <div className="ledger-actions">
          <div className="swatches" role="group" aria-label="Report accent color">
            {['#ffd84d', '#6ee7b7', '#7fd8ff', '#b8f34a', '#c4b5fd', '#ffa94d', '#ff6b5e', '#ff5c89'].map(
              (color, i) => (
                <button
                  key={color}
                  aria-pressed={accent === color}
                  aria-label={['Yellow', 'Mint', 'Sky', 'Lime', 'Violet', 'Orange', 'Coral', 'Pink'][i]}
                  onClick={() => setAccent(color)}
                  style={{ background: color }}
                />
              ),
            )}
          </div>
          <select
            aria-label="Currency"
            value={current.currency}
            onChange={(e) => {
              if (
                (expenses.length ||
                  current.bills?.length ||
                  current.income ||
                  current.budget ||
                  current.goal ||
                  budget ||
                  pending?.amount ||
                  Object.values(current.limits ?? {}).some(Boolean)) &&
                !confirm('Change currency labels for this month? Amounts will not be converted.')
              )
                return;
              save({ ...current, currency: e.target.value });
            }}
          >
            {['INR', 'USD', 'EUR', 'GBP', 'CAD', 'AUD', 'AED', 'SGD'].map((code) => (
              <option key={code} value={code}>
                {
                  new Intl.NumberFormat('en', { style: 'currency', currency: code })
                    .formatToParts(1)
                    .find((part) => part.type === 'currency')?.value
                }{' '}
                {code}
              </option>
            ))}
          </select>
        </div>
      </div>
      {printUrl && (
        <iframe
          className="ledger-print"
          title="Print monthly statement"
          key={printUrl}
          src={printUrl}
          onLoad={(e) => {
            try {
              e.currentTarget.contentWindow?.print();
            } catch {
              setPdfError('Download the PDF to print in this browser.');
            }
          }}
        />
      )}
      {pdfError && <div role="alert">{pdfError}</div>}
      <div className="ledger-desk">
        <div className="ledger-editor">
          <section className="ledger-box">
            <div className="ledger-bar">
              <h3>{sample ? 'Sample month' : 'Monthly details'}</h3>
              <div className="studio-actions">
                <button
                  type="button"
                  disabled={unsaved || !past.length}
                  onClick={() => {
                    const prev = past.at(-1)!;
                    if (
                      save(
                        prev.months[month] ?? { budget: 0, currency: 'INR', entries: [] },
                        prev.categories,
                        true,
                      )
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
            </div>
            <div className="ledger-pair metadata">
              <label>
                Report title
                <input maxLength={45} value={reportTitle} onChange={(e) => titleReport(e.target.value)} />
              </label>
              <div className="month-field">
                Month
                <div className="month-picker">
                  <button aria-label="Previous month" onClick={() => switchMonth(shiftMonth(month, -1))}>
                    ←
                  </button>
                  <input
                    aria-label="Month"
                    type="month"
                    value={month}
                    onChange={(e) => switchMonth(e.target.value)}
                  />
                  <button aria-label="Next month" onClick={() => switchMonth(shiftMonth(month, 1))}>
                    →
                  </button>
                </div>
              </div>
              <label>
                Monthly budget
                <input
                  name="budget"
                  inputMode="decimal"
                  value={budgetText ?? current.budget / 100}
                  onChange={(e) => setBudgetText(e.target.value)}
                />
              </label>
              <label>
                Monthly income
                <input
                  key={month + '-' + current.income}
                  defaultValue={(current.income ?? 0) / 100}
                  inputMode="decimal"
                  onBlur={(e) => {
                    try {
                      const income = cents(e.target.value);
                      if (income !== (current.income ?? 0) && !save({ ...current, income }))
                        e.target.value = String((current.income ?? 0) / 100);
                    } catch {
                      e.target.value = String((current.income ?? 0) / 100);
                      setPdfError('Enter income with up to two decimal places.');
                    }
                  }}
                />
              </label>
            </div>
            {budgetText !== undefined && (
              <div className="ledger-actions">
                <button
                  className="mint"
                  onClick={() => {
                    try {
                      if (save({ ...current, budget: cents(budgetText) })) setBudgetText(undefined);
                    } catch {
                      setPdfError('Enter a valid budget.');
                    }
                  }}
                >
                  Set budget
                </button>
                <button onClick={() => setBudgetText(undefined)}>Cancel</button>
              </div>
            )}
          </section>
          <div className="ledger-pair">
            <section className="ledger-box">
              <div className="ledger-bar">
                <h3>Categories</h3>
                <button
                  aria-label="Custom category"
                  aria-expanded={custom}
                  onClick={() => showCustom(!custom)}
                >
                  <Plus size={15} />
                </button>
              </div>
              <div className="category-list">
                {book.categories.map((name, i) => {
                  const Icon = icons[i] ?? Banknote;
                  return (
                    <button key={name} aria-pressed={category === name} onClick={() => choose(name)}>
                      <Icon size={15} />
                      {name}
                      <b>{money(summary.categories.get(name) ?? 0)}</b>
                    </button>
                  );
                })}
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
            <section className="ledger-box">
              <h3>Monthly summary</h3>
              <div className="ledger-bar">
                Budget<b>{money(budget)}</b>
              </div>
              <div className="ledger-bar">
                Spent<b>{money(summary.spent)}</b>
              </div>
              <div className="ledger-bar">
                {amountLeft}
                <b>{money(Math.abs(summary.remaining))}</b>
              </div>
              <label className="inline-check">
                <input type="checkbox" checked={showTasks} onChange={(e) => includeTasks(e.target.checked)} />
                Include tasks in PDF
              </label>
            </section>
          </div>
          {renderList(expenses, false)}
          {renderList(tasks, true)}
          <section className="ledger-box">
            <h3>Report notes</h3>
            <textarea
              aria-label="Report notes"
              rows={3}
              maxLength={180}
              placeholder="Add a note to this month’s statement"
              value={current.notes ?? ''}
              onChange={(e) => save({ ...current, notes: e.target.value }, book.categories, false, true)}
            />
          </section>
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
          {!sample && (
            <details className="monthly-tools">
              <summary>Back up and restore all months</summary>
              <p>Backups contain personal records in plain text. Store them privately.</p>
              <button
                disabled={unsaved}
                onClick={() =>
                  download(
                    JSON.stringify({ format: 'xvokit-expenses-1', book }),
                    'monthly-backup.json',
                    'application/json',
                  )
                }
              >
                Download backup
              </button>
              <label>
                Restore backup
                <input
                  type="file"
                  accept=".json"
                  disabled={unsaved || store.blocked}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    try {
                      if (file.size > 10 * 1024 * 1024) throw Error();
                      const next = readBook(await file.text());
                      if (
                        !confirm(
                          'Replace all saved months with ' +
                            Object.keys(next.months).length +
                            ' months from this backup? Download your current backup first.',
                        )
                      )
                        return;
                      if (localStorage.getItem(key) !== store.raw)
                        return say('Records changed. Reload before restoring.');
                      localStorage.setItem(key, JSON.stringify(next));
                      reset();
                    } catch {
                      say('Could not restore. Check the backup format and browser storage.');
                    }
                  }}
                />
              </label>
            </details>
          )}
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
        <section className="ledger-preview">
          <h3 className="ledger-bar">
            Live A4 preview{' '}
            <span>
              {previewExpenses.length} {previewExpenses.length === 1 ? 'item' : 'items'}
            </span>
          </h3>
          <article className="ledger-sheet">
            <div className="ledger-heading">
              <div>
                <h2>{reportTitle.trim() || 'Monthly expenses'}</h2>
                <strong>{sample ? 'Sample' : unsaved ? 'Draft' : 'Monthly report'}</strong>
              </div>
              <div>
                <b>{period}</b>
                <br />
                {current.currency}
              </div>
            </div>
            <div className="ledger-summary">
              <div>
                Budget<b>{money(budget)}</b>
              </div>
              <div>
                Spent<b>{money(summary.spent)}</b>
              </div>
              <div>
                {amountLeft}
                <b>{money(Math.abs(summary.remaining))}</b>
              </div>
            </div>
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
            {showTasks && previewTasks.length > 0 && (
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

            <div className="statement-bottom">
              <div>
                <strong>Notes</strong>
                <p>{current.notes || '—'}</p>
              </div>
              <div>
                <div className="ledger-bar">
                  Income<b>{money(current.income ?? 0)}</b>
                </div>
                <div className="ledger-bar">
                  Expenses<b>{money(summary.spent)}</b>
                </div>
                <div className="ledger-bar">
                  Net savings<b>{money((current.income ?? 0) - summary.spent)}</b>
                </div>
              </div>
            </div>
          </article>
        </section>
      </div>
    </div>
  );
}
