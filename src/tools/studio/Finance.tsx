import { Studio, useHistory, download } from './common';
import { loan } from './loan';
const example = { principal: 250000, interest: 8, months: 60, extra: 1000 };
export default function Finance() {
  const { value: v, actions, change } = useHistory(example);
  const data = loan(v.principal, v.interest, v.months, v.extra);
  const money = (n: number) => n.toLocaleString(undefined, { maximumFractionDigits: 2 });
  return (
    <Studio
      actions={actions}
      heading="Repayment plan"
      preview={
        !data ? (
          <p role="alert">
            Enter a positive loan, 1–600 whole months, a 0–100% annual rate and a nonnegative extra payment.
          </p>
        ) : (
          <>
            <div className="studio-summary">
              {[
                ['Required payment', money(data.payment)],
                ['Months to pay off', data.rows.length],
                ['Interest saved', money(data.saved)],
                ['Total interest', money(data.interest)],
              ].map(([k, v]) => (
                <div key={k}>
                  {k}
                  <b>{v}</b>
                </div>
              ))}
            </div>
            <button
              onClick={() =>
                download(
                  ['Month,Payment,Interest,Balance', ...data.rows.map((r) => r.join(','))].join('\n'),
                  'payments.csv',
                  'text/csv',
                )
              }
            >
              Download CSV
            </button>
            <div className="studio-scroll">
              <table>
                <thead>
                  <tr>
                    {['Month', 'Payment', 'Interest', 'Balance'].map((n) => (
                      <th key={n}>{n}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.rows.map((row) => (
                    <tr key={row[0]}>
                      {row.map((x, i) => (
                        <td key={i}>{money(x)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )
      }
    >
      {(Object.keys(v) as (keyof typeof v)[]).map((k) => (
        <label key={k}>
          {
            {
              principal: 'Loan amount',
              interest: 'Annual interest (%)',
              months: 'Term in months',
              extra: 'Extra monthly payment',
            }[k]
          }
          <input
            type="number"
            min={0}
            value={Number.isNaN(v[k]) ? '' : v[k]}
            onChange={(e) => change({ ...v, [k]: e.target.valueAsNumber })}
          />
        </label>
      ))}
      <small>Fixed rate, monthly payments, no fees. Use one currency for all amounts.</small>
    </Studio>
  );
}
