import { useRef, useEffect, useState, type ReactNode } from 'react';
import {
  ArrowRight,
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
import { CATEGORY_METAS, getAllTools, getToolsByCategory } from '../../tools/registry';
import { ControlLabel } from '../../i18n/ControlLabel';
import { CategoryIcon } from './Icons';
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
  const picker = useRef<HTMLDialogElement>(null);
  const { t, locale } = useT();
  const { resolvedTheme } = usePreferences();
  const isToolRoute = route.kind === 'tool' && Boolean(toolHeaderSlot);
  const [focus, setFocus] = useState(false);
  useEffect(() => {
    setFocus(false);
  }, [route.kind]);
  useEffect(() => {
    if (!focus) return;
    const exit = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFocus(false);
    };
    window.addEventListener('keydown', exit);
    return () => window.removeEventListener('keydown', exit);
  }, [focus]);

  return (
    <>
      <dialog
        className="jk-dialog xvo-categories"
        ref={picker}
        aria-labelledby="category-dialog-heading"
        onClick={(e) => {
          if (e.target === picker.current) picker.current.close();
        }}
      >
        <div className="p-4">
          <div className="flex items-center justify-between mb-4">
            <h2 id="category-dialog-heading" className="flex items-center gap-3">
              <img alt="XVO Kit" src="/xvo.svg" width="32" height="32" />
              {t('nav.toolsHeading')}
            </h2>
            <button className="px-3 cursor-pointer" onClick={() => picker.current?.close()}>
              <span className="sr-only">
                <ControlLabel name="Close" />
              </span>
              ×
            </button>
          </div>
          <div className="grid gap-2 grid-cols-1 sm:grid-cols-2">
            <button
              className="xvo-browse-all"
              onClick={() => {
                picker.current?.close();
                onNavigate('/all-tools/');
              }}
            >
              <LayoutGrid size={18} aria-hidden />
              All tools
              <span className="ms-auto">{getAllTools().length}</span>
              <ArrowRight size={17} aria-hidden />
            </button>
            {CATEGORY_METAS.map(({ id, accent }) => (
              <button
                key={id}
                className="xvo-category-row"
                onClick={() => {
                  picker.current?.close();
                  onNavigate('/' + id + '/');
                }}
              >
                <span className="xvo-category-symbol" style={{ backgroundColor: accent }}>
                  <CategoryIcon category={id} className="w-[18px] h-[18px]" />
                </span>
                {t('categories.' + id + '.name')}
                <span className="ms-auto text-xs">{getToolsByCategory(id).length}</span>
              </button>
            ))}
          </div>
        </div>
      </dialog>
      <header className="xvo-nav" style={focus && isToolRoute ? { display: 'none' } : undefined}>
        <button className="xvo-brand" onClick={() => onNavigate('/')} aria-label={t('nav.home')}>
          <img alt="" src="/xvo.svg" width="32" height="32" />
          XVO Kit
        </button>
        <button
          onClick={() => picker.current?.showModal()}
          aria-haspopup="dialog"
          aria-label={t('nav.toolsHeading')}
        >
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
            <button aria-pressed={focus} onClick={() => setFocus(!focus)}>
              {focus ? 'Exit focus' : 'Focus'}
            </button>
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
