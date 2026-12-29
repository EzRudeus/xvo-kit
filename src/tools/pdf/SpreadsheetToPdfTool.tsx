import { Download, Printer, Upload, ChevronLeft, ChevronRight } from 'lucide-react';
import { sample } from './SheetSample';
import '../studio/studio.css';
import './spreadsheet.css';
import { useEffect, useRef, useState } from 'react';
import {
  renderPage,
  sheetPages,
  readSpreadsheet,
  spreadsheetToPdf,
  type SpreadsheetSheet,
} from '../../engines/spreadsheet-pdf';
import type { ToolComponentProps } from '../../types/tool';
import { downloadPdfBytes } from './m9-1-shared';

export default function SpreadsheetToPdfTool({ initialFile, onClearInitialFile }: ToolComponentProps) {
  const handledFile = useRef<File | null>(null);

  const [sheets, setSheets] = useState<SpreadsheetSheet[]>(sample);
  const [selected, setSelected] = useState([0]);
  const [name, setName] = useState('Sample workbook');
  const [active, activate] = useState(0);
  const [pageIndex, go] = useState(0);
  const [zoom, setZoom] = useState(false);
  const [dirty, mark] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const [printUrl, setPrintUrl] = useState('');
  useEffect(
    () => () => {
      if (printUrl) URL.revokeObjectURL(printUrl);
    },
    [printUrl],
  );
  function replace(next: SpreadsheetSheet[], filename: string) {
    setName(filename);
    setSheets(next);
    setSelected(next.map((_, i) => i));
    activate(0);
    go(0);
    mark(false);
    setError('');
    setMessage('');
  }
  function canReplace() {
    return !dirty || confirm('Replace this workbook and discard your edits?');
  }
  const [paper, setPaper] = useState<'a4' | 'letter'>('a4');
  const [landscape, setLandscape] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function load(file: File) {
    if (!canReplace()) return;
    setBusy(true);
    setError('');
    setMessage('');

    try {
      const next = await readSpreadsheet(file);
      if (!next.length) throw new Error('This workbook has no nonempty sheets.');
      replace(next, file.name);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read the spreadsheet.');
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!initialFile || handledFile.current === initialFile) return;
    handledFile.current = initialFile;
    void load(initialFile).finally(() => onClearInitialFile?.());
  }, [initialFile, onClearInitialFile]);

  const sheet = sheets[active];
  const pages = sheetPages([sheet], landscape, paper);
  const index = Math.min(pageIndex, pages.length - 1);
  const page = pages[index];
  const output = sheets.filter((_, i) => selected.includes(i));
  const total = sheetPages(output, landscape, paper).length;
  useEffect(() => {
    if (canvas.current) renderPage(canvas.current, page);
  }, [sheet, index, paper, landscape]);
  function edit(r: number, c: number, text: string) {
    const rows = sheet.rows.slice();
    const row = rows[r].slice();
    row[c] = { ...row[c], text };
    rows[r] = row;
    setSheets(sheets.map((s, i) => (i === active ? { ...s, rows } : s)));
    mark(true);
    setMessage('');
  }
  async function convert(print: boolean) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const bytes = await spreadsheetToPdf(output, landscape, paper);
      if (print) {
        setPrintUrl(URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: 'application/pdf' })));
        setMessage('If the print dialog does not open, download the PDF to print it.');
      } else {
        downloadPdfBytes(name.replace(/\.(xlsx|csv)$/i, '') + '.pdf', bytes);
        setMessage('PDF downloaded.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create PDF.');
    } finally {
      setBusy(false);
    }
  }
  const canExport = total > 0 && total <= 150 && !busy;
  return (
    <div className="studio sheet-studio">
      <section className="jk-surface sheet-controls">
        <div className="studio-actions">
          <input
            hidden
            type="file"
            ref={picker}
            aria-label="Spreadsheet"
            accept=".xlsx,.csv"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void load(f);
              e.target.value = '';
            }}
          />
          <button className="primary" disabled={busy} onClick={() => picker.current?.click()}>
            <Upload size={16} />
            Open XLSX or CSV
          </button>
          <button
            disabled={busy}
            onClick={() => {
              if (canReplace()) replace(sample(), 'Sample workbook');
            }}
          >
            Load sample
          </button>
          <label>
            Paper size
            <select
              value={paper}
              onChange={(e) => {
                setPaper(e.target.value === 'letter' ? 'letter' : 'a4');
                go(0);
              }}
            >
              <option value="a4">A4</option>
              <option value="letter">US Letter</option>
            </select>
          </label>
          <label>
            Orientation
            <select
              value={landscape ? 'landscape' : 'portrait'}
              onChange={(e) => {
                setLandscape(e.target.value === 'landscape');
                go(0);
              }}
            >
              <option value="portrait">Portrait</option>
              <option value="landscape">Landscape</option>
            </select>
          </label>
          <button disabled={!canExport} onClick={() => convert(true)}>
            <Printer size={16} />
            Print
          </button>
          <button className="primary" disabled={!canExport} onClick={() => convert(false)}>
            <Download size={16} />
            Download PDF
          </button>
        </div>
        <div role="status">
          {busy
            ? 'Working…'
            : total > 150
              ? 'Select fewer sheets to stay within 150 pages.'
              : !total
                ? 'Select at least one sheet.'
                : message || total + ' ' + (total === 1 ? 'page' : 'pages') + ' selected for output'}
        </div>
        {error && <p role="alert">{error}</p>}
        {printUrl && (
          <iframe
            className="sheet-print"
            key={printUrl}
            title="Print PDF"
            src={printUrl}
            onLoad={(e) => {
              try {
                e.currentTarget.contentWindow?.print();
              } catch {
                setError('Download the PDF to print in this browser.');
              }
            }}
          />
        )}
      </section>
      <section className="jk-surface">
        <div className="studio-actions">
          <h2>{name}</h2>
          <button
            className="sheet-jump"
            onClick={() => canvas.current?.closest('section')?.scrollIntoView({ block: 'start' })}
          >
            View PDF ↓
          </button>
        </div>
        <div className="studio-actions">
          <label>
            Worksheet
            <select
              aria-label="Worksheet"
              value={active}
              onChange={(e) => {
                activate(Number(e.target.value));
                go(0);
              }}
            >
              {sheets.map((s, i) => (
                <option value={i} key={i}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label className="sheet-include">
            <input
              type="checkbox"
              checked={selected.includes(active)}
              onChange={(e) =>
                setSelected(e.target.checked ? [...selected, active] : selected.filter((i) => i !== active))
              }
            />
            Include in PDF
          </label>
        </div>
        <small>Edit cells to update the preview. Your original file stays unchanged.</small>
        <div className="sheet-grid" key={active + '-' + index}>
          <table>
            <thead>
              <tr>
                <th></th>
                {sheet.widths.map((_, c) => (
                  <th key={c}>{column(c)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sheet.rows.slice(page.offset, page.offset + page.rowsPerPage).map((row, j) => {
                const r = page.offset + j;
                return (
                  <tr key={r}>
                    <th>{r + 1}</th>
                    {sheet.widths.map((w, c) => {
                      const cell = row[c];
                      if (cell?.span === 0 && row.slice(0, c).some((x, k) => k + (x?.span ?? 1) > c))
                        return null;
                      const address = column(c) + (r + 1);
                      return (
                        <td
                          key={c}
                          colSpan={cell?.span || 1}
                          style={{
                            background: cell?.fill || 'white',
                            color: cell?.color || '#172720',
                            fontWeight: cell?.bold ? 700 : 400,
                          }}
                        >
                          {cell?.illustration ? (
                            <img alt={row[1].text} src={cell.illustration.toDataURL()} />
                          ) : (
                            <input
                              aria-label={address}
                              disabled={cell?.span === 0}
                              style={{ minWidth: Math.max(70, w) }}
                              value={cell?.text ?? ''}
                              onChange={(e) => edit(r, c, e.target.value)}
                            />
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <small>
          Formula results are static. Imported charts and embedded pictures are omitted. PDF pages are
          flattened images.
        </small>
      </section>
      <section className="jk-surface">
        <div className="studio-actions">
          <h2>PDF preview</h2>
          <button onClick={() => setZoom(!zoom)}>{zoom ? 'Fit width' : 'Zoom in'}</button>
        </div>
        <div className="studio-actions">
          <button aria-label="Previous page" disabled={!index} onClick={() => go(index - 1)}>
            <ChevronLeft size={16} />
          </button>
          <span>
            Page {index + 1} of {pages.length}
          </span>
          <button aria-label="Next page" disabled={index === pages.length - 1} onClick={() => go(index + 1)}>
            <ChevronRight size={16} />
          </button>
          {!selected.includes(active) && <small>Excluded from output</small>}
        </div>
        <div className="sheet-paper">
          <canvas aria-label="Live PDF page" ref={canvas} style={{ width: zoom ? '200%' : '100%' }} />
        </div>
      </section>
    </div>
  );
}

function column(c: number): string {
  return (c >= 26 ? column(Math.floor(c / 26) - 1) : '') + String.fromCharCode(65 + (c % 26));
}
