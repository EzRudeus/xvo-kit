import React, { useState, useEffect } from "react";
import { diffLines, createTwoFilesPatch } from "diff";
function normalize(text, json) {
  if (!json) return text;
  return JSON.stringify(
    JSON.parse(text),
    (_, v) =>
      v && typeof v === "object" && !Array.isArray(v)
        ? Object.fromEntries(
            Object.keys(v)
              .sort()
              .map((k) => [k, v[k]]),
          )
        : v,
    2,
  );
}
export default function Diff() {
  const [values, set] = useState(["", ""]),
    [json, mode] = useState(false),
    [side, layout] = useState(true),
    [space, whitespace] = useState(false),
    [lower, fold] = useState(false),
    [result, update] = useState({});
  function change(i, x) {
    set((v) => v.map((s, j) => (i === j ? x : s)));
  }
  async function read(i, f) {
    if (f && f.size <= 500000) change(i, await f.text());
    else if (f) update({ error: "Choose files under 500 KB." });
  }
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        if (values.join("").length > 1000000)
          throw Error("Compare up to one million characters.");
        const [x, y] = values.map((v) => normalize(v, json));
        const opts = {
          ignoreWhitespace: space,
          ignoreCase: lower,
          timeout: 500,
        };
        const parts = diffLines(x, y, opts);
        if (!parts)
          throw Error("Comparison timed out. Try a smaller selection.");
        const patch = createTwoFilesPatch(
          "original",
          "modified",
          x,
          y,
          undefined,
          undefined,
          opts,
        );
        const url = URL.createObjectURL(
          new Blob([patch], { type: "text/plain" }),
        );
        update({ parts, url, patch });
      } catch (e) {
        update({ error: e.message });
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [values, json, space, lower]);
  useEffect(
    () => () => {
      if (result.url) URL.revokeObjectURL(result.url);
    },
    [result.url],
  );
  return (
    <section className="panel">
      <small>Developer</small>
      <h1>Diff Checker</h1>
      <div className="row">
        <button onClick={() => set([...values].reverse())}>Swap</button>
        <button onClick={() => set(["first\nblue\nlast", "first\nmint\nlast"])}>
          Load sample
        </button>
        {result.url && (
          <a className="browse" download="changes.patch" href={result.url}>
            Export patch ↓
          </a>
        )}
      </div>
      <div className="pair">
        {["Original", "Modified"].map((label, i) => (
          <div
            key={label}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              read(i, e.dataTransfer.files[0]);
            }}
          >
            <b>{label}</b>
            <textarea
              id={i ? "other" : "text"}
              value={values[i]}
              aria-label={label}
              placeholder={
                "Paste or drop the " + label.toLowerCase() + " version"
              }
              onChange={(e) => change(i, e.target.value)}
            />
            <div className="row">
              <input
                type="file"
                aria-label={"Open " + label}
                onChange={(e) => read(i, e.target.files[0])}
              />
              <button onClick={() => change(i, "")}>Clear</button>
            </div>
          </div>
        ))}
      </div>
      <div className="row">
        {[
          [json, mode, "JSON (semantic)", "Text / code"],
          [side, layout, "Side by side", "Unified"],
          [space, whitespace, "Ignore whitespace"],
          [lower, fold, "Ignore case"],
        ].map(([on, toggle, title, off]) => (
          <button
            key={title}
            aria-pressed={on}
            className={on ? "primary" : ""}
            onClick={() => toggle(!on)}
          >
            {on ? title : off || title}
          </button>
        ))}
        <button id="run" onClick={() => set([...values])}>
          Compare
        </button>
      </div>
      <div role="status" id="status">
        {result.error ||
          (!result.parts
            ? "Comparing…"
            : result.parts.some((p) => p.added || p.removed)
              ? "Done. Changes found."
              : "Done. No differences.")}
      </div>
      <div id="out" className="diffs">
        {side
          ? result.parts?.slice(0, 1500).map((p, i) => (
              <div className="pair" key={i}>
                <div className={p.removed ? "del" : ""}>
                  {!p.added && p.value}
                </div>
                <div className={p.added ? "add" : ""}>
                  {!p.removed && p.value}
                </div>
              </div>
            ))
          : result.patch}
        {result.parts?.length > 1500 &&
          side &&
          "Preview limited to 1,500 sections. Export for all changes."}
        {result.url && (
          <a href={result.url} download="changes.patch">
            Download changes.patch
          </a>
        )}
      </div>
    </section>
  );
}
