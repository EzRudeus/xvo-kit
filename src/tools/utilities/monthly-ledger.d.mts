export function cents(value: string): number;
export function totals(entries: { task: boolean; amount: number; category: string }[], budget: number):
  { spent: number; remaining: number; categories: Map<string, number> };
