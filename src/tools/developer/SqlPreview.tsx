import { useMemo } from 'react';
import { inspectSql, type Branch } from './sql-preview.mjs';

function Tree({ nodes }: { nodes: Branch[] }) {
  return <ul className="sql-branches">{nodes.slice(0, 100).map((node, i) =>
    <li key={i}>{node.children.length ? (
      <details open={nodes.length < 12}>
        <summary>{node.label}</summary>
        <Tree nodes={node.children} />
      </details>
    ) : node.label}</li>
  )}{nodes.length > 100 && <li>Showing 100 of {nodes.length} branches.</li>}</ul>;
}

export function SqlPreview({ source, view }: { source: string; view: 'Tree' | 'Table' }) {
  const result = useMemo(() => {
    try { return { statements: inspectSql(source) }; }
    catch (error) { return { error: String(error) }; }
  }, [source]);
  return <div className="sql-panel" aria-label={'SQL ' + view}>
    <p>Local preview only. CREATE TABLE shows columns, INSERT shows written values, and queries show clauses. No query is executed.</p>
    {result.error && <p role="alert">{result.error}</p>}
    {result.statements?.length === 0 && <p>Paste SQL in the input or load a sample.</p>}
    {result.statements?.map((statement, index) =>
      <section key={index}>
        <h3>{index + 1}. {statement.title}</h3>
        {view === 'Tree' ? <Tree nodes={statement.tree} /> : <>
          <div className="sql-scroll" tabIndex={0}>
            <table><thead><tr>{statement.columns.slice(0, 60).map((col, i) =>
              <th key={i} scope="col">{col}</th>)}</tr></thead>
              <tbody>{statement.rows.slice(0, 200).map((row, i) =>
                <tr key={i}>{row.slice(0, 60).map((cell, j) => <td key={j}>{cell}</td>)}</tr>)}</tbody>
            </table>
          </div>
          {(statement.rows.length > 200 || statement.columns.length > 60) &&
            <p>Preview limited to 200 rows and 60 columns. Copy and Download keep the full SQL.</p>}
        </>}
      </section>
    )}
  </div>;
}
