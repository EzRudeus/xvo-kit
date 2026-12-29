import { useEffect, useMemo, useRef, useState } from 'react';
import {
  generateCssNoise,
  generateCssPattern,
  generateLayeredBackgroundCss,
  generateMeshGradient,
  generateNoiseBitmap,
  generateSvgPattern,
  sanitizeSvg,
  type CssPatternKind,
  type MeshNode,
  type SvgPatternKind
} from '../../engines/color-css-svg';
import { useToolShell } from '../../components/shell/ToolShell';
import {
  ActionButton,
  CodeOutputPanel,
  ColorPickerField,
  SliderField,
  downloadBlob,
  downloadTextFile,
  rasterizeSvgToPngBlob
} from './m7-1-shared';

import { GradientPanel } from './GradientPanel';

function MeshGradientPanel() {
  const { setStatusText } = useToolShell();
  const [baseHex, setBaseHex] = useState('#fffdf8');
  const [nodes, setNodes] = useState<MeshNode[]>([
    { id: 'n1', x: 18, y: 22, color: '#ffd84d', spread: 58 },
    { id: 'n2', x: 82, y: 20, color: '#ff5c8a', spread: 55 },
    { id: 'n3', x: 75, y: 80, color: '#5b7cfa', spread: 60 },
    { id: 'n4', x: 22, y: 78, color: '#6ee7b7', spread: 55 }
  ]);

  const out = useMemo(() => generateMeshGradient(baseHex, nodes), [baseHex, nodes]);

  useEffect(() => {
    setStatusText(`Mesh gradient · ${nodes.length} radial blend nodes`);
  }, [nodes.length, setStatusText]);

  const handlePng = async () => {
    const safe = sanitizeSvg(out.svg);
    const png = await rasterizeSvgToPngBlob(safe, 800, 600, baseHex);
    downloadBlob('mesh-gradient.png', png);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="jk-surface p-4 space-y-3">
          <ColorPickerField label="Base Canvas" value={baseHex} onChange={setBaseHex} />
          {nodes.map((n, idx) => (
            <div key={n.id} className="p-2.5 bg-[var(--bg-subtle)] grid grid-cols-2 gap-2" style={{ border: 'var(--border)', borderRadius: 'var(--radius-sm)' }}>
              <ColorPickerField label={`Node ${idx + 1}`} value={n.color} onChange={(c) => setNodes((p) => p.map((x) => (x.id === n.id ? { ...x, color: c } : x)))} />
              <SliderField label="Spread" value={n.spread} min={20} max={85} unit="%" onChange={(sp) => setNodes((p) => p.map((x) => (x.id === n.id ? { ...x, spread: sp } : x)))} />
              <SliderField label="X %" value={n.x} min={0} max={100} unit="%" onChange={(x) => setNodes((p) => p.map((it) => (it.id === n.id ? { ...it, x } : it)))} />
              <SliderField label="Y %" value={n.y} min={0} max={100} unit="%" onChange={(y) => setNodes((p) => p.map((it) => (it.id === n.id ? { ...it, y } : it)))} />
            </div>
          ))}
        </div>

        <div className="jk-surface p-3 min-h-[280px]">
          <div
            className="w-full h-full min-h-[256px]"
            style={{
              backgroundColor: out.backgroundColor,
              backgroundImage: out.backgroundImage,
              border: 'var(--border)',
              borderRadius: 'var(--radius-sm)'
            }}
          />
        </div>
      </div>

      <CodeOutputPanel
        title="Mesh Gradient CSS"
        code={out.css}
        extraActions={
          <>
            <ActionButton label="Download SVG" onClick={() => downloadTextFile('mesh-gradient.svg', sanitizeSvg(out.svg), 'image/svg+xml')} />
            <ActionButton label="Export PNG" accent="var(--accent-mint)" onClick={() => void handlePng()} />
          </>
        }
      />
    </div>
  );
}

