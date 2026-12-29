// Read SQL as text only. Do not connect to a database or evaluate expressions.
export function inspectSql(source) {
  if (source.length > 150000) throw Error('Preview up to 150,000 characters at a time.');
  const statements = [];
  const stack = [[]];
  for (let i = 0; i < source.length;) {
    const c = source[i];
    if (/\s/.test(c)) { i++; continue; }
    if (source.startsWith('--', i)) {
      const end = source.indexOf('\n', i);
      i = end < 0 ? source.length : end + 1;
      continue;
    }
    if (source.startsWith('/*', i)) {
      const end = source.indexOf('*/', i + 2);
      if (end < 0) throw Error('Close the block comment with */.');
      i = end + 2;
      continue;
    }
    const row = stack[stack.length - 1];
    if (c === '(') {
      if (stack.length > 40) throw Error('Too many nested groups for this preview.');
      const group = [];
      row.push(group);
      stack.push(group);
      i++;
    } else if (c === ')') {
      if (stack.length === 1) throw Error('Unexpected closing parenthesis.');
      stack.pop();
      i++;
    } else if (c === ';' && stack.length === 1) {
      if (row.length) statements.push(row);
      stack[0] = [];
      i++;
    } else if (c === "'" || c === '"' || c === '[' || c.charCodeAt(0) === 96) {
      const end = c === '[' ? ']' : c;
      const start = i++;
      for (;;) {
        if (i >= source.length) throw Error('Close the quoted value or identifier.');
        if (source[i++] === end) {
          if (source[i] !== end) break;
          i++;
        }
      }
      row.push(source.slice(start, i));
    } else if (c === ',') {
      row.push(c);
      i++;
    } else {
      const start = i++;
      while (i < source.length && !/[\s(),;'"[\x60]/.test(source[i]) &&
        !source.startsWith('--', i) && !source.startsWith('/*', i)) i++;
      row.push(source.slice(start, i));
    }
  }
  if (stack.length !== 1) throw Error('Close the open parenthesis to see the preview.');
  if (stack[0].length) statements.push(stack[0]);
  if (statements.length > 100) throw Error('Preview up to 100 statements at a time.');

  const show = tokens => tokens.map((t,i) => Array.isArray(t) ? '(' + show(t) + ')' : (i && t !== ',' ? ' ' : '') + t).join('');
  function split(tokens) {
    const fields = [[]];
    for (const t of tokens) {
      if (t === ',') fields.push([]);
      else fields[fields.length - 1].push(t);
    }
    return fields;
  }
  const upper = token => typeof token === 'string' ? token.toUpperCase() : '';
  function clauses(tokens) {
    const groups = [];
    for (const token of tokens) {
      if (!groups.length || /^(SELECT|FROM|WHERE|JOIN|ON|HAVING|LIMIT|ORDER|GROUP|UNION|WITH|VALUES|RETURNING|SET|OFFSET)$/i.test(upper(token)))
        groups.push([]);
      groups[groups.length - 1].push(token);
    }
    return groups;
  }
  function branches(tokens) {
    return clauses(tokens).map(group => ({
      label: group.map(t => Array.isArray(t) ? '(…)' : t).join(' '),
      children: group.filter(Array.isArray).map(g => ({
        label: 'Group', children: split(g).flatMap(branches)
      }))
    }));
  }
  function tableRows(tokens) {
    return clauses(tokens).map(([keyword,...rest]) => [show([keyword]), show(rest) || '—']);
  }
  return statements.map(tokens => {
    const keys = tokens.map(upper);
    const kind = keys[0];
    const tree = branches(tokens);
    if (tree.length > 300) throw Error('Use a smaller statement for this preview.');
    const first = tokens.findIndex(Array.isArray);
    const values = keys.indexOf('VALUES');
    if (kind === 'CREATE' && keys.includes('TABLE') && first > 0 && !keys.includes('AS')) {
      return { tree, title: show(tokens.slice(0, first)), columns: ['Column or key', 'Type and constraints'],
        rows: split(tokens[first]).map(([name, ...rest]) => [Array.isArray(name) ? show(name) : name || '', show(rest)]) };
    }
    if ((kind === 'INSERT' || kind === 'VALUES') && values >= 0) {
      const rows = [];
      for (const token of tokens.slice(values + 1)) {
        if (token === ',') continue;
        if (!Array.isArray(token)) break;
        rows.push(split(token).map(show));
      }
      const columns = first > 0 && first < values ? split(tokens[first]).map(show) :
        (rows[0] || []).map((_, i) => 'Column ' + (i + 1));
      if (!rows.length || rows.some(row => row.length !== columns.length || row.some(v => !v)))
        throw Error('Check the VALUES rows against the column count.');
      return { tree, title: show(tokens.slice(0, first)) || 'Values', columns, rows };
    }
    return { tree, title: (kind || 'SQL') + ' · statement structure',
      columns: ['Clause', 'SQL expression'], rows: tableRows(tokens) };
  });
}
