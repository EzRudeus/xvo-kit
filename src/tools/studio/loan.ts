export function loan(principal: number, rate: number, months: number, extra: number) {
  if (
    ![principal, rate, months, extra].every(Number.isFinite) ||
    principal < 0.01 ||
    principal > 1e12 ||
    rate < 0 ||
    rate > 100 ||
    extra < 0 ||
    !Number.isInteger(months) ||
    months < 1 ||
    months > 600
  )
    return null;
  const r = rate / 1200;
  const payment = r ? (principal * r) / -Math.expm1(-months * Math.log1p(r)) : principal / months;
  let balance = principal,
    interest = 0;
  const rows: number[][] = [];
  for (let i = 1; i <= months && balance > 0; i++) {
    const cost = balance * r;
    const due = balance + cost;
    const paid = i === months || due - payment - extra < 0.005 ? due : payment + extra;
    balance = due - paid;
    interest += cost;
    rows.push([i, ...[paid, cost, balance].map((n) => Number(n.toFixed(2)))]);
  }
  return { rows, payment, interest, saved: Math.max(0, payment * months - principal - interest) };
}
