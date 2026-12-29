import { useId, useLayoutEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Crop,
  RotateCw,
  Blend,
  PanelsTopLeft,
  Minimize2,
  RefreshCw,
  Share2,
  Scaling,
} from 'lucide-react';
import type { ToolDefinition } from '../../types/tool';
import { useT } from '../../i18n';
import { getCategoryMeta, getRelatedTools } from '../../tools/registry';
import { CategoryIcon } from '../layout/Icons';

const icons: Record<string, typeof Crop> = {
  'image-crop': Crop,
  'image-rotate': RotateCw,
  'image-filters': Blend,
  'screenshot-studio': PanelsTopLeft,
  'image-compress': Minimize2,
  'image-convert': RefreshCw,
  'image-resize': Scaling,
};

export function RelatedTools({
  tool,
  onNavigate,
}: {
  tool: ToolDefinition;
  onNavigate: (path: string) => void;
}) {
  const { t, toolMeta, locale } = useT();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const id = useId();
  useLayoutEffect(() => {
    if (!open) return;
    const button = trigger.current!,
      menu = panel.current!;
    function place() {
      const box = button.getBoundingClientRect();
      const width = document.documentElement.clientWidth;
      const above = innerHeight - box.bottom < 220 && box.top > innerHeight - box.bottom;
      const x = document.dir === 'rtl' ? box.right - menu.offsetWidth : box.left;
      menu.style.left = Math.max(8, Math.min(x, width - menu.offsetWidth - 8)) + 'px';
      menu.style.top = above ? 'auto' : box.bottom + 8 + 'px';
      menu.style.bottom = above ? innerHeight - box.top + 8 + 'px' : 'auto';
      menu.style.maxHeight = Math.max(0, (above ? box.top : innerHeight - box.bottom) - 16) + 'px';
      if (box.bottom < 0 || box.top > innerHeight) setOpen(false);
    }
    function outside(e: Event) {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    }
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpen(false);
        button.focus();
      }
    }
    place();
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', escape);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', escape);
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open]);
  function go(path: string) {
    setOpen(false);
    onNavigate(path);
  }
  const category = t('categories.' + tool.category + '.name');
  return (
    <div ref={root} className="xvo-related">
      <button
        type="button"
        className="xvo-related-toggle"
        ref={trigger}
        onKeyDown={e=>{if(e.key==='ArrowDown'){e.preventDefault();setOpen(true);requestAnimationFrame(()=>panel.current?.querySelector('button')?.focus())}}}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen(!open)}
      >
        <Share2 size={15} aria-hidden />
        {locale === 'en' ? 'Related' : t('toolShell.relatedBtn')}
      </button>
      {open && (
        <div
          id={id}
          ref={panel}
          className="xvo-related-list"
          onKeyDown={(e)=>{
            const items=Array.from(e.currentTarget.querySelectorAll('button'))
            const i=items.indexOf(e.target as HTMLButtonElement)
            if(!['ArrowUp','ArrowDown','Home','End'].includes(e.key)||i<0)return
            e.preventDefault()
            items[e.key==='Home'?0:e.key==='End'?items.length-1:(i+(e.key==='ArrowUp'?-1:1)+items.length)%items.length].focus()
          }}
          role="group"
          aria-label={t('toolShell.relatedHeading')}
        >
          <p>{locale === 'en' ? 'You may also need' : t('toolShell.relatedHeading')}</p>
          {getRelatedTools(tool, 6).map((item) => {
            const meta = toolMeta(item.slug),
              Icon = icons[item.slug];
            return (
              <button type="button" key={item.slug} data-tool={item.slug} onClick={() => go('/tools/' + item.slug + '/')}>
                <i style={{ background: getCategoryMeta(item.category).accentVar }}>
                  {Icon ? <Icon size={17} aria-hidden /> : <CategoryIcon category={item.category} />}
                </i>
                <span>
                  <strong>{meta.name}</strong>
                  <small title={meta.shortDesc}>{meta.shortDesc}</small>
                </span>
              </button>
            );
          })}
          <button
            type="button"
            className="xvo-related-all"
            onClick={() => go('/' + tool.category + '/')}
          >
            {locale === 'en' ? 'All ' + category + ' tools' : category}
            <ArrowRight size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
