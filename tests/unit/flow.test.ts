import { expect, it } from 'vitest';
import { command, defaults } from '../../src/flow/process';
it('applies only requested changes and converts MB to KB', () => {
  expect(command('JPG, 640px, under 1.5MB', defaults)).toEqual({
    ...defaults,
    format: 'jpeg',
    width: 640,
    limit: 1536,
  });
});
it('rejects invalid commands', () => {
  for (const value of ['hello', '0px', '9999px', '120%', '200MB'])
    expect(command(value, defaults)).toBeNull();
});
