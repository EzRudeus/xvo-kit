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
      let links: string[][] = [];
      try {
        links = db.exec(`
        SELECT s.name, f."from", f."table", f."to"
        FROM sqlite_schema AS s JOIN pragma_foreign_key_list(s.name) AS f
        WHERE s.type = 'table' LIMIT 100
      `)[0]?.values ?? [];
      } catch {
        // A user table named pragma_foreign_key_list can shadow SQLite's metadata function.
      }
      self.postMessage({ schema, links, tables, message: 'Finished · ' + tables.length + ' result sets' });
    } finally {
      db.close();
    }
  } catch (error) {
    self.postMessage({ message: String(error) });
  }
};
