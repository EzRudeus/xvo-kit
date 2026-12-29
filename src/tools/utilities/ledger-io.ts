import { cents } from './monthly-ledger.mjs';
import type { Entry } from './MonthlyExpenses';
import { download } from '../studio/common';
const headers = ['Date', 'Description', 'Category', 'Amount', 'Type', 'Done', 'Currency'];
export async function writeLedger(rows: Entry[], month: string, currency: string, format: string) {
  const matrix = rows.map((r) => [
    r.date,
    r.title,
    r.category,
    r.amount / 100,
    r.task ? 'Task' : 'Expense',
    r.done ? 'Yes' : 'No',
    currency,
  ]);
  if (format === 'csv') {
    const { default: Papa } = await import('papaparse');
    download(Papa.unparse([headers, ...matrix], { escapeFormulae: true }), month + '.csv', 'text/csv');
  } else {
    const { Workbook } = await import('exceljs');
    const wb = new Workbook(),
      sheet = wb.addWorksheet(month);
    sheet.addRows([headers, ...matrix]);
    sheet.getRow(1).font = { bold: true };
    sheet.columns.forEach((c, i) => (c.width = i === 1 ? 44 : 20));
    download(
      await wb.xlsx.writeBuffer(),
      month + '.xlsx',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
  }
}
export async function readLedger(file: File, month: string, currency: string): Promise<Entry[]> {
  if (file.size > 3000000) throw Error('Choose a CSV or XLSX file smaller than 3 MB.');
  let values: unknown[][] = [];
  if (file.name.toLowerCase().endsWith('.xlsx')) {
    const { Workbook } = await import('exceljs');
    const wb = new Workbook();
    await wb.xlsx.load(await file.arrayBuffer());
    wb.worksheets[0]?.eachRow((row) => {
      values.push(Array.from({ length: 7 }, (_, i) => row.getCell(i + 1).value));
    });
  } else {
    const { default: Papa } = await import('papaparse');
    const csv = Papa.parse<string[]>(await file.text(), { skipEmptyLines: 'greedy', delimiter: ',' });
    if (csv.errors.length) throw Error('Check the CSV quoting and separators.');
    values = csv.data;
  }
  const head = values.shift()?.map((x) => String(x).trim().toLowerCase()) ?? [];
  if (!headers.slice(0, 4).every((h) => head.includes(h.toLowerCase())))
    throw Error('Required headers are Date, Description, Category and Amount.');
  if (!values.length || values.length > 2000) throw Error('Import 1–2,000 rows at a time.');
  return values.map((row, i) => {
    const get = (key: string) => String(row[head.indexOf(key)] ?? '').trim();
    const raw = row[head.indexOf('date')];
    const date = raw instanceof Date ? raw.toISOString().slice(0, 10) : get('date');
    const title = get('description'),
      category = get('category'),
      type = get('type').toLowerCase();
    const task = type === 'task';
    const amount = cents(get('amount') || (task ? '0' : ''));
    if (
      !/^\d{4}-\d\d-\d\d$/.test(date) ||
      date.slice(0, 7) !== month ||
      !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date ||
      !title ||
      title.length > 100 ||
      !category ||
      category.length > 36 ||
      !['', 'task', 'expense'].includes(type) ||
      (task ? amount !== 0 : amount <= 0) ||
      (get('currency') && get('currency') !== currency)
    )
      throw Error(
        'Check row ' + (i + 2) + '. Use ' + month + ' dates, ' + currency + ' amounts and Expense or Task.',
      );
    return {
      id: crypto.randomUUID(),
      date,
      title,
      category,
      task,
      amount,
      done: task && get('done').toLowerCase() === 'yes',
    };
  });
}
