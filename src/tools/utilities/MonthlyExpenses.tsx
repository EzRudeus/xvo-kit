import './monthly.css';
import { useState, type FormEvent } from 'react';
import { Banknote, HeartPulse, ShoppingBasket, ReceiptText, Shapes, Plus, Pencil, Trash2 } from 'lucide-react';
import { cents, totals } from './monthly-ledger.mjs';

type Entry = {
  id: string; title: string; category: string; amount: number;
  date: string; task: boolean; done: boolean;
};
type Month = { budget: number; currency: string; entries: Entry[] };
type Book = { months: Record<string, Month>; categories: string[] };
const key = 'jk_monthly_expenses_v1';
const defaults: Book = { months: {}, categories: ['Medical', 'Bills', 'Groceries', 'Miscellaneous'] };
const icons = [HeartPulse, ReceiptText, ShoppingBasket, Shapes];
const now = new Date();
const today = [now.getFullYear(), String(now.getMonth()+1).padStart(2,'0'), String(now.getDate()).padStart(2,'0')].join('-');

function load() {
  try {
    const raw = localStorage.getItem(key);
    return { book: raw ? JSON.parse(raw) as Book : defaults, raw, blocked: false };
  } catch { return { book: defaults, raw: null, blocked: true }; }
}

export default function MonthlyExpenses() {
  const [store, setStore] = useState(load);
  const [month, setMonth] = useState(today.slice(0,7));
  const [category, choose] = useState('Medical');
  const [task, setTask] = useState(false);
  const [editing, edit] = useState<Entry>();
  const [status, say] = useState('');
  const [custom, showCustom] = useState(false);
  const [deleted, undo] = useState<Entry>();
  const { book } = store;
  const current = book.months[month] ?? { currency: 'INR', budget: 0, entries: [] };
  const summary = totals(current.entries, current.budget);
  const formatter = new Intl.NumberFormat(undefined, { style: 'currency', currency: current.currency });
  const money = (n: number) => formatter.format(n / 100);
  const first = today.startsWith(month) ? today : month + '-01';
  const tasks = current.entries.filter(entry => entry.task);
  const expenses = current.entries.filter(entry => !entry.task);

  function save(next: Month, categories = book.categories) {
    try {
      totals(next.entries, next.budget);
      const updated = { categories, months: { ...book.months, [month]: next } };
      if (!store.blocked && localStorage.getItem(key) !== store.raw) {
        say('Another tab changed your records. Reload before saving.');
        return false;
      }
      const raw = JSON.stringify(updated);
      if (!store.blocked) localStorage.setItem(key, raw);
      setStore({ book: updated, raw, blocked: store.blocked });
      say(store.blocked ? 'Session only. Storage is unavailable.' : 'Saved in this browser.');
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
      if (!title || date.slice(0,7) !== month) throw Error('Enter a name and a date in the selected month.');
      const amount = task ? 0 : cents(String(data.get('amount')));
      if (!task && amount === 0) throw Error('Expense amount must be positive.');
      const row = { id: editing?.id ?? crypto.randomUUID(), title, amount, category, task, date, done: editing?.done ?? false };
      const entries = [row, ...current.entries.filter(x => x.id !== row.id)].sort((a,b) => b.date.localeCompare(a.date));
      if (save({ ...current, entries })) { form.reset(); edit(undefined); }
    } catch (error) { say(String(error)); }
  }

  function renderList(rows: Entry[], label: string) {
    return <section className="ledger-box">
      <h3>{label} <small>{rows.length}</small></h3>
      {!rows.length && <p>No {label.toLowerCase()} this month.</p>}
      {rows.map(row => <div className="ledger-row" key={row.id}>
        {row.task && <input type="checkbox" checked={row.done} aria-label={'Complete ' + row.title}
          onChange={() => save({ ...current, entries: current.entries.map(x => x.id === row.id ? {...x, done: !x.done} : x) })}/>}
        <div><strong style={{textDecoration: row.done ? 'line-through' : undefined}}>{row.title}</strong>
          <small>{row.date.slice(8)} · {row.category}</small></div>
        {!row.task && <b>{money(row.amount)}</b>}
        <button aria-label={'Edit ' + row.title} onClick={() => {
          setTask(row.task); choose(row.category); edit(row);
          document.getElementById('monthly-form')?.scrollIntoView({block:'center'});
        }}><Pencil size={15}/></button>
        <button aria-label={'Delete ' + row.title} onClick={() => {
          if (save({...current, entries: current.entries.filter(x => x.id !== row.id)})) {
            undo(row); if (editing?.id === row.id) edit(undefined);
          }
        }}><Trash2 size={15}/></button>
      </div>)}
    </section>;
  }

  const period = new Date(month+'-01T12:00:00').toLocaleDateString(undefined,{month:'long',year:'numeric'});
  const completed = tasks.filter(t=>t.done).length;
  return <div className="monthly-ledger">
    <div className="ledger-desk">
      <div className="ledger-editor">
      <section className="ledger-box" id="monthly-form">
        <div className="kit-segments">{['Expense','To-do'].map((label,i)=>
          <button key={label} disabled={!!editing} aria-pressed={task===Boolean(i)} onClick={()=>setTask(Boolean(i))}>{label}</button>)}</div>
        <form key={month+(editing?.id ?? String(task))} onSubmit={submit}>
          <label>Category<select value={category} onChange={e=>choose(e.target.value)}>
            {book.categories.map(name=><option key={name}>{name}</option>)}
          </select></label>
          <label>{task?'Task':'Description'}<input name="title" maxLength={100} required defaultValue={editing?.title}/></label>
          {!task && <label>Amount<input name="amount" inputMode="decimal" placeholder="0.00" required defaultValue={editing ? editing.amount/100 : ''}/></label>}
          <label>{task?'Due date':'Date'}<input name="date" type="date" required defaultValue={editing?.date ?? first}/></label>
          <button className="ledger-primary">{editing?'Save changes':task?'Add task':'Add expense'}</button>
          {editing && <button type="button" onClick={()=>edit(undefined)}>Cancel</button>}
        </form>
      </section>

        {renderList(expenses,'Expenses')}
        {renderList(tasks,'Tasks')}
      </div>
      <section className="ledger-preview">
        <h3>Preview</h3>
        <article className="ledger-sheet">
          <div className="ledger-heading"><h2>Expense<br/>report</h2><span>{period}<br/>{current.currency}</span></div>
          <div className="ledger-summary">
            <div>Budget<b>{money(current.budget)}</b></div>
            <div>Spent<b>{money(summary.spent)}</b></div>
            <div>{summary.remaining < 0 ? 'Over budget' : 'Remaining'}<b>{money(Math.abs(summary.remaining))}</b></div>
          </div>
          <table aria-label="Monthly expenses">
            <thead><tr><th>Day</th><th>Description</th><th>Amount</th></tr></thead>
            <tbody>
            {!expenses.length && <tr><td colSpan={3}>Add an expense to start your report.</td></tr>}
            {expenses.map(row=><tr key={row.id}>
              <td>{row.date.slice(8)}</td><td>{row.title}<span>{row.category}</span></td><td>{money(row.amount)}</td>
            </tr>)}
            </tbody>
            <tfoot><tr><th colSpan={2}>Total</th><td>{money(summary.spent)}</td></tr></tfoot>
          </table>
          <div className="ledger-check">Tasks completed <b>{completed} / {tasks.length}</b></div>
        </article>
      </section>
      <section className="ledger-settings">
        <h3>Report settings</h3>
        <label>Month
      <input aria-label="Month" type="month" value={month} onChange={e => {
        const next = e.target.value;
        if (/^\d{4}-(0[1-9]|1[0-2])$/.test(next)) {
          setMonth(next); edit(undefined); undo(undefined); say('');
        }
      }}/>

        </label>
    <form className="ledger-budget" key={month} onSubmit={e => {
      e.preventDefault();
      try { save({...current, budget: cents(String(new FormData(e.currentTarget).get('budget'))) }); }
      catch(error) { say(String(error)); }
    }}>
      <label>Monthly budget<input name="budget" inputMode="decimal" required defaultValue={current.budget/100}/></label>
      <label>Currency<select value={current.currency} disabled={expenses.length>0} onChange={e=>save({...current,currency:e.target.value})}>
        {['INR','USD','EUR','GBP','CAD','AUD','AED','SGD'].map(code=><option key={code}>{code}</option>)}
      </select></label>
      <button>Set budget</button>
    </form>

        <h3>Categories</h3>
    <div className="ledger-grid" role="group" aria-label="Choose category">
      {book.categories.map((name,i)=>{
        const Icon=icons[i] ?? Banknote;
        return <button key={name} aria-pressed={category===name} onClick={()=>choose(name)}>
          <Icon size={19}/>{name}<strong>{money(summary.categories.get(name) ?? 0)}</strong>
        </button>;
      })}
      <button aria-expanded={custom} onClick={()=>showCustom(!custom)}><Plus size={19}/>Custom category</button>
    </div>
    {custom && <form className="ledger-budget" onSubmit={e=>{
      e.preventDefault();
      const name=String(new FormData(e.currentTarget).get('category')).trim();
      if (!name || book.categories.some(c=>c.toLowerCase()===name.toLowerCase())) return say('Choose a new category name.');
      if(save(current,[...book.categories,name])) {choose(name);showCustom(false);}
    }}>
      <label>Category name<input name="category" maxLength={36} required/></label><button>Add category</button>
    </form>}

      </section>
    </div>
    <div className="ledger-foot"><span>{expenses.length} expenses · {money(summary.spent)}</span>
    <div role="status">{status || (store.blocked ? 'Session only' : 'Stored in this browser')}{deleted && <button onClick={()=>{
      if(save({...current, entries:[deleted,...current.entries]})) undo(undefined);
    }}>Undo delete</button>}</div>

    </div>
  </div>;
}