function CssPatternPanel() {
  const { setStatusText } = useToolShell();
  const [kind, setKind] = useState<CssPatternKind>('grid');
  const [bgHex, setBgHex] = useState('#f4f0e8');
  const [fgHex, setFgHex] = useState('#111111');
  const [size, setSize] = useState(24);
  const [opacity, setOpacity] = useState(0.25);

  const out = useMemo(() => generateCssPattern({ kind, bgHex, fgHex, size, opacity }), [kind, bgHex, fgHex, size, opacity]);

  useEffect(() => {
    setStatusText(`CSS ${kind} pattern · ${size}px tile`);
  }, [kind, size, setStatusText]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="jk-surface p-4 space-y-2.5">
          <label className="block space-y-1">
            <span className="block text-xs font-bold">Pattern Type</span>
            <select aria-label="CSS pattern kind" value={kind} onChange={(e) => setKind(e.target.value as CssPatternKind)} className="jk-select w-full">
              <option value="dots">Polka Dots</option>
              <option value="grid">Graph Grid</option>
              <option value="diagonal-stripes">Diagonal Stripes</option>
              <option value="checkerboard">Checkerboard</option>
              <option value="isometric">Isometric Cubes</option>
            </select>
          </label>
          <div className="grid grid-cols-2 gap-2">
            <ColorPickerField label="Background" value={bgHex} onChange={setBgHex} />
            <ColorPickerField label="Pattern Ink" value={fgHex} onChange={setFgHex} />
          </div>
          <SliderField label="Tile Size" value={size} min={8} max={96} unit="px" onChange={setSize} />
          <SliderField label="Ink Opacity" value={opacity} min={0.05} max={1} step={0.05} onChange={setOpacity} />
        </div>

        <div className="jk-surface p-3 min-h-[240px]">
          <div
            className="w-full h-full min-h-[216px]"
            style={{
              backgroundColor: out.backgroundColor,
              backgroundImage: out.backgroundImage,
              backgroundSize: out.backgroundSize,
              backgroundPosition: out.backgroundPosition,
              border: 'var(--border)',
              borderRadius: 'var(--radius-sm)'
            }}
          />
        </div>
      </div>

      <CodeOutputPanel title="CSS Pattern" code={out.css} />
    </div>
  );
}

function SvgPatternPanel() {
  const { setStatusText } = useToolShell();
  const [kind, setKind] = useState<SvgPatternKind>('hexagons');
  const [bgHex, setBgHex] = useState('#fffdf8');
  const [fgHex, setFgHex] = useState('#5b7cfa');
  const [tileSize, setTileSize] = useState(40);
  const [strokeWidth, setStrokeWidth] = useState(3);
  const [opacity, setOpacity] = useState(0.75);

  const out = useMemo(() => generateSvgPattern({ kind, bgHex, fgHex, tileSize, strokeWidth, opacity }), [kind, bgHex, fgHex, tileSize, strokeWidth, opacity]);

  useEffect(() => {
    setStatusText(`SVG ${kind} tile · ${tileSize}×${tileSize}px`);
  }, [kind, tileSize, setStatusText]);

  const handlePng = async () => {
    const safe = sanitizeSvg(out.svg);
    const png = await rasterizeSvgToPngBlob(safe, tileSize * 4, tileSize * 4, bgHex);
    downloadBlob(`pattern-${kind}.png`, png);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="jk-surface p-4 space-y-2.5">
          <label className="block space-y-1">
            <span className="block text-xs font-bold">Motif</span>
            <select aria-label="SVG pattern motif" value={kind} onChange={(e) => setKind(e.target.value as SvgPatternKind)} className="jk-select w-full">
              <option value="polka">Polka Circles</option>
              <option value="stripes">Horizontal Stripes</option>
              <option value="crosshatch">Crosshatch</option>
              <option value="waves">Sine Waves</option>
              <option value="triangles">Triangles</option>
              <option value="hexagons">Hexagons</option>
            </select>
          </label>
          <div className="grid grid-cols-2 gap-2">
            <ColorPickerField label="Background" value={bgHex} onChange={setBgHex} />
            <ColorPickerField label="Motif Color" value={fgHex} onChange={setFgHex} />
          </div>
          <SliderField label="Tile Size" value={tileSize} min={16} max={120} unit="px" onChange={setTileSize} />
          <SliderField label="Stroke Width" value={strokeWidth} min={1} max={12} unit="px" onChange={setStrokeWidth} />
          <SliderField label="Opacity" value={opacity} min={0.1} max={1} step={0.05} onChange={setOpacity} />
        </div>

        <div className="jk-surface p-3 min-h-[240px]">
          <div
            className="w-full h-full min-h-[216px]"
            style={{
              backgroundColor: bgHex,
              backgroundImage: `url("${out.dataUri}")`,
              backgroundRepeat: 'repeat',
              border: 'var(--border)',
              borderRadius: 'var(--radius-sm)'
            }}
          />
        </div>
      </div>

      <CodeOutputPanel
        title="Tile SVG + CSS Data URI"
        code={`${out.css}\n\n${out.svg}`}
        extraActions={
          <>
            <ActionButton label="Download SVG" onClick={() => downloadTextFile(`pattern-${kind}.svg`, sanitizeSvg(out.svg), 'image/svg+xml')} />
            <ActionButton label="Export PNG" accent="var(--accent-mint)" onClick={() => void handlePng()} />
          </>
        }
      />
    </div>
  );
}

