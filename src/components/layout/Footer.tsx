import { useT } from '../../i18n';

export interface FooterProps {
  onNavigate: (canonicalPath: string) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  const { t } = useT();

  return (
    <footer
      className="mt-auto px-4 sm:px-6 py-4 bg-[var(--bg-subtle)] text-xs text-[var(--ink-muted)] pb-[max(1rem,env(safe-area-inset-bottom))]"
      style={{ borderBlockStart: 'var(--border)' }}
    >
      <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>XVOKIT · Rudy</span>
          <a className="underline" href="/changelog.html">Changelog</a>
        </div>
        <div className="flex gap-4 flex-wrap">
          <button
            type="button"
            onClick={() => onNavigate('/privacy/')}
            className="hover:underline cursor-pointer"
          >
            {t('nav.privacy')}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/contact/')}
            className="hover:underline cursor-pointer"
          >
            {t('nav.contact')}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/settings/')}
            className="hover:underline cursor-pointer"
          >
            {t('nav.settings')}
          </button>
        </div>
      </div>
    </footer>
  );
}
