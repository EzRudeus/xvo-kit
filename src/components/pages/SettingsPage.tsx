import {DeviceTools} from './DeviceTools';
import {notify} from '../../state/notify';
import { HistorySettings } from '../../flow/RecentFiles';
import { useState } from 'react';
import { Monitor, Moon, Sun, Trash2 } from 'lucide-react';
import type { LocaleCode, ThemeMode } from '../../types/tool';
import { SUPPORTED_LOCALES, useT } from '../../i18n';
import { clearAllLocalData, setTheme, usePreferences } from '../../state/preferences';

export interface SettingsPageProps {
  onChangeLocale: (locale: LocaleCode) => void;
}

export function SettingsPage({ onChangeLocale }: SettingsPageProps) {
  const { t } = useT();
  const { theme, locale } = usePreferences();
  const [usage, setUsage] = useState('');
  async function checkStorage() {
    try {
      const { usage, quota } = await navigator.storage.estimate();
      if (usage === undefined || !quota) throw Error();
      setUsage(`Approximately ${(usage / 1048576).toFixed(1)} MiB used of ${Math.round(quota / 1048576)} MiB available to this site.`);
    } catch { setUsage('Storage estimates are unavailable in this browser.'); }
  }
  const [cleared, setCleared] = useState(false);

  const themes: Array<{ mode: ThemeMode; label: string; icon: typeof Sun }> = [
    { mode: 'light', label: t('pages.settings.themeLight'), icon: Sun },
    { mode: 'dark', label: t('pages.settings.themeDark'), icon: Moon },
    { mode: 'system', label: t('pages.settings.themeSystem'), icon: Monitor },
  ];

  const [revision, reset] = useState(0);
  const handleClear = async () => {
    await clearAllLocalData();
    reset((x) => x + 1);
    setCleared(true);notify(t('pages.settings.clearedNotice'));
  };

  return (
    <div className="kit-settings px-4 sm:px-8 py-6 sm:py-8 max-w-4xl mx-auto space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl sm:text-4xl font-black uppercase tracking-tight">
          {t('pages.settings.title')}
        </h1>
        <p className="text-sm sm:text-base text-[var(--ink-muted)]">{t('pages.settings.subtitle')}</p>
      </header>
      <label className="density-control">
        <input
          type="checkbox" role="switch"
          key={revision}
          defaultChecked={
            typeof document !== 'undefined' && document.documentElement.dataset.density === 'compact'
          }
          onChange={(e) => {
            const value = e.target.checked ? 'compact' : 'normal';
            document.documentElement.dataset.density = value;
            try {
              localStorage.setItem('jk_density', value);notify('Compact cards '+(value==='compact'?'enabled.':'disabled.'));
            } catch {
              notify('Card size changed for this session only.',true);
            }
          }}
        />{' '}
        Compact tool cards
      </label>

      {/* Theme */}
      <section className="p-5 sm:p-6 bg-[var(--surface)] jk-surface space-y-3">
        <h2 className="text-base font-extrabold uppercase tracking-tight">
          {t('pages.settings.appearanceTitle')}
        </h2>
        <div className="theme-options grid grid-cols-3 gap-3 max-w-md">
          {themes.map(({ mode, label, icon: Icon }) => {
            const active = theme === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => setTheme(mode)}
                aria-pressed={active}
                className="flex items-center justify-center gap-2 px-3 py-2.5 text-sm font-extrabold jk-tactile-sm cursor-pointer"
                style={{
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: active ? 'var(--accent-yellow)' : 'var(--bg-subtle)',
                  color: active ? '#111111' : 'var(--ink)',
                  border: active ? '2px solid #111111' : 'var(--border)',
                }}
              >
                <span className={'kit-swatch ' + mode} aria-hidden="true" />
                <Icon className="w-4 h-4" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Language */}
      <section className="p-5 sm:p-6 bg-[var(--surface)] jk-surface space-y-3">
        <h2 className="text-base font-extrabold uppercase tracking-tight">
          {t('pages.settings.languageTitle')}
        </h2>
        <p className="text-xs text-[var(--ink-muted)]">{t('pages.settings.languageHint')}</p>
        <select
          aria-label={t('pages.settings.languageTitle')}
          value={locale}
          onChange={(e) => onChangeLocale(e.target.value as LocaleCode)}
          className="jk-select max-w-sm w-full"
        >
          {SUPPORTED_LOCALES.map((loc) => (
            <option key={loc.code} value={loc.code}>
              {loc.code.toUpperCase()} — {loc.nativeName} ({loc.englishName}) [{loc.dir.toUpperCase()}]
            </option>
          ))}
        </select>
      </section>

      <section className="p-5 sm:p-6 jk-surface space-y-3">
        <h2>Device storage</h2>
        <p>Includes offline tools and local project data.</p>
        <button className="jk-button" onClick={checkStorage}>Check storage</button>
        <p role="status">{usage}</p>
        <DeviceTools refresh={()=>reset(x=>x+1)} />
      </section>
      <HistorySettings key={revision} />
      {/* Data Wipe */}
      <section className="p-5 sm:p-6 bg-[var(--surface)] jk-surface space-y-3">
        <h2 className="text-base font-extrabold uppercase tracking-tight">
          {t('pages.settings.dataTitle')}
        </h2>
        <p className="text-xs text-[var(--ink-muted)]">{t('pages.settings.dataDesc')}</p>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-extrabold jk-tactile-sm cursor-pointer"
            style={{
              backgroundColor: 'var(--accent-coral)',
              color: '#111111',
              border: '2px solid #111111',
              borderRadius: 'var(--radius-sm)',
            }}
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
            <span>{t('pages.settings.clearDataBtn')}</span>
          </button>

          {cleared && <span className="jk-pill jk-pill-mint">{t('pages.settings.clearedNotice')}</span>}
        </div>
      </section>
    </div>
  );
}
