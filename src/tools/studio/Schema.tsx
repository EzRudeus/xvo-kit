import { Studio, useHistory, download } from './common';
type Table = { name: string; fields: { name: string; type: string; ref: string }[] };
const field = { name: '', type: 'TEXT', ref: '' };
const initial: Table[] = [
  { name: 'customers', fields: [{ ...field, name: 'name' }] },
  {
    name: 'orders',
    fields: [
      { name: 'customer_id', type: 'INTEGER', ref: 'customers' },
      { ...field, name: 'amount', type: 'REAL' },
    ],
  },
];
export default function Schema() {
  const { value: tables, change, actions } = useHistory(initial);
  function replace(index: number, t: Table) {
    const old = tables[index].name;
    change(
      tables.map((item, i) =>
        i === index
          ? t
          : !old || old === t.name
            ? item
            : { ...item, fields: item.fields.map((f) => (f.ref === old ? { ...f, ref: t.name } : f)) },
      ),
    );
  }
  function valid(names: string[]) {
    return (
      names.every((n) => /^[a-z_]\w*$/i.test(n)) &&
      new Set(names.map((n) => n.toLowerCase())).size === names.length
    );
  }
  const good =
    valid(tables.map((t) => t.name)) &&
    tables.every(
      (t) =>
        valid(['id', ...t.fields.map((f) => f.name)]) &&
        t.fields.every((f) => !f.ref || tables.some((x) => x.name === f.ref)),
    );
  const sql = tables
    .map(
      (t) =>
        'CREATE TABLE "' +
        t.name +
        '" (\n  ' +
        [
          'id INTEGER PRIMARY KEY',
          ...t.fields.map(
            (f) => '"' + f.name + '" ' + (f.ref ? 'INTEGER REFERENCES "' + f.ref + '"(id)' : f.type),
          ),
        ].join(',\n  ') +
        '\n);',
    )
    .join('\n\n');
  return (
    <Studio
      actions={actions}
      heading="SQLite schema"
      preview={
        good ? (
          <>
            <pre className="studio-scroll">{sql}</pre>
            <button onClick={() => download(sql, 'schema.sql')}>Download SQL</button>
          </>
        ) : (
          <p role="alert">
            Use distinct names starting with a letter or underscore. Check references to removed tables.
          </p>
        )
      }
    >
      {tables.map((t, i) => (
        <section key={i} className="studio-fields">
          <label>
            Table {i + 1}
            <input value={t.name} onChange={(e) => replace(i, { ...t, name: e.target.value })} />
          </label>
          <small>id · INTEGER PRIMARY KEY</small>
          {t.fields.map((f, j) => {
            const set = (patch: Partial<typeof field>) =>
              replace(i, {
                ...t,
                fields: t.fields.map((item, k) => (j === k ? { ...item, ...patch } : item)),
              });
            return (
              <div key={j} className="studio-fields">
                <input
                  aria-label="Column name"
                  placeholder="Column name"
                  value={f.name}
                  onChange={(e) => set({ name: e.target.value })}
                />
                <select
                  aria-label="Column type or relation"
                  value={f.ref ? 'ref:' + f.ref : f.type}
                  onChange={(e) =>
                    set(
                      e.target.value.startsWith('ref:')
                        ? { ref: e.target.value.slice(4) }
                        : { ref: '', type: e.target.value },
                    )
                  }
                >
                  {['TEXT', 'INTEGER', 'REAL', 'BLOB', 'NUMERIC'].map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                  {tables.map(
                    (r, k) =>
                      k !== i &&
                      r.name && (
                        <option key={k} value={'ref:' + r.name}>
                          References {r.name}.id
                        </option>
                      ),
                  )}
                </select>
                <button onClick={() => replace(i, { ...t, fields: t.fields.filter((_, k) => k !== j) })}>
                  Remove column
                </button>
              </div>
            );
          })}
          <div className="studio-actions">
            <button onClick={() => replace(i, { ...t, fields: [...t.fields, field] })}>Add column</button>
            <button disabled={tables.length === 1} onClick={() => change(tables.filter((_, k) => k !== i))}>
              Remove table
            </button>
          </div>
        </section>
      ))}
      <button
        className="primary"
        onClick={() => change([...tables, { name: 'table_' + (tables.length + 1), fields: [] }])}
      >
        Add table
      </button>
    </Studio>
  );
}
