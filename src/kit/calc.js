import { units } from "./registry.js";
import { core } from "./wasm.js";
function check(
  value,
  message = "Check your inputs. Values must be finite and divisors nonzero.",
) {
  if (!value) throw Error(message);
}
export async function run(k, args) {
  if (k === 395 || k === 419)
    return new Intl.DateTimeFormat("en-GB", {
      dateStyle: "full",
      timeStyle: "long",
      timeZone: args[0],
    }).format(args[1] ? new Date(args[1]) : new Date());
  check(args.every((v) => String(v).trim()));
  if ([394, 427, 431, 432, 433, 448].includes(k)) {
    const date = new Date(args[0]),
      end = new Date(args[1]),
      day = 86400000;
    if (k === 433)
      return new Date(+date + Number(args[1]) * day).toISOString().slice(0, 10);
    if (k === 427) {
      date.setUTCDate(date.getUTCDate() + 4 - (date.getUTCDay() || 7));
      const year = date.getUTCFullYear();
      return {
        year,
        week: Math.ceil(((date - Date.UTC(year, 0, 1)) / day + 1) / 7),
      };
    }
    if (k === 448) {
      const now = new Date();
      check(now >= date);
      return {
        years:
          now.getFullYear() -
          date.getUTCFullYear() -
          Number(
            now.getMonth() * 100 + now.getDate() <
              date.getUTCMonth() * 100 + date.getUTCDate(),
          ),
      };
    }
    const days = (end - date) / day;
    check(days >= 0);
    if (k === 432) {
      let n = 5 * Math.floor(days / 7);
      for (let i = 0; i < days % 7; i++)
        if ((date.getUTCDay() + i + 6) % 7 < 5) n++;
      return { weekdaysExcludingEnd: n };
    }
    return { days, hours: days * 24, minutes: days * 1440 };
  }
  if (k === 439) {
    const [s, a, b] = args;
    check([a, b].every((x) => Number.isInteger(+x) && x >= 2 && x <= 36));
    let n = 0n;
    for (const ch of s.toLowerCase()) {
      const i = parseInt(ch, 36);
      check(i < a);
      n = n * BigInt(a) + BigInt(i);
    }
    return n.toString(+b);
  }
  const [a, b, c, d] = args.map(Number);
  if (units[k]) {
    const u = args[1],
      v = units[k];
    check(Number.isFinite(a) && u in v);
    if (k === 379) {
      const C = u === "F" ? (a - 32) / 1.8 : u === "K" ? a - 273.15 : a;
      check(C >= -273.15);
      return { C, F: C * 1.8 + 32, K: C + 273.15 };
    }
    return Object.fromEntries(
      Object.entries(v).map(([key, f]) => [key, (a * v[u]) / f]),
    );
  }
  check(args.every((v) => Number.isFinite(+v)));
  if ([374, 386, 408, 409].includes(k)) {
    check(
      args.every((x) => Number.isInteger(+x) && x >= 0 && x <= 4294967295),
      "Use unsigned 32-bit integers.",
    );
    const wasm = await core();
    if (k === 408) return wasm.prime(a) ? "Prime" : "Not prime";
    const g = wasm.gcd(a, b) >>> 0;
    check(g);
    return k === 409
      ? { gcd: g, lcm: String(BigInt(a / g) * BigInt(b)) }
      : a / g + " : " + b / g;
  }
  if (k === 410) {
    check(Number.isInteger(a) && a >= 0 && a <= 5000);
    let n = 1n;
    for (let i = 2n; i <= a; i++) n *= i;
    return String(n);
  }
  const r = b / 1200,
    delta = b * b - 4 * a * c;
  if ([389, 390, 418].includes(k)) {
    check(a >= 0 && b >= 0 && c > 0 && Number.isInteger(c));
    const monthly = r ? (a * r) / -Math.expm1(-c * Math.log1p(r)) : a / c;
    return { monthly, total: monthly * c, interest: monthly * c - a };
  }
  if (k === 414) {
    check(a !== 0);
    return delta < 0
      ? "No real roots"
      : [(-b + Math.sqrt(delta)) / (2 * a), (-b - Math.sqrt(delta)) / (2 * a)];
  }
  if (k === 460) check(b > c, "Selling price must exceed unit cost.");
  if (k === 412) check(a > 0 && b > 0 && b !== 1);
  if ([388, 464].includes(k)) check(a > 0 && c > 0 && b >= 0);
  if ([392, 416].includes(k))
    check(Number.isInteger(args.at(-1) * 1) && args.at(-1) > 0);
  const result = {
    341: { px: a * 8 },
    359: { px: a * 8 },
    357: { rem: a / b },
    358: { vw: (a / b) * 100 },
    360: { larger: a * 1.61803398875, smaller: a / 1.61803398875 },
    384: { value: (a * b) / 100 },
    385: { changePercent: ((b - a) / a) * 100 },
    387: { balance: a * (1 + b / 100) ** c },
    388: { annualPercent: 100 * ((b / a) ** (1 / c) - 1) },
    391: { savings: (a * b) / 100, price: a * (1 - b / 100) },
    392: { tip: (a * b) / 100, each: (a * (1 + b / 100)) / c },
    396: { inches: a / b, cm: (2.54 * a) / b },
    397: { pixels: a * b, megapixels: (a * b) / 1e6 },
    399: { interest: (a * b * c) / 100, total: a * (1 + (b * c) / 100) },
    400: {
      endOfMonthDeposits: r ? (a * Math.expm1(c * Math.log1p(r))) / r : a * c,
    },
    401: { futurePrice: a * (1 + b / 100) ** c },
    402: { monthlySaving: a / b },
    403: { approxYears: 72 / a },
    404: { firstPerUnit: a / b, secondPerUnit: c / d },
    405: { tax: (a * b) / 100, total: a * (1 + b / 100) },
    411: { power: a ** b, root: a ** (1 / b) },
    412: { log: Math.log(a) / Math.log(b) },
    413: { remainder: a % b },
    416: { each: a / b },
    417: { x: (b * c) / a },
    449: { cost: (a / b) * c },
    450: { kWh: (a * b) / 1000, cost: (a * b * c) / 1000 },
    451: { minutesPerKm: b / a, kmPerHour: (a * 60) / b },
    458: { profit: b - a, marginPercent: ((b - a) / b) * 100 },
    459: { sellingPrice: a * (1 + b / 100) },
    460: { units: Math.ceil(a / (b - c)), revenue: Math.ceil(a / (b - c)) * b },
    461: { current: a * b, projected: a * b * (1 + c / 100) ** d },
    462: { commission: (a * b) / 100, total: c + (a * b) / 100 },
    463: { weekly: a * b, monthly: (a * b * c) / 12, annual: a * b * c },
    464: {
      roiPercent: ((b - a) / a) * 100,
      annualizedPercent: 100 * ((b / a) ** (1 / c) - 1),
    },
    465: { multiple: a / b },
    466: { conversionPercent: (a / b) * 100 },
    467: { clickThroughPercent: (a / b) * 100 },
    468: { costPerThousand: (a / b) * 1000 },
    469: { perClick: a / b },
    474: { hourly: (a + b) / c },
  }[k];
  check(result && Object.values(result).every(Number.isFinite));
  return Object.fromEntries(
    Object.entries(result).map(([n, v]) => [n, Number(v.toPrecision(14))]),
  );
}
