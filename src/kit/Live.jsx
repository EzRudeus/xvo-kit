import HttpClient from "./HttpClient.jsx";
import React, { useEffect, useRef, useState } from "react";

function Timer({ kind }) {
  const watch = kind === 443,
    pom = kind === 445;
  const [seconds, set] = useState(watch ? 0 : pom ? 1500 : 300),
    [running, start] = useState(false),
    [elapsed, tick] = useState(0),
    [laps, lap] = useState([]);
  const base = useRef(0);
  useEffect(() => {
    if (!running) return;
    const origin = performance.now() - base.current;
    const timer = setInterval(() => {
      const t = (performance.now() - origin) / 1000;
      base.current = t * 1000;
      tick(t);
      if (!watch && t >= seconds) {
        start(false);
        base.current = 0;
        const ctx = new AudioContext(),
          osc = ctx.createOscillator(),
          gain = ctx.createGain();
        gain.gain.value = 0.05;
        osc.connect(gain).connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.35);
        osc.onended = () => ctx.close();
      }
    }, 50);
    return () => clearInterval(timer);
  }, [running, seconds, watch]);
  function reset(n = seconds) {
    start(false);
    set(n);
    base.current = 0;
    tick(0);
    lap([]);
  }
  const format = (t) =>
    Math.floor(t / 60) +
    ":" +
    String(Math.floor(t % 60)).padStart(2, "0") +
    "." +
    Math.floor((t * 10) % 10);
  return (
    <>
      {pom ? (
        <div className="row">
          {[25, 5, 15].map((n) => (
            <button key={n} onClick={() => reset(n * 60)}>
              {n} min
            </button>
          ))}
        </div>
      ) : (
        !watch && (
          <label>
            Seconds
            <input
              type="number"
              min="1"
              value={seconds}
              disabled={running}
              onChange={(e) => reset(+e.target.value)}
            />
          </label>
        )
      )}
      <h2>{format(watch ? elapsed : Math.max(0, seconds - elapsed))}</h2>
      <div className="row">
        <button
          className="primary"
          disabled={!watch && seconds <= 0}
          onClick={() => start(!running)}
        >
          {running ? "Pause" : "Start"}
        </button>
        <button onClick={() => reset()}>Reset</button>
        {watch && (
          <button onClick={() => lap([...laps, format(elapsed)])}>Lap</button>
        )}
      </div>
      {laps.map((v, i) => (
        <p key={i}>
          {i + 1}. {v}
        </p>
      ))}
    </>
  );
}
function Capture({ kind }) {
  const ref = useRef(),
    source = useRef(),
    rec = useRef(),
    alive = useRef(true),
    [state, set] = useState("Idle"),
    [url, save] = useState("");
  const photo = kind === 533,
    voice = kind === 532;
  function close() {
    source.current?.getTracks().forEach((t) => t.stop());
    source.current = null;
  }
  useEffect(
    () => () => {
      alive.current = false;
      if (rec.current?.state === "recording") rec.current.stop();
      close();
    },
    [],
  );
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  async function begin() {
    try {
      set("Waiting for permission");
      save("");
      const stream =
        kind === 530
          ? await navigator.mediaDevices.getDisplayMedia({
              video: true,
              audio: true,
            })
          : await navigator.mediaDevices.getUserMedia({
              video: !voice,
              audio: !photo,
            });
      if (!alive.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      source.current = stream;
      if (!voice) {
        ref.current.srcObject = stream;
        await ref.current.play();
        if (!alive.current) return;
      }
      if (photo) {
        set("Camera ready");
        return;
      }
      const recorder = (rec.current = new MediaRecorder(stream)),
        parts = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size) parts.push(e.data);
      };
      recorder.onstop = () => {
        close();
        if (alive.current) {
          if (!parts.length) {
            set("No frames were recorded. Try a longer capture.");
            return;
          }
          save(
            URL.createObjectURL(new Blob(parts, { type: recorder.mimeType })),
          );
          set("Stopped");
        }
      };
      stream.getTracks()[0].onended = () => {
        if (recorder.state === "recording") recorder.stop();
      };
      recorder.onerror = () => {
        close();
        set("Recording failed. Check your device and try again.");
      };
      recorder.start(500);
      set("Recording");
    } catch (e) {
      close();
      set(e.message);
    }
  }
  function snap() {
    const v = ref.current,
      c = document.createElement("canvas");
    if (!v.videoWidth || v.readyState < 2) return;
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext("2d").drawImage(v, 0, 0);
    close();
    set("Stopped");
    c.toBlob((b) => {
      if (alive.current && b) save(URL.createObjectURL(b));
    });
  }
  const ext = photo
    ? "png"
    : rec.current?.mimeType.includes("mp4")
      ? "mp4"
      : "webm";
  return (
    <>
      {!voice && (
        <video
          ref={ref}
          muted
          playsInline
          style={{ width: "100%", maxHeight: 360 }}
        />
      )}
      <p role="status">{state}</p>
      <div className="row">
        {state === "Recording" ? (
          <button onClick={() => rec.current.stop()}>Stop recording</button>
        ) : state === "Camera ready" ? (
          <>
            <button onClick={snap}>Take photo</button>
            <button
              onClick={() => {
                close();
                set("Stopped");
              }}
            >
              Close camera
            </button>
          </>
        ) : (
          <button disabled={state === "Waiting for permission"} onClick={begin}>
            {photo ? "Open camera" : "Start recording"}
          </button>
        )}
        {url && (
          <a download={"capture." + ext} href={url}>
            Download {ext}
          </a>
        )}
      </div>
    </>
  );
}
function Inspect() {
  const [info, update] = useState("");
  return (
    <button
      style={{ width: "100%", minHeight: 180 }}
      onKeyDown={(e) => {
        if (e.key !== "Tab") e.preventDefault();
        update(
          JSON.stringify({
            key: e.key,
            code: e.code,
            location: e.location,
            ctrl: e.ctrlKey,
            shift: e.shiftKey,
            alt: e.altKey,
          }),
        );
      }}
      onBlur={() => update("")}
    >
      {info || "Focus here and press a key"}
    </button>
  );
}
function Fonts({ pair }) {
  const [sample, write] = useState("Everyday tools. Right here."),
    [heading, setHead] = useState("Manrope"),
    [body, setBody] = useState("Georgia");
  const fonts = [
    "Manrope",
    "IBM Plex Mono",
    "Georgia",
    "Arial",
    "Verdana",
    "Times New Roman",
    "Courier New",
  ];
  const choice = (label, val, set) => (
    <label>
      {label}
      <select value={val} onChange={(e) => set(e.target.value)}>
        {fonts.map((f) => (
          <option key={f}>{f}</option>
        ))}
      </select>
    </label>
  );
  return (
    <>
      <input
        aria-label="Sample text"
        value={sample}
        onChange={(e) => write(e.target.value)}
      />
      {choice("Heading", heading, setHead)}
      {pair && choice("Body", body, setBody)}
      <h2 style={{ fontFamily: heading, fontSize: 32 }}>{sample}</h2>
      {pair && <p style={{ fontFamily: body, fontSize: 18 }}>{sample}</p>}
    </>
  );
}
function Lab({ kind }) {
  const [src, write] = useState(
      kind === 254
        ? "h1 { color: seagreen }"
        : kind === 255
          ? 'console.log("Hello")'
          : "<h1>Hello</h1>",
    ),
    [html, set] = useState("");
  function run() {
    const code =
      kind === 254
        ? "<style>" + src + "</style><h1>Hello</h1>"
        : kind === 255
          ? '<pre id="log"></pre><script>console.log=(...x)=>document.getElementById("log").textContent+=x.join(" ")+"\\n";' +
            src +
            "</script>"
          : src;
    set(
      `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; form-action 'none'; base-uri 'none'"><style>body{background:white}</style>` +
        code,
    );
  }
  return (
    <>
      <textarea
        aria-label="Code"
        value={src}
        onChange={(e) => write(e.target.value)}
      />
      <button onClick={run}>Run preview</button>
      <iframe
        sandbox="allow-scripts"
        referrerPolicy="no-referrer"
        title="Sandboxed preview"
        srcDoc={html}
        style={{ width: "100%", height: 300, border: 0 }}
      />
    </>
  );
}
export default function Live({ tool }) {
  const k = tool.key;
  return (
    <section className="panel">
      <small>{tool.group}</small>
      <h1>{tool.name}</h1>
      <p>{tool.desc}</p>
      {k === 227 ? (
        <HttpClient />
      ) : k === 201 ? (
        <Inspect />
      ) : k >= 530 ? (
        <Capture kind={k} />
      ) : k >= 443 ? (
        <Timer kind={k} />
      ) : k >= 335 ? (
        <Fonts pair={k === 335} />
      ) : (
        <Lab kind={k} />
      )}
    </section>
  );
}
