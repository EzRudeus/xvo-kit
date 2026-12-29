import WebSqlWorker from './sqlite.worker?worker&inline';
import { useEffect, useRef, useState } from 'react';
import { Studio, useHistory, download } from './common';
const example =
  "CREATE TABLE items (name TEXT, price REAL);\nINSERT INTO items VALUES ('Tea', 12), ('Coffee', 18);\nSELECT name, price FROM items ORDER BY price DESC;";
type Result = { columns: string[]; values: unknown[][] };
export default function Sql() {
  const { value, actions, change } = useHistory(example);
  const [rows, result] = useState<Result[]>([]),
    [msg, status] = useState('Each run uses a new in-memory SQLite database.'),
    [busy, set] = useState(false);
  const running = useRef<Worker | null>(null);
  function stop() {
    running.current?.terminate();
    running.current = null;
    set(false);
  }
  useEffect(() => () => running.current?.terminate(), []);
  function run() {
    stop();
    set(true);
    result([]);
    status('Running…');
    // Package the web worker with the lazy tool so offline starts need no second request.
    // Extension pages require a separately packaged worker under their CSP.
    const worker = __BUILD_TARGET__ === 'ext'
      ? new Worker(new URL('./sqlite.worker.ts', import.meta.url), { type: 'module' })
      : new WebSqlWorker();
    running.current = worker;
    const timer = setTimeout(() => {
      if (running.current === worker) {
        stop();
        status('Stopped after 8 seconds. Try a smaller query.');
      }
    }, 8000);
    worker.onmessage = ({ data }) => {
      clearTimeout(timer);
      stop();
      result(data.tables ?? []);
      status(data.message);
    };
    worker.onerror = () => {
      clearTimeout(timer);
      stop();
      status('SQLite could not start. Reload the tool and try again.');
    };
    worker.postMessage(value);
  }
  return (
    <Studio
      actions={actions}
      heading="Query results"
      preview={
        <>
          <p role="status">{msg}</p>
          {rows.map((r, i) => (
            <div key={i} className="studio-scroll">
              <table>
                <thead>
                  <tr>
                    {r.columns.map((c, j) => (
                      <th key={j}>{c}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {r.values.map((row, j) => (
                    <tr key={j}>
                      {row.map((cell, k) => (
                        <td key={k}>{cell === null ? 'NULL' : String(cell)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
          {rows.length > 0 && (
            <button
              onClick={() => download(JSON.stringify(rows, null, 2), 'results.json', 'application/json')}
            >
              Download results
            </button>
          )}
        </>
      }
    >
      <label>
        SQLite script
        <textarea rows={12} value={value} spellCheck={false} onChange={(e) => change(e.target.value)} />
      </label>
      <div className="studio-actions">
        <button className="primary" disabled={!value.trim() || busy} onClick={run}>
          Run SQL
        </button>
        {busy && (
          <button
            onClick={() => {
              stop();
              status('Cancelled');
            }}
          >
            Cancel
          </button>
        )}
        <button onClick={() => change(example)}>Load sample</button>
        <button onClick={() => download(value, 'script.sql')}>Download SQL</button>
      </div>
      <small>Local SQLite · Up to 500 rows per result, 10 results. Changes disappear after each run.</small>
    </Studio>
  );
}
