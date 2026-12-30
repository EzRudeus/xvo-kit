import { Comparison } from '../tools/images/Comparison';
import { useEffect, useRef, useState } from 'react';
import { command, defaults, valid, type Recipe } from './process';
import { Recipes } from './Recipes';
import { processFile } from './runner';

function useUrl(file?: Blob) {
  const [url, set] = useState('');
  useEffect(() => {
    const u = file ? URL.createObjectURL(file) : '';
    set(u);
    return () => {
      if (u) URL.revokeObjectURL(u);
    };
  }, [file]);
  return url;
}
type Item = { file: File; result?: File; error?: string; skipped?: boolean };
const size = (bytes: number) => (bytes / 1024).toLocaleString(undefined, { maximumFractionDigits: 1 }) + ' KB';
export default function Flow({ open }: { open: (f: File) => void }) {
  const [items, list] = useState<Item[]>([]),
    [selected, pick] = useState(0),
    [split, slide] = useState(50);
  const [history, set] = useState<Recipe[]>(() => {
      if (typeof document === 'undefined') return [defaults];
      const probe = document.createElement('canvas');
      probe.width = probe.height = 1;
      return [
        probe.toDataURL('image/webp').startsWith('data:image/webp')
          ? defaults
          : { ...defaults, format: 'png' },
      ];
    }),
    [index, step] = useState(0),
    [prompt, write] = useState('');
  const [running, busy] = useState(false),
    [status, say] = useState(''),
    [archive, pack] = useState<Blob>();
  const job = useRef<AbortController | null>(null);
  const recipe = history[index],
    item = items[selected];
  const source = useUrl(item?.file),
    output = useUrl(item?.result),
    zip = useUrl(archive);
  const [active, show] = useState<{ index: number; stage: string }>();
  const tasks = useRef(new Map<number, AbortController>());
  const preview = useRef<number | undefined>(undefined);
  const ready = items.filter(i => i.result);
  const failed = items.filter(i => i.error).length;
  const completed = ready.length + failed + items.filter(i => i.skipped).length;
  const remaining = items.length - completed;
  const included = items.filter(i => !i.skipped).length;
  function skip(i: number) {
    if (selected === i) window.clearTimeout(preview.current);
    tasks.current.get(i)?.abort();
    list(rows => rows.map((row, k) => k === i ? { file: row.file, skipped: true } : row));
  }
  function stop() {
    window.clearTimeout(preview.current);
    job.current?.abort();
    show(undefined);
    busy(false);
  }
  useEffect(() => () => job.current?.abort(), []);
  function invalidate() {
    stop();
    pack(undefined);
    list((prev) => prev.map(({ file }) => ({ file })));
    say('');
  }
  function update(p: Partial<Recipe>) {
    invalidate();
    const next = [...history.slice(0, index + 1), { ...recipe, ...p }].slice(-80);
    set(next);
    step(next.length - 1);
  }
  function move(i: number) {
    if (i < 0 || i >= history.length) return;
    invalidate();
    step(i);
  }
  function load(files: File[]) {
    if (!files.length) return;
    stop();
    pack(undefined);
    list(files.map((file) => ({ file })));
    pick(0);
    say('');
  }
  useEffect(() => {
    function paste(e: ClipboardEvent) {
      if (e.clipboardData?.files.length) {
        e.preventDefault();
        load(Array.from(e.clipboardData.files));
      }
    }
    document.addEventListener('paste', paste);
    function key(e: KeyboardEvent) {
      if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === 'z' &&
        !(e.target instanceof HTMLInputElement)
      ) {
        e.preventDefault();
        move(index + (e.shiftKey ? 1 : -1));
      }
    }
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('keydown', key);
      document.removeEventListener('paste', paste);
    };
  });
  async function run(mode: 'all' | 'failed' | 'remaining' | number) {
    stop();
    const controller = new AbortController();
    job.current = controller;
    const signal = controller.signal;
    busy(true);
    pack(undefined);
    const queue = items.flatMap((row, i) => {
      if ((mode === 'all' && !row.skipped) || mode === i || (mode === 'failed' && row.error) ||
        (mode === 'remaining' && !row.result && !row.error && !row.skipped)) return [i];
      return [];
    });
    const work = new Map(queue.map(i => [i, new AbortController()] as const));
    tasks.current = work;
    const start = performance.now();
    list(items.map((row, i) => work.has(i) ? { file: row.file } : row));
    for (const [n, i] of queue.entries()) {
      const task = work.get(i)!;
      if (task.signal.aborted) continue;
      const cancel = () => task.abort();
      signal.addEventListener('abort', cancel, { once: true });
      const report = (stage: string) => {
        if (!task.signal.aborted) show({ index: i, stage });
      };
      report('Decoding');
      const file = items[i].file;
      say(
        n +
          1 +
          ' / ' +
          queue.length +
          ' · ' +
          file.name +
          (n
            ? ' · ~' +
              Math.ceil((((performance.now() - start) / n) * (queue.length - n)) / 1000) +
              's left'
            : ''),
      );
      let value: Item;
      try {
        value = { file, result: await processFile(file, recipe, task.signal, report) };
      } catch (e) {
        const reason = e instanceof Error ? e.message : String(e);
        value = {
          file,
          error: /could not be decoded|InvalidStateError/i.test(reason)
            ? 'Cannot open this image. Try a valid PNG or JPEG.'
            : reason,
        };
      } finally {
        signal.removeEventListener('abort', cancel);
        work.delete(i);
      }
      if (signal.aborted) return;
      if (task.signal.aborted) continue;
      list((current) => current.map((v, k) => (k === i ? value : v)));
    }
    busy(false);
    show(undefined);
    say(typeof mode === 'number' ? 'Preview finished. Check the queue.' : 'Batch finished. Check each result below.');
  }
  useEffect(() => {
    if (!item || item.result || item.error || item.skipped || running || !valid(recipe)) return;
    const id = window.setTimeout(() => void run(selected), 450);
    preview.current = id;
    return () => clearTimeout(id);
  }, [recipe, selected, item?.file]);
  async function makeZip() {
    window.clearTimeout(preview.current);
    const controller = new AbortController();
    job.current = controller;
    busy(true);
    try {
      const { Zip, ZipPassThrough } = await import('fflate');
      const chunks: BlobPart[] = [];
      const zip = new Zip((err, data) => {
        if (err) throw err;
        chunks.push(data as BlobPart);
      });
      for (const [i, row] of items.entries()) {
        if (!row.result) continue;
        if (controller.signal.aborted) return;
        say('Packing ' + row.result.name);
        const stream = new ZipPassThrough(i + 1 + '-' + row.result.name);
        zip.add(stream);
        for (let pos = 0; pos < row.result.size; pos += 524288) {
          if (controller.signal.aborted) return;
          stream.push(new Uint8Array(await row.result.slice(pos, pos + 524288).arrayBuffer()));
        }
        stream.push(new Uint8Array(), true);
      }
      zip.end();
      if (!controller.signal.aborted) {
        pack(new Blob(chunks, { type: 'application/zip' }));
        say('ZIP ready');
      }
    } catch (e) {
      if (!controller.signal.aborted) say(String(e));
    } finally {
      if (!controller.signal.aborted) busy(false);
    }
  }
  return (
    <div
      className="flow-grid"
      onDragOver={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
        load([...e.dataTransfer.files]);
      }}
    >
      <section>
        <div className="flow-drop">
          <strong>Drop images or choose files</strong>
          <input
            aria-label="Choose images"
            type="file"
            accept="image/*"
            multiple
            onChange={(e) => {
              load(Array.from(e.target.files || []));
              e.target.value = '';
            }}
          />
          <small>Still images only · One at a time · Metadata removed on export</small>
        </div>
        {item && (
          <>
            {output && source ? <Comparison before={source} after={output} value={split} onChange={slide}/> :
              <div className="flow-stage"><img src={source || undefined} alt="Original"/></div>}
            {item.result && (
              <>
                <div className="flow-row">
                  Original {size(item.file.size)} → Result {size(item.result.size)}
                  <a href={output} download={item.result.name}>
                    Save image
                  </a>
                  <button onClick={() => open(item.result!)}>Open in another tool ↗</button>
                </div>
              </>
            )}
            <div className="flow-row">
              <strong>Queue · {ready.length}/{items.length} ready</strong>
              {failed > 0 && <span>{failed} failed</span>}
              {ready.length > 0 && (
                <span>
                  {size(ready.reduce((total, row) => total + row.file.size, 0))} →{' '}
                  {size(ready.reduce((total, row) => total + row.result!.size, 0))}
                </span>
              )}
            </div>
            <div className="flow-list">
              {items.map((row, i) => (
                <div className="flow-entry" key={i}>
                  <button aria-pressed={selected === i} onClick={() => pick(i)}>
                    {i + 1}. {row.file.name}
                    <small>
                      {size(row.file.size)} · {row.error ? 'Failed · ' + row.error
                        : row.result ? 'Ready · ' + size(row.result.size)
                        : row.skipped ? 'Skipped'
                        : active?.index === i ? active.stage : 'Queued'}
                    </small>
                  </button>
                  {!row.result && (row.error || row.skipped ? (
                    <button disabled={running || !valid(recipe)} onClick={() => run(i)}>
                      Retry
                    </button>
                  ) : (
                    <button onClick={() => skip(i)}>Skip</button>
                  ))}
                </div>
              ))}
            </div>
          </>
        )}
      </section>
      <section>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const r = command(prompt, recipe);
            if (r) update(r);
            else say('Use px, %, KB or a supported image format.');
          }}
        >
          <label>
            XVO Command
            <input
              placeholder="WebP, 1080px, 80%, under 200 KB"
              value={prompt}
              onChange={(e) => write(e.target.value)}
            />
          </label>
          <button>Apply settings</button>
        </form>
        <div className="flow-row">
          <button disabled={!index} onClick={() => move(index - 1)}>
            Undo
          </button>
          <button disabled={index === history.length - 1} onClick={() => move(index + 1)}>
            Redo
          </button>
          <button onClick={() => update(defaults)}>Reset</button>
        </div>
        <label>
          1 · Maximum width (px)
          <input
            type="number"
            min={1}
            max={8192}
            value={recipe.width || ''}
            onChange={(e) => update({ width: +e.target.value })}
          />
        </label>
        <label>
          2 · Format
          <select
            value={recipe.format}
            onChange={(e) => update({ format: e.target.value as Recipe['format'] })}
          >
            <option value="webp">WebP</option>
            <option value="jpeg">JPEG · white background</option>
            <option value="png">PNG</option>
          </select>
        </label>
        <label>
          3 · Quality {recipe.format === 'png' ? '· lossless' : recipe.quality + '%'}
          <input
            type="range"
            min={1}
            max={100}
            disabled={recipe.format === 'png'}
            value={recipe.quality}
            onChange={(e) => update({ quality: +e.target.value })}
          />
        </label>
        <label>
          4 · Target KB (optional)
          <input
            type="number"
            min={0}
            value={recipe.limit || ''}
            onChange={(e) => update({ limit: +e.target.value })}
          />
        </label>
        <Recipes recipe={recipe} apply={update} />
        {items.length > 0 && <progress aria-label="Queue processed" value={completed} max={items.length} />}
        <div className="flow-row">
          {running ? (
            <button
              onClick={() => {
                stop();
                say('Cancelled');
              }}
            >
              Cancel
            </button>
          ) : (
            <>
              <button
                className="flow-primary"
                disabled={!included || !valid(recipe)}
                onClick={() => run('all')}
              >
                Process all ({included})
              </button>
              {failed > 0 && (
                <button disabled={!valid(recipe)} onClick={() => run('failed')}>Retry failed ({failed})</button>
              )}
              {remaining > 0 && completed > 0 && (
                <button disabled={!valid(recipe)} onClick={() => run('remaining')}>Process remaining ({remaining})</button>
              )}
              {ready.length > 0 &&
                (zip ? (
                  <a href={zip} download="xvokit.zip">
                    Save ZIP
                  </a>
                ) : (
                  <button onClick={makeZip}>Pack results</button>
                ))}
            </>
          )}
        </div>
        <div role="status">
          {valid(recipe) ? status : 'Width must be 1–8192 px and target 0–102400 KB.'}
        </div>
      </section>
    </div>
  );
}
