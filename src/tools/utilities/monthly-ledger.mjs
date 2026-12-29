export function cents(value) {
  if (!/^\d{1,10}(?:\.\d{1,2})?$/.test(value)) throw Error('Enter an amount with up to two decimal places.');
  const [units, fraction = ''] = value.split('.');
  return Number(units) * 100 + Number(fraction.padEnd(2, '0'));
}

export function totals(entries, budget) {
  const categories = new Map();
  let spent = 0;
  for (const entry of entries) {
    if (entry.task) continue;
    spent += entry.amount;
    if (!Number.isSafeInteger(spent)) throw Error('The monthly total is too large.');
    categories.set(entry.category, (categories.get(entry.category) ?? 0) + entry.amount);
  }
  return { spent, categories, remaining: budget - spent };
}
