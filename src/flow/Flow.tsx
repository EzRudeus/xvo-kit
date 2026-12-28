import { useEffect, useRef, useState } from 'react';
import { command, defaults, valid, type Recipe } from './process';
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
const kb = (b: Blob) => Math.ceil(b.size / 1024).toLocaleString() + ' KB';
type Item = { file: File; result?: File; error?: string };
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
  const completed = items.filter((i) => i.result || i.error).length;
  function stop() {
    job.current?.abort();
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
  async function run(all: boolean) {
    stop();
    const controller = new AbortController();
    job.current = controller;
    const signal = controller.signal;
    busy(true);
    pack(undefined);
    const tasks = all ? items.map((_, i) => i) : [selected];
    const start = performance.now();
    if (all) list(items.map(({ file }) => ({ file })));
    for (const [n, i] of tasks.entries()) {
      const file = items[i].file;
      say(
        n +
          1 +
          ' / ' +
          tasks.length +
          ' · ' +
          file.name +
          (n
            ? ' · ~' +
              Math.ceil((((performance.now() - start) / n) * (tasks.length - n)) / 1000) +
              's left'
            : ''),
      );
      let value: Item;
      try {
        value = { file, result: await processFile(file, recipe, signal) };
      } catch (e) {
        value = { file, error: String(e) };
      }
      if (signal.aborted) return;
      list((current) => current.map((v, k) => (k === i ? value : v)));
    }
    busy(false);
    say(all ? 'Batch finished. Check each result below.' : 'Preview ready');
  }
  useEffect(() => {
    if (!item || item.result || item.error || running || !valid(recipe)) return;
    const id = setTimeout(() => void run(false), 450);
    return () => clearTimeout(id);
  }, [recipe, selected, item?.file]);
  async function makeZip() {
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
      say(String(e));
    } finally {
      if (!controller.signal.aborted) busy(false);
    }
  }
  function save(read: boolean) {
    try {
      if (read) {
        const data = JSON.parse(localStorage.getItem('jk_flow') || 'null');
        if (!data || !valid(data)) return say('No saved recipe');
        update(data);
      } else {
        localStorage.setItem('jk_flow', JSON.stringify(recipe));
        say('Recipe saved on this device. No files saved.');
      }
    } catch {
      say('Local storage unavailable');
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
            <div className="flow-stage">
              <img
                src={source || undefined}
                alt="Original"
                style={{ clipPath: output ? 'inset(0 ' + (100 - split) + '% 0 0)' : undefined }}
              />
              {output && (
                <img src={output} alt="Processed" style={{ clipPath: 'inset(0 0 0 ' + split + '%)' }} />
              )}
              {output && <div style={{ left: split + '%' }} />}
            </div>
            {item.result && (
              <>
                <input
                  type="range"
                  aria-label="Compare before and after"
                  value={split}
                  onChange={(e) => slide(+e.target.value)}
                />
                <div className="flow-row">
                  Original {kb(item.file)} → Result {kb(item.result)}
                  <a href={output} download={item.result.name}>
                    Save image
                  </a>
                  <button onClick={() => open(item.result!)}>Open in another tool ↗</button>
                </div>
              </>
            )}
            <div className="flow-list">
              {items.map((row, i) => (
                <button key={i} aria-pressed={selected === i} onClick={() => pick(i)}>
                  {i + 1}. {row.file.name} · {row.error || (row.result ? kb(row.result) : 'Queued')}
                </button>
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
        <div className="flow-row">
          <button onClick={() => save(false)} disabled={!valid(recipe)}>
            Save recipe
          </button>
          <button onClick={() => save(true)}>Restore</button>
        </div>
        {items.length > 0 && <progress value={completed} max={items.length} />}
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
                disabled={!items.length || !valid(recipe)}
                onClick={() => run(true)}
              >
                Process all ({items.length})
              </button>
              {items.some((i) => i.result) &&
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
