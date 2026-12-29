import { useEffect, useRef, useState } from 'react';
import { Check, Languages, ChevronDown } from 'lucide-react';
import { SUPPORTED_LOCALES, useT } from '../../i18n';
import type { LocaleCode } from '../../types/tool';

export function LanguagePicker({ change }: { change: (code: LocaleCode) => void }) {
  const { locale, t } = useT();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  function close() {
    setOpen(false);
    trigger.current?.focus();
  }
  useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    root.current?.querySelector<HTMLButtonElement>('[aria-checked=true]')?.focus();
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
    };
  }, [open]);
  const label = t('topBar.languageLabel');
  return (
    <div
      className="xvo-language"
      ref={root}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) {
          e.stopPropagation();
          close();
        }
        if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
        e.preventDefault();
        if (!open) {
          setOpen(true);
          return;
        }
        const items = Array.from(root.current!.querySelectorAll<HTMLButtonElement>('[role=menuitemradio]'));
        const i = items.indexOf(document.activeElement as HTMLButtonElement);
        items[
          e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? items.length - 1
              : (i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length
        ]?.focus();
      }}
    >
      <button
        ref={trigger}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <Languages size={16} />
        {locale.toUpperCase()}
        <ChevronDown size={14} />
      </button>
      {open && (
        <div role="menu" aria-label={label} className="language-options">
          <strong>{label}</strong>
          {SUPPORTED_LOCALES.map((l) => (
            <button
              key={l.code}
              data-lang={l.code}
              role="menuitemradio"
              aria-checked={locale === l.code}
              tabIndex={-1}
              onClick={() => {
                close();
                change(l.code);
              }}
            >
              <b lang={l.code} dir={l.dir}>
                {l.nativeName}
              </b>
              {locale === l.code ? <Check size={16} /> : <small>{l.code.toUpperCase()}</small>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
