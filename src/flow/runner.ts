import { convert, type Recipe, type Report } from './process';
export async function processFile(file: File, recipe: Recipe, signal: AbortSignal, report: Report) {
  if (signal.aborted) throw Error('Cancelled');
  if (
    typeof Worker === 'undefined' ||
    typeof OffscreenCanvas === 'undefined' ||
    typeof createImageBitmap === 'undefined' ||
    !OffscreenCanvas.prototype.convertToBlob
  )
    return convert(file, recipe, signal, report);
  let worker: Worker;
  try {
    worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  } catch {
    return convert(file, recipe, signal, report);
  }
  let cancel: () => void = () => {};
  try {
    return await new Promise<File>((resolve, reject) => {
      cancel = () => reject(Error('Cancelled'));
      signal.addEventListener('abort', cancel, { once: true });
      worker.onerror = () => {
        worker.terminate();
        resolve(convert(file, recipe, signal, report));
      };
      worker.onmessage = ({ data }) => {
        if (data.stage) report(data.stage);
        else if (data.error) reject(Error(data.error));
        else resolve(data.file);
      };
      worker.postMessage({ file, recipe });
    });
  } finally {
    signal.removeEventListener('abort', cancel);
    worker.terminate();
  }
}
