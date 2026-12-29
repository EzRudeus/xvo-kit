import { useEffect, useRef, useState } from 'react';
import { Maximize, RotateCcw, Undo2, Redo2 } from 'lucide-react';

export function EditorActions({ reset }: { reset: () => void }) {
  const last = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const [mode, setTyping] = useState(false);
  const [notice, notify] = useState('');
  useEffect(() => {
    function focus(e: FocusEvent) {
      const field = e.target;
      if (!(field instanceof HTMLElement) || !field.closest('.tool-workspace')) return;
      if (
        field instanceof HTMLTextAreaElement ||
        (field instanceof HTMLInputElement && ['text', 'search', 'url'].includes(field.type))
      ) {
        last.current = field;
        setTyping(!field.readOnly && !field.closest('.studio, .monthly-ledger'));
      }
    }
    document.addEventListener('focusin', focus);
    return () => document.removeEventListener('focusin', focus);
  }, []);
  const toggle = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      notify('Fullscreen is unavailable here. Use Focus in the toolbar.');
    }
  };
  const edit = (command: string) => {
    const field = last.current;
    if (!field?.isConnected) return;
    field.focus();
    if (!document.execCommand(command)) notify('No more edits in this field.');
    else notify('');
  };
  return (
    <div className="editor-actions" onFocusCapture={() => notify('')}>
      <button onClick={toggle} title="Fullscreen" aria-label="Fullscreen">
        <Maximize size={16} />
      </button>
      <button
        title="Reset workspace"
        aria-label="Reset workspace"
        onClick={() => {
          if (
            confirm(
              'Reset the current tool? Unsaved inputs will be discarded. Saved records will stay in this browser.',
            )
          )
            reset();
        }}
      >
        <RotateCcw size={16} />
      </button>
      {mode && (
        <>
          <button title="Undo typing" aria-label="Undo typing" onClick={() => edit('undo')}>
            <Undo2 size={16} />
          </button>
          <button title="Redo typing" aria-label="Redo typing" onClick={() => edit('redo')}>
            <Redo2 size={16} />
          </button>
        </>
      )}
      {notice && <span role="status">{notice}</span>}
    </div>
  );
}
