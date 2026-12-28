import React, { useState, useEffect, useRef } from "react";
import { RegexLab, SoundLab } from "./Workbench.jsx";
import { v7 } from "uuid";
import { nanoid } from "nanoid";
function Copy({ text }) {
  const [label, set] = useState("Copy");
  return (
    <button
      disabled={!text}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          set("Copied");
        } catch {
          set("Select text manually");
        }
        setTimeout(() => set("Copy"), 1600);
      }}
    >
      {label}
    </button>
  );
}
function resultUrl(data, type) {
  return URL.createObjectURL(new Blob([data], { type }));
}
function Result({ text, name = "result.txt", children }) {
  const [url, set] = useState("");
  useEffect(() => {
    const next = resultUrl(text, "text/plain");
    set(next);
    return () => URL.revokeObjectURL(next);
  }, [text]);
  return (
    <>
      <div className="row">
        <Copy text={text} />
        <div id="out">
          <a href={url} download={name}>
            Export ↓
          </a>
        </div>
      </div>
      <div id="status" role="status">
        {text ? "Done." : ""}
      </div>
      {children ?? <pre>{text}</pre>}
    </>
  );
}
function Toggle({ label, on, set }) {
  return (
    <label className="toggle">
      <input type="checkbox" checked={on} onChange={() => set(!on)} />
      {label}
    </label>
  );
}
function IDs() {
  const [n, count] = useState(10),
    [version, mode] = useState("v4"),
    [upper, up] = useState(false),
    [hyphens, dash] = useState(true),
    [braces, wrap] = useState(false);
  const generate = () =>
    Array.from({ length: Math.min(500, Math.max(1, +n)) }, () =>
      version === "v4"
        ? crypto.randomUUID()
        : version === "v7"
          ? v7()
          : nanoid(),
    );
  const [values, replace] = useState(generate);
  useEffect(() => replace(generate()), [version, n]);
  const text = values
    .map((v) =>
      version === "Nano ID"
        ? v
        : (braces ? "{" : "") +
          (upper ? v.toUpperCase() : v).replaceAll("-", hyphens ? "-" : "") +
          (braces ? "}" : ""),
    )
    .join("\n");
  return (
    <>
      <div className="row">
        <label>
          Version
          <select value={version} onChange={(e) => mode(e.target.value)}>
            <option>v4</option>
            <option>v7</option>
            <option>Nano ID</option>
          </select>
        </label>
        <label>
          How many (1–500)
          <input
            id="count"
            type="number"
            min="1"
            max="500"
            value={n}
            onChange={(e) => count(e.target.value)}
            onBlur={() => count(values.length)}
          />
        </label>
        <button
          id="run"
          className="primary"
          onClick={() => replace(generate())}
        >
          Regenerate
        </button>
      </div>
      {version !== "Nano ID" && (
        <div className="row">
          <Toggle label="Uppercase" on={upper} set={up} />
          <Toggle label="Hyphens" on={hyphens} set={dash} />
          <Toggle label="Braces" on={braces} set={wrap} />
        </div>
      )}
      <Result text={text} name="ids.txt" />
    </>
  );
}
function QR() {
  const [value, write] = useState("https://example.com"),
    [mode, type] = useState("Text"),
    [level, correct] = useState("M"),
    [margin, pad] = useState(4),
    [width, size] = useState(528),
    [dark, ink] = useState("#111111"),
    [light, paper] = useState("#ffffff"),
    [round, dots] = useState(false),
    [status, set] = useState(""),
    [data, show] = useState({}),
    [revision, refresh] = useState(0);
  const content =
    (mode === "Email" ? "mailto:" : mode === "Phone" ? "tel:" : "") + value;
  useEffect(() => {
    show({});
    set("Generating…");
    let ignore = false,
      svg,
      png;
    const timer = setTimeout(async () => {
      try {
        const QR = (await import("qrcode")).default;
        const model = QR.create(content, { errorCorrectionLevel: level }),
          n = model.modules.size,
          dim = n + 2 * margin;
        const path = [];
        for (let y = 0; y < n; y++)
          for (let x = 0; x < n; x++)
            if (model.modules.get(y, x)) {
              const i = x + margin,
                j = y + margin;
              path.push(
                round && !model.modules.isReserved(y, x)
                  ? `M${i + 0.5} ${j + 0.04}a.46 .46 0 1 0 .001 0Z`
                  : `M${i} ${j}h1v1h-1Z`,
              );
            }
        const image = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${width}" viewBox="0 0 ${dim} ${dim}"><rect width="100%" height="100%" fill="${light}"/><path fill="${dark}" d="${path.join("")}"/></svg>`;
        if (ignore) return;
        svg = resultUrl(image, "image/svg+xml");
        const el = new Image();
        el.src = svg;
        await el.decode();
        if (ignore) return;
        const cv = document.createElement("canvas");
        cv.width = cv.height = width;
        cv.getContext("2d").drawImage(el, 0, 0);
        const blob = await new Promise((r) => cv.toBlob(r));
        if (ignore) return;
        png = URL.createObjectURL(blob);
        show({ svg, png });
        set(
          "Done. Version " +
            model.version +
            " · " +
            n +
            " × " +
            n +
            " modules · " +
            new TextEncoder().encode(content).length +
            " bytes",
        );
      } catch (e) {
        if (!ignore) {
          set(e.message);
          show({});
        }
      }
    }, 120);
    return () => {
      ignore = true;
      clearTimeout(timer);
      if (svg) URL.revokeObjectURL(svg);
      if (png) URL.revokeObjectURL(png);
    };
  }, [content, level, margin, width, dark, light, round, revision]);
  return (
    <div className="studio">
      <div>
        <div id="out">
          {data.png && (
            <>
              <img src={data.png} alt="Generated QR code" />
              <div className="row">
                <a download="code.png" href={data.png}>
                  PNG ↓
                </a>
                <a download="code.svg" href={data.svg}>
                  SVG ↓
                </a>
                <Copy text={content} />
              </div>
            </>
          )}
        </div>
        <small id="status">{status}</small>
      </div>
      <div>
        <label>
          Type
          <select onChange={(e) => type(e.target.value)}>
            {["Text", "Link", "Email", "Phone"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label>
          Content
          <textarea
            id="text"
            value={value}
            onChange={(e) => write(e.target.value)}
          />
        </label>
        <label>
          Error correction
          <select value={level} onChange={(e) => correct(e.target.value)}>
            {["L", "M", "Q", "H"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <div className="row">
          <label>
            Ink
            <input
              type="color"
              value={dark}
              onChange={(e) => ink(e.target.value)}
            />
          </label>
          <label>
            Paper
            <input
              type="color"
              value={light}
              onChange={(e) => paper(e.target.value)}
            />
          </label>
        </div>
        <label>
          Quiet zone · {margin} modules
          <input
            type="range"
            min="0"
            max="12"
            value={margin}
            onChange={(e) => pad(+e.target.value)}
          />
        </label>
        <label>
          PNG size · {width}px
          <input
            type="range"
            min="128"
            max="2048"
            step="8"
            value={width}
            onChange={(e) => size(+e.target.value)}
          />
        </label>
        <Toggle label="Round dots" on={round} set={dots} />
        <button
          id="run"
          className="primary"
          onClick={() => refresh(revision + 1)}
        >
          Generate QR
        </button>
      </div>
    </div>
  );
}
const patterns = {
  Email: /[\w.+-]+@[\w.-]+\.\w+/g,
  Phone: /\+?\d[\d ().-]{6,}\d/g,
  Card: /\b(?:\d[ -]?){12,18}\d\b/g,
  IBAN: /\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){2,7}(?: ?[A-Z0-9]{1,2})?\b/g,
  IP: /\b(?:\d{1,3}\.){3}\d{1,3}\b/g,
  URL: /https?:\/\/[^\s]+/gi,
  SSN: /\b\d{3}-\d{2}-\d{4}\b/g,
};
function Redact() {
  const [enabled, filter] = useState(Object.keys(patterns)),
    [words, custom] = useState(""),
    [style, replace] = useState("Block"),
    [text, write] = useState("");
  const matches = React.useMemo(() => {
    const all = { ...patterns };
    const list = words
      .split("\n")
      .map((x) => x.trim())
      .filter(Boolean)
      .slice(0, 100);
    if (list.length)
      all.Custom = new RegExp(
        list.map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"),
        "gi",
      );
    return Object.entries(all).flatMap(([name, pattern]) =>
      [...text.matchAll(pattern)].map((m) => ({
        name,
        start: m.index,
        end: m.index + m[0].length,
      })),
    );
  }, [text, words]);
  const counts = {};
  for (const m of matches) counts[m.name] = (counts[m.name] || 0) + 1;
  const spans = [];
  for (const m of matches
    .filter((m) => m.name === "Custom" || enabled.includes(m.name))
    .sort((a, b) => a.start - b.start || b.end - a.end)) {
    const last = spans.at(-1);
    if (last && m.start < last.end) last.end = Math.max(last.end, m.end);
    else spans.push({ ...m });
  }
  let out = "",
    cursor = 0;
  const display = spans.map(({ start, end, name }, i) => {
    const gap = text.slice(cursor, start),
      source = text.slice(start, end);
    out +=
      gap +
      (style === "Label"
        ? "[" + name.toUpperCase() + "]"
        : style === "Last four" && source.length > 4
          ? "••••" + source.slice(-4)
          : "████");
    cursor = end;
    return (
      <React.Fragment key={i}>
        {gap}
        <mark>{source}</mark>
      </React.Fragment>
    );
  });
  return (
    <>
      <div className="row">
        {Object.keys(patterns).map((k) => (
          <Toggle
            key={k}
            label={k + " (" + (counts[k] || 0) + ")"}
            on={enabled.includes(k)}
            set={(on) =>
              filter(on ? [...enabled, k] : enabled.filter((x) => x !== k))
            }
          />
        ))}
      </div>
      <div className="methods">
        Replace with
        <div>
          {["Block", "Label", "Last four"].map((x) => (
            <button
              key={x}
              aria-pressed={style === x}
              onClick={() => replace(x)}
            >
              {x}
            </button>
          ))}
        </div>
      </div>
      <div className="redaction-grid">
        <section className="sheet">
          <div className="caption">
            <label htmlFor="arg0">Input</label>
            <button aria-label="Clear input" onClick={() => write("")}>
              ✕
            </button>
          </div>
          <textarea
            id="arg0"
            maxLength={200000}
            value={text}
            placeholder="Paste the text you want to redact…"
            onChange={(e) => write(e.target.value)}
          />
        </section>
        <label>
          Extra names or terms, one per line
          <textarea
            className="short"
            maxLength={2000}
            onChange={(e) => custom(e.target.value)}
          />
        </label>
        <div className="redacted sheet">
          <strong>Redacted · {spans.length}</strong>
          <Result text={out + text.slice(cursor)} />
        </div>
        <details open>
          <summary>Highlighted matches · {spans.length}</summary>
          <pre>
            {display}
            {text.slice(cursor)}
          </pre>
        </details>
      </div>
      <p>Check the output before sharing. Patterns may miss sensitive text.</p>
    </>
  );
}
function Tree({ v, depth = 0 }) {
  if (!v || typeof v !== "object") return <code>{JSON.stringify(v)}</code>;
  return (
    <details open={depth === 0}>
      <summary>
        {Array.isArray(v) ? "Array" : "Object"} · {Object.keys(v).length}
      </summary>
      {depth < 8 &&
        Object.entries(v)
          .slice(0, 100)
          .map(([key, x]) => (
            <div key={key} style={{ paddingLeft: 16 }}>
              <b>{key}</b> <Tree v={x} depth={depth + 1} />
            </div>
          ))}
    </details>
  );
}
function JSONStudio() {
  const [raw, write] = useState(""),
    [sort, order] = useState(false),
    [indent, space] = useState("2"),
    [lines, mode] = useState(false),
    [view, select] = useState("Raw"),
    [result, set] = useState({}),
    [mini, minify] = useState(false),
    [revision, refresh] = useState(0);
  useEffect(() => {
    let ignore = false;
    const id = setTimeout(async () => {
      try {
        if (!raw.trim()) {
          set({});
          return;
        }
        const value = lines
          ? raw
              .trim()
              .split(/\r?\n/)
              .map((x) => JSON.parse(x))
          : JSON.parse(raw);
        const format = (v) =>
          JSON.stringify(
            v,
            (_, x) =>
              sort && x && typeof x === "object" && !Array.isArray(x)
                ? Object.fromEntries(
                    Object.keys(x)
                      .sort()
                      .map((k) => [k, x[k]]),
                  )
                : x,
            mini || lines ? 0 : indent === "Tab" ? "\t" : +indent,
          );
        let text = lines ? value.map(format).join("\n") : format(value);
        if (view === "YAML") text = (await import("yaml")).stringify(value);
        if (view === "CSV")
          text = (await import("papaparse")).default.unparse(
            Array.isArray(value) ? value : [value],
            { escapeFormulae: true },
          );
        if (view === "Schema")
          text = format(
            await (
              await import("./extra.js")
            ).run(166, [JSON.stringify(value)]),
          );
        if (!ignore) set({ text, value });
      } catch (e) {
        if (!ignore) set({ error: e.message });
      }
    }, 120);
    return () => {
      ignore = true;
      clearTimeout(id);
    };
  }, [raw, sort, indent, lines, view, mini, revision]);
  const records = Array.isArray(result.value) ? result.value : [result.value],
    cols = Object.keys(records[0] || {}).slice(0, 30);
  async function load(file) {
    if (file) write(await file.text());
  }
  return (
    <>
      <div className="row tabs">
        {["Raw", "Tree", "Table", "Schema", "YAML", "CSV"].map((v) => (
          <button
            className={view === v ? "primary" : ""}
            key={v}
            onClick={() => select(v)}
          >
            {v}
          </button>
        ))}
        <button
          onClick={() =>
            write('[{"name":"Rudy","tools":3},{"name":"Kai","tools":8}]')
          }
        >
          Sample
        </button>
      </div>
      <div className="studio">
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            load(e.dataTransfer.files[0]);
          }}
        >
          <textarea
            id="text"
            aria-label="JSON input"
            value={raw}
            placeholder="Paste JSON or drop a file"
            onChange={(e) => write(e.target.value)}
          />
          <input
            aria-label="Open JSON"
            id="files"
            type="file"
            accept=".json,.jsonl"
            onChange={(e) => load(e.target.files[0])}
          />
        </div>
        <div>
          <b>{new TextEncoder().encode(raw).length} bytes</b>
          <label>
            Indentation
            <select value={indent} onChange={(e) => space(e.target.value)}>
              <option>2</option>
              <option>4</option>
              <option>Tab</option>
            </select>
          </label>
          <Toggle label="Sort keys" on={sort} set={order} />
          <Toggle label="JSON Lines" on={lines} set={mode} />
          <div className="row">
            <button
              id="run"
              onClick={() => {
                minify(false);
                refresh(revision + 1);
              }}
            >
              Beautify
            </button>
            <button onClick={() => minify(true)}>Minify</button>
          </div>
        </div>
      </div>
      {result.error ? (
        <p role="alert">{result.error}</p>
      ) : (
        result.text && (
          <Result
            text={result.text}
            name={
              "document." +
              (view === "YAML"
                ? "yaml"
                : view === "CSV"
                  ? "csv"
                  : lines
                    ? "jsonl"
                    : "json")
            }
          >
            {view === "Tree" ? (
              <Tree v={result.value} />
            ) : view === "Table" ? (
              <div style={{ overflow: "auto" }}>
                <table>
                  <thead>
                    <tr>
                      {cols.map((x) => (
                        <th key={x}>{x}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {records.slice(0, 300).map((r, i) => (
                      <tr key={i}>
                        {cols.map((x) => (
                          <td key={x}>{JSON.stringify(r?.[x])}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </Result>
        )
      )}
    </>
  );
}
const number = new Intl.NumberFormat("en", { maximumFractionDigits: 2 });
const ratio = (a, b) =>
  b === 0 ? "Undefined" : number.format((100 * a) / b) + "%";
const formulas = [
  [
    "Percent of",
    "Percent",
    "Value",
    15,
    240,
    (a, b) => number.format((a * b) / 100),
  ],
  ["What percent", "Part", "Whole", 36, 240, ratio],
  [
    "Percentage change",
    "Original value",
    "New value",
    80,
    100,
    (a, b) => ratio(b - a, a),
  ],
  [
    "Increase / decrease",
    "Value",
    "Percent (±)",
    120,
    20,
    (a, b) => number.format(a * (1 + b / 100)),
  ],
  [
    "Percentage difference",
    "First value",
    "Second value",
    90,
    110,
    (a, b) => ratio(Math.abs(a - b), (Math.abs(a) + Math.abs(b)) / 2),
  ],
  [
    "Margin & markup",
    "Cost",
    "Price",
    60,
    100,
    (a, b) => ratio(b - a, b) + " margin · " + ratio(b - a, a) + " markup",
  ],
];
function PercentRow({ formula, index }) {
  const [name, left, right, x, y, compute] = formula;
  const [a, setA] = useState(String(x)),
    [b, setB] = useState(String(y));
  const answer = a && b ? compute(+a, +b) : "";
  return (
    <section>
      <h3>{name}</h3>
      <div>
        <label>
          {left}
          <input
            id={"arg" + index * 2}
            type="number"
            step="any"
            value={a}
            onChange={(e) => setA(e.target.value)}
          />
        </label>
        <label>
          {right}
          <input
            id={"arg" + (index * 2 + 1)}
            type="number"
            step="any"
            value={b}
            onChange={(e) => setB(e.target.value)}
          />
        </label>
      </div>
      <div>
        <output>{answer || "—"}</output>
        <Copy text={answer} />
      </div>
      {index === 0 && answer && (
        <div id="out">
          <a
            download="percentage.txt"
            href={"data:text/plain;charset=utf-8," + encodeURIComponent(answer)}
          >
            Export ↓
          </a>
        </div>
      )}
    </section>
  );
}
function Percentages() {
  const [version, reset] = useState(0);
  return (
    <>
      <div className="percentages" key={version}>
        {formulas.map((formula, i) => (
          <PercentRow key={i} formula={formula} index={i} />
        ))}
      </div>
      <button onClick={() => reset(version + 1)}>Reset</button>
    </>
  );
}
export default function Studio({ tool }) {
  return (
    <section className="panel">
      <small>{tool.group}</small>
      <h1>{tool.name}</h1>
      {tool.id === "percentage-calculator" ? (
        <Percentages />
      ) : tool.key === 176 ? (
        <RegexLab />
      ) : tool.key >= 543 && tool.key <= 548 ? (
        <SoundLab tool={tool} />
      ) : tool.id === "uuid" ? (
        <IDs />
      ) : tool.id === "qr" ? (
        <QR />
      ) : tool.key === 498 ? (
        <Redact />
      ) : (
        <JSONStudio />
      )}
    </section>
  );
}
