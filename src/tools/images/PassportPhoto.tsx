import { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Download, FlipHorizontal2, RotateCw, Printer } from 'lucide-react';
import type { ToolComponentProps } from '../../types/tool';
import { removeBackgroundAuto } from '../../engines/image-filters';
import { Comparison } from './Comparison';
import { download, useHistory } from '../studio/common';
import './passport.css';

const sizes = {
  '35 × 45 mm': [35, 45],
  '2 × 2 in': [50.8, 50.8],
  '30 × 40 mm': [30, 40],
  '25 × 35 mm': [25, 35],
  'US · 2 × 2 in': [50.8, 50.8],
  'UK · 35 × 45 mm': [35, 45],
  'Canada · 50 × 70 mm': [50, 70],
  'Japan · 35 × 45 mm': [35, 45],
  'Germany · 35 × 45 mm': [35, 45],
  'France · 35 × 45 mm': [35, 45],
  Custom: [35, 45],
  '40 × 50 mm': [40, 50],
};
const paperSizes = { A4: [210, 297], Letter: [215.9, 279.4], '5 × 7 in': [127, 177.8] };

const initial = {
  size: '35 × 45 mm' as keyof typeof sizes,
  customWidth: 35,
  customHeight: 45,
  dpi: 300,
  zoom: 100,
  x: 0,
  y: 0,
  angle: 0,
  mirror: false,
  background: 'Original',
  color: '#ffffff',
  tolerance: 35,
  feather: 10,
};
function sample() {
  const c = document.createElement('canvas');
  c.width = 700;
  c.height = 900;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#b7cedf';
  ctx.fillRect(0, 0, 700, 900);
  function oval(x: number, y: number, w: number, h: number, color: string) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, w, h, 0, 0, 2 * Math.PI);
    ctx.fill();
  }
  const hair = '#32242b',
    skin = '#df986e';
  oval(350, 337, 215, 254, hair);
  oval(350, 870, 344, 202, '#263d54');
  ctx.fillStyle = skin;
  ctx.fillRect(264, 505, 172, 180);
  oval(350, 668, 86, 65, skin);
  for (const x of [166, 534]) oval(x, 389, 33, 57, skin);
  oval(350, 378, 181, 227, skin);
  oval(290, 189, 137, 66, hair);
  for (const x of [274, 426]) {
    oval(x, 364, 14, 18, hair);
    oval(x, 319, 43, 7, hair);
  }
  ctx.strokeStyle = '#893d36';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(299, 495);
  ctx.quadraticCurveTo(350, 506, 401, 495);
  ctx.stroke();
  return c;
}
function frame(w: number, h: number) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}
export default function PassportPhoto({ onOpenResult, initialFile, onClearInitialFile }: ToolComponentProps) {
  const [source, setSource] = useState<HTMLCanvasElement>(sample);
  const [name, setName] = useState('Sample portrait');
  const [session, reset] = useState(0);
  const [error, fail] = useState('');
  const picker = useRef<HTMLInputElement>(null);
  const request = useRef(0);
  function replace(c: HTMLCanvasElement, label: string) {
    request.current++;
    setSource(c);
    setName(label);
    reset((v) => v + 1);
    fail('');
  }
  async function open(file: File) {
    const id = ++request.current;
    try {
      if (file.size > 30 * 1024 * 1024 || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type))
        throw Error('Choose a JPG, PNG or WebP up to 30 MB.');
      const bitmap = await createImageBitmap(file);
      try {
        if (id !== request.current) return;
        const scale = Math.min(1, 3200 / Math.max(bitmap.width, bitmap.height));
        const c = frame(
          Math.max(1, Math.round(bitmap.width * scale)),
          Math.max(1, Math.round(bitmap.height * scale)),
        );
        c.getContext('2d')!.drawImage(bitmap, 0, 0, c.width, c.height);
        replace(c, file.name);
      } finally {
        bitmap.close();
      }
    } catch (e) {
      if (id === request.current) fail(e instanceof Error ? e.message : 'Unable to open this photo.');
    }
  }
  const handled = useRef<File | null>(null);
  useEffect(() => {
    if (initialFile && handled.current !== initialFile) {
      handled.current = initialFile;
      void open(initialFile).finally(() => onClearInitialFile?.());
    }
  }, [initialFile, onClearInitialFile]);
  return (
    <div className="passport">
      <div className="photo-files">
        <input
          hidden
          ref={picker}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          aria-label="Photo file"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void open(f);
            e.target.value = '';
          }}
        />
        <button onClick={() => picker.current?.click()}>
          <Camera size={16} />
          Open photo
        </button>
        <button onClick={() => replace(sample(), 'Sample portrait')}>Load sample</button>
        <small>{name}</small>
      </div>
      {error && <p role="alert">{error}</p>}
      <PhotoEditor onOpenResult={onOpenResult} key={session} source={source} />
    </div>
  );
}
function PhotoEditor({
  source,
  onOpenResult,
}: {
  source: HTMLCanvasElement;
  onOpenResult?: ToolComponentProps['onOpenResult'];
}) {
  const { value: v, change, actions } = useHistory(initial);
  const patch = (p: Partial<typeof initial>) => change({ ...v, ...p });
  const [compare, toggle] = useState(false),
    [split, slide] = useState(50),
    [guides, guide] = useState(true);
  const [copies, count] = useState(6),
    [format, formatAs] = useState('png'),
    [error, fail] = useState('');
  const [unit, setUnit] = useState('mm');
  const [mmW, mmH] = v.size === 'Custom' ? [v.customWidth, v.customHeight] : sizes[v.size];
  const factor = unit === 'in' ? 25.4 : unit === 'px' ? 25.4 / v.dpi : 1;
  const [paper, setPaper] = useState<keyof typeof paperSizes>('A4');
  const [pageW, pageH] = paperSizes[paper];
  const cols = Math.min(copies, Math.floor((pageW - 16) / (mmW + 4)));
  const capacity = cols * Math.floor((pageH - 20) / (mmH + 4));
  const sheets = Math.ceil(copies / capacity);
  const [sheet, showSheet] = useState(false);
  const [pageIndex, selectPage] = useState(0);
  const activePage = Math.min(pageIndex, sheets - 1);
  const positions = Array.from({ length: copies }, (_, i) => ({
    left: (pageW - cols * (mmW + 4) + 4) / 2 + (i % cols) * (mmW + 4),
    top: 12 + Math.floor((i % capacity) / cols) * (mmH + 4),
    page: Math.floor(i / capacity),
  }));
  const w = Math.round((mmW * v.dpi) / 25.4),
    h = Math.round((mmH * v.dpi) / 25.4);
  const rotated = v.angle % 180 !== 0;
  const scale =
    (Math.max(w / (rotated ? source.height : source.width), h / (rotated ? source.width : source.height)) *
      v.zoom) /
    100;
  const crop = useMemo(() => {
    const c = frame(w, h),
      ctx = c.getContext('2d')!;
    const dx = (((rotated ? source.height : source.width) * scale - w) * v.x) / 200;
    const dy = (((rotated ? source.width : source.height) * scale - h) * v.y) / 200;
    ctx.translate(w / 2 + dx, h / 2 + dy);
    ctx.scale(v.mirror ? -scale : scale, scale);
    ctx.rotate((v.angle * Math.PI) / 180);
    ctx.drawImage(source, -source.width / 2, -source.height / 2);
    return c;
  }, [source, w, h, scale, rotated, v.angle, v.x, v.y, v.mirror]);
  function autoFrame() {
    // Find the bounds of a subject on an even backdrop in the oriented source.
    const aspect = rotated ? source.height / source.width : source.width / source.height;
    const cw = Math.max(1, Math.round(200 * Math.min(1, aspect)));
    const ch = Math.max(1, Math.round(200 * Math.min(1, 1 / aspect)));
    const ctx = frame(cw, ch).getContext('2d')!;
    ctx.translate(cw / 2, ch / 2);
    ctx.scale(v.mirror ? -1 : 1, 1);
    ctx.rotate(v.angle * Math.PI / 180);
    const [sw, sh] = rotated ? [ch, cw] : [cw, ch];
    ctx.drawImage(source, -sw / 2, -sh / 2, sw, sh);
    const mask = removeBackgroundAuto(ctx.getImageData(0, 0, cw, ch), v.tolerance, 0);
    let top = ch, left = cw, right = 0;
    for (let y = 0; y < ch; y++) {
      let first = cw, last = 0;
      for (let x = 0; x < cw; x++) {
        if (mask.data[(y * cw + x) * 4 + 3] > 128) {
          first = Math.min(first, x);
          last = x;
        }
      }
      if (last - first < cw * 0.05) continue;
      top = Math.min(top, y);
      if (y < top + ch * 0.32) {
        left = Math.min(left, first);
        right = Math.max(right, last);
      }
    }
    if (top > ch * 0.65 || right - left < cw * 0.08 || right - left > cw * 0.95) {
      fail('Could not find a distinct outline. Try a plain background or adjust manually.');
      return;
    }
    const baseW = Math.max(w, h * aspect), baseH = Math.max(h, w / aspect);
    const zoom = Math.round(Math.min(350, Math.max(100, 60 * w * cw / ((right - left + 1) * baseW))));
    const offset = (size: number, target: number, position: number, goal: number) => {
      const scaled = size * zoom / 100;
      if (scaled - target < 1) return 0;
      const delta = (goal - 0.5) * target - (position - 0.5) * scaled;
      return Math.round(Math.max(-100, Math.min(100, 200 * delta / (scaled - target))));
    };
    fail('');
    patch({ zoom, x: offset(baseW, w, (left + right + 1) / (2 * cw), 0.5), y: offset(baseH, h, top / ch, 0.1) });
  }
  const transparent = v.background === 'Transparent';
  const out = useMemo(() => {
    if (v.background === 'Original') return crop;
    const c = frame(w, h),
      ctx = c.getContext('2d')!;
    const pixels = crop.getContext('2d')!.getImageData(0, 0, w, h);
    const cut = removeBackgroundAuto(pixels, v.tolerance, v.feather);
    pixels.data.set(cut.data);
    ctx.putImageData(pixels, 0, 0);
    if (!transparent) {
      ctx.globalCompositeOperation = 'destination-over';
      ctx.fillStyle = v.background === 'White' ? '#fff' : v.color;
      ctx.fillRect(0, 0, w, h);
    }
    return c;
  }, [crop, w, h, transparent, v.background, v.color, v.tolerance, v.feather]);
  const after = useMemo(() => out.toDataURL(), [out]);
  const needOriginal = compare && crop !== out;
  const original = useMemo(() => needOriginal ? crop.toDataURL() : null, [needOriginal, crop]);
  const before = original ?? after;
  const ext = transparent ? 'png' : format;
  async function save(pdf: boolean, open = false) {
    fail('');
    try {
      if (pdf) {
        const { PDFDocument, rgb } = await import('pdf-lib');
        const doc = await PDFDocument.create();
        const pages = Array.from({ length: sheets }, () => doc.addPage([pageW * 72 / 25.4, pageH * 72 / 25.4]));
        const img = await doc.embedPng(after);
        const pt = 72 / 25.4,
          width = mmW * pt,
          height = mmH * pt;
        for (const position of positions) {
          const page = pages[position.page];
          const x = position.left * pt,
            y = page.getHeight() - position.top * pt - height;
          page.drawImage(img, { x, y, width, height });
          page.drawRectangle({ x, y, width, height, borderColor: rgb(0.7, 0.7, 0.7), borderWidth: 0.35 });
        }
        download(new Uint8Array(await doc.save()), 'passport-sheet.pdf', 'application/pdf');
      } else {
        const c = frame(w, h),
          ctx = c.getContext('2d')!;
        if (ext === 'jpg') {
          ctx.fillStyle = '#fff';
          ctx.fillRect(0, 0, w, h);
        }
        ctx.drawImage(out, 0, 0);
        const blob = await new Promise<Blob | null>((resolve) =>
          c.toBlob(resolve, ext === 'jpg' ? 'image/jpeg' : 'image/png', 0.96),
        );
        if (!blob) throw Error();
        if (open && onOpenResult)
          return onOpenResult(new File([blob], 'passport-photo.' + ext, { type: blob.type }));
        download(blob, 'passport-photo.' + ext, blob.type);
      }
    } catch {
      fail('Unable to export this photo. Try another image.');
    }
  }
  function range(key: 'zoom' | 'x' | 'y' | 'tolerance' | 'feather', title: string, min: number, max: number) {
    return (
      <label className="photo-range">
        <span>
          {title}
          <output>
            {v[key]}
            {key === 'zoom' ? '%' : ''}
          </output>
        </span>
        <input
          type="range"
          aria-label={title}
          min={min}
          max={max}
          value={v[key]}
          onChange={(e) => patch({ [key]: e.target.valueAsNumber })}
        />
      </label>
    );
  }
  return (
    <div className="photo-layout">
      <section className="jk-surface">
        <h2>Size &amp; framing</h2>
        <label>
          Photo size
          <select
            aria-label="Photo size"
            value={v.size}
            onChange={(e) => patch({ size: e.target.value as typeof v.size })}
          >
            {Object.keys(sizes).map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        {v.size === 'Custom' && (
          <>
            <label>
              Units
              <select value={unit} onChange={(e) => setUnit(e.target.value)}>
                <option>mm</option>
                <option>in</option>
                <option>px</option>
              </select>
            </label>
            <div className="photo-row">
              {(['customWidth', 'customHeight'] as const).map((key) => (
                <label key={key}>
                  {key === 'customWidth' ? 'Width' : 'Height'} ({unit})
                  <input
                    type="number"
                    step="any"
                    key={unit + v[key] + v.dpi}
                    defaultValue={Number((v[key] / factor).toFixed(unit === 'px' ? 0 : 4))}
                    onBlur={(e) => {
                      const mm = e.target.valueAsNumber * factor;
                      if (!Number.isFinite(mm) || mm < 10 || mm > 100) {
                        fail('Choose a dimension between 10 and 100 mm.');
                        e.target.value = String(Number((v[key] / factor).toFixed(unit === 'px' ? 0 : 4)));
                      } else {
                        fail('');
                        patch({ [key]: mm });
                      }
                    }}
                  />
                </label>
              ))}
            </div>
          </>
        )}
        <label>
          Print resolution
          <select value={v.dpi} onChange={(e) => patch({ dpi: Number(e.target.value) })}>
            {[150, 300, 600].map((n) => (
              <option key={n} value={n}>
                {n} DPI
              </option>
            ))}
          </select>
        </label>
        <div className="photo-row">
          <button onClick={() => patch({ angle: (v.angle + 90) % 360 })}>
            <RotateCw size={15} />
            Rotate
          </button>
          <button aria-pressed={v.mirror} onClick={() => patch({ mirror: !v.mirror })}>
            <FlipHorizontal2 size={15} />
            Flip
          </button>
        </div>
        <button onClick={autoFrame}>Auto frame</button>
        <small>For one portrait on a plain background. Check the crop against the guides.</small>
        {range('zoom', 'Zoom', 100, 350)}
        {range('x', 'Horizontal', -100, 100)}
        {range('y', 'Vertical', -100, 100)}
        <small>Zoom in to make room for repositioning.</small>
        {actions}
      </section>
      <section className="jk-surface">
        <div className="photo-row">
          <h2>Preview</h2>
          <button aria-pressed={guides} onClick={() => guide(!guides)}>
            Guides
          </button>
          <button aria-pressed={compare} onClick={() => toggle(!compare)}>
            Compare
          </button>
        </div>
        <div className="photo-viewport">
          <div
            className="photo-frame"
            style={{ aspectRatio: w + '/' + h, width: `min(100%, ${(100 * w) / h}cqh)` }}
          >
            {compare ? (
              <Comparison before={before} after={after} value={split} onChange={slide} />
            ) : (
              <img src={after} alt="Cropped passport photo" />
            )}
            {guides && !compare && <div className="head-guide" />}
          </div>
        </div>
        <small>
          {w} × {h} px · {v.dpi} pixels per inch at print size. Guides won’t print.
        </small>
        {scale > 1 && <small>Low resolution. Use a larger source or reduce zoom.</small>}
      </section>
      <section className="jk-surface">
        <h2>Background</h2>
        <div className="photo-options">
          {['Original', 'Transparent', 'White', 'Custom'].map((background) => (
            <button
              key={background}
              aria-pressed={background === v.background}
              onClick={() => patch({ background })}
            >
              {background}
            </button>
          ))}
        </div>
        {v.background === 'Custom' && (
          <label>
            Background color
            <input type="color" value={v.color} onChange={(e) => patch({ color: e.target.value })} />
          </label>
        )}
        {v.background !== 'Original' && (
          <>
            {range('tolerance', 'Removal strength', 4, 130)}
            {range('feather', 'Edge softness', 0, 60)}
          </>
        )}
        <small>Choose Transparent to remove a plain background. Check the edges before saving.</small>
        <h2>Export</h2>
        <label>
          Print sheet
          <select value={paper} onChange={(e) => {
            setPaper(e.target.value as keyof typeof paperSizes);
            selectPage(0);
          }}>
            {Object.keys(paperSizes).map((p) => <option key={p}>{p}</option>)}
          </select>
        </label>
        <div className="photo-row">
          <label>
            Format
            <select
              aria-label="Format"
              value={ext}
              disabled={transparent}
              onChange={(e) => formatAs(e.target.value)}
            >
              <option value="png">PNG</option>
              <option value="jpg">JPG</option>
            </select>
          </label>
          <label>
            Copies on {paper}
            <select value={copies} onChange={(e) => count(+e.target.value)}>
              {[1, 2, 4, 6, 8, 12].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
        </div>
        <button aria-expanded={sheet} onClick={() => showSheet(!sheet)}>
          {paper} preview · {sheets} {sheets === 1 ? 'page' : 'pages'}
        </button>
        {sheet && (
          <>
            {sheets > 1 && (
              <label>
                Page
                <select value={activePage} onChange={(e) => selectPage(Number(e.target.value))}>
                  {Array.from({ length: sheets }, (_, n) => (
                    <option key={n} value={n}>
                      {n + 1}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div className="passport-sheet" role="img" style={{ aspectRatio: pageW + '/' + pageH }} aria-label={paper + ' print layout'}>
              {positions
                .filter((pos) => pos.page === activePage)
                .map((pos, i) => (
                  <img
                    key={i}
                    alt=""
                    src={after}
                    style={{
                      position: 'absolute',
                      left: pos.left * 100 / pageW + '%',
                      top: pos.top * 100 / pageH + '%',
                      width: mmW * 100 / pageW + '%',
                      height: mmH * 100 / pageH + '%',
                      outline: '1px solid #bbb',
                    }}
                  />
                ))}
            </div>
          </>
        )}
        <button className="photo-save" onClick={() => save(false)}>
          <Download size={16} />
          Download {ext.toUpperCase()}
        </button>
        {onOpenResult && <button onClick={() => save(false, true)}>Open photo in another tool</button>}
        <button onClick={() => save(true)}>
          <Printer size={16} />
          Download {paper} PDF
        </button>
        {error && <p role="alert">{error}</p>}
        <small>
          Print at 100% scale. Check the issuing authority’s size and photo editing rules before submitting.
        </small>
      </section>
    </div>
  );
}
