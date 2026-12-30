import { it, expect } from 'vitest';
import { readBook } from '../../src/tools/utilities/ledger-backup';
const month = { income: 15000, budget: 10000, goal: 3000, entries: [], currency: 'INR' };
function backup(fields = {}) {
  return JSON.stringify({
    format: 'xvokit-expenses-1',
    book: { categories: ['Bills'], months: { '2026-03': { ...month, ...fields } } },
  });
}
it('restores income and goals and rejects invalid records', () => {
  expect(readBook(backup()).months['2026-03']).toEqual(month);
  for (const invalid of [
    { income: -1 },
    { budget: 2.34 },
    { goal: '3' },
    { entries: [{}] },
    { bills: [{ day: 55 }] },
  ])
    expect(() => readBook(backup(invalid))).toThrow();
});
