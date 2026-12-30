export type Recipe = { width: number; quality: number; format: 'webp' | 'jpeg' | 'png'; limit: number };
export const defaults: Recipe = { width: 1080, quality: 80, format: 'webp', limit: 0 };
export function command(input: string, previous: Recipe): Recipe | null {
  const text = input.toLowerCase();
  const format = text.match(/\b(webp|jpe?g|png)\b/)?.[0];
  const width = text.match(/(\d+)\s*(?:px|p\b|pixels)/)?.[1];
  const quality = text.match(/(\d+)\s*%/)?.[1];
  const limit = text.match(/(\d+(?:\.\d+)?)\s*(kb|mb)\b/);
  if (!format && !width && !quality && !limit) return null;
  const result: Recipe = {
    format:
      format === 'jpg' || format === 'jpeg'
        ? 'jpeg'
        : format === 'png' || format === 'webp'
          ? format
          : previous.format,
    width: width ? +width : previous.width,
    quality: quality ? +quality : previous.quality,
    limit: limit ? Math.ceil(+limit[1] * (limit[2] === 'mb' ? 1024 : 1)) : previous.limit,
  };
  return valid(result) ? result : null;
}
export function valid(r: Recipe) {
  return (
    ['jpeg', 'png', 'webp'].includes(r.format) &&
    Number.isInteger(r.width) &&
    r.width >= 1 &&
    r.width <= 8192 &&
    r.quality >= 1 &&
    r.quality <= 100 &&
    r.limit >= 0 &&
    r.limit <= 102400
  );
}
export type Report = (stage: string) => void;
export async function convert(file: File, r: Recipe, signal?: AbortSignal, report?: Report) {
  if (!valid(r)) throw Error('Check the size and quality settings.');
  const worker = typeof document === 'undefined';
  let bitmap: ImageBitmap | HTMLImageElement;
  if (typeof createImageBitmap === 'function') bitmap = await createImageBitmap(file);
  else {
    const img = new Image();
    img.src = URL.createObjectURL(file);
    try {
      await img.decode();
      bitmap = img;
    } finally {
      URL.revokeObjectURL(img.src);
    }
  }
  try {
    if (signal?.aborted) throw Error('Cancelled');
    report?.('Resizing');
    const scale = Math.min(
      1,
      r.width / bitmap.width,
      Math.sqrt(16000000 / (bitmap.width * bitmap.height)),
    );
    const w = Math.max(1, Math.round(bitmap.width * scale)),
      h = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = worker ? new OffscreenCanvas(w, h) : document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d') as CanvasRenderingContext2D | null;
    if (!ctx) throw Error('Canvas unavailable. Try a smaller image.');
    ctx.imageSmoothingQuality = 'high';
    const type = 'image/' + r.format;
    if (r.format === 'jpeg') {
      ctx.fillStyle = 'white';
      ctx.fillRect(0, 0, w, h);
    }
    ctx.drawImage(bitmap, 0, 0, w, h);
    async function encode(quality: number) {
      if (signal?.aborted) throw Error('Cancelled');
      const blob =
        'convertToBlob' in canvas
          ? await canvas.convertToBlob({ type, quality })
          : await new Promise<Blob>((resolve, reject) =>
              canvas.toBlob((b) => (b ? resolve(b) : reject(Error('Encoding failed'))), type, quality),
            );
      if (blob.type !== type)
        throw Error('This browser cannot export ' + r.format + '. Try PNG or JPEG.');
      return blob;
    }
    report?.('Encoding');
    let result = await encode(r.quality / 100);
    if (r.limit && result.size > r.limit * 1024) {
      if (r.format === 'png') throw Error('PNG exceeds target. Reduce width or choose JPEG.');
      let low = 0,
        high = r.quality / 100;
      result = await encode(0);
      if (result.size > r.limit * 1024) throw Error('Target too small. Reduce width or increase KB.');
      for (let i = 0; i < 7; i++) {
        report?.('Optimizing ' + (i + 1) + '/7');
        const q = (low + high) / 2,
          b = await encode(q);
        if (b.size <= r.limit * 1024) {
          result = b;
          low = q;
        } else high = q;
      }
    }
    return new File(
      [result],
      (file.name.replace(/\.[^.]+$/, '') || 'image').replace(/[^\p{L}\p{N}_-]/gu, '_') + '.' + r.format,
      { type },
    );
  } finally {
    if ('close' in bitmap) bitmap.close();
  }
}
