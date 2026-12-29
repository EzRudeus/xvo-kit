import { expect, it } from 'vitest';
import { bmiBand } from '../../src/tools/utilities/bmi-age';

it('uses inclusive CDC cutoffs at 24 completed months', () => {
  expect(bmiBand(14.7, 24, 'Boys')).toContain('Underweight');
  expect(bmiBand(14.71929257, 24, 'Boys')).toContain('Healthy weight');
  expect(bmiBand(18.11954923, 24, 'Boys')).toContain('Overweight');
  expect(bmiBand(19.27889813, 24, 'Boys')).toContain('Obesity');
});

it('covers all months for both charts and rejects unsupported ages', () => {
  for (const chart of ['Boys', 'Girls']) {
    for (let month = 24; month < 240; month++) expect(bmiBand(20, month, chart)).toContain('percentile');
    for (const month of [23, 240]) expect(() => bmiBand(20, month, chart)).toThrow();
  }
  expect(() => bmiBand(21, 156, '')).toThrow();
});
