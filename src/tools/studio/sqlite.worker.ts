// @ts-expect-error sql.js ships the standalone build without declarations.
import init from 'sql.js/dist/sql-wasm.js';
import wasmUrl from 'sql.js/dist/sql-wasm.wasm?url';
self.onmessage = async ({ data }) => {
  try {
    const SQL = await init({ locateFile: () => wasmUrl });
    const db = new SQL.Database();
    const tables = [];
    try {
      const statements = db.iterateStatements(data.value);
      for (const statement of statements) {
        if (data.explain && !statements.getRemainingSQL().trim()) {
          const sql = statement.getSQL();
          if (!/^\s*(SELECT|WITH)\b/i.test(sql)) throw Error('End with a SELECT to see its plan.');
          tables.push(...db.exec('EXPLAIN QUERY PLAN ' + sql));
          break;
        }
        const columns = statement.getColumnNames();
        const values = [];
        if (!columns.length) {
          statement.step();
          continue;
        }
        if (tables.length >= 10) throw Error('Use at most ten result sets.');
        while (values.length < 500 && statement.step()) values.push(statement.get());
        tables.push({ columns, values });
      }
      const schema =
        db
          .exec(
            "SELECT sql FROM sqlite_schema WHERE type IN ('table','view') AND sql IS NOT NULL ORDER BY name LIMIT 100",
          )[0]
          ?.values.flat() ?? [];
      self.postMessage({ schema, tables, message: 'Finished · ' + tables.length + ' result sets' });
    } finally {
      db.close();
    }
  } catch (error) {
    self.postMessage({ message: String(error) });
  }
};
