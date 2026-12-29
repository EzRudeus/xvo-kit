import { useState, type CSSProperties } from 'react';
import { PrivacyFeature } from './PrivacyFeature';
import { ArrowRight, Star, Clock } from 'lucide-react';
import {
  CATEGORY_METAS,
  getToolsByCategory,
  getToolBySlug,
  getAllTools,
  getCategoryMeta,
} from '../tools/registry';
import { useT } from '../i18n';
import { CategoryIcon } from '../components/layout/Icons';
import { useFavorites, useRecents } from '../state/favorites-recents';
import type { ToolDefinition } from '../types/tool';
import { Art } from './Workspace';
const picks =
  'photo-editor pdf-editor screenshot-studio image-compress pdf-studio pdf-merge pdf-compress password-generator invoice-generator image-converter social-image-maker csv-studio color-picker pdf-unlock qr-generator receipt-generator file-inspector markdown-editor gradient-generator regex-tester word-counter json-formatter video-trim audio-trimmer'.split(
    ' ',
  );
const tone = (color: string) => ({ '--tone': color }) as CSSProperties;
const resolve = (slugs: string[]) => slugs.map(getToolBySlug).filter((x) => x !== undefined);
const sections = CATEGORY_METAS.map((cat) => {
  const tools = getToolsByCategory(cat.id);
  const priority = resolve([
    ...(cat.id === 'utilities' ? ['monthly-expenses','bmi-calculator','age-calculator'] : []),
    ...(cat.id === 'business' ? ['subscription-manager','sip-tracker','resume-builder'] : []),
    ...(cat.id === 'developer' ? ['sql-sandbox','schema-designer','http-client'] : []),
    ...(cat.id === 'design' ? ['brand-kit','certificate-maker'] : []),
    ...picks,
    'unit-converter',
    'zip-extractor',
    'json-studio',
    'video-frames',
    'audio-inspector',
  ]).filter((x) => tools.includes(x) && x.category === cat.id);
  return { ...cat, tools: [...new Set([...priority, ...tools.filter((x) => x.featured), ...tools])] };
});
type Props = { navigate: (path: string) => void; full?: boolean };
export function Directory({ navigate, full = false }: Props) {
  const { t, toolMeta } = useT();
  const favorites = useFavorites(),
    recent = useRecents();
  const [query, search] = useState('');
  const count = getAllTools().length;
  const privacy = sections.find(cat => cat.id === 'security')!;
  const name = (id: string) => t('categories.' + id + '.name');
  const open = (tool: ToolDefinition) => navigate('/tools/' + tool.slug + '/');
  function tile(tool: ToolDefinition, style = 'mini', index = 0) {
    const meta = toolMeta(tool.slug),
      cat = getCategoryMeta(tool.category);
    return (
      <button
        key={tool.slug}
        className={'kit-' + style}
        style={tone(cat.accentVar)}
        data-tool={tool.slug} onClick={() => open(tool)}
      >
        {style === 'rank' && <b>{String(index + 1).padStart(2, '0')}</b>}
        {style === 'card' && (
          <>
            <small>
              {name(cat.id)}
              <span>Featured</span>
            </small>
            <Art id={cat.id} variant={index} slug={tool.slug} />
          </>
        )}
        <span className="kit-info">
          <strong>
            <i>
              <CategoryIcon category={cat.id} />
            </i>
            {meta.name}
          </strong>
          <span>{style === 'rank' ? name(cat.id) : meta.shortDesc}</span>
          {style === 'card' && (
            <b>
              Open <ArrowRight size={15} />
            </b>
          )}
        </span>
      </button>
    );
  }
  const chips = (
    <div className="kit-chips">
      {sections.map((cat) => (
        <button
          key={cat.id}
          style={tone(cat.accentVar)}
          onClick={() =>
            full
              ? document.getElementById('group-' + cat.id)?.scrollIntoView()
              : navigate('/' + cat.id + '/')
          }
        >
          <i>
            <CategoryIcon category={cat.id} />
          </i>
          {name(cat.id)} <b>{cat.tools.length}</b>
        </button>
      ))}
    </div>
  );
  return (
    <div className={'kit-directory ' + (full ? 'kit-page' : '')}>
      {full ? (
        <>
          <header>
            <h1>All {count} tools</h1>
            <p>
              Browse by category or search the directory. Some tools appear in more than one category.
            </p>
            <input
              type="search"
              aria-label="Filter all tools"
              placeholder="Find a tool…"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            {chips}
          </header>
          {!query && (
            <section>
              <h2>Categories at a glance</h2>
              <div className="kit-table">
                {sections.map((cat) => (
                  <div key={cat.id}>
                    <button onClick={() => navigate('/' + cat.id + '/')}>
                      {name(cat.id)} · {cat.tools.length}
                    </button>
                    <p>{t('categories.' + cat.id + '.description')}</p>
                    <div>
                      {cat.tools.slice(0, 3).map((tool) => (
                        <button key={tool.slug} data-tool={tool.slug} onClick={() => open(tool)}>
                          {toolMeta(tool.slug).name}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      ) : (
        <>
          <section className="kit-history">
            {[recent.map((x) => x.slug), favorites].map((ids, i) => (
              <div key={i}>
                <div className="kit-head">
                  <h3>
                    {i ? <Star /> : <Clock />}
                    {i ? t('nav.favorites') : t('nav.recent')}
                  </h3>
                  <button onClick={() => navigate(i ? '/favorites/' : '/recent/')}>
                    All <ArrowRight size={15} />
                  </button>
                </div>
                {ids.length ? (
                  <div className="kit-pair">
                    {resolve(ids)
                      .slice(0, 4)
                      .map((x) => tile(x))}
                  </div>
                ) : (
                  <p className="kit-empty">
                    {i
                      ? 'Star a tool to pin it here.'
                      : 'Tools you open will appear here on this device.'}
                  </p>
                )}
              </div>
            ))}
          </section>
          <section className="kit-split">
            <div>
              <small>Top 20</small>
              <h2>Daily picks</h2>
              <p>Our shortlist for everyday work.</p>
            </div>
            <div className="kit-ranks">
              {resolve(picks)
                .slice(0, 20)
                .map((x, i) => tile(x, 'rank', i))}
            </div>
          </section>
          <section>
            <div className="kit-head">
              <h2>Browse {count} tools</h2>
              <button onClick={() => navigate('/all-tools/')}>
                All tools <ArrowRight size={16} />
              </button>
            </div>
            {chips}
          </section>
        </>
      )}
      {sections.map((cat) => {
        const { id, tools } = cat;
        const list = full
          ? tools.filter((tool) => {
              const m = toolMeta(tool.slug);
              return [tool.slug, m.name, m.shortDesc, ...tool.keywords]
                .join(' ')
                .toLowerCase()
                .includes(query.toLowerCase().trim());
            })
          : tools.slice(0, id === 'developer' ? 13 : 9);
        const lead = ['files', 'utilities'].includes(id)
          ? 0
          : ['data', 'business', 'design'].includes(id)
            ? 2
            : id === 'developer'
              ? 1
              : 3;
        const head = (
          <div className="kit-head">
            <div>
              <small>
                <em>{String(cat.order).padStart(2, '0')}</em> {name(id)}
              </small>
              <h2>{name(id)}</h2>
              <p>{t('categories.' + id + '.description')}</p>
            </div>
            <button onClick={() => navigate('/' + id + '/')}>
              {tools.length} tools <ArrowRight size={19} />
            </button>
          </div>
        );
        if (!list.length) return null;
        if (!full && id === 'security') return null;
        return (
          <section
            key={id}
            id={'group-' + id}
            style={tone(cat.accentVar)}
            className={'kit-group ' + (full ? 'kit-full' : 'kit-' + id)}
          >
            {full ? (
              <>
                {head}
                <div className="kit-grid">
                  {list.map((x) => (
                    <article key={x.slug}>
                      {tile(x)}
                      <details>
                        <summary>Tool details</summary>
                        <p>
                          {x.accepts?.extensions?.length
                            ? 'File types: ' + x.accepts.extensions.join(', ')
                            : x.keywords.join(' · ')}
                        </p>
                        <button data-tool={x.slug} onClick={() => open(x)}>Open {toolMeta(x.slug).name} →</button>
                      </details>
                    </article>
                  ))}
                </div>
              </>
            ) : (
              <>
                {head}
                <div className={'kit-grid kit-lead-' + lead}>
                  {list.slice(0, lead).map((x, i) => tile(x, 'card', i))}
                  <div className="kit-more">
                    {list.slice(lead).map((x) => tile(x))}
                    <button className="kit-all" onClick={() => navigate('/' + id + '/')}>
                      All {tools.length} · {name(id)} <ArrowRight size={16} />
                    </button>
                  </div>
                </div>
              </>
            )}
          </section>
        );
      })}
      {query &&
        !getAllTools().some((x) =>
          [x.slug, toolMeta(x.slug).name, toolMeta(x.slug).shortDesc, ...x.keywords]
            .join(' ')
            .toLowerCase()
            .includes(query.trim().toLowerCase()),
        ) && <p>No tools match that search.</p>}
      {!full && <PrivacyFeature order={privacy.order} tools={privacy.tools} navigate={navigate} />}
      <section className="kit-faq">
        <h2>About XVOKIT</h2>
        <details>
          <summary>Where do my files go?</summary>
          <p>
            Image editing and conversion run in this browser. Transfer sends a file to a paired device.
            Network tools can contact the address you enter.
          </p>
        </details>
        <details>
          <summary>How does local processing compare with an upload?</summary>
          <p>
            Local tools start without waiting for a file upload. Speed and file size limits depend on
            your device. An upload service sends the file to a remote computer for processing.
          </p>
        </details>
        <details>
          <summary>Can I work offline?</summary>
          <p>
            Open a tool online first, or cache the library in Settings. Features that need a connection
            still require internet access.
          </p>
        </details>
      </section>
    </div>
  );
}
