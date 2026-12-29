import { expect, test } from 'vitest';
import { loan } from '../../src/tools/studio/loan';

test('loan payoff caps the final payment and handles zero interest', () => {
  expect(loan(1200, 0, 12, 150)?.rows.at(-1)).toEqual([5, 200, 0, 0]);
  expect(loan(1200, 12, 12, 0)?.rows.at(-1)?.[3]).toBe(0);
  expect(loan(1200, 12, 12, 100)?.saved).toBeGreaterThan(0);
  expect(loan(1200, 12, 0, 0)).toBeNull();
});
