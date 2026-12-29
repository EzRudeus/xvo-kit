import type { GradientConfig } from '../../engines/color-css-svg';

// CSS angles run clockwise from twelve o'clock. The linear gradient line
// spans the projections of the farthest two corners onto that direction.
export function renderGradient(config: GradientConfig, width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Cannot create a canvas at this size.');
  const radians = (config.angle * Math.PI) / 180;
  const x = (width * config.posX) / 100;
  const y = (height * config.posY) / 100;
  let gradient: CanvasGradient;
  if (config.type === 'conic') {
    gradient = ctx.createConicGradient(radians - Math.PI / 2, x, y);
  } else if (config.type === 'radial') {
    const rx = Math.max(x, width - x);
    const ry = Math.max(y, height - y);
    if (config.radialShape === 'ellipse') {
      ctx.translate(x, y);
      ctx.scale(rx, ry);
      gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.SQRT2);
    } else {
      gradient = ctx.createRadialGradient(x, y, 0, x, y, Math.hypot(rx, ry));
    }
  } else {
    const dx = Math.sin(radians);
    const dy = -Math.cos(radians);
    const half = (width * Math.abs(dx) + height * Math.abs(dy)) / 2;
    gradient = ctx.createLinearGradient(
      width / 2 - dx * half,
      height / 2 - dy * half,
      width / 2 + dx * half,
      height / 2 + dy * half,
    );
  }

  const stops = [...config.stops].sort((a, b) => a.position - b.position);
  const first = stops[0].position;
  const period = stops[stops.length - 1].position - first;
  if (config.repeating && !period) {
    ctx.fillStyle = stops[stops.length - 1].color;
  } else {
    const start = config.repeating ? -Math.ceil(first / period) : 0;
    const end = config.repeating ? Math.ceil((100 - first) / period) - 1 : 0;
    // Interpolate at the edges of partial repeats rather than clipping their stops.
    function edge(a: (typeof stops)[number], b: (typeof stops)[number], t: number) {
      const channels = [1, 3, 5].map((i) => {
        const c = parseInt(a.color.slice(i, i + 2), 16);
        return Math.round(c + (parseInt(b.color.slice(i, i + 2), 16) - c) * t);
      });
      return 'rgb(' + channels.join(',') + ')';
    }
    for (let cycle = start; cycle <= end; cycle++) {
      for (const [i, stop] of stops.entries()) {
        const pos = stop.position + cycle * period;
        if (i) {
          const prev = stops[i - 1];
          const from = prev.position + cycle * period;
          for (const bound of [0, 100]) {
            if (from < bound && pos > bound)
              gradient.addColorStop(bound / 100, edge(prev, stop, (bound - from) / (pos - from)));
          }
        }
        if (pos >= 0 && pos <= 100) gradient.addColorStop(pos / 100, stop.color);
      }
    }
    ctx.fillStyle = gradient;
  }
  if (config.type === 'radial' && config.radialShape === 'ellipse') ctx.fillRect(-1, -1, 2, 2);
  else ctx.fillRect(0, 0, width, height);
  return canvas;
}
