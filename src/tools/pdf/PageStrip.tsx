import { useEffect, useRef, useState } from 'react';
import { loadPdfJsDocument, type PdfStudioPageState } from '../../engines/pdf-editor-studio';

export function PageStrip({
  bytes,
  plan,
  current,
  select,
  move,
}: {
  bytes: Uint8Array;
  plan: PdfStudioPageState[];
  current: number;
  select: (page: number) => void;
  move: (from: number, to: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const strip = useRef<HTMLDivElement>(null);
  const dragging = useRef<number | null>(null);
  const start = Math.floor(current / 8) * 8;
  const end = Math.min(start + 8, plan.length);

  useEffect(() => {
    if (!open || !strip.current) return;
    const canvases = strip.current.querySelectorAll('canvas');
    let cancelled = false;
    setFailed(false);
    // A bounded batch uses one PDF worker, even on a large document.
    async function render() {
      const doc = await loadPdfJsDocument(bytes);
      try {
        for (let i = start; i < end && !cancelled; i++) {
          const entry = plan[i];
          const page = await doc.getPage(entry.sourcePageIndex + 1);
          if (cancelled) return;
          const size = page.getViewport({ scale: 1 });
          const viewport = page.getViewport({
            scale: 140 / Math.max(size.width, size.height),
            rotation: (page.rotate + entry.rotationDelta) % 360,
          });
          const image = document.createElement('canvas');
          image.width = Math.ceil(viewport.width);
          image.height = Math.ceil(viewport.height);
          await page.render({ canvasContext: image.getContext('2d')!, viewport }).promise;
          if (cancelled) return;
          const canvas = canvases[i - start];
          canvas.width = image.width;
          canvas.height = image.height;
          canvas.getContext('2d')?.drawImage(image, 0, 0);
          page.cleanup();
        }
      } finally {
        await doc.destroy();
      }
    }
    void render().catch(() => {
      if (!cancelled) setFailed(true);
    });
    return () => {
      cancelled = true;
    };
  }, [open, bytes, plan, start, end]);

  return (
    <details className="jk-surface p-3 text-xs" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary className="cursor-pointer font-bold">Page thumbnails · {plan.length}</summary>
      {open && (
        <>
          <p className="my-2">
            Drag to reorder or select a page and use the move buttons. Thumbnails show the original
            content.
          </p>
          {failed && <p role="status">Preview unavailable. Select a page by number.</p>}
          <div ref={strip} className="grid grid-cols-3 sm:grid-cols-4 xl:grid-cols-8 gap-2">
            {plan.slice(start, end).map(({ sourcePageIndex, rotationDelta }, i) => {
              const index = start + i;
              return (
                <button
                  key={sourcePageIndex + '-' + rotationDelta}
                  type="button"
                  className="grid justify-items-center gap-1 p-1 rounded border cursor-grab"
                  style={{ borderColor: index === current ? 'var(--ink)' : 'var(--line)' }}
                  aria-current={index === current ? 'page' : undefined}
                  aria-label={'Page ' + (index + 1) + ', original ' + (sourcePageIndex + 1)}
                  onClick={() => select(index)}
                  draggable
                  onDragStart={(e) => {
                    dragging.current = index;
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', String(index + 1));
                  }}
                  onDragEnd={() => {
                    dragging.current = null;
                  }}
                  onDragOver={(e) => {
                    if (dragging.current !== null) e.preventDefault();
                  }}
                  onDrop={(e) => {
                    if (dragging.current === null) return;
                    e.preventDefault();
                    e.stopPropagation();
                    move(dragging.current, index);
                    dragging.current = null;
                  }}
                >
                  <canvas
                    aria-hidden="true"
                    className="object-contain w-full h-16 pointer-events-none"
                  />
                  {index + 1}
                </button>
              );
            })}
          </div>
          {plan.length > 8 && (
            <div className="flex flex-wrap mt-2 gap-2">
              <button
                type="button"
                className="border rounded cursor-pointer disabled:opacity-50 p-2"
                disabled={!start}
                onClick={() => select(start - 1)}
              >
                Previous pages
              </button>
              <button
                type="button"
                className="border rounded cursor-pointer disabled:opacity-50 p-2"
                disabled={end >= plan.length}
                onClick={() => select(end)}
              >
                Next pages
              </button>
            </div>
          )}
        </>
      )}
    </details>
  );
}
