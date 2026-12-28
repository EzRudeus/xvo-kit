import type { ReactNode } from 'react';
import {
  Globe,
  Search,
  Clock,
  Star,
  LayoutGrid,
  FolderOpen,
  ClipboardPaste,
  Moon,
  Settings,
  Sun,
} from 'lucide-react';
import type { LocaleCode, ParsedRoute } from '../../types/tool';
import { SUPPORTED_LOCALES, useT } from '../../i18n';
import { toggleLightDarkTheme, usePreferences } from '../../state/preferences';

export interface TopBarProps {
  route: ParsedRoute;
  viewLabel: string;
  toolHeaderSlot?: ReactNode;
  toolActionsSlot?: ReactNode;
  onNavigate: (canonicalPath: string) => void;
  onChangeLocale: (locale: LocaleCode) => void;
  onOpenCommandPalette: () => void;
  onOpenFilePicker: () => void;
  onTriggerPaste: () => void;
}

export function TopBar({
  route,
  toolHeaderSlot,
  toolActionsSlot,
  onNavigate,
  onChangeLocale,
  onOpenCommandPalette,
  onOpenFilePicker,
  onTriggerPaste,
}: TopBarProps) {
  const { t, locale } = useT();
  const { resolvedTheme } = usePreferences();
  const isToolRoute = route.kind === 'tool' && Boolean(toolHeaderSlot);

  return (
    <>
      <header className="xvo-nav">
        <button className="xvo-brand" onClick={() => onNavigate('/')} aria-label={t('nav.home')}>
          <img alt="" src="/xvo.svg" width="32" height="32" />
          XVO Kit
        </button>
        <button onClick={onOpenCommandPalette} aria-label={t('nav.toolsHeading')}>
          <LayoutGrid />
          <span>{t('nav.toolsHeading')}</span>
        </button>
        <button onClick={() => onNavigate('/favorites/')} aria-label={t('nav.favorites')}>
          <Star />
          <span>{t('nav.favorites')}</span>
        </button>
        <button onClick={() => onNavigate('/recent/')} aria-label={t('nav.recent')}>
          <Clock />
          <span>{t('nav.recent')}</span>
        </button>
        <button
          className="xvo-find"
          onClick={onOpenCommandPalette}
          aria-label={t('nav.searchPlaceholder')}
        >
          <Search />
          <span>{t('nav.searchPlaceholder')}</span>
          <kbd>Ctrl K</kbd>
        </button>
        <label className="xvo-language">
          <Globe />
          <span>{locale.toUpperCase()}</span>
          <select
            aria-label={t('topBar.languageLabel')}
            value={locale}
            onChange={(e) => onChangeLocale(e.target.value as LocaleCode)}
          >
            {SUPPORTED_LOCALES.map((loc) => (
              <option key={loc.code} value={loc.code}>
                {loc.nativeName}
              </option>
            ))}
          </select>
        </label>
        <button
          onClick={toggleLightDarkTheme}
          data-testid="theme-toggle"
          aria-label={t('topBar.toggleTheme')}
        >
          {resolvedTheme === 'dark' ? <Sun /> : <Moon />}
        </button>
        <button onClick={() => onNavigate('/settings/')} aria-label={t('nav.settings')}>
          <Settings />
        </button>
      </header>
      {isToolRoute && (
        <div className="jk-topbar">
          <div className="flex-1 min-w-0">{toolHeaderSlot}</div>
          <div className="flex flex-wrap gap-2 items-center">
            {toolActionsSlot}
            <button
              title={t('topBar.openFileHint')}
              aria-label={t('topBar.openFileHint')}
              onClick={onOpenFilePicker}
            >
              <FolderOpen size={17} />
            </button>
            <button
              title={t('topBar.pasteHint')}
              aria-label={t('topBar.pasteHint')}
              onClick={onTriggerPaste}
            >
              <ClipboardPaste size={17} />
            </button>
            {route.kind === 'tool' && route.slug !== 'http-client' && (
              <span className="jk-pill jk-pill-mint">{t('topBar.localPill')}</span>
            )}
          </div>
        </div>
      )}
    </>
  );
}
