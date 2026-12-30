import { notify } from '../../state/notify';
import { Download, Printer, Upload, ChevronLeft, ChevronRight } from 'lucide-react';
import { Choices } from '../Choices';
import { sample } from './SheetSample';
import '../studio/studio.css';
import './spreadsheet.css';
import { useEffect, useRef, useState } from 'react';
import {
  defaultLayout,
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
    setChunk(0);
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
  const [orientation, setOrientation] = useState<'Auto' | 'Portrait' | 'Landscape'>('Auto');
  const landscape = orientation === 'Auto' ? 'auto' : orientation === 'Landscape';
  const [opts, configure] = useState(defaultLayout);
  const [mode, setMode] = useState<'Both' | 'Excel' | 'PDF'>('Both');
  const append = useRef<HTMLInputElement>(null);
  function update(change: Partial<typeof opts>) {
    configure({ ...opts, ...change });
    go(0);
    setMessage('');
  }
  async function addFiles(files: File[]) {
    if (!files.length) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const extra: SpreadsheetSheet[] = [];
      for (const file of files)
        for (const tab of await readSpreadsheet(file))
          extra.push({ ...tab, name: file.name.endsWith('.csv') ? tab.name : file.name + ' · ' + tab.name });
      if (!extra.length) throw Error('No worksheets with data.');
      if (name === 'Sample workbook' && !dirty) replace(extra, files[0].name);
      else {
        setSheets([...sheets, ...extra]);
        setSelected([...selected, ...extra.map((_, i) => sheets.length + i)]);
        activate(sheets.length);
        mark(true);
        go(0);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not read these files.');
    } finally {
      setBusy(false);
    }
  }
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
  const output = sheets.filter((_, i) => selected.includes(i));
  const exportPages = sheetPages(output, landscape, paper, opts);
  const pages = selected.includes(active)
    ? exportPages.filter((p) => p.sheet === sheet)
    : sheetPages([sheet], landscape, paper, opts);
  const [chunk, setChunk] = useState(0);
  const chunkSize = Math.max(1, Math.floor(1600 / sheet.widths.length));
  const index = Math.max(0, Math.min(pageIndex, pages.length - 1));
  const page = pages[index];
  const total = exportPages.length;
  const visibleRows = page?.indices ?? sheet.rows.map((_, i) => i);
  const chunkIndex = Math.min(chunk, Math.max(0, Math.ceil(visibleRows.length / chunkSize) - 1));
  useEffect(() => setChunk(0), [index, active, opts, landscape, paper]);
  useEffect(() => {
    if (canvas.current && page) renderPage(canvas.current, page);
  }, [sheet, index, paper, landscape, opts, mode, total, active, selected]);
  useEffect(() => setMessage(''), [opts, orientation, selected, paper]);
  function edit(r: number, c: number, text: string) {
    const rows = sheet.rows.slice();
    const row = rows[r].slice();
    row[c] = { ...row[c], text };
    rows[r] = row;
    setSheets(sheets.map((s, i) => (i === active ? { ...s, rows } : s)));
    mark(true);
    setMessage('');
  }
  function setBreaks(breakAfter: number[]) {
    setSheets(sheets.map((s, i) => i === active ? { ...s, breakAfter } : s));
    mark(true);
    setMessage('');
  }
  async function convert(print: boolean) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const bytes = await spreadsheetToPdf(output, landscape, paper, opts);
      if (print) {
        setPrintUrl(URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: 'application/pdf' })));
        setMessage('If the print dialog does not open, download the PDF to print it.');
      } else {
        downloadPdfBytes(name.replace(/\.(xlsx|csv)$/i, '') + '.pdf', bytes);
        setMessage('PDF download requested.');
        notify('PDF download requested.');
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
          <input
            type="file"
            hidden
            multiple
            accept=".csv,.xlsx"
            ref={append}
            aria-label="Additional spreadsheets"
            onChange={(e) => {
              void addFiles(Array.from(e.target.files ?? []));
              e.target.value = '';
            }}
          />
          <button disabled={busy} onClick={() => append.current?.click()}>
            + Add files
          </button>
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
      <div className="sheet-views">
        <Choices
          label="Live preview"
          options={['Both', 'Excel', 'PDF'] as const}
          value={mode}
          change={(v) => setMode(v)}
        />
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
        <div className="studio-actions">
          <button aria-label="Previous page" disabled={!index} onClick={() => go(index - 1)}>
            <ChevronLeft size={16} />
          </button>
          <span>{page ? 'Page ' + (index + 1) + ' of ' + pages.length : 'No printable cells'}</span>
          <button aria-label="Next page" disabled={index + 1 >= pages.length} onClick={() => go(index + 1)}>
            <ChevronRight size={16} />
          </button>
          {!selected.includes(active) && <small>Excluded from output</small>}
        </div>
      </div>
      <div className="sheet-layout">
        <div className="sheet-columns" data-mode={mode}>
          <section hidden={mode === 'PDF'} className="jk-surface">
            <div className="studio-actions">
              <h2>{name}</h2>
              {visibleRows.length > chunkSize && (
                <div className="studio-actions">
                  <button disabled={!chunkIndex} onClick={() => setChunk(chunkIndex - 1)}>
                    Previous rows
                  </button>
                  <span>
                    {chunkIndex + 1} / {Math.ceil(visibleRows.length / chunkSize)}
                  </span>
                  <button
                    disabled={(chunkIndex + 1) * chunkSize >= visibleRows.length}
                    onClick={() => setChunk(chunkIndex + 1)}
                  >
                    Next rows
                  </button>
                </div>
              )}
            </div>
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
                  {visibleRows.slice(chunkIndex * chunkSize, (chunkIndex + 1) * chunkSize).map((r) => {
                    const row = sheet.rows[r];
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
                                <img
                                  alt={row[1]?.text ?? 'Illustration'}
                                  src={cell.illustration.toDataURL()}
                                />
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
          </section>
          <section hidden={mode === 'Excel'} className="jk-surface">
            <div className="studio-actions">
              <h2>PDF preview</h2>
              <button onClick={() => setZoom(!zoom)}>{zoom ? 'Fit width' : 'Zoom in'}</button>
            </div>
            <div className="sheet-paper">
              {page ? (
                <canvas aria-label="Live PDF page" ref={canvas} style={{ width: zoom ? '200%' : '100%' }} />
              ) : (
                <p>No printable cells. Check the print area and hidden rows.</p>
              )}
            </div>
          </section>
        </div>
        <aside className="output-settings jk-surface">
          <div className="studio-actions">
            <strong>
              Sheets · {selected.length}/{sheets.length}
            </strong>
            <button onClick={() => setSelected(sheets.map((_, i) => i))}>All</button>
            <button onClick={() => setSelected([])}>None</button>
          </div>
          <div className="sheet-list">
            {sheets.map((tab, i) => (
              <div key={i}>
                <input
                  type="checkbox"
                  aria-label={'Include ' + tab.name}
                  checked={selected.includes(i)}
                  onChange={(e) =>
                    setSelected(e.target.checked ? [...selected, i] : selected.filter((x) => x !== i))
                  }
                />
                <button
                  aria-pressed={active === i}
                  onClick={() => {
                    activate(i);
                    go(0);
                  }}
                >
                  {tab.name}
                </button>
              </div>
            ))}
          </div>
          <h3>Page</h3>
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
          <Choices
            label="Orientation"
            options={['Auto', 'Portrait', 'Landscape'] as const}
            value={orientation}
            change={(v) => {
              setOrientation(v);
              go(0);
            }}
          />
          <Choices
            label="Scale"
            options={['Fit width', 'Fit page', '100%'] as const}
            value={opts.scale}
            change={(scale) => update({ scale })}
          />
          <Choices
            label="Margins"
            options={['Narrow', 'Normal', 'Wide'] as const}
            value={opts.margins}
            change={(margins) => update({ margins })}
          />
          <form onSubmit={(event) => {
            event.preventDefault();
            const row = Number(new FormData(event.currentTarget).get('row'));
            if (!sheet.breakAfter?.includes(row)) setBreaks([...(sheet.breakAfter ?? []), row].sort((a,b) => a - b));
            event.currentTarget.reset();
          }}>
            <label>Page break after row
              <input type="number" name="row" min={1} max={sheet.rows.length - 1} required disabled={sheet.rows.length < 2} />
            </label>
            <div className="studio-actions mt-2">
              <button type="submit" disabled={sheet.rows.length < 2}>Add break</button>
              {sheet.breakAfter?.map(row => (
                <button key={row} type="button" aria-label={'Remove break after row ' + row}
                  onClick={() => setBreaks(sheet.breakAfter!.filter(n => n !== row))}>
                  Row {row} ×
                </button>
              ))}
            </div>
            <small>Active sheet only. Hidden, excluded and repeated title rows are skipped.</small>
          </form>
          <h3>Content</h3>
          <Choices
            label="Gridlines"
            options={['On', 'Off', 'As in file'] as const}
            value={opts.grid}
            change={(grid) => update({ grid })}
          />
          <label>
            Repeat at the top of each page
            <select value={opts.repeat} onChange={(e) => update({ repeat: e.target.value })}>
              <option value="file">Sheet print titles</option>
              <option value="0">None</option>
              <option value="1">First row</option>
              <option value="2">First two rows</option>
              <option value="3">First three rows</option>
            </select>
          </label>
          {(
            [
              ['headings', 'Row and column headings'],
              ['printArea', 'Use Excel print area'],
              ['hidden', 'Include hidden rows and columns'],
              ['numbers', 'Page numbers'],
            ] as const
          ).map(([key, title]) => (
            <label key={key} className="sheet-include">
              <input
                type="checkbox"
                checked={opts[key]}
                onChange={(e) => update({ [key]: e.target.checked })}
              />
              {title}
            </label>
          ))}
        </aside>
      </div>
      <div className="sheet-notes">
        <small>Edit cells to update the preview. Your original file stays unchanged.</small>
        <small>
          Formula results are static. Imported charts and embedded pictures are omitted. PDF pages are
          flattened images.
        </small>
      </div>
    </div>
  );
}

function column(c: number): string {
  return (c >= 26 ? column(Math.floor(c / 26) - 1) : '') + String.fromCharCode(65 + (c % 26));
}
