import ExcelJS from 'exceljs';
import Papa from 'papaparse';
import { PDFDocument } from 'pdf-lib';

export interface SpreadsheetCell {
  text: string;
  illustration?: HTMLCanvasElement;
  bold?: boolean;
  fill?: string;
  color?: string;
  span?: number;
}

export interface SpreadsheetSheet {
  name: string;
  widths: number[];
  rowHeight?: number;
  breakAfter?: number[]; // One-based worksheet row numbers
  hiddenRows?: boolean[];
  hiddenCols?: boolean[];
  setup?: Partial<ExcelJS.PageSetup>;
  rows: SpreadsheetCell[][];
}

function color(value?: string) {
  return value && /^[a-f\d]{8}$/i.test(value) ? '#' + value.slice(2) : undefined;
}

function cellText(cell: ExcelJS.Cell) {
  const value = cell.result ?? cell.value;
  if (typeof value === 'number' && cell.numFmt) {
    const pattern = cell.numFmt.split(';')[0];
    const decimals = pattern.match(/\.([0#]+)/)?.[1].length ?? 0;
    if (pattern.includes('%')) return (value * 100).toFixed(decimals) + '%';
    if (/^[#,0]+(?:\.[0#]+)?$/.test(pattern)) {
      return new Intl.NumberFormat(undefined, {
        useGrouping: pattern.includes(','),
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      }).format(value);
    }
  }
  if (value instanceof Date) return new Intl.DateTimeFormat().format(value);
  return cell.result == null ? cell.text : String(value);
}

export async function readSpreadsheet(file: File): Promise<SpreadsheetSheet[]> {
  if (!/\.(xlsx|csv)$/i.test(file.name)) throw new Error('Choose an .xlsx or .csv file.');
  if (file.size > 20 * 1024 * 1024) throw new Error('Choose a spreadsheet smaller than 20 MB.');
  if (/\.csv$/i.test(file.name)) {
    const result = Papa.parse<string[]>(await file.text(), { skipEmptyLines: true, transform: (v) => v });
    if (result.errors.some((error) => error.type !== 'Delimiter'))
      throw new Error('The CSV could not be parsed.');
    const rows = result.data;
    const width = rows.reduce((max, row) => Math.max(max, row.length), 0);
    if (!width || rows.length > 10000 || width > 100)
      throw new Error('Use a nonempty CSV with up to 10,000 rows and 100 columns.');
    return [
      {
        name: file.name.replace(/\.csv$/i, ''),
        widths: Array(width).fill(140),
        rows: rows.map((row) => row.map((text) => ({ text }))),
      },
    ];
  }

  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(await file.arrayBuffer());
  return workbook.worksheets
    .filter((sheet) => sheet.actualRowCount > 0)
    .map((sheet) => {
      if (sheet.rowCount > 10000 || sheet.columnCount > 100)
        throw new Error('Each worksheet may contain up to 10,000 rows and 100 columns.');
      const widths = Array.from({ length: sheet.columnCount }, (_, index) => {
        return Math.min(300, Math.max(48, (sheet.getColumn(index + 1).width ?? 14) * 8));
      });
      const rows = Array.from({ length: sheet.rowCount }, (_, r) =>
        widths.map((_, c) => {
          const cell = sheet.getCell(r + 1, c + 1);
          if (cell.isMerged && cell.master.address !== cell.address) return { text: '', span: 0 };
          let span = 1;
          while (
            c + span < widths.length &&
            sheet.getCell(r + 1, c + span + 1).master.address === cell.address
          )
            span++;
          const fill =
            cell.fill?.type === 'pattern' && cell.fill.pattern === 'solid'
              ? color(cell.fill.fgColor?.argb)
              : undefined;
          return {
            text: cellText(cell),
            bold: cell.font?.bold,
            color: color(cell.font?.color?.argb),
            fill,
            span,
          };
        }),
      );
      return {
        name: sheet.name,
        widths,
        rows,
        setup: sheet.pageSetup,
        hiddenRows: rows.map((_, i) => sheet.getRow(i + 1).hidden),
        hiddenCols: widths.map((_, i) => sheet.getColumn(i + 1).hidden),
      };
    });
}

export type Orientation = boolean | 'auto';
export type Layout = {
  scale: 'Fit width' | 'Fit page' | '100%';
  margins: 'Normal' | 'Narrow' | 'Wide';
  grid: 'On' | 'Off' | 'As in file';
  repeat: string;
  headings: boolean;
  printArea: boolean;
  hidden: boolean;
  numbers: boolean;
};
export const defaultLayout: Layout = {
  scale: 'Fit width',
  margins: 'Normal',
  grid: 'On',
  repeat: 'file',
  headings: false,
  printArea: true,
  hidden: false,
  numbers: true,
};
function columnIndex(s: string) {
  return [...s.toUpperCase()].reduce((v, c) => v * 26 + c.charCodeAt(0) - 64, 0) - 1;
}
function letter(i: number): string {
  return (i >= 26 ? letter(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + (i % 26));
}
export function sheetPages(
  sheets: SpreadsheetSheet[],
  landscape: Orientation,
  paper: 'a4' | 'letter',
  options = defaultLayout,
) {
  const pages = [];
  const portrait = paper === 'a4' ? [595.28, 841.89] : [612, 792];
  const margin = { Normal: 30, Narrow: 15, Wide: 54 }[options.margins];
  for (const sheet of sheets) {
    const areas = ((options.printArea && sheet.setup?.printArea) || '').split('&&');
    for (const area of areas) {
      const bounds = /^([a-z]+)([0-9]+):([a-z]+)([0-9]+)$/i.exec(area.replaceAll('$', ''));
      const cols = sheet.widths
        .map((_, i) => i)
        .filter(
          (i) =>
            (options.hidden || !sheet.hiddenCols?.[i]) &&
            (!bounds || (i >= columnIndex(bounds[1]) && i <= columnIndex(bounds[3]))),
        );
      const rows = sheet.rows
        .map((_, i) => i)
        .filter(
          (i) =>
            (options.hidden || !sheet.hiddenRows?.[i]) &&
            (!bounds || (i >= Number(bounds[2]) - 1 && i < Number(bounds[4]))),
        );
      if (!cols.length || !rows.length) continue;
      const wide = cols.reduce((v, i) => v + sheet.widths[i], 0);
      const horizontal = landscape === 'auto' ? wide > portrait[0] - 2 * margin : landscape;
      const [width, height] = horizontal ? [portrait[1], portrait[0]] : portrait;
      const avail = width - margin * 2 - (options.headings ? 30 : 0);
      const vertical = height - margin * 2 - 36 - (options.headings ? 16 : 0);
      const base = sheet.rowHeight ?? 22;
      const fit =
        options.scale === '100%'
          ? 1
          : Math.min(1, avail / wide, options.scale === 'Fit page' ? vertical / (rows.length * base) : 1);
      const rowHeight = options.scale === 'Fit page' ? base * fit : Math.max(9, base * fit);
      const capacity =
        options.scale === 'Fit page' ? rows.length : Math.max(1, Math.floor(vertical / rowHeight + 1e-7));
      const [start, end] = sheet.setup?.printTitlesRow?.replaceAll('$', '').split(':').map(Number) ?? [];
      const titles = (
        options.repeat === 'file'
          ? sheet.rows
              .map((_, i) => i)
              .filter((i) => i + 1 >= start && i + 1 <= end && (options.hidden || !sheet.hiddenRows?.[i]))
          : rows.slice(0, Number(options.repeat))
      ).slice(0, capacity - 1);
      const body = rows.filter((r) => !titles.includes(r));
      const step = capacity - titles.length;
      const breaks = new Set(sheet.breakAfter);
      for (let first = 0; first < cols.length; ) {
        let count = 1,
          sum = sheet.widths[cols[first]];
        while (
          first + count < cols.length &&
          (sum + sheet.widths[cols[first + count]]) * fit <= avail + 0.001
        )
          sum += sheet.widths[cols[first + count++]];
        const columns = cols.slice(first, first + count);
        for (let offset = 0; offset < Math.max(1, body.length); ) {
          let stop = offset + 1;
          while (stop < body.length && stop < offset + step && !breaks.has(body[stop - 1] + 1)) stop++;
          if (pages.length > 150) return pages;
          pages.push({
            sheet,
            columns,
            indices: [...titles, ...body.slice(offset, stop)],
            fit,
            rowHeight,
            width,
            height,
            margin,
            options,
            number: pages.length + 1,
          });
          offset = stop;
        }
        first += count;
      }
    }
  }
  return pages;
}

export type SheetPage = ReturnType<typeof sheetPages>[number];

export function renderPage(canvas: HTMLCanvasElement, page: SheetPage) {
  const { sheet, indices, columns, options, fit, rowHeight, width, height, margin } = page;
  const density = 2;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas rendering is unavailable.');

  canvas.width = Math.ceil(width * density);
  canvas.height = Math.ceil(height * density);
  ctx.scale(density, density);
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#171923';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText(sheet.name, margin, margin + 15, width - margin * 2);

  ctx.font = '10px sans-serif';
  if (options.numbers) ctx.fillText(String(page.number), width - margin - 16, height - margin + 6);
  const left = margin + (options.headings ? 30 : 0);
  if (options.headings) {
    let x = left;
    for (const c of columns) {
      ctx.fillText(letter(c), x, margin + 35);
      x += sheet.widths[c] * fit;
    }
  }
  indices.forEach((id, r) => {
    const row = sheet.rows[id];
    let x = left;
    const y = margin + 32 + (options.headings ? 16 : 0) + r * rowHeight;
    if (options.headings) {
      ctx.fillStyle = '#171923';
      ctx.font = '10px sans-serif';
      ctx.fillText(String(id + 1), margin, y + rowHeight / 2);
    }
    for (let pos = 0; pos < columns.length; ) {
      const col = columns[pos];
      const cell = row[col] ?? { text: '' };
      const end = col + Math.max(1, cell.span ?? 1);
      let cellWidth = 0;
      while (pos < columns.length && columns[pos] < end) cellWidth += sheet.widths[columns[pos++]] * fit;
      ctx.fillStyle = cell.fill ?? '#fff';
      ctx.fillRect(x, y, cellWidth, rowHeight);
      ctx.strokeStyle = '#c8ccd4';
      ctx.lineWidth = 0.45;
      if (options.grid === 'On' || (options.grid === 'As in file' && sheet.setup?.showGridLines))
        ctx.strokeRect(x, y, cellWidth, rowHeight);
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, cellWidth, rowHeight);
      ctx.clip();
      ctx.fillStyle = cell.color ?? '#171923';
      ctx.font = `${cell.bold ? 'bold ' : ''}${12 * fit}px sans-serif`;
      ctx.textBaseline = 'middle';
      if (cell.illustration)
        ctx.drawImage(cell.illustration, x + 3 * fit, y + 3 * fit, cellWidth - 6 * fit, rowHeight - 6 * fit);
      ctx.fillText(cell.text.replace(/[\r\n]+/g, ' '), x + 3 * fit, y + rowHeight / 2);
      ctx.restore();
      x += cellWidth;
    }
  });
}

export async function spreadsheetToPdf(
  sheets: SpreadsheetSheet[],
  landscape: Orientation,
  paper: 'a4' | 'letter',
  options = defaultLayout,
) {
  const pages = sheetPages(sheets, landscape, paper, options);
  if (pages.length > 150) throw Error('Select fewer sheets or rows to stay within 150 PDF pages.');
  const pdf = await PDFDocument.create();
  const canvas = document.createElement('canvas');
  for (const page of pages) {
    const { width, height } = page;
    renderPage(canvas, page);
    const imageBytes = await new Promise<ArrayBuffer>((resolve, reject) => {
      canvas.toBlob(
        (blob) =>
          blob ? blob.arrayBuffer().then(resolve, reject) : reject(new Error('Could not render the page.')),
        'image/png',
      );
    });
    const image = await pdf.embedPng(imageBytes);
    pdf.addPage([width, height]).drawImage(image, { x: 0, y: 0, width, height });
  }
  if (!pdf.getPageCount()) throw new Error('Select at least one nonempty sheet.');
  return pdf.save();
}