function CssNoisePanel() {
  const { setStatusText } = useToolShell();
  const [bgHex, setBgHex] = useState('#ffd84d');
  const [baseFrequency, setBaseFrequency] = useState(0.75);
  const [numOctaves, setNumOctaves] = useState(3);
  const [opacity, setOpacity] = useState(0.22);
  const [monochrome, setMonochrome] = useState(true);

  const out = useMemo(() => generateCssNoise({ bgHex, baseFrequency, numOctaves, opacity, monochrome }), [bgHex, baseFrequency, numOctaves, opacity, monochrome]);

  useEffect(() => {
    setStatusText(`SVG feTurbulence noise · freq ${baseFrequency}, octaves ${numOctaves}`);
  }, [baseFrequency, numOctaves, setStatusText]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="jk-surface p-4 space-y-2.5">
          <ColorPickerField label="Surface Color" value={bgHex} onChange={setBgHex} />
          <SliderField label="Base Frequency" value={baseFrequency} min={0.1} max={1.5} step={0.05} onChange={setBaseFrequency} />
          <SliderField label="Octaves" value={numOctaves} min={1} max={6} onChange={setNumOctaves} />
          <SliderField label="Grain Opacity" value={opacity} min={0.04} max={0.5} step={0.02} onChange={setOpacity} />
          <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
            <input type="checkbox" checked={monochrome} onChange={(e) => setMonochrome(e.target.checked)} />
            Monochrome film grain
          </label>
        </div>

        <div className="jk-surface p-3 min-h-[240px]">
          <div className="w-full h-full min-h-[216px]" style={{ backgroundColor: bgHex, backgroundImage: `url("${out.dataUri}")`, border: 'var(--border)', borderRadius: 'var(--radius-sm)' }} />
        </div>
      </div>

      <CodeOutputPanel title="CSS Noise Overlay" code={out.css} />
    </div>
  );
}

function NoiseTexturePanel() {
  const { setStatusText } = useToolShell();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [bgHex, setBgHex] = useState('#f4f0e8');
  const [tintHex, setTintHex] = useState('#111111');
  const [intensity, setIntensity] = useState(0.25);
  const [scale, setScale] = useState(2);
  const [monochrome, setMonochrome] = useState(true);
  const [seed, setSeed] = useState(101);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    const pixels = generateNoiseBitmap(w, h, { bgHex, tintHex, intensity, scale, monochrome, seed });
    const imgData = new ImageData(new Uint8ClampedArray(pixels), w, h);
    ctx.putImageData(imgData, 0, 0);
    setStatusText(`Procedural ${w}×${h}px grain texture · seed #${seed}`);
  }, [bgHex, tintHex, intensity, scale, monochrome, seed, setStatusText]);

  const handlePng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (blob) downloadBlob(`noise-texture-${seed}.png`, blob);
    }, 'image/png');
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="jk-surface p-4 space-y-2.5">
          <div className="grid grid-cols-2 gap-2">
            <ColorPickerField label="Base Color" value={bgHex} onChange={setBgHex} />
            <ColorPickerField label="Grain Tint" value={tintHex} onChange={setTintHex} />
          </div>
          <SliderField label="Intensity" value={intensity} min={0.05} max={1} step={0.05} onChange={setIntensity} />
          <SliderField label="Grain Scale" value={scale} min={1} max={8} unit="px" onChange={setScale} />
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
              <input type="checkbox" checked={monochrome} onChange={(e) => setMonochrome(e.target.checked)} />
              Monochrome
            </label>
            <button type="button" onClick={() => setSeed((s) => s + 31)} className="px-3 py-1 text-xs font-extrabold bg-[var(--accent-yellow)] text-[#111111] jk-tactile-sm cursor-pointer" style={{ borderRadius: 'var(--radius-sm)' }}>
              New Seed
            </button>
            <ActionButton label="Download PNG" accent="var(--accent-mint)" onClick={handlePng} />
          </div>
        </div>

        <div className="jk-surface p-3 grid place-items-center">
          <canvas ref={canvasRef} width={360} height={240} className="w-full h-auto" style={{ border: 'var(--border)', borderRadius: 'var(--radius-sm)' }} />
        </div>
      </div>
    </div>
  );
}

