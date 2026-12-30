import { useState } from 'react';
import { useT } from '../i18n';
import { getToolBySlug, searchTools } from '../tools/registry';
import { buildRoutePath } from '../utils/router';
import { isExtensionRuntime } from '../utils/assets';
import { useFavorites } from '../state/favorites-recents';
import { notify } from '../state/notify';
import './desk.css';

function layout(value: string) {
  return [...new Set(value.split(',').filter((slug) => getToolBySlug(slug)))].slice(0, 4);
}
export default function Desk() {
  const { toolMeta, locale } = useT();
  const favorites = useFavorites();
  const [tabs, setTabs] = useState(() => {
    const shared = layout(location.hash.replace(/^#tabs=/, ''));
    return shared.length
      ? shared
      : layout([...favorites, 'word-counter', 'json-formatter'].join(',')).slice(0, 2);
  });
  const [active, activate] = useState(tabs[0]);
  const [previous, remember] = useState(tabs[1]);
  function select(slug: string) {
    if (slug !== active) remember(active);
    activate(slug);
  }
  const [split, divide] = useState(true);
  const [query, search] = useState('');
  if (window.self !== window.top || isExtensionRuntime())
    return <p>Open Tool desk in a top-level browser tab on the website.</p>;
  function open(slug: string) {
    if (!tabs.includes(slug)) {
      if (tabs.length >= 4) return notify('Close a tool before opening another.', true);
      setTabs([...tabs, slug]);
    }
    select(slug);
    search('');
  }
  function close(slug: string) {
    if (!confirm('Close this tool? Unsaved work in it will be lost.')) return;
    const next = tabs.filter((id) => id !== slug);
    if (active === slug) select(next[0]);
    setTabs(next);
  }
  async function share() {
    const url = new URL(location.href);
    url.search = '';
    url.hash = 'tabs=' + tabs.join(',');
    try {
      await navigator.clipboard.writeText(url.href);
      notify('Tool list copied. No inputs or files included.');
    } catch {
      window.prompt('Copy the tool list link', url.href);
    }
  }
  const other =
    tabs.includes(previous) && previous !== active ? previous : tabs.find((id) => id !== active);
  const matches = query.trim() ? searchTools(query, 6) : [];
  return (
    <section className="desk">
      <div className="flow-row">
        <input
          type="search"
          aria-label="Find a tool"
          placeholder="Find a tool to open…"
          value={query}
          onChange={(e) => search(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing && matches.length) open(matches[0].slug);
            if (e.key === 'Escape') search('');
          }}
        />
        <button disabled={tabs.length < 2} aria-pressed={split} onClick={() => divide(!split)}>
          Split view
        </button>
        <button disabled={!tabs.length} onClick={share}>
          Copy tool list link
        </button>
      </div>
      {query.trim() && (
        <div className="flow-row">
          {matches.length ? (
            matches.map(({ slug }) => (
              <button key={slug} onClick={() => open(slug)}>
                {toolMeta(slug).name}
              </button>
            ))
          ) : (
            <span role="status">No matching tools</span>
          )}
        </div>
      )}
      <div className="flow-row">
        {tabs.map((slug) => (
          <div className="desk-tab" key={slug}>
            <button aria-pressed={active === slug} onClick={() => select(slug)}>
              {toolMeta(slug).name}
            </button>
            <button aria-label={'Close ' + toolMeta(slug).name} onClick={() => close(slug)}>
              ×
            </button>
          </div>
        ))}
      </div>
      <small>
        Keep up to four tools open. Drag selected text between editable fields or copy and paste. Save
        your work before leaving.
      </small>
      <div className="desk-panes">
        {tabs.map((slug) => (
          <iframe
            key={slug}
            title={toolMeta(slug).name}
            hidden={slug !== active && (!split || slug !== other)}
            src={buildRoutePath('/tools/' + slug + '/', locale) + '?panel=1'}
          />
        ))}
      </div>
    </section>
  );
}
