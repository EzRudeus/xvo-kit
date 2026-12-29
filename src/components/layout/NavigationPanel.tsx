import type { RefObject } from 'react';
import { ArrowRight, LayoutGrid } from 'lucide-react';
import { useT } from '../../i18n';
import type { ParsedRoute } from '../../types/tool';
import { CATEGORY_METAS, getAllTools, getToolsByCategory, getToolBySlug } from '../../tools/registry';
import { ControlLabel } from '../../i18n/ControlLabel';
import { CategoryIcon } from './Icons';

function currentCategory(route: ParsedRoute) {
  if (route.kind === 'tool') return getToolBySlug(route.slug)?.category;
  return route.kind === 'category' ? route.category : undefined;
}

interface PickerProps {
  picker: RefObject<HTMLDialogElement | null>;
  route: ParsedRoute;
  onNavigate: (path: string) => void;
}

export function CategoryPicker({ picker, route, onNavigate }: PickerProps) {
  const { t } = useT();
  return (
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
            <img alt="XVOKIT" src="/xvo.svg" width="32" height="32" />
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
            className="xvo-browse-all" aria-current={route.kind==='directory'?'page':undefined}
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
              className="xvo-category-row" aria-current={currentCategory(route)===id?'true':undefined}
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
  );
}
