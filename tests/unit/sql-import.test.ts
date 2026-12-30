import { it, expect } from 'vitest';
import { importTable } from '../../src/tools/studio/sql-import';
it('quotes names and values, preserving nulls and numeric values', async () => {
  expect(await importTable(JSON.stringify([{ 'a"b': "O'Brien", n: 2 }, { n: 0 }]), true)).toBe(
    'CREATE TABLE imported ("a""b", "n");\nINSERT INTO imported VALUES\n(\'O\'\'Brien\', 2),\n(NULL, 0);\nSELECT * FROM imported;',
  );
  await expect(importTable('a,A\n1,2', false)).rejects.toThrow();
  await expect(importTable('a,b\n1,2', false)).resolves.toContain("('1', '2')");
});
