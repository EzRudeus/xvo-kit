import { expect, it } from 'vitest';
import { inspectSql } from '../../src/tools/developer/sql-preview.mjs';
import { cents, totals } from '../../src/tools/utilities/monthly-ledger.mjs';

it('counts expenses exactly and excludes tasks', () => {
  const result = totals([false, false, true].map(task => ({ task, category: 'Bills', amount: cents('12.05') })), cents('20'));
  expect(result.spent).toBe(2410);
  expect(result.categories.get('Bills')).toBe(2410);
  expect(result.remaining).toBe(-410);
  expect(() => cents('1.234')).toThrow();
});

it('preserves numeric precision, quoted commas and separate insert rows', () => {
  const [schema, data] = inspectSql("CREATE TABLE t (a numeric(9,2), b text); INSERT INTO t VALUES(1,'a,b'),(2,'b')");
  expect(schema.rows[0][1]).toBe('numeric(9, 2)');
  expect(data.rows[0][1]).toBe("'a,b'");
  expect(data.rows.length).toBe(2);
});

it('keeps nested SELECTs together and rejects unfinished strings', () => {
  expect(inspectSql('SELECT a FROM (SELECT a FROM t) q')[0].rows.length).toBe(2);
  expect(() => inspectSql("select 'broken")).toThrow();
});
