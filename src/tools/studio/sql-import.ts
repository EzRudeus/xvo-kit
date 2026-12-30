function literal(value: unknown): string {
  if (value == null) return 'NULL';
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  if (typeof value === 'boolean') return value ? '1' : '0';
  if (typeof value !== 'string' || value.includes('\0'))
    throw Error('Use flat records without nested values or null characters.');
  return "'" + value.replaceAll("'", "''") + "'";
}

export async function importTable(raw: string, json: boolean) {
  let fields: string[], values: unknown[][];
  if (json) {
    const rows = JSON.parse(raw);
    if (
      !Array.isArray(rows) ||
      !rows.length ||
      rows.length > 500 ||
      rows.some((r) => !r || Array.isArray(r) || typeof r !== 'object')
    )
      throw Error('Use a JSON array of 1 to 500 objects.');
    fields = [...new Set(rows.flatMap((row) => Object.keys(row)))];
    if (fields.length > 64) throw Error('Use at most 64 columns.');
    values = rows.map((row) => fields.map((k) => (Object.hasOwn(row, k) ? row[k] : null)));
  } else {
    const { default: Papa } = await import('papaparse');
    const parsed = Papa.parse<string[]>(raw, { skipEmptyLines: true, delimiter: ',' });
    if (parsed.errors.length) throw Error('Check the CSV quotes and separators.');
    [fields, ...values] = parsed.data;
  }
  if (
    !fields?.length ||
    fields.length > 64 ||
    !values.length ||
    values.length > 500 ||
    fields.some((k) => !k.trim() || k.includes('\0')) ||
    new Set(fields.map((k) => k.toLowerCase())).size !== fields.length ||
    values.some((row) => row.length !== fields.length)
  )
    throw Error('Use 1–500 rows and up to 64 unique column names.');
  const names = fields.map((k) => '"' + k.replaceAll('"', '""') + '"').join(', ');
  return (
    'CREATE TABLE imported (' +
    names +
    ');\nINSERT INTO imported VALUES\n' +
    values.map((row) => '(' + row.map(literal).join(', ') + ')').join(',\n') +
    ';\nSELECT * FROM imported;'
  );
}