function BackgroundGeneratorPanel() {
  const { setStatusText } = useToolShell();
  const [baseHex, setBaseHex] = useState('#f4f0e8');
  const [enableGradient, setEnableGradient] = useState(true);
  const [gradStartHex, setGradStartHex] = useState('#ffd84d');
  const [gradEndHex, setGradEndHex] = useState('#7fd8ff');
  const [gradAngle, setGradAngle] = useState(125);
  const [enablePattern, setEnablePattern] = useState(true);
  const [patternKind, setPatternKind] = useState<CssPatternKind>('dots');
  const [patternHex, setPatternHex] = useState('#111111');
  const [patternSize, setPatternSize] = useState(20);
  const [enableNoise, setEnableNoise] = useState(false);

  const out = useMemo(
    () =>
      generateLayeredBackgroundCss({
        baseHex,
        enableGradient,
        gradStartHex,
        gradEndHex,
        gradAngle,
        enablePattern,
        patternKind,
        patternHex,
        patternSize,
        patternOpacity: 0.18,
        enableNoise,
        noiseOpacity: 0.14
      }),
    [baseHex, enableGradient, gradStartHex, gradEndHex, gradAngle, enablePattern, patternKind, patternHex, patternSize, enableNoise]
  );

  useEffect(() => {
    const active = [enableGradient && 'gradient', enablePattern && patternKind, enableNoise && 'noise'].filter(Boolean).join(' + ');
    setStatusText(`Layered background: ${active || 'solid'}`);
  }, [enableGradient, enablePattern, patternKind, enableNoise, setStatusText]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="jk-surface p-4 space-y-2.5">
          <ColorPickerField label="Base Color" value={baseHex} onChange={setBaseHex} />
          <div className="flex flex-wrap gap-3">
            <label className="text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={enableGradient} onChange={(e) => setEnableGradient(e.target.checked)} />
              Gradient
            </label>
            <label className="text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={enablePattern} onChange={(e) => setEnablePattern(e.target.checked)} />
              Pattern
            </label>
            <label className="text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={enableNoise} onChange={(e) => setEnableNoise(e.target.checked)} />
              Noise Overlay
            </label>
          </div>
          {enableGradient && (
            <div className="grid grid-cols-2 gap-2">
              <ColorPickerField label="Gradient Start" value={gradStartHex} onChange={setGradStartHex} />
              <ColorPickerField label="Gradient End" value={gradEndHex} onChange={setGradEndHex} />
              <div className="col-span-2">
                <SliderField label="Angle" value={gradAngle} min={0} max={360} unit="°" onChange={setGradAngle} />
              </div>
            </div>
          )}
          {enablePattern && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-end">
              <label className="block space-y-1">
                <span className="block text-xs font-bold">Overlay Pattern</span>
                <select aria-label="Overlay pattern" value={patternKind} onChange={(e) => setPatternKind(e.target.value as CssPatternKind)} className="jk-select w-full text-xs">
                  <option value="dots">Dots</option>
                  <option value="grid">Grid</option>
                  <option value="diagonal-stripes">Stripes</option>
                  <option value="checkerboard">Checkerboard</option>
                </select>
              </label>
              <ColorPickerField label="Pattern Color" value={patternHex} onChange={setPatternHex} />
              <SliderField label="Size" value={patternSize} min={10} max={64} unit="px" onChange={setPatternSize} />
            </div>
          )}
        </div>

        <div className="jk-surface p-3 min-h-[240px]">
          <div
            className="w-full h-full min-h-[216px]"
            style={{
              backgroundColor: out.backgroundColor,
              backgroundImage: out.backgroundImage,
              backgroundSize: out.backgroundSize,
              border: 'var(--border)',
              borderRadius: 'var(--radius-sm)'
            }}
          />
        </div>
      </div>

      <CodeOutputPanel title="Layered Background CSS" code={out.css} />
    </div>
  );
}

export function BackgroundsSuite({ currentTool }: { currentTool: string }) {
  switch (currentTool) {
    case 'gradient-generator':
      return <GradientPanel />;
    case 'mesh-gradient-generator':
      return <MeshGradientPanel />;
    case 'css-pattern-generator':
      return <CssPatternPanel />;
    case 'pattern-generator':
      return <SvgPatternPanel />;
    case 'css-noise-generator':
      return <CssNoisePanel />;
    case 'noise-texture-generator':
      return <NoiseTexturePanel />;
    default:
      return <BackgroundGeneratorPanel />;
  }
}
