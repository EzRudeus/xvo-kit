import React, { useEffect, useLayoutEffect, useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Home,
  Star,
  History,
  LayoutGrid,
  FileText,
  Image,
  Table,
  Code,
  Type,
  Palette,
  Folder,
  Shapes,
  Briefcase,
  Share2,
  Shield,
  Film,
  ArrowUpRight,
  Search,
  Moon,
  Sun,
  Grid2X2,
  ChevronRight,
  Scissors,
  Braces,
  AudioLines,
  Camera,
  Scan,
  FilePlus,
  Columns2,
  KeyRound,
  Terminal,
  Info,
  X,
  FileArchive,
  ChartNoAxesColumn,
  Hash,
  Clock,
  Video,
} from "lucide-react";
import "@fontsource/manrope/latin-500.css";
import "@fontsource/manrope/latin-800.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "./style.css";
import "./kit/shell.css";
import "./kit/workspace.css";
import "./kit/navigation.css";
import "./kit/editor.css";
import { tools, categories } from "./kit/registry.js";
import { get, put, drop, render } from "./app.js";
const Studio = React.lazy(() => import("./kit/Studios.jsx"));
import { FAQ, Settings, Privacy } from "./kit/Pages.jsx";
const Live = React.lazy(() => import("./kit/Live.jsx"));
const Diff = React.lazy(() => import("./kit/Diff.jsx"));
const icons = [
  Image,
  FileText,
  Table,
  Code,
  Type,
  Palette,
  Folder,
  Shapes,
  Briefcase,
  Share2,
  Shield,
  Film,
];
const colors = [
  "#93b9ed",
  "#eba79c",
  "#b5d78e",
  "#bfb1ef",
  "#edd077",
  "#e8a8c8",
  "#85c8ac",
  "#f0b47c",
  "#d4bd9d",
  "#f09cad",
  "#8fd1d6",
  "#ce9cda",
];
const summary = [
  "Resize, recolor and prepare your images.",
  "Arrange pages and build documents.",
  "Inspect tables and transform structured data.",
  "Compare, encode and validate code.",
  "Clean up drafts and work with lists.",
  "Choose colors and generate CSS.",
  "Inspect, compare and organize files.",
  "Convert units and calculate everyday numbers.",
  "Work out costs, margins and rates.",
  "Prepare assets and captions for sharing.",
  "Generate secrets and check files locally.",
  "Trim clips, grab frames and shape audio.",
];
const toolIndex = new Map(tools.map((t) => [t.id, t]));
const byId = (id) => toolIndex.get(id);
const specific = {
  trim: Scissors,
  still: Camera,
  vcrop: Scan,
  merge: FilePlus,
  json: Braces,
  diff: Columns2,
  atrim: AudioLines,
  zip: FileArchive,
  hash: Hash,
  date: Clock,
  mute: Video,
  uuid: KeyRound,
  csv: ChartNoAxesColumn,
};
const groups = Object.fromEntries(
  categories.map((g) => [g, tools.filter((t) => t.group === g)]),
);
const picks = {
  Images: ["image", "passport", "image-compressor"],
  Media: ["audio-inspector", "trim", "still"],
  PDF: ["merge", "split-pdf", "pdf-viewer"],
  Developer: ["regex-tester", "diff", "jwt-decoder"],
  Data: ["csv-studio", "json-formatter", "csv"],
  Text: ["words", "markdown-editor", "case"],
  Security: ["password-generator", "text-redactor", "hash"],
  Utilities: ["qr", "scientific-calculator", "unit-converter"],
};
const top = (g) =>
  (picks[g]?.map(byId).filter(Boolean) ?? groups[g]).slice(0, 3);
