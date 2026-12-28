import { createPortal } from "react-dom";
import { Copy, FolderOpen, X, Play, Square, Download } from "lucide-react";
import React, { useEffect, useState, useRef } from "react";
import { tools, perform } from "./registry.js";

const examples = [
  ["Emails", String.raw`([\w.+-]+)@([\w.-]+\.[a-z]{2,})`],
  ["Dates", String.raw`(\d{4})-(\d{2})-(\d{2})`],
  ["Links", String.raw`https?://[^\s]+`],
];

export function RegexLab() {
  const [pattern, setPattern] = useState(examples[0][1]);
  const [flags, setFlags] = useState("gi");
  const [text, setText] = useState(
    "Contact hello@example.org or team@example.net\nOrder #1042 · 2026-04-02\nVisit https://example.org/docs",
  );
  const [replace, toggle] = useState(false);
  const [replacement, setReplacement] = useState("");
  const mirror = useRef(null);
  const [copied, copy] = useState(false);
  const [result, show] = useState({});
  useEffect(() => {
    if (!pattern || !text) {
      show({});
      return;
    }
    let worker, timer;
    const debounce = setTimeout(() => {
      worker = new Worker(new URL("./regex-worker.js", import.meta.url), {
        type: "module",
      });
      timer = setTimeout(() => {
        worker.terminate();
        show({ error: "Pattern took too long. Try a simpler expression." });
      }, 2200);
      worker.onmessage = ({ data }) => {
        clearTimeout(timer);
        show({ ...data, source: text });
        worker.terminate();
      };
      worker.postMessage({
        k: 176,
        s: text,
        a: pattern,
        b: flags,
        c: replace ? "Replace" : "Matches",
        replacement,
      });
    }, 150);
    return () => {
      clearTimeout(timer);
      clearTimeout(debounce);
      worker?.terminate();
    };
  }, [pattern, flags, text, replace, replacement]);
  const matches = Array.isArray(result.value) ? result.value : [];
  let offset = 0;
  const painted =
    result.source === text
      ? matches.slice(0, 200).map(({ index, match }, i) => {
          const before = text.slice(offset, index);
          offset = index + match.length;
          return (
            <React.Fragment key={i}>
              {before}
              <mark>{match}</mark>
            </React.Fragment>
          );
        })
      : null;
  const output = typeof result.value === "string" ? result.value : "";
  return (
    <div className="regex-lab">
      <div>
        <div className="row expression">
          /
          <input
            id="arg1"
            aria-label="Pattern"
            value={pattern}
            onChange={(e) => setPattern(e.target.value)}
          />
          /
          {"gimsuy".split("").map((flag) => (
            <button
              key={flag}
              aria-pressed={flags.includes(flag)}
              onClick={() =>
                setFlags(
                  flags.includes(flag) ? flags.replace(flag, "") : flags + flag,
                )
              }
            >
              {flag}
            </button>
          ))}
          <button
            aria-label="Copy expression"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(
                  "/" + pattern + "/" + flags,
                );
                copy(true);
                setTimeout(() => copy(false), 1200);
              } catch {
                document.querySelector("#arg1").select();
              }
            }}
          >
            {copied ? "✓" : <Copy size={16} />}
          </button>
        </div>
        <label className="replace-switch">
          <input
            type="checkbox"
            checked={replace}
            onChange={(e) => toggle(e.target.checked)}
          />{" "}
          Replace
        </label>
        {replace && (
          <input
            aria-label="Replacement"
            placeholder="Replacement, e.g. $1"
            value={replacement}
            onChange={(e) => setReplacement(e.target.value)}
          />
        )}
        <section className="sheet">
          <div className="caption">
            <label htmlFor="arg0">Test string</label>
            <small>{text.length} chars</small>
            <label title="Open text file">
              <FolderOpen size={16} />
              <input
                type="file"
                hidden
                onChange={async (e) => {
                  const f = e.target.files[0];
                  if (f) setText(await f.slice(0, 200000).text());
                  e.target.value = "";
                }}
              />
            </label>
            <button aria-label="Clear" onClick={() => setText("")}>
              <X size={16} />
            </button>
          </div>
          <div className="writing">
            <pre aria-hidden ref={mirror}>
              {painted}
              {text.slice(offset)}
              {"\n"}
            </pre>
            <textarea
              id="arg0"
              onScroll={(e) =>
                (mirror.current.scrollTop = e.currentTarget.scrollTop)
              }
              maxLength={200000}
              value={text}
              onChange={(e) => setText(e.target.value)}
              spellCheck={false}
            />
          </div>
        </section>
      </div>
      <div>
        <strong role="status">
          {result.error ||
            (replace ? "Replacement" : "Matches (" + matches.length + ")")}
        </strong>
        {replace ? (
          <pre>{output}</pre>
        ) : (
          matches.slice(0, 200).map((m, i) => (
            <article key={i}>
              <small>
                Match {i + 1}
                <span>
                  {m.index}–{m.index + m.match.length}
                </span>
              </small>
              <pre>{m.match}</pre>
              {m.groups.map((v, j) => (
                <div key={j}>
                  ${j + 1} · {v}
                </div>
              ))}
            </article>
          ))
        )}
        {matches.length > 200 && <p>Showing the first 200 matches.</p>}
        <details>
          <summary>Pattern library</summary>
          {examples.map(([name, p]) => (
            <button key={name} onClick={() => setPattern(p)}>
              {name}
            </button>
          ))}
        </details>
        <details>
          <summary>Cheatsheet</summary>
          <p>
            g · global
            <br />i · ignore case
            <br />m · multiline
            <br />s · dot includes newlines
            <br />u · Unicode
            <br />y · sticky
          </p>
        </details>
      </div>
    </div>
  );
}

