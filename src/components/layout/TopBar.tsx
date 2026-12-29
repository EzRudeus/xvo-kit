import '../../styles/navigation.css';
import { useRef, useEffect, useState, type ReactNode } from 'react';
import {
  House, Globe,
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
import { CategoryPicker } from './NavigationPanel';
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
      <CategoryPicker picker={picker} route={route} onNavigate={onNavigate} />
      {!(isToolRoute && focus) && route.kind!=='space' && <nav className="mobile-dock" aria-label="Quick navigation">
        <button aria-current={route.kind==='home'?'page':undefined} onClick={()=>onNavigate('/')}><House/>Dashboard</button>
        <button aria-haspopup="dialog" aria-current={['category','tool','directory'].includes(route.kind)?'page':undefined} onClick={()=>picker.current?.showModal()}><LayoutGrid/>Tools</button>
        <button aria-current={route.kind==='recent'?'page':undefined} onClick={()=>onNavigate('/recent/')}><Clock/>{t('nav.recent')}</button>
        <button aria-current={route.kind==='favorites'?'page':undefined} onClick={()=>onNavigate('/favorites/')}><Star/>{t('nav.favorites')}</button>
      </nav>}
      <header className="xvo-nav" style={focus && isToolRoute ? { display: 'none' } : undefined}>
        <button className="xvo-brand" onClick={() => onNavigate('/')} aria-current={route.kind === 'home' ? 'page' : undefined}>
          <img alt="" src="/xvo.svg" width="28" height="28" />
          Dashboard
        </button>
        <button
          onClick={() => picker.current?.showModal()}
          aria-haspopup="dialog"
          aria-label={t('nav.toolsHeading')} title={t('nav.toolsHeading')}
        >
          <LayoutGrid />
          <span>{locale === 'en' ? 'Tools' : t('nav.toolsHeading')}</span>
        </button>
        <button data-shortcut="favorites" aria-current={route.kind==='favorites'?'page':undefined} onClick={()=>onNavigate('/favorites/')} aria-label={t('nav.favorites')} title={t('nav.favorites')}>
          <Star />
          <span>{t('nav.favorites')}</span>
        </button>
        <button data-shortcut="recent" aria-current={route.kind==='recent'?'page':undefined} onClick={()=>onNavigate('/recent/')} aria-label={t('nav.recent')} title={t('nav.recent')}>
          <Clock />
          <span>{t('nav.recent')}</span>
        </button>
        <button
          className="xvo-find"
          onClick={onOpenCommandPalette}
          aria-label={t('nav.searchPlaceholder')} title={t('nav.searchPlaceholder')}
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
          aria-label={t('topBar.toggleTheme')} title={t('topBar.toggleTheme')}
        >
          {resolvedTheme === 'dark' ? <Sun /> : <Moon />}
        </button>
        <button aria-current={route.kind === 'settings' ? 'page' : undefined} onClick={() => onNavigate('/settings/')} aria-label={t('nav.settings')} title={t('nav.settings')}>
          <Settings />
        </button>
      </header>
      {isToolRoute && (
        <div className="jk-topbar">
          <div className="flex-1 min-w-0">{toolHeaderSlot}</div>
          <div className="tool-actions flex flex-wrap gap-2 items-center">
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
          </div>
          {route.kind === 'tool' && route.slug !== 'http-client' && (
            <span className="jk-pill jk-pill-mint">{t('topBar.localPill')}</span>
          )}
        </div>
      )}
    </>
  );
}
