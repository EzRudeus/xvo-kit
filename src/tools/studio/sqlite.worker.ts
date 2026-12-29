// @ts-expect-error sql.js ships the standalone build without declarations.
import init from 'sql.js/dist/sql-wasm.js';
import wasmUrl from 'sql.js/dist/sql-wasm.wasm?url';
self.onmessage = async ({ data }) => {
  try {
    const SQL = await init({ locateFile: () => wasmUrl });
    const db = new SQL.Database();
    const tables = [];
    try {
      for (const statement of db.iterateStatements(data)) {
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
      self.postMessage({ tables, message: 'Finished · ' + tables.length + ' result sets' });
    } finally {
      db.close();
    }
  } catch (error) {
    self.postMessage({ message: String(error) });
  }
};
