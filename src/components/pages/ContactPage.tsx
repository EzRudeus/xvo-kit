import { Mail } from 'lucide-react';
import { useT } from '../../i18n';


export function ContactPage() {
  const { t } = useT();

  return (
    <div className="px-4 sm:px-8 py-6 sm:py-8 max-w-4xl mx-auto space-y-6">
      <header className="space-y-2">
        <h1 className="text-2xl sm:text-4xl font-black uppercase tracking-tight">
          {t('pages.contact.title')}
        </h1>
        <p className="text-sm sm:text-base text-[var(--ink-muted)]">
          {t('pages.contact.subtitle')}
        </p>
      </header>

      <div className="grid max-w-lg">
        <a
          href="mailto:avixwz@gmail.com"
          className="p-5 bg-[var(--surface)] jk-tactile space-y-3"
          style={{ borderRadius: 'var(--radius-md)' }}
        >
          <span
            className="w-10 h-10 inline-flex items-center justify-center"
            style={{
              backgroundColor: 'var(--accent-yellow)',
              color: '#111111',
              border: '2px solid #111111',
              borderRadius: 'var(--radius-sm)'
            }}
          >
            <Mail className="w-5 h-5" aria-hidden="true" />
          </span>
          <h2 className="text-base font-extrabold">{t('pages.contact.emailTitle')}</h2>
          <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
            {t('pages.contact.emailDesc')}
          </p>
          <div className="font-mono-jk text-xs font-bold underline">avixwz@gmail.com</div>
        </a>
      </div>
    </div>
  );
}
