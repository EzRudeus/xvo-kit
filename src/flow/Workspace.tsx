import { lazy, Suspense, useRef, useState } from 'react';
import './space.css';
const Flow = lazy(() => import('./Flow'));
const Pad = lazy(() => import('./Pad'));
const Transfer = lazy(() => import('./Transfer'));
const panels = ['XVO Flow', 'Notes', 'Whiteboard', 'Transfer'];
export default function Workspace({ open }: { open: (file: File) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [panel, set] = useState('');
  return (
    <section className="flow-row space-launch">
      <strong>Workspace</strong>
      {panels.map((name) => (
        <button
          key={name}
          onClick={() => {
            set(name);
            dialog.current?.showModal();
          }}
        >
          {name}
        </button>
      ))}
      <dialog
        ref={dialog}
        aria-labelledby="workspace-title"
        className="xvo-space"
        onClose={() => set('')}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => e.preventDefault()}
      >
        <div className="flow-row">
          <h2 id="workspace-title">{panel}</h2>
          <button onClick={() => dialog.current?.close()}>Close</button>
        </div>
        <Suspense fallback={<p>Opening…</p>}>
          {panel === panels[0] ? (
            <Flow
              open={(f) => {
                dialog.current?.close();
                open(f);
              }}
            />
          ) : panel === panels[3] ? (
            <Transfer />
          ) : panel ? (
            <Pad board={panel === panels[2]} />
          ) : null}
        </Suspense>
      </dialog>
    </section>
  );
}