const pages = {
  home: Home,
  all: LayoutGrid,
  favorites: Star,
  recent: History,
  about: Info,
};
const labels = {
  home: "Home",
  all: "All tools",
  favorites: "Favorites",
  recent: "Recent",
  about: "About",
  settings: "Settings",
  privacy: "Privacy",
};
const route = () => location.hash.slice(1) || "home";
function useStored(key, initial) {
  const [value, set] = useState(() => {
    const v = get(key, initial);
    return Array.isArray(initial) && !Array.isArray(v) ? initial : v;
  });
  return [
    value,
    (x) => {
      set(x);
      put(key, x);
    },
  ];
}
const searchIndex = tools.map((t) => ({
  tool: t,
  keywords: [t.name, t.group, t.desc].join(" ").toLowerCase(),
}));
const ToolSearch = React.memo(function ToolSearch({ dialog }) {
  const [query, search] = useState("");
  const [cursor, select] = useState(0);
  const terms = query.trim().toLowerCase().split(/\s+/);
  const matches = [];
  if (!query.trim())
    categories.forEach((g, i) =>
      matches.push({
        id: "category/" + g.toLowerCase(),
        name: g,
        group: g,
        desc: summary[i],
      }),
    );
  else
    for (const { tool, keywords } of searchIndex) {
      if (terms.every((term) => keywords.includes(term))) matches.push(tool);
      if (matches.length === 45) break;
    }
  return (
    <dialog
      id="search"
      ref={dialog}
      onClose={() => {
        search("");
        select(0);
      }}
    >
      <button aria-label="Close search" onClick={() => dialog.current.close()}>
        <X size={16} />
      </button>
      <label htmlFor="query">Find a tool</label>
      <input
        type="search"
        id="query"
        value={query}
        placeholder="Search tools or categories"
        onChange={(e) => {
          search(e.target.value);
          select(0);
          document.querySelector("#matches").scrollTop = 0;
        }}
        onKeyDown={(e) => {
          if (!matches.length) return;
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            const next =
              (cursor + (e.key === "ArrowDown" ? 1 : -1) + matches.length) %
              matches.length;
            select(next);
            dialog.current
              .querySelectorAll("#matches a")
              [next]?.scrollIntoView({ block: "nearest" });
          }
          if (e.key === "Enter")
            dialog.current.querySelectorAll("#matches a")[cursor]?.click();
        }}
      />
      <div id="matches">
        {matches.map((t, i) => {
          const index = categories.indexOf(t.group);
          const Icon = specific[t.id] || icons[index] || Shapes;
          return (
            <a
              key={t.id}
              data-focused={cursor === i}
              style={{ "--tone": colors[index] }}
              href={"#" + t.id}
              onClick={() => dialog.current.close()}
            >
              <Icon size={30} />
              <strong>{t.name}</strong>
              <small>{t.desc}</small>
            </a>
          );
        })}
        {!matches.length && <p>No matching tools.</p>}
      </div>
      <div className="key-guide">
        <span>↑ ↓ Navigate　 Enter Open　 Esc Close</span>
        <b>{tools.length} tools</b>
      </div>
    </dialog>
  );
});
function Related({ render }) {
  const ref = useRef(null);
  const [open, set] = useState(false);
  return (
    <>
      <button
        className="related-jump"
        aria-label="Related tools"
        onClick={() => {
          set(true);
          ref.current.showModal();
        }}
      >
        <Share2 size={14} />
        <span>Related</span>
      </button>
      <dialog
        className="related-dialog"
        ref={ref}
        aria-labelledby="related-title"
        onClose={() => set(false)}
        onClick={(e) => {
          if (e.target === ref.current || e.target.closest("a"))
            ref.current.close();
        }}
      >
        <div>
          <button aria-label="Close" onClick={() => ref.current.close()}>
            ✕
          </button>
          <h2 id="related-title">Related tools</h2>
          {open && render()}
        </div>
      </dialog>
    </>
  );
}
function App() {
  const [page, go] = useState(route),
    [collapsed, toggle] = useState(false),
    [theme, change] = useStored("theme", "light");
  const [systemDark, setSystem] = useState(
    () => matchMedia("(prefers-color-scheme: dark)").matches,
  );
  const dark = theme === "system" ? systemDark : theme === "dark";
  const [remember, rememberChange] = useStored("remember", true);
  const [stars, save] = useStored("favorites", []),
    [recent, history] = useStored("recent", []);
  const dialog = useRef();
  const active = byId(page);
  const category = categories.find(
      (g) => page === "category/" + g.toLowerCase(),
    ),
    group = category || active?.group;
  const idx = categories.indexOf(group);
  const open = () => {
    toggle(false);
    dialog.current.showModal();
    document.querySelector("#query").focus();
  };
  useEffect(() => {
    const visit = () => {
      if (location.hash === "#workspace") return;
      go(route());
      dialog.current.close();
      toggle(false);
      window.scrollTo(0, 0);
    };
    const key = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        open();
      }
      if (e.key === "Escape") toggle(false);
    };
    addEventListener("hashchange", visit);
    addEventListener("keydown", key);
    return () => {
      removeEventListener("hashchange", visit);
      removeEventListener("keydown", key);
    };
  }, []);
  const studio =
    page === "percentage-calculator" ||
    (active &&
      [152, 163, 176, 187, 420, 498, 543, 544, 545, 546, 547, 548].includes(
        active.key,
      ));
  const title = active?.name || category || labels[page] || "Not found";
  useLayoutEffect(() => {
    document.title = title + " · XVO Kit";
    render(
      active &&
        !studio &&
        active.id !== "diff" &&
        active.engine !== "interactive"
        ? active
        : null,
    );
    if (active && remember)
      history([page, ...recent.filter((x) => x !== page)].slice(0, 24));
    document.getElementById("workspace").focus({ preventScroll: true });
  }, [page]);
  useEffect(() => {
    const system = matchMedia("(prefers-color-scheme: dark)");
    const sync = () => setSystem(system.matches);
    system.addEventListener("change", sync);
    return () => system.removeEventListener("change", sync);
  }, []);
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);
  const favorite = (t) => (
    <button
      className="star"
      aria-label={"Favorite " + t.name}
      aria-pressed={stars.includes(t.id)}
      onClick={() =>
        save(
          stars.includes(t.id)
            ? stars.filter((x) => x !== t.id)
            : [t.id, ...stars],
        )
      }
    >
      <Star size={17} />
    </button>
  );
  function cards(list, featured = false) {
    return (
      <div className={featured ? "features" : "grid"}>
        {list.map((t) => {
          const i = categories.indexOf(t.group),
            Icon = specific[t.id] || icons[i] || Shapes;
          return (
            <article
              key={t.id}
              className={featured ? "feature" : "card"}
              style={{ "--tone": colors[i] }}
            >
              <a href={"#" + t.id}>
                {featured ? (
                  <div className="art">
                    <Icon size={58} strokeWidth={1.4} />
                    <span>{t.group}</span>
                  </div>
                ) : (
                  <>
                    <div className="symbol">
                      <Icon size={20} />
                    </div>
                    <small>{t.group}</small>
                  </>
                )}
                <h3>
                  {t.name}
                  <ArrowUpRight size={15} />
                </h3>
                <p>{t.desc}</p>
              </a>
              {favorite(t)}
            </article>
          );
        })}
      </div>
    );
  }
  const featured = (
    category ? top(category) : ["image", "trim", "merge"].map(byId)
  ).slice(0, 3);
  const list = category
    ? groups[category]
    : page === "favorites"
      ? stars.map(byId).filter(Boolean)
      : page === "recent"
        ? recent.map(byId).filter(Boolean)
        : tools;
  const ToolIcon = specific[page] || icons[idx] || Shapes;
  const HeroIcon = icons[idx] || Terminal;
  return (
    <div
      className="shell top-layout"
      style={{ "--accent": colors[idx] || "var(--lime)" }}
    >
      <a
        className="skip"
        href="#workspace"
        onClick={(e) => {
          e.preventDefault();
          document.querySelector("#workspace").focus();
        }}
      >
        Skip to tools
      </a>
      <div className="body">
        <header className="topbar">
          <a href="#home" className="wordmark" onClick={() => toggle(false)}>
            <img src="/xvo.svg" alt="" width="34" height="34" />
            XVO Kit
          </a>
          <div className="shortcuts">
            {Object.entries(pages)
              .filter(([id]) => !["home", "about"].includes(id))
              .map(([id, I]) => (
                <a
                  key={id}
                  href={"#" + id}
                  aria-current={page === id ? "page" : undefined}
                >
                  <I size={16} />
                  {labels[id]}
                </a>
              ))}
          </div>
          <button
            aria-label="Toggle navigation"
            aria-expanded={collapsed}
            aria-controls="directory"
            onClick={() => toggle(!collapsed)}
          >
            <Grid2X2 size={17} />
            <span>Browse</span>
          </button>
          <button
            id="searchButton"
            aria-label="Search tools"
            onClick={() => {
              toggle(false);
              open();
            }}
          >
            <Search size={16} />
            <span>Search tools</span> <kbd>Ctrl K</kbd>
          </button>
          <span className="local">
            <Shield size={15} />
            {active?.key === 227 ? "Network" : "Local"}
          </span>
          <button
            aria-label="Change theme"
            onClick={() => change(dark ? "light" : "dark")}
          >
            {dark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          {collapsed && (
            <>
              <button
                className="veil"
                aria-label="Close navigation"
                onClick={() => toggle(false)}
              />
              <nav
                id="directory"
                aria-label="Tool directory"
                onClick={(e) => {
                  if (e.target.closest("a")) toggle(false);
                }}
              >
                <div>
                  {Object.entries(pages).map(([id, I]) => (
                    <a key={id} href={"#" + id}>
                      <I size={16} />
                      {labels[id]}
                    </a>
                  ))}
                </div>
                <div className="sections">
                  {categories.map((g, i) => {
                    const I = icons[i];
                    return (
                      <a
                        key={g}
                        href={"#category/" + g.toLowerCase()}
                        aria-current={g === group ? "page" : undefined}
                      >
                        <I size={22} style={{ background: colors[i] }} />
                        {g}
                        <small>{groups[g].length}</small>
                      </a>
                    );
                  })}
                </div>
                <div>
                  <a href="#settings">Settings</a>
                  <a href="#privacy">Privacy</a>
                  <a href="mailto:avixwz@gmail.com">
                    Contact Rudy <ArrowUpRight size={14} />
                  </a>
                </div>
              </nav>
            </>
          )}
        </header>
        <main
          className={active ? "tool-page kit-editor" : undefined}
          style={active ? { "--tone": colors[idx] } : undefined}
          id="workspace"
          tabIndex={-1}
          key={page}
        >
          {page === "settings" ? (
            <Settings
              {...{ theme, change, remember, rememberChange, history, save }}
            />
          ) : page === "privacy" ? (
            <Privacy />
          ) : active ? (
            <>
              <div className="trail">
                <a href={"#category/" + group.toLowerCase()}>
                  <ToolIcon size={22} />
                  <span>
                    <small>{group}</small>
                    {active.name}
                  </span>
                </a>
                {favorite(active)}
                <Related
                  render={() =>
                    cards(
                      groups[group].filter((t) => t.id !== page).slice(0, 6),
                    )
                  }
                />
                <div id="tool-actions" />
                <span className="tool-mode">
                  {active.key === 227 ? "Network" : "Local"}
                </span>
              </div>
              <React.Suspense fallback={<p role="status">Loading tool…</p>}>
                {studio ? (
                  <Studio tool={active} />
                ) : active.engine === "interactive" ? (
                  <Live tool={active} />
                ) : page === "diff" ? (
                  <Diff />
                ) : (
                  <div id="workbench" />
                )}
              </React.Suspense>
              <div className="tool-foot">
                <span>{active.name}</span>
                {active.key === 227
                  ? "Requests go to your selected endpoint"
                  : "Runs in your browser"}
              </div>
            </>
          ) : page === "about" ? (
            <section className="panel">
              <h1>About XVO Kit</h1>
              <p>
                Built by Rudy for quick, everyday work. Tools use your browser
                to process files. Favorites, recent tool names and preferences
                stay in this browser.
              </p>
              <a href="mailto:avixwz@gmail.com">Send feedback ↗</a>
            </section>
          ) : (
            <>
              {page === "home" ? (
                <section className="hero">
                  <div>
                    <small>● ON DEVICE　/　{tools.length} TOOLS</small>
                    <h1>
                      Everyday tools.
                      <br />
                      <span>Right here.</span>
                    </h1>
                    <p>
                      Edit a clip, fix a file or clean up code.
                      <br />
                      No account. No uploads.
                    </p>
                    <a className="browse" href="#all">
                      Explore all tools <ArrowUpRight size={17} />
                    </a>
                  </div>
                  <div className="dropArea">
                    <div dangerouslySetInnerHTML={{ __html: drop(true) }} />
                    <div id="chooser" hidden />
                  </div>
                </section>
              ) : (
                <section className="hero banner">
                  <div>
                    <small>
                      {category
                        ? "CATEGORY " + String(idx + 1).padStart(2, "0")
                        : "LIBRARY"}
                      　/　{list.length} TOOLS
                    </small>
                    <h1>
                      {title}
                      {category ? " tools" : ""}
                    </h1>
                    <p>{summary[idx] || "Saved locally in this browser."}</p>
                  </div>
                  <HeroIcon />
                </section>
              )}
              <div id="status" role="status" />
              {(page === "home" || category) && (
                <>
                  <h2>Featured</h2>
                  {cards(featured, true)}
                </>
              )}
              {page === "home" ? (
                categories.map((g) => (
                  <section className="home-group" key={g}>
                    <div className="category-title">
                      <h2>{g}</h2>
                      <a href={"#category/" + g.toLowerCase()}>
                        All {groups[g].length} <ArrowUpRight size={14} />
                      </a>
                    </div>
                    {cards(top(g))}
                  </section>
                ))
              ) : (
                <>
                  <h2>
                    {category || "Tools"} <small>{list.length}</small>
                  </h2>
                  {cards(list)}
                </>
              )}
              {!list.length && (
                <p>
                  {page === "recent"
                    ? "Open a tool to see it here."
                    : "Use the star on a tool to pin it here."}
                </p>
              )}
              {page === "home" && <FAQ />}
            </>
          )}
        </main>
      </div>
      <ToolSearch dialog={dialog} />
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
