import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, FileUp, Sparkles, X, Scissors, FileAudio, AudioLines, RefreshCw } from 'lucide-react';
import type { FileDetectionResult } from '../../types/tool';
import { useT } from '../../i18n';
import {
  detectFileType,
  matchToolsForFile,
  setPendingHandoff
} from '../../state/file-handoff';
import { CategoryIcon } from '../layout/Icons';
import { prepareTool } from '../../tools/tool-loader';
import './file-router.css';
import { getAllTools, getCategoryMeta, getToolBySlug } from '../../tools/registry';

export interface UniversalFileDialogProps {
  open: boolean;
  file: File | null;
  source: 'drop' | 'pick' | 'paste';
  notice?: string | null;
  onClose: () => void;
  onSelectFile: (file: File, source: 'drop' | 'pick' | 'paste') => void;
  onNavigate: (canonicalPath: string) => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function UniversalFileDialog({
  open,
  file,
  source,
  notice,
  onClose,
  onSelectFile,
  onNavigate
}: UniversalFileDialogProps) {
  const { t, toolMeta } = useT();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [result, setResult] = useState<{file: File; detected: FileDetectionResult | null} | null>(null);
  const detected = result?.file === file ? result?.detected : null;
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    let active = true;
    setIndex(0);
    if (!open || !file) {
      setResult(null);
      return;
    }
    detectFileType(file).then((detected) => {
      if (active) setResult({file, detected});
    }).catch(() => {
      if (active) setResult({file, detected: null});
    });
    return () => {
      active = false;
    };
  }, [open, file]);

  const suggestions = useMemo(() => {
    if (!detected) return [];
    return matchToolsForFile(detected, getAllTools()).filter(item => getToolBySlug(item.slug));
  }, [detected]);

  useEffect(() => {
    if (open && suggestions.length) {
      prepareTool(getToolBySlug(suggestions[0].slug));
      dialogRef.current?.querySelector<HTMLButtonElement>('[data-tool]')?.focus();
    }
  }, [open, suggestions]);

  const handleOpenInTool = (slug: string) => {
    if (file && detected) {
      setPendingHandoff({
        file,
        source,
        detected,
        targetSlug: slug
      });
    }
    onClose();
    onNavigate(`/tools/${slug}/`);
  };

  return (
    <dialog
      ref={dialogRef}
      aria-label={t('dialogs.universalFile.title')}
      className="jk-dialog file-router"
      {...({ closedby: 'any' } as Record<string, string>)}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
    >
      <div className="router-body">
          <button className="router-close" type="button" onClick={onClose} aria-label="Close file router"><X size={16}/></button>
          {notice && (
            <div
              className="px-3 py-2 text-xs font-semibold bg-[var(--bg-subtle)]"
              style={{ border: 'var(--border)', borderRadius: 'var(--radius-sm)' }}
            >
              {notice}
            </div>
          )}

          <input
            ref={inputRef}
            type="file"
            hidden
            onChange={(e) => {
              const picked = e.target.files?.[0];
              if (picked) onSelectFile(picked, 'pick');
              e.target.value = '';
            }}
          />

          {!file || !detected ? (
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const dropped = e.dataTransfer.files?.[0];
                if (dropped) onSelectFile(dropped, 'drop');
              }}
              className="p-6 text-center space-y-3 jk-dropzone-striped"
            >
              <h2><Sparkles size={18} /> {t('dialogs.universalFile.title')}</h2>
              <p role="status">{file && result?.file === file ? 'Could not read this file. Choose another file.' : t('dialogs.universalFile.subtitle')}</p>
              <FileUp className="w-8 h-8 mx-auto" aria-hidden="true" />
              <p className="text-sm font-bold">{t('dialogs.universalFile.dropPrompt')}</p>
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="px-4 py-2 text-xs font-extrabold bg-[#111111] text-white rounded cursor-pointer jk-tactile-sm"
              >
                {t('home.chooseFile')}
              </button>
            </div>
          ) : (
            <div className="router-split">
              <aside>
                <strong>{detected.label}</strong>
                <h2 dir="auto">{file.name}</h2>
                <small>{detected.kind.toUpperCase()} · {formatBytes(file.size)}</small>
                <small>{detected.mime} · {detected.confidence}</small>
                <button type="button" onClick={() => inputRef.current?.click()}>{t('dialogs.universalFile.chooseAnother')}</button>
                <footer>● Processed in this tab</footer>
              </aside>
              <section onKeyDown={e => {
                if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
                e.preventDefault();
                const next = (index + (e.key === 'ArrowDown' ? 1 : -1) + suggestions.length) % suggestions.length;
                e.currentTarget.querySelectorAll('button')[next]?.focus();
              }}>
                <h3>{t('dialogs.universalFile.suggestedTools')}</h3>
                {suggestions.map((item, i) => {
                  const category = getCategoryMeta(item.category as Parameters<typeof getCategoryMeta>[0]);
                  const meta = toolMeta(item.slug);
                  const generic = item.reason.startsWith('Supports ');
                  const Icon = item.slug.includes('trim') ? Scissors : item.slug === 'audio-inspector' ? FileAudio :
                    item.slug === 'audio-converter' ? RefreshCw : item.slug.startsWith('audio-') ? AudioLines : null;
                  return <button key={item.slug} type="button" data-tool={item.slug}
                    onFocus={() => setIndex(i)} onClick={() => handleOpenInTool(item.slug)}>
                    <span style={{background:category.id === 'media' ? '#cb9dd5' : category.accent}}>
                      {Icon ? <Icon size={17}/> : <CategoryIcon category={category.id}/>}
                    </span>
                    <div><b>{generic ? meta.name : item.reason}</b><small>{generic ? meta.shortDesc : meta.name}</small></div>
                    {index === i ? <kbd>Enter</kbd> : <ArrowRight size={16}/>}
                  </button>
                })}
              </section>
            </div>
          )}
      </div>
    </dialog>
  );
}
