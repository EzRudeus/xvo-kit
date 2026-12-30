import { SavedSql } from './SavedSql';
import { useEffect, useRef, useState } from 'react';
import { Studio, useHistory, download } from './common';
const example =
  "CREATE TABLE items (name TEXT, price REAL);\nINSERT INTO items VALUES ('Tea', 12), ('Coffee', 18);\nSELECT name, price FROM items ORDER BY price DESC;";
type Result = { columns: string[]; values: unknown[][] };
export default function Sql() {
  const [tabs, update] = useState([1]);
  const [active, select] = useState(1);
  const next = useRef(2);
  return (
    <>
      <div className="studio-actions sql-tabs">
        {tabs.map((id) => (
          <button key={id} aria-pressed={active === id} onClick={() => select(id)}>
            Query {id}
          </button>
        ))}
        <button
          disabled={tabs.length >= 6}
          onClick={() => {
            const id = next.current++;
            update([...tabs, id]);
            select(id);
          }}
        >
          + New query
        </button>
        <button
          disabled={tabs.length === 1}
          onClick={() => {
            if (!confirm('Close this query and discard its session history?')) return;
            const rest = tabs.filter((id) => id !== active);
            update(rest);
            select(rest[0]);
          }}
        >
          Close query
        </button>
      </div>
      {tabs.map((id) => (
        <div key={id} hidden={id !== active}>
          <Query />
        </div>
      ))}
    </>
  );
}

function Query() {
  const [history, remember] = useState<string[]>([]);
  const [links, setLinks] = useState<string[][]>([]);
  const [schema, setSchema] = useState<string[]>([]);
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
  function run(explain = false) {
    remember([value, ...history.filter((v) => v !== value)].slice(0, 10));
    setSchema([]);
    setLinks([]);
    stop();
    set(true);
    result([]);
    status('Running…');
    const worker = new Worker(new URL('./sqlite.worker.ts', import.meta.url), { type: 'module' });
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
      setSchema(data.schema ?? []);
      setLinks(data.links ?? []);
      status(data.message);
    };
    worker.onerror = () => {
      clearTimeout(timer);
      stop();
      status('SQLite could not start. Reload the tool and try again.');
    };
    worker.postMessage({ value, explain });
  }
  return (
    <Studio
      actions={actions}
      heading="Query results"
      preview={
        <>
          <p role="status" aria-label="Query execution">{msg}</p>
          {links.length > 0 && (
            <details open>
              <summary>Foreign key relationships ({links.length})</summary>
              {links.map(([table, column, target, field], i) => (
                <div className="studio-actions" key={i} style={{ overflowWrap: 'anywhere' }}>
                  <code>{table}.{column}</code>
                  <span aria-label="references">→</span>
                  <code>{target}.{field ?? '(primary key)'}</code>
                </div>
              ))}
            </details>
          )}
          {schema.length > 0 && (
            <details>
              <summary>Database schema ({schema.length})</summary>
              {schema.map((sql, i) => (
                <details key={i}>
                  <summary>{sql.split('(')[0]}</summary>
                  <pre style={{ whiteSpace: 'pre-wrap' }}>{sql}</pre>
                </details>
              ))}
            </details>
          )}
          {rows.map((r, i) => (
            <div key={i} className="studio-scroll">
              <button
                onClick={async () => {
                  const { default: Papa } = await import('papaparse');
                  download(
                    Papa.unparse([r.columns, ...r.values], { escapeFormulae: true }),
                    'result-' + (i + 1) + '.csv',
                    'text/csv',
                  );
                }}
              >
                Export CSV
              </button>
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
        Import CSV or JSON (500 rows max)
        <input
          type="file"
          accept=".csv,.json"
          disabled={busy}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (!file) return;
            try {
              if (file.size > 1048576) throw Error('Choose a file up to 1 MiB.');
              const { importTable } = await import('./sql-import');
              const script = await importTable(await file.text(), file.name.toLowerCase().endsWith('.json'));
              if (!confirm('Replace the current script with the imported table? You can undo this.')) return;
              change(script);
              result([]);
              setSchema([]);
              setLinks([]);
              status('Review the imported script, then run SQL.');
            } catch (err) {
              status(err instanceof Error ? err.message : 'Unable to import the table.');
            }
          }}
        />
      </label>
      <label>
        SQLite script
        <textarea rows={12} value={value} spellCheck={false} onChange={(e) => change(e.target.value)} />
      </label>
      <div className="studio-actions">
        <button className="primary" disabled={!value.trim() || busy} onClick={() => run()}>
          Run SQL
        </button>
        <button disabled={busy || !value.trim()} onClick={() => run(true)}>
          Explain plan
        </button>
        <button
          disabled={busy}
          onClick={async () => {
            try {
              const { format } = await import('sql-formatter');
              change(format(value, { language: 'sqlite' }));
            } catch {
              status('Could not format this SQLite script. Check the syntax.');
            }
          }}
        >
          Format SQL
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
      <SavedSql value={value} open={(sql) => {
        stop();
        change(sql);
        result([]);
        setSchema([]);
        setLinks([]);
        status('Review the saved script, then run SQL. Undo restores the previous script.');
      }} />
      {history.length > 0 && (
        <details>
          <summary>Session history ({history.length})</summary>
          {history.map((sql, i) => (
            <button key={i} title={sql} onClick={() => change(sql)}>
              {sql.slice(0, 80)}
            </button>
          ))}
        </details>
      )}
      <small>
        Explain plan runs the setup statements and explains the final SELECT. Local SQLite · Up to 500 rows
        per result, 10 results. Changes disappear after each run.
      </small>
    </Studio>
  );
}
