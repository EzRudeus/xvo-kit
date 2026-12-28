import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Aperture,
  ArrowUpRight,
  ArrowLeft,
  ArrowRight,
  CloudOff,
  Download,
  Scan,
  Image,
  Images,
  FileImage,
  Maximize2,
  Minimize2,
  RefreshCw,
  Crop,
  Sun,
  Moon,
  Search,
  SlidersHorizontal,
  Stamp,
  ShieldCheck,
  Upload,
  Layers,
  Camera,
  Paintbrush,
  Star,
  X,
} from "lucide-react";
import "@fontsource/manrope/latin-500.css";
import "@fontsource/manrope/latin-700.css";
import "@fontsource/manrope/latin-800.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import { featured, tools, groups, studioKey, processFiles } from "./gallery";
import { bytes } from "./logic";
import "./style.css";
import "./kit/workspace.css";

const icons = [
  Minimize2,
  Maximize2,
  RefreshCw,
  Crop,
  SlidersHorizontal,
  Layers,
  Camera,
  ShieldCheck,
];
function Badge({ tool }) {
  const i = featured.includes(tool.key)
    ? featured.indexOf(tool.key)
    : tool.key % 8;
  const Icon = featured.includes(tool.key)
    ? icons[i]
    : [Image, Images, FileImage, Paintbrush, Aperture, Scan, Stamp, Layers][i];
  return (
    <span className={"badge c" + i}>
      <Icon size={21} />
    </span>
  );
}
function Thumb({ blob }) {
  const [url, set] = useState();
  useEffect(() => {
    const src = URL.createObjectURL(blob);
    set(src);
    return () => URL.revokeObjectURL(src);
  }, [blob]);
  return <img alt="" src={url} />;
}
function Result({ item }) {
  const [url, set] = useState(),
    [size, dimensions] = useState(""),
    [copied, copy] = useState("");
  useEffect(() => {
    const src = URL.createObjectURL(item.blob);
    set(src);
    return () => URL.revokeObjectURL(src);
  }, [item]);
  return (
    <article className="result">
      {item.blob.type.startsWith("image/") ? (
        <img
          src={url}
          alt={item.name}
          onLoad={(e) =>
            dimensions(e.target.naturalWidth + " × " + e.target.naturalHeight)
          }
        />
      ) : item.text ? (
        <pre>{item.text.slice(0, 4000)}</pre>
      ) : (
        <Badge tool={{ key: 16 }} />
      )}
      <div className="row">
        <div className="grow">
          <b>{item.name}</b>
          <small>
            {size} {bytes(item.blob.size)}
          </small>
        </div>
        {item.text && (
          <button
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(item.text);
                copy("Copied");
              } catch {
                copy("Use download");
              }
            }}
          >
            {copied || "Copy"}
          </button>
        )}
        <a className="primary" href={url} download={item.name}>
          <Download />
          Save
        </a>
      </div>
    </article>
  );
}
function Desk({ tool, initial, back }) {
  const [files, choose] = useState(initial),
    [opts, setOpts] = useState(tool.options.map((o) => o.value)),
    [results, show] = useState([]),
    [notice, note] = useState(""),
    [busy, working] = useState(false);
  const host = useRef(),
    studio = useRef(),
    version = useRef(0);
  const key = studioKey(tool.key),
    generator = [74, 86].includes(tool.key),
    interactive = key !== null && files.length > 0;
  function clear() {
    version.current++;
    show([]);
    note("");
    working(false);
  }
  async function bundle() {
    const ticket = version.current;
    working(true);
    try {
      const { default: Zip } = await import("jszip");
      const zip = new Zip();
      results.forEach((item, i) =>
        zip.file(i + 1 + "-" + item.name, item.blob),
      );
      const blob = await zip.generateAsync({ type: "blob" });
      if (ticket !== version.current) return;
      const el = document.createElement("a");
      el.href = URL.createObjectURL(blob);
      el.download = "xvo-images.zip";
      el.click();
      setTimeout(() => URL.revokeObjectURL(el.href), 60000);
    } catch {
      if (ticket === version.current)
        note("ZIP failed. Save each file individually.");
    } finally {
      if (ticket === version.current) working(false);
    }
  }
  function add(list) {
    const selected = Array.from(list);
    if (!selected.length) return;
    clear();
    choose(tool.multi ? [...files, ...selected] : selected.slice(0, 1));
  }
  useEffect(() => {
    const controller = new AbortController();
    if (interactive) {
      const element = host.current;
      element.replaceChildren();
      studio.current = import("./kit/imageStudio.js").then((m) =>
        m.mount(element, key, files, controller.signal, clear),
      );
      studio.current.catch((e) => {
        if (!controller.signal.aborted) note(e.message);
      });
    }
    return () => {
      controller.abort();
      version.current++;
    };
  }, [files]);
  useEffect(() => {
    const paste = (e) => {
      if (e.clipboardData.files.length) add(e.clipboardData.files);
    };
    document.addEventListener("paste", paste);
    return () => document.removeEventListener("paste", paste);
  }, [files]);
  async function run() {
    const ticket = ++version.current,
      valid = () => ticket === version.current;
    const out = [],
      send = (blob, name) => {
        if (!blob?.size) throw Error("Empty output. Try another file.");
        out.push({ blob, name });
      };
    working(true);
    note("Processing locally…");
    show([]);
    try {
      if (interactive) await (await studio.current).exportFile(send);
      else {
        const data = await processFiles(tool, opts, files, send, valid);
        if (data !== undefined && data !== null) {
          const text =
            typeof data === "string" ? data : JSON.stringify(data, null, 2);
          out.push({
            blob: new Blob([text], { type: "text/plain" }),
            text,
            name: tool.id + ".txt",
          });
        }
      }
      if (!valid()) return;
      if (!out.length)
        throw Error("No output. Check the settings and try again.");
      show(out);
      note("Done · " + out.length + " ready");
      requestAnimationFrame(() => {
        if (valid())
          document
            .getElementById("out")
            ?.scrollIntoView({ block: "nearest", behavior: "smooth" });
      });
    } catch (e) {
      if (valid()) note(e.message || "Cannot read that image.");
    } finally {
      if (valid()) working(false);
    }
  }
  return (
    <main
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        if (!generator) add(e.dataTransfer.files);
      }}
    >
      <button className="back" onClick={back}>
        <ArrowLeft />
        Image tools
      </button>
      <div className="row title">
        <Badge tool={tool} />
        <div className="grow">
          <h1>{tool.name}</h1>
          <p>{tool.desc}</p>
        </div>
        {!generator && (
          <button onClick={() => document.getElementById("files").click()}>
            <Upload />
            {files.length
              ? tool.multi
                ? "Add files"
                : "Replace"
              : "Open image"}
          </button>
        )}
      </div>
      <input
        hidden
        id="files"
        type="file"
        accept="image/*,.heic,.heif"
        multiple={tool.multi}
        onChange={(e) => {
          add(e.target.files);
          e.target.value = "";
        }}
      />
      {!files.length && !generator && (
        <label className="empty" htmlFor="files">
          <Images size={38} />
          <strong>Drop {tool.multi ? "images" : "an image"} here</strong>
          <span>Choose from your device or paste from the clipboard</span>
        </label>
      )}
      {files.length > 0 && (
        <div className="queue">
          {files.map((f, i) => (
            <div className="row file" key={i}>
              <Thumb blob={f} />
              <div className="grow">
                <b>{f.name}</b>
                <small>{bytes(f.size)}</small>
              </div>
              <button
                aria-label={"Remove " + f.name}
                onClick={() => {
                  clear();
                  choose(files.filter((_, j) => i !== j));
                }}
              >
                <X />
              </button>
            </div>
          ))}
        </div>
      )}
      {interactive ? (
        <div id="imageStudio" ref={host} />
      ) : (
        <div className="settings">
          {tool.options.map(({ type, label, choices }, i) => {
            const props = {
              value: opts[i],
              onChange: (e) => {
                clear();
                setOpts(opts.map((v, j) => (i === j ? e.target.value : v)));
              },
            };
            if (type === "select" && choices.length <= 5)
              return (
                <div key={i}>
                  {label}
                  <div className="segments">
                    {choices.map((c) => (
                      <button
                        key={c}
                        aria-pressed={opts[i] === c}
                        onClick={() => props.onChange({ target: { value: c } })}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                </div>
              );
            return (
              <label key={i}>
                {label}
                {type === "select" ? (
                  <select {...props}>
                    {choices.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                ) : (
                  <input type={type} {...props} />
                )}
              </label>
            );
          })}
        </div>
      )}
      <div className="row">
        <button
          id="run"
          className="primary"
          disabled={busy || (!generator && !files.length)}
          onClick={run}
        >
          {busy ? "Working…" : interactive ? "Export image" : "Create result"}
          <ArrowRight />
        </button>
        <button
          onClick={() => {
            clear();
            choose([]);
            setOpts(tool.options.map((o) => o.value));
          }}
        >
          Reset
        </button>
        <span role="status" id="status">
          {notice}
        </span>
      </div>
      {results.length > 0 && (
        <div className="row">
          <h2 className="grow">
            Results <small>{results.length}</small>
          </h2>
          {results.length > 1 && (
            <button disabled={busy} onClick={bundle}>
              <Download />
              Save all as ZIP
            </button>
          )}
        </div>
      )}
      <section id="out">
        {results.map((r, i) => (
          <Result key={i} item={r} />
        ))}
      </section>
    </main>
  );
}
function App() {
  const [id, route] = useState(location.hash.slice(1)),
    [theme, toggle] = useState((localStorage.jk_theme === "system" ? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : localStorage.jk_theme) || localStorage.theme || "light"),
    [term, search] = useState(""),
    [topic, filter] = useState("All"),
    [initial, set] = useState([]),
    [favorites, save] = useState(() =>
      JSON.parse(localStorage.imageStars || "[]"),
    );
  const active = tools.find(
    (t) =>
      t.id === (["image-rotator", "image-flipper"].includes(id) ? "crop" : id),
  );
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.theme = theme;
  }, [theme]);
  useEffect(() => {
    const update = () => {
      route(location.hash.slice(1));
      scrollTo(0, 0);
    };
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  useEffect(() => {
    document.title = active
      ? active.name + " · XVO Kit"
      : "XVO Kit · Image tools";
    if (!active) set([]);
  }, [id]);
  const matches = tools.filter(
    (t) =>
      ![6, 48].includes(t.key) &&
      (topic === "All" ||
        (topic === "Saved" ? favorites.includes(t.id) : topic === t.topic)) &&
      (t.name + " " + t.desc).toLowerCase().includes(term.toLowerCase().trim()),
  );
  const home = () => {
    location.hash = "home";
  };
  function cards(items) {
    return (
      <div className="cards">
        {items.map((t) => (
          <article key={t.id}>
            <a href={"#" + t.id}>
              <Badge tool={t} />
              <h3>{t.name}</h3>
              <p>{t.desc}</p>
              <ArrowUpRight className="go" />
            </a>
            <button
              className="star"
              aria-label={"Save " + t.name}
              aria-pressed={favorites.includes(t.id)}
              onClick={() => {
                const next = favorites.includes(t.id)
                  ? favorites.filter((v) => v !== t.id)
                  : [...favorites, t.id];
                save(next);
                localStorage.imageStars = JSON.stringify(next);
              }}
            >
              <Star />
            </button>
          </article>
        ))}
      </div>
    );
  }
  return (
    <>
      <header>
        <nav>
          <a className="brand" href="/">
            <Aperture />
            XVO Kit
          </a>
          <span className="divider" /> <span className="navtext">Images</span>
          <span className="grow" />
          <button
            onClick={() => {
              filter("Saved");
              search("");
              home();
            }}
          >
            <Star />
            Saved {favorites.length || ""}
          </button>
          <button
            aria-label="Toggle theme"
            onClick={() => toggle(theme === "light" ? "dark" : "light")}
          >
            {theme === "light" ? <Moon /> : <Sun />}
          </button>
        </nav>
      </header>
      {active ? (
        <Desk key={id} tool={active} initial={initial} back={home} />
      ) : (
        <main>
          <section className="hero">
            <div>
              <small className="kicker">
                <CloudOff />
                LOCAL PROCESSING
              </small>
              <h1>
                Image tools<span>.</span>
              </h1>
              <p>
                Edit, resize and convert images in your browser.
                <br />
                Your files stay on this device.
              </p>
            </div>
            <label
              className="drop"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const file = e.dataTransfer.files[0];
                if (file) {
                  set([file]);
                  location.hash = "photo-editor";
                }
              }}
            >
              <svg viewBox="0 0 104 88" width="98" aria-hidden="true">
                <g transform="rotate(-12 46 44)">
                  <rect
                    x="9"
                    y="12"
                    width="70"
                    height="56"
                    rx="8"
                    fill="#79b99e"
                    stroke="#225343"
                    strokeWidth="2"
                  />
                </g>
                <g transform="rotate(8 55 45)">
                  <rect
                    x="22"
                    y="19"
                    width="72"
                    height="56"
                    rx="8"
                    fill="#fffdf4"
                    stroke="#225343"
                    strokeWidth="2"
                  />
                  <rect
                    x="28"
                    y="25"
                    width="60"
                    height="44"
                    rx="4"
                    fill="#b7dfed"
                  />
                  <circle cx="71" cy="37" r="7" fill="#ffc858" />
                  <path d="M28 63L46 39L69 69H31Q28 69 28 65" fill="#39856c" />
                  <path d="M49 69L70 48L88 62V65Q88 69 84 69" fill="#77b893" />
                </g>
              </svg>
              <div>
                <strong>Open a photo</strong>
                <p>Drop here or browse files</p>
              </div>
              <Upload />
              <input
                hidden
                type="file"
                accept="image/*"
                onChange={(e) => {
                  if (e.target.files.length) {
                    set([...e.target.files]);
                    location.hash = "photo-editor";
                  }
                }}
              />
            </label>
          </section>
          <div className="row filters">
            <label className="search">
              <Search />
              <input
                type="search"
                placeholder="Search image tools"
                aria-label="Search image tools"
                value={term}
                onChange={(e) => search(e.target.value)}
              />
            </label>
            {[...groups, "Saved"].map((g) => (
              <button
                key={g}
                aria-pressed={topic === g}
                onClick={() => filter(g)}
              >
                {g}
              </button>
            ))}
          </div>
          {topic === "All" && !term && (
            <>
              <h2>Everyday tools</h2>
              {cards(featured.map((k) => tools.find((t) => t.key === k)))}
            </>
          )}
          <h2>
            {topic === "All" ? "All image tools" : topic}{" "}
            <small>{matches.length}</small>
          </h2>
          {cards(matches)}
          {!matches.length && (
            <p>
              {topic === "Saved"
                ? "Use the star on any tool to save it here."
                : "Try another search or category."}
            </p>
          )}
        </main>
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
