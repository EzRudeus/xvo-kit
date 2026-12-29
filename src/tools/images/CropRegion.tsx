import { useRef, useState } from 'react';
import './crop-region.css';

type Rect = { x: number; y: number; width: number; height: number };
type Bounds = { width: number; height: number };
const names = {
  nw: 'top left',
  ne: 'top right',
  se: 'bottom right',
  sw: 'bottom left',
  n: 'top',
  s: 'bottom',
  e: 'right',
  w: 'left',
  move: 'selection',
};
type Handle = keyof typeof names;
const clamp = (n: number, max: number) => Math.max(0, Math.min(Math.round(n), max));

export function adjustCrop(r: Rect, limit: Bounds, h: Handle, dx: number, dy: number, ratio: number): Rect {
  const { width: W, height: H } = limit;
  if (h === 'move') return { ...r, x: clamp(r.x + dx, W - r.width), y: clamp(r.y + dy, H - r.height) };
  const sx = h.includes('w') ? -1 : h.includes('e') ? 1 : 0;
  const sy = h.includes('n') ? -1 : h.includes('s') ? 1 : 0;
  const ax = r.x + ((1 - sx) * r.width) / 2,
    ay = r.y + ((1 - sy) * r.height) / 2;
  const maxW = sx === 1 ? W - ax : sx === -1 ? ax : 2 * Math.min(ax, W - ax);
  const maxH = sy === 1 ? H - ay : sy === -1 ? ay : 2 * Math.min(ay, H - ay);
  let w = r.width + sx * dx,
    height = r.height + sy * dy;
  if (ratio) {
    w = Math.min(maxW, maxH * ratio, !sx || (sy && Math.abs(dy) * ratio > Math.abs(dx)) ? height * ratio : w);
    height = w / ratio;
  }
  w = Math.max(1, clamp(w, maxW));
  height = Math.max(1, clamp(height, maxH));
  return {
    x: clamp(ax - ((1 - sx) * w) / 2, W - w),
    y: clamp(ay - ((1 - sy) * height) / 2, H - height),
    width: w,
    height,
  };
}

export function CropRegion({
  image,
  rect,
  ratio,
  change,
  circle = false,
}: {
  image: Bounds & { previewUrl: string };
  rect: Rect;
  ratio: number;
  change: (r: Rect) => void;
  circle?: boolean;
}) {
  const drag = useRef<{ id: number; x: number; y: number; start: Rect } | null>(null);
  const [zoom, setZoom] = useState(1);
  const { width: w, height: h } = image;
  function handle(edge: Handle) {
    return (
      <button
        type="button"
        key={edge}
        data-edge={edge}
        aria-label={'Crop ' + names[edge]}
        title={'Drag or use arrow keys · Shift moves 10 pixels'}
        onPointerDown={(e) => {
          if (e.button !== 0 || drag.current) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, start: rect };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || d.id !== e.pointerId) return;
          const box = e.currentTarget.closest('.crop-image')!.getBoundingClientRect();
          change(
            adjustCrop(
              d.start,
              image,
              edge,
              ((e.clientX - d.x) * w) / box.width,
              ((e.clientY - d.y) * h) / box.height,
              ratio,
            ),
          );
        }}
        onLostPointerCapture={(e) => {
          if (drag.current?.id === e.pointerId) drag.current = null;
        }}
        onPointerCancel={() => {
          if (drag.current) change(drag.current.start);
          drag.current = null;
        }}
        onKeyDown={(e) => {
          const step = e.shiftKey ? 10 : 1;
          if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
          e.preventDefault();
          e.stopPropagation();
          change(
            adjustCrop(
              rect,
              image,
              edge,
              (Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft')) * step,
              (Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp')) * step,
              ratio,
            ),
          );
        }}
      />
    );
  }
  return (
    <section className="crop-region jk-surface">
      <div className="crop-stage">
        <div className="crop-inner" style={{ width: zoom * 100 + '%' }}>
          <div
            className="crop-image"
            style={{ aspectRatio: w + '/' + h, width: 'min(100%, ' + ((52 * w) / h) * zoom + 'vh)' }}
          >
            <img draggable={false} src={image.previewUrl} alt="Crop source" />
            <div aria-hidden className="crop-mask">
              <div
                style={{
                  left: (100 * rect.x) / w + '%',
                  top: (100 * rect.y) / h + '%',
                  width: (100 * rect.width) / w + '%',
                  height: (100 * rect.height) / h + '%',
                  borderRadius: circle ? '50%' : 0,
                }}
              />
            </div>
            <div
              className="crop-box"
              style={{
                left: (100 * rect.x) / w + '%',
                top: (100 * rect.y) / h + '%',
                width: (100 * rect.width) / w + '%',
                height: (100 * rect.height) / h + '%',
              }}
            >
              {circle && <i />}
              {handle('move')}
              {(['n', 's', 'w', 'e', 'nw', 'ne', 'sw', 'se'] as const).map(handle)}
            </div>
          </div>
        </div>
      </div>
      <div className="crop-actions">
        <span>
          {rect.width} × {rect.height} px
        </span>
        <button type="button" aria-label="Zoom out" disabled={zoom <= 0.5} onClick={() => setZoom(zoom / 2)}>
          −
        </button>
        <button type="button" onClick={() => setZoom(1)}>
          Fit
        </button>
        <button type="button" aria-label="Zoom in" disabled={zoom >= 8} onClick={() => setZoom(zoom * 2)}>
          +
        </button>
        <span>{zoom * 100}%</span>
      </div>
    </section>
  );
}
