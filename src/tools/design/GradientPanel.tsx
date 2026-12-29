import { useEffect, useRef, useState } from 'react';
import { Copy, Download, Plus, Shuffle, Trash2 } from 'lucide-react';
import { generateGradientCss, type GradientStop } from '../../engines/color-css-svg';
import { useToolShell } from '../../components/shell/ToolShell';
import { notify } from '../../state/notify';
import { Choices } from '../Choices';
import { ColorInput } from '../ColorInput';
import { downloadBlob, SliderField } from './m7-1-shared';
import { renderGradient } from './renderGradient';
import './gradient.css';

const presets = {
  Dusk: ['#161547', '#7c3aed', '#f472b6'],
  Ocean: ['#04243d', '#057891', '#71ebfc'],
  Ember: ['#542008', '#eb510c', '#ffe96f'],
  Mint: ['#023e36', '#09bd86', '#caffec'],
  Slate: ['#08090c', '#1b1c22', '#414553'],
  Aurora: ['#1cd3f3', '#9283ff', '#f390ef'],
};
const randomColor = () =>
  '#' +
  Math.floor(Math.random() * 16777216)
    .toString(16)
    .padStart(6, '0');

export function GradientPanel() {
  const { setStatusText } = useToolShell();
  const [type, setType] = useState<'linear' | 'radial' | 'conic'>('linear');
  const [angle, setAngle] = useState(244);
  const [posX, setX] = useState(50);
  const [posY, setY] = useState(50);
  const [radialShape, setShape] = useState<'circle' | 'ellipse'>('circle');
  const [repeating, setRepeating] = useState(false);
  const [width, setWidth] = useState(1920);
  const [height, setHeight] = useState(1080);
  const [saving, setSaving] = useState(false);
  const [stops, setStops] = useState<GradientStop[]>([
    { id: '1', color: '#7c3aed', position: 40 },
    { id: '2', color: '#f472b6', position: 100 },
  ]);
  const next = useRef(3);
  const bar = useRef<HTMLDivElement>(null);
  const config = { type, angle, posX, posY, radialShape, repeating, stops };
  const out = generateGradientCss(config);
  const strip = generateGradientCss({ ...config, type: 'linear', angle: 90, repeating: false });
  const valid =
    [width, height].every((n) => Number.isInteger(n) && n > 0 && n <= 8192) && width * height <= 33554432;
  useEffect(
    () => setStatusText(type + ' gradient · ' + stops.length + ' stops'),
    [type, stops.length, setStatusText],
  );

  function change(id: string, patch: Partial<GradientStop>) {
    setStops((old) => old.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  }
  function position(clientX: number) {
    const rect = bar.current!.getBoundingClientRect();
    return Math.round(Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)) * 100);
  }
  function add(at: number) {
    setStops([...stops, { id: String(next.current++), color: randomColor(), position: at }]);
  }
  async function save() {
    setSaving(true);
    try {
      const blob = await new Promise<Blob | null>((resolve) =>
        renderGradient(config, width, height).toBlob(resolve, 'image/png'),
      );
      if (!blob) throw Error();
      downloadBlob('gradient.png', blob);
      notify('Gradient PNG ready · ' + width + ' × ' + height);
    } catch {
      notify('PNG export failed. Try a smaller image.', true);
    } finally {
      setSaving(false);
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(out.css);
      notify('CSS copied');
    } catch {
      notify('Select the CSS below the preview to copy it manually.', true);
    }
  }

  return (
    <div className="gradient-editor">
      <div className="gradient-actions">
        <button onClick={() => setStops(stops.map((s) => ({ ...s, color: randomColor() })))}>
          <Shuffle />
          Randomize
        </button>
        <button onClick={copy}>
          <Copy />
          Copy CSS
        </button>
        <button onClick={save} disabled={!valid || saving}>
          <Download />
          {saving ? 'Saving…' : 'PNG'}
        </button>
      </div>
      <div className="gradient-main">
        <div
          className="gradient-preview"
          style={{ backgroundImage: out.value, aspectRatio: valid ? width + '/' + height : '16/9' }}
        />
        <strong>CSS</strong>
        <code data-testid="m71-output">{out.css}</code>
      </div>
      <aside aria-label="Gradient settings">
        <section>
          <Choices
            label="Type"
            options={['linear', 'radial', 'conic'] as const}
            value={type}
            change={setType}
          />
          {type !== 'radial' && (
            <SliderField label="Angle" value={angle} min={0} max={360} unit="°" onChange={setAngle} />
          )}
          {type === 'radial' && (
            <Choices
              label="Shape"
              options={['circle', 'ellipse'] as const}
              value={radialShape}
              change={setShape}
            />
          )}
          {type !== 'linear' && (
            <>
              <SliderField label="Center X" value={posX} min={0} max={100} unit="%" onChange={setX} />
              <SliderField label="Center Y" value={posY} min={0} max={100} unit="%" onChange={setY} />
            </>
          )}
          <label>
            <input type="checkbox" checked={repeating} onChange={(e) => setRepeating(e.target.checked)} />{' '}
            Repeating
          </label>
        </section>
        <section>
          <div className="stop-heading">
            Stops
            <button aria-label="Add stop" onClick={() => add(50)}>
              <Plus />
            </button>
          </div>
          <div
            ref={bar}
            className="stop-strip"
            style={{ backgroundImage: strip.value }}
            onClick={(e) => {
              if (e.target === bar.current) add(position(e.clientX));
            }}
          >
            {stops.map((s, i) => (
              <button
                key={s.id}
                role="slider"
                aria-label={'Stop ' + (i + 1)}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={s.position}
                style={{ left: s.position + '%', backgroundColor: s.color }}
                onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
                onPointerMove={(e) => {
                  if (e.currentTarget.hasPointerCapture(e.pointerId))
                    change(s.id, { position: position(e.clientX) });
                }}
                onKeyDown={(e) => {
                  const values: Record<string, number> = {
                    Home: 0,
                    End: 100,
                    ArrowLeft: s.position - 1,
                    ArrowDown: s.position - 1,
                    ArrowRight: s.position + 1,
                    ArrowUp: s.position + 1,
                  };
                  if (e.key in values) {
                    e.preventDefault();
                    change(s.id, { position: Math.min(100, Math.max(0, values[e.key])) });
                  }
                }}
              />
            ))}
          </div>
          {stops.map((s, i) => (
            <div className="stop-row" key={s.id}>
              <ColorInput
                label={'Stop ' + (i + 1)}
                value={s.color}
                onChange={(color) => change(s.id, { color })}
              />
              <label>
                <input
                  aria-label={'Position ' + (i + 1)}
                  type="number"
                  min={0}
                  max={100}
                  value={s.position}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) =>
                    change(s.id, { position: Math.round(Math.max(0, Math.min(100, +e.target.value))) })
                  }
                />
                %
              </label>
              <button
                aria-label={'Remove stop ' + (i + 1)}
                disabled={stops.length <= 2}
                onClick={() => setStops(stops.filter((x) => x.id !== s.id))}
              >
                <Trash2 />
              </button>
            </div>
          ))}
        </section>
        <section>
          Presets
          <div className="gradient-presets">
            {Object.entries(presets).map(([name, colors]) => (
              <button
                key={name}
                style={{ background: 'linear-gradient(135deg,' + colors.join(',') + ')' }}
                onClick={() =>
                  setStops(
                    colors.map((color, i) => ({ id: String(next.current++), color, position: i * 50 })),
                  )
                }
              >
                {name}
              </button>
            ))}
          </div>
        </section>
        <section>
          Export image
          <div className="gradient-size">
            <label>
              <input
                aria-label="Width"
                type="number"
                min={1}
                max={8192}
                value={width || ''}
                onChange={(e) => setWidth(+e.target.value)}
              />
              px
            </label>
            ×
            <label>
              <input
                aria-label="Height"
                type="number"
                min={1}
                max={8192}
                value={height || ''}
                onChange={(e) => setHeight(+e.target.value)}
              />
              px
            </label>
          </div>
          {!valid && <p role="alert">Choose whole pixels from 1 to 8192 per side, up to 32 megapixels.</p>}
        </section>
      </aside>
    </div>
  );
}
