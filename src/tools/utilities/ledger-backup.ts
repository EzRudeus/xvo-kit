import type { Book } from './MonthlyExpenses';
import { totals } from './monthly-ledger.mjs';

const amount = (n: number) => Number.isSafeInteger(n) && n >= 0;
const text = (v: unknown) => typeof v === 'string';
const list = (v: unknown) => Array.isArray(v) && v.every(text);
export function readBook(raw: string): Book {
  const data = JSON.parse(raw);
  const book: Book = data?.book;
  const invalid = new Error('Select a valid XVOKIT expenses backup.');
  if (
    data?.format !== 'xvokit-expenses-1' ||
    !list(book?.categories) ||
    !book.categories.length ||
    !book.months ||
    typeof book.months !== 'object' ||
    Array.isArray(book.months)
  )
    throw invalid;
  for (const [month, m] of Object.entries(book.months)) {
    if (
      !/^\d{4}-(0[1-9]|1[0-2])$/.test(month) ||
      !m ||
      !amount(m.budget) ||
      !amount(m.income ?? 0) ||
      !amount(m.goal ?? 0) ||
      !text(m.notes ?? '') ||
      !['INR', 'USD', 'EUR', 'GBP', 'CAD', 'AUD', 'AED', 'SGD'].includes(m.currency) ||
      !Array.isArray(m.entries) ||
      !list(m.stopped ?? []) ||
      !Array.isArray(m.bills ?? []) ||
      (m.limits && (typeof m.limits !== 'object' || !Object.values(m.limits).every(amount)))
    )
      throw invalid;
    for (const b of m.bills ?? []) {
      if (
        !text(b.id) ||
        !text(b.title) ||
        !text(b.category) ||
        !amount(b.amount) ||
        !Number.isInteger(b.day) ||
        b.day < 1 ||
        b.day > 31
      )
        throw invalid;
    }
    for (const r of m.entries) {
      if (
        !text(r.id) ||
        !text(r.title) ||
        !text(r.category) ||
        !amount(r.amount) ||
        typeof r.done !== 'boolean' ||
        typeof r.task !== 'boolean' ||
        !text(r.date) ||
        !r.date.startsWith(month + '-') ||
        new Date(r.date).toISOString().slice(0, 10) !== r.date
      )
        throw invalid;
    }
    totals(m.entries, m.budget);
  }
  return book;
}
