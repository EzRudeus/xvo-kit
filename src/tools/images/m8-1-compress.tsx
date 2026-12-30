import { Comparison } from './Comparison';
import { Choices } from '../Choices';
import { ControlLabel } from '../../i18n/ControlLabel';
import { useEffect, useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import {
  computeResizeDimensions,
  encodeCanvasToFormat,
  formatBytes,
  renderTransformedCanvas,
  replaceFileExtension,
} from '../../engines/image-convert';
import { useToolShell } from '../../components/shell/ToolShell';
import { formatSavingsLabel, ImageDropBar, triggerDownloadBytes, useSingleImageState } from './m8-1-shared';

export function ImageCompressTool({
  optimizerMode = false,
  initialFile,
  onClearInitialFile,
}: {
  optimizerMode?: boolean;
  initialFile?: File | null;
  onClearInitialFile?: () => void;
}) {
  const { setStatusText } = useToolShell();
  const { image, error, loadFile, loadSample, clear } = useSingleImageState(initialFile, onClearInitialFile);

  const [split, setSplit] = useState(50);
  const [failure, fail] = useState('');
  const [avif] = useState(() =>
    document.createElement('canvas').toDataURL('image/avif').startsWith('data:image/avif'),
  );
  const encoders = { PNG: 'png', JPEG: 'jpg', WebP: 'webp', AVIF: 'avif' } as const;
  const [choice, choose] = useState<keyof typeof encoders | 'Same'>(optimizerMode ? 'WebP' : 'PNG');
  const source = Object.values(encoders).find(
    (f) => image?.header.mime === 'image/' + (f === 'jpg' ? 'jpeg' : f) && (f !== 'avif' || avif),
  );
  const selected = choice === 'Same' && !source ? 'PNG' : choice;
  const format = selected === 'Same' ? source! : encoders[selected];
  const [quality, setQuality] = useState(0.75);
  const [pngQuality, setPngQuality] = useState(optimizerMode ? 50 : 75);
  // PNG quality controls palette size. The last step preserves all source colors.
  const palette = [32, 64, 128, 256, 0];
  const pngColors = palette[pngQuality / 25];
  const percent = format === 'png' ? pngQuality : Math.round(quality * 100);
  const [maxWidth, setMaxWidth] = useState(optimizerMode ? 1280 : 0);
  const targetCanvas = useMemo(() => {
    if (!image) return null;
    if (!maxWidth || image.width <= maxWidth) return image.canvas;
    const resize = computeResizeDimensions(image.width, image.height, { mode: 'width', width: maxWidth });
    return renderTransformedCanvas(image.canvas, { resize });
  }, [image, maxWidth]);
  const [result, setOutput] = useState<{
    source: typeof image;
    settings: string;
    bytes: Uint8Array;
    mime: string;
    actualFormat: string;
    previewUrl: string;
    width: number;
    height: number;
  } | null>(null);

  const settings = [format, percent, maxWidth].join(':');
  const output = result?.source === image ? result : null;
  const updating = output?.settings !== settings;
  useEffect(
    () => () => {
      if (result) URL.revokeObjectURL(result.previewUrl);
    },
    [result],
  );
  useEffect(() => {
    fail('');
    if (!image || !targetCanvas) {
      setOutput(null);
      return;
    }
    let active = true;
    const timer = setTimeout(
      () =>
        encodeCanvasToFormat(targetCanvas, {
          format,
          quality,
          pngQuantizeColors: format === 'png' ? pngColors : 0,
        })
          .then((res) => {
            if (!active) return;
            const blob = new Blob([new Uint8Array(res.bytes)], { type: res.mime });
            const previewUrl = URL.createObjectURL(blob);
            setOutput({
              source: image, settings,
              bytes: res.bytes,
              mime: res.mime,
              actualFormat: res.actualFormat,
              previewUrl,
              width: targetCanvas.width,
              height: targetCanvas.height,
            });
            setStatusText(
              `Compressed ${image.file.name}: ${formatBytes(image.bytes.length)} → ${formatSavingsLabel(image.bytes.length, res.bytes.length)}`,
            );
          })
          .catch(() => {
            if (active) fail('Encoding failed. Try a smaller width or another format.');
          }),
      100,
    );
    return () => {
      clearTimeout(timer);
      active = false;
    };
  }, [image, targetCanvas, settings, format, quality, pngColors, setStatusText]);

  return (
    <div className="max-w-6xl mx-auto space-y-4">
      <ImageDropBar
        onFiles={(files) => {
          if (files[0]) void loadFile(files[0]);
        }}
        onLoadSample={() => void loadSample('png')}
        fileSummary={image ? `${image.file.name} · ${formatBytes(image.bytes.length)}` : null}
        onClear={() => {
          clear();
          setOutput(null);
        }}
      />

      {(error || failure) && <p role="alert">{error || failure}</p>}
      <div data-testid="compress-result" className="compression">
        {image ? (
          <Comparison
            before={image.previewUrl}
            after={output?.previewUrl ?? image.previewUrl}
            value={split}
            onChange={setSplit}
            label={
              output && !updating
                ? output.actualFormat.toUpperCase() +
                  (format === 'png' ? '' : ' ' + Math.round(quality * 100) + '%')
                : failure
                  ? 'Unavailable'
                  : 'Encoding…'
            }
          />
        ) : (
          <div className="jk-surface p-8 text-center">
            Choose an image to compare it with the compressed file.
          </div>
        )}
        <aside className="output-settings jk-surface">
          <strong>Result</strong>
          {image && output && (
            <>
              <dl>
                <div>
                  <dt>Original</dt>
                  <dd>{formatBytes(image.bytes.length)}</dd>
                </div>
                <div>
                  <dt>Output</dt>
                  <dd>{formatBytes(output.bytes.length)}</dd>
                </div>
                <div>
                  <dt>Savings</dt>
                  <dd>{Math.round(100 * (1 - output.bytes.length / image.bytes.length))}%</dd>
                </div>
              </dl>
              <small>
                {image.width} × {image.height} → {output.width} × {output.height} px
              </small>
            </>
          )}
          <h3>Settings</h3>
          <Choices
            label="Format"
            options={['PNG', 'JPEG', 'WebP', 'AVIF', 'Same'] as const}
            value={selected}
            change={choose}
            disabled={(v) => (v === 'AVIF' ? !avif : v === 'Same' && !source)}
          />
          {!avif && <small>AVIF encoding is unavailable in this browser.</small>}
          <label className="compression-quality">
            <span>
              <ControlLabel name="Quality" />
              <output>{percent}%</output>
            </span>
            <input
              type="range"
              aria-label="Compression quality"
              aria-valuetext={format === 'png' ? percent + '% · ' + (pngColors ? pngColors + ' colors' : 'Lossless') : percent + '%'}
              min={format === 'png' ? 0 : 10}
              max={100}
              step={format === 'png' ? 25 : 1}
              value={percent}
              onChange={e => format === 'png' ? setPngQuality(e.target.valueAsNumber) : setQuality(e.target.valueAsNumber / 100)}
            />
          </label>
          {format === 'png' && (
            <label className="inline-flex items-center gap-1.5 text-xs font-bold">
              <span>Palette Colors:</span>
              <select
                aria-label="PNG palette colors"
                value={pngColors}
                onChange={(e) => setPngQuality(palette.indexOf(Number(e.target.value)) * 25)}
                className="jk-select py-1 text-xs"
              >
                <option value={256}>256 colors (Balanced)</option>
                <option value={128}>128 colors (Compact)</option>
                <option value={64}>64 colors (Tiny)</option>
                <option value={32}>32 colors (Ultra-small)</option>
                <option value={0}>Lossless</option>
              </select>
            </label>
          )}

          <label className="inline-flex items-center gap-1.5 text-xs font-bold">
            <span>Custom width in pixels · 0 keeps original</span>
            <input
              type="number"
              aria-label="Max width"
              min={0}
              step={1}
              value={maxWidth}
              onChange={(e) => setMaxWidth(Math.max(0, Math.floor(Number(e.target.value) || 0)))}
              className="jk-input py-1 px-2 text-xs w-24 font-mono-jk"
            />
          </label>

          <Choices
            label="Maximum width"
            options={['Original', '4096', '2560', '1920', '1280'] as const}
            value={maxWidth === 0 ? 'Original' : String(maxWidth)}
            change={(v) => setMaxWidth(Number(v) || 0)}
          />
          {output && image && (
            <button
              type="button"
              onClick={() =>
                triggerDownloadBytes(
                  output.bytes,
                  replaceFileExtension(`${image.file.name.replace(/\.[^.]+$/, '')}-min`, output.actualFormat),
                  output.mime,
                )
              }
              disabled={updating}
              aria-busy={updating && !failure}
              className="download"
              style={{ borderRadius: 'var(--radius-sm)' }}
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{updating ? (failure ? 'Unavailable' : 'Updating…') : 'Download (' + formatSavingsLabel(image.bytes.length, output.bytes.length) + ')'}</span>
            </button>
          )}
        </aside>
      </div>
    </div>
  );
}