const modes = ["Tone", "Noise", "Sweep", "Binaural", "DTMF", "Metronome"];
export function SoundLab({ tool }) {
  const k = tool.key;
  const [seconds, length] = useState(10),
    [level, volume] = useState(30),
    [tempo, bpm] = useState(120),
    [meter, setMeter] = useState(4);
  const [digits, type] = useState("555-0123"),
    [hz, freq] = useState(440),
    [end, second] = useState(444),
    [noise, colour] = useState("White");
  const [error, report] = useState(""),
    [playing, setPlaying] = useState(false);
  const [target, setTarget] = useState(null);
  useEffect(() => setTarget(document.getElementById("tool-actions")), []);
  const beats = useRef(null);
  useEffect(() => {
    if (!playing || !beats.current) return;
    const el = beats.current;
    let frame,
      prev = -1;
    function tick() {
      const n =
        Math.floor(((player.current?.currentTime || 0) * tempo) / 60) % meter;
      if (n !== prev) {
        el.children[prev]?.classList.remove("lit");
        el.children[n]?.classList.add("lit");
        prev = n;
      }
      frame = requestAnimationFrame(tick);
    }
    tick();
    return () => {
      cancelAnimationFrame(frame);
      el.children[prev]?.classList.remove("lit");
    };
  }, [playing, tempo, meter]);
  const player = useRef(null),
    revision = useRef(0);
  useEffect(
    () => () => {
      revision.current++;
      player.current?.pause();
      if (player.current) URL.revokeObjectURL(player.current.src);
    },
    [],
  );
  function stop() {
    revision.current++;
    if (player.current) {
      player.current.pause();
      URL.revokeObjectURL(player.current.src);
      player.current = null;
    }
    setPlaying(false);
  }
  async function generate(save) {
    stop();
    report("");
    const ticket = revision.current;
    try {
      const args = { arg0: seconds, arg1: hz, arg2: end, arg3: noise };
      if (k === 547) args.arg0 = digits.toUpperCase();
      if (k === 548) {
        args.arg0 = tempo;
        args.arg1 = Math.ceil((seconds * tempo) / 60);
      }
      Object.assign(args, { level: level / 100, meter, seconds });
      await perform(
        tool,
        args,
        [],
        () => ticket === revision.current,
        (blob) => {
          const url = URL.createObjectURL(blob);
          if (save) {
            const a = document.createElement("a");
            a.download = tool.id + ".wav";
            a.href = url;
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 5000);
          } else {
            const audio = new Audio(url);
            player.current = audio;
            audio.onended = stop;
            setPlaying(true);
            audio.play().catch(() => {
              if (ticket === revision.current) {
                stop();
                report("Playback unavailable.");
              }
            });
          }
        },
        () => {},
      );
    } catch (e) {
      report(e.message);
    }
  }
  const range = (name, n, set, min, max, unit) => (
    <label>
      <output>
        {n} {unit}
      </output>
      {name}
      <input
        type="range"
        style={{ "--fill": (100 * (n - min)) / (max - min) + "%" }}
        min={min}
        max={max}
        value={n}
        onChange={(e) => set(+e.target.value)}
      />
    </label>
  );
  return (
    <div className="sound-lab" onInput={stop}>
      <div className="modes">
        {modes.map((m, i) => (
          <a
            key={m}
            href={"#" + tools.find((t) => t.key === 543 + i).id}
            aria-current={k === 543 + i ? "page" : undefined}
          >
            {m}
          </a>
        ))}
      </div>
      <section className="mixer">
        {" "}
        {k === 548 && (
          <>
            {range("Tempo", tempo, bpm, 30, 260, "BPM")}
            <div className="modes">
              {[2, 3, 4, 5, 6, 7].map((n) => (
                <button
                  key={n}
                  aria-pressed={n === meter}
                  onClick={() => {
                    stop();
                    setMeter(n);
                  }}
                >
                  {n}/4
                </button>
              ))}
            </div>
            <div className="beats" ref={beats}>
              {Array.from({ length: meter }, (_, i) => (
                <i key={i} />
              ))}
            </div>
          </>
        )}
        {k === 547 && (
          <label>
            Digits
            <input
              maxLength={100}
              value={digits}
              onChange={(e) => type(e.target.value)}
            />
            0–9, A–D, * and #. Spaces and hyphens pause.
          </label>
        )}
        {k === 544 && (
          <label>
            Noise
            <select value={noise} onChange={(e) => colour(e.target.value)}>
              {["White", "Pink", "Brown"].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
        )}
        {[543, 545, 546].includes(k) &&
          range("Frequency", hz, freq, 20, 20000, "Hz")}
        {[545, 546].includes(k) &&
          range("Second frequency", end, second, 20, 20000, "Hz")}
        {range("Volume", level, volume, 0, 100, "%")}
        {k !== 547 && range("Length", seconds, length, 1, 30, "s")}
        <p>Start at a low volume.</p>
        {target &&
          createPortal(
            <div className="row">
              <button onClick={() => generate(true)}>
                <Download size={15} />
                Save WAV
              </button>
              <button
                className="primary"
                onClick={() => (playing ? stop() : generate(false))}
              >
                {playing ? <Square size={15} /> : <Play size={15} />}
                {playing ? "Stop" : "Play"}
              </button>
            </div>,
            target,
          )}
        <div role="status">{error}</div>
      </section>
    </div>
  );
}
