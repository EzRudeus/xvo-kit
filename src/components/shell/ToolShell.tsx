import {notify} from '../../state/notify';
import { EditorActions } from './EditorActions';
import './tool-layout.css';
import { cachedTool, loadTool } from '../../tools/tool-loader';
import {ToolStatus} from './ToolStatus'
import {
  Component,
  createContext,
  Suspense,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ErrorInfo,
  type ReactNode
} from 'react';
import { RelatedTools } from './RelatedTools';
import { Star } from 'lucide-react';
import type { ToolDefinition } from '../../types/tool';
import { useT } from '../../i18n';
import { recordRecentTool, toggleFavorite, useFavorites } from '../../state/favorites-recents';
import { getCategoryMeta } from '../../tools/registry';
import { ToolGuide } from './ToolGuide';
import { CategoryIcon } from '../layout/Icons';

export interface ToolShellContextValue {
  setStatusText: (text: string) => void;
  setHeaderActions: (actions: ReactNode) => void;
}

const ToolShellContext = createContext<ToolShellContextValue>({
  setStatusText: () => undefined,
  setHeaderActions: () => undefined
});

export function useToolShell(): ToolShellContextValue {
  return useContext(ToolShellContext);
}

class ToolErrorBoundary extends Component<
  { children: ReactNode; slug: string },
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidUpdate(prevProps: { slug: string }) {
    if (prevProps.slug !== this.props.slug && this.state.error) {
      this.setState({ error: null });
    }
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Error captured locally for clean recovery UI
  }

  render() {
    if (this.state.error) {
      return (
        <div className="p-6 jk-surface space-y-2">
          <h2 className="text-base font-extrabold">Local execution error</h2>
          <p className="text-sm text-[var(--ink-muted)]">{this.state.error.message}</p>
          <button
            type="button"
            onClick={() => this.setState({ error: null })}
            className="px-3 py-1.5 text-xs font-bold bg-[var(--accent-yellow)] text-[#111111] jk-tactile-sm cursor-pointer"
            style={{ borderRadius: 'var(--radius-sm)' }}
          >
            Reset workspace
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export interface ToolHeaderBarProps {
  tool: ToolDefinition;
  onNavigate: (canonicalPath: string) => void;
}

export function ToolTopBarHeader({ tool, onNavigate }: ToolHeaderBarProps) {
  const { t, toolMeta } = useT();
  const favorites = useFavorites();
  const starred = favorites.includes(tool.slug);
  const catMeta = getCategoryMeta(tool.category);
  const meta = toolMeta(tool.slug);

  return (
    <div className="flex items-center gap-2.5 min-w-0">
      <button
        type="button"
        onClick={() => onNavigate(`/${tool.category}/`)}
        title={t(`categories.${tool.category}.name`)}
        className="w-8 h-8 shrink-0 inline-flex items-center justify-center cursor-pointer"
        style={{
          backgroundColor: catMeta.accentVar,
          color: '#111111',
          border: '2px solid #111111',
          borderRadius: 'var(--radius-sm)'
        }}
      >
        <CategoryIcon category={tool.category} className="w-4 h-4" />
      </button>

      <div className="min-w-0">
        <div className="font-mono-jk text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)] leading-none">
          {t(`categories.${tool.category}.name`)}
        </div>
        <h1 className="text-sm sm:text-base font-extrabold uppercase tracking-tight truncate leading-tight">
          {meta.name}
        </h1>
      </div>

      <button
        type="button"
        onClick={() => toggleFavorite(tool.slug)}
        aria-label={starred ? t('toolShell.favoriteRemove') : t('toolShell.favoriteAdd')}
        aria-pressed={starred}
        title={starred ? t('toolShell.favoriteRemove') : t('toolShell.favoriteAdd')}
        className="p-1.5 rounded hover:bg-[var(--bg-subtle)] cursor-pointer shrink-0"
      >
        <Star
          className="w-4 h-4"
          fill={starred ? 'var(--accent-yellow)' : 'none'}
          aria-hidden="true"
        />
      </button>

      <RelatedTools key={tool.slug} tool={tool} onNavigate={onNavigate} />
    </div>
  );
}

export interface ToolShellProps {
  tool: ToolDefinition;
  initialFile?: File | null;
  onOpenResult?: (file: File) => void;
  onClearInitialFile?: () => void;
  onNavigate: (canonicalPath: string) => void;
  onHeaderActionsChange?: (actions: ReactNode) => void;
}

export function ToolShell({
  tool,
  initialFile,
  onOpenResult,
  onClearInitialFile,
  onNavigate,
  onHeaderActionsChange
}: ToolShellProps) {
  const { t, toolMeta } = useT();
  const [statusText, setStatusText] = useState<string>('');
  const [attempt, retry] = useState(0);
  const [ToolComponent, setToolComponent] = useState<React.ComponentType<{
    tool: ToolDefinition;
    initialFile?: File | null;
    onOpenResult?: (file: File) => void;
    onClearInitialFile?: () => void;
  }> | null>(() => cachedTool(tool));
  useEffect(()=>{
    const action=/^(copied|exported|saved|downloaded)\b/i.exec(statusText)?.[1]?.toLowerCase();
    if(action)notify(({copied:'Copied to clipboard.',exported:'Export ready.',saved:'Changes saved.',downloaded:'Download requested.'} as Record<string,string>)[action]);
  },[statusText]);
  const [version, refresh] = useState(0);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    recordRecentTool(tool.slug);
    setStatusText('');
    onHeaderActionsChange?.(null);
  }, [tool.slug, onHeaderActionsChange]);

  useEffect(() => {
    let mounted = true;
    if (ToolComponent) return;
    setLoadError(null);
    loadTool(tool)
      .then((mod) => {
        if (mounted) {
          setToolComponent(() => mod.default);
        }
      })
      .catch((err: unknown) => {
        if (mounted) {
          setLoadError(err instanceof Error ? err.message : 'Failed to load tool');
        }
      });
    return () => {
      mounted = false;
    };
  }, [tool, ToolComponent, attempt]);

  const contextValue = useMemo<ToolShellContextValue>(
    () => ({
      setStatusText,
      setHeaderActions: (actions) => onHeaderActionsChange?.(actions)
    }),
    [onHeaderActionsChange]
  );


  const meta = toolMeta(tool.slug);

  return (
    <ToolShellContext.Provider value={contextValue}>
      <div className="flex flex-col min-h-[calc(100dvh-116px)]">
        {/* Interactive Workspace */}
        <section data-slug={tool.slug} aria-label={meta.name} className="tool-workspace flex-1 p-3 sm:p-5">
          <EditorActions key={'actions'+version} reset={()=>{onClearInitialFile?.(); refresh(v=>v+1);}}/>
          <ToolErrorBoundary key={version} slug={tool.slug}>
            {loadError ? (
              <div className="p-6 jk-surface space-y-2">
                <h2 className="text-base font-extrabold">{t('toolShell.toolUnavailableTitle')}</h2>
                <p className="text-sm text-[var(--ink-muted)]" role="alert">{loadError}</p>
                <button className="jk-tactile-sm px-4 py-2" onClick={() => retry(n => n + 1)}>Retry loading</button>
              </div>
            ) : ToolComponent ? (
              <Suspense
                fallback={
                  <div role="status" className="tool-loading p-8 jk-surface font-mono-jk text-xs">
                    {t('toolShell.loadingTool')}
                  </div>
                }
              >
                <ToolComponent
                  tool={tool}
                  onOpenResult={onOpenResult}
                  initialFile={initialFile}
                  onClearInitialFile={onClearInitialFile}
                />
              </Suspense>
            ) : (
              <div role="status" className="tool-loading p-8 jk-surface font-mono-jk text-xs">
                {t('toolShell.loadingTool')}
              </div>
            )}
          </ToolErrorBoundary>
        </section>

        <ToolGuide tool={tool} onNavigate={onNavigate} />
        <ToolStatus slug={tool.slug} status={statusText}/>
      </div>
    </ToolShellContext.Provider>
  );
}
