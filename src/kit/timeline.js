// The filmstrip uses a separate decoder so seeking never interrupts playback.
export function timeline(video, file, editor, signal) {
  const bar = document.createElement("section");
  bar.className = "timeline";
  bar.innerHTML = `<div class="row"><b>${video.videoWidth} × ${video.videoHeight}</b><small id="sourceRate">Reading frame rate…</small><output id="position"></output></div>
 <div class="reel" aria-label="Video timeline"></div>
 <input type="range" min="0" max="${video.duration}" step="any" value="0" aria-label="Playhead">
 <div class="row"><button id="prevFrame">−1 frame</button><button id="playClip">Play selection</button><button id="nextFrame">+1 frame</button>
 <label>Preview speed<select id="speed">${[0.25, 0.5, 1, 1.5, 2].map((n) => "<option " + (n === 1 ? "selected" : "") + ' value="' + n + '">' + n + "×</option>").join("")}</select></label>
 <label>Export FPS<select id="fps">${[12, 15, 23.976, 24, 25, 29.97, 30, 48, 50, 59.94, 60, 90, 120].map((n) => "<option " + (n === 30 ? "selected" : "") + ">" + n + "</option>").join("")}</select></label></div>
 <div class="row"><label>Detected scenes<select id="scenes"><option>Entire clip</option></select></label><small id="sceneInfo">Scanning preview frames…</small></div>
 <small>Scene boundaries and frame steps are estimates. Export speed is limited by your device and source.</small>`;
  editor.append(bar);
  const q = (s) => bar.querySelector(s),
    slider = q("input"),
    start = editor.querySelector("#start"),
    end = editor.querySelector("#end"),
    reel = q(".reel");
  const range = document.createElement("div");
  range.className = "clip-range";
  range.innerHTML =
    '<label>In<input type="range" min="0" step="0.001"></label><label>Out<input type="range" min="0" step="0.001"></label><button aria-pressed="false">Loop</button><b></b>';
  slider.after(range);
  const loop = range.querySelector("button");
  loop.onclick = () =>
    loop.setAttribute(
      "aria-pressed",
      String(loop.getAttribute("aria-pressed") !== "true"),
    );
  const handles = range.querySelectorAll("input");
  function refresh() {
    handles[0].value = start.value;
    handles[1].value = end.value;
    range.querySelector("b").textContent =
      Math.max(0, end.value - start.value).toFixed(3) + " s";
    reel.style.setProperty("--in", (100 * start.value) / video.duration + "%");
    reel.style.setProperty("--out", (100 * end.value) / video.duration + "%");
  }
  handles.forEach((handle, i) => {
    handle.max = video.duration;
    handle.oninput = () => {
      const target = i ? end : start;
      target.value = (
        i
          ? Math.max(+start.value + 0.001, +handle.value)
          : Math.min(+end.value - 0.001, +handle.value)
      ).toFixed(3);
      target.dispatchEvent(new Event("input", { bubbles: true }));
    };
  });
  editor.addEventListener("input", refresh, { signal });
  editor.addEventListener("click", () => queueMicrotask(refresh), { signal });
  refresh();
  const duration = video.duration,
    cuts = [0];
  let fps = 30,
    preview = false,
    raf;
  function sync() {
    slider.value = video.currentTime;
    q("output").textContent =
      video.currentTime.toFixed(3) +
      " / " +
      duration.toFixed(3) +
      " s · frame ≈ " +
      Math.floor(video.currentTime * fps);
    if (preview && video.currentTime >= +end.value - 0.008) {
      if (loop.getAttribute("aria-pressed") === "true" && !video.paused) {
        video.currentTime = +start.value;
        return;
      }
      video.pause();
      preview = false;
    }
  }
  function tick() {
    sync();
    if (!video.paused) raf = requestAnimationFrame(tick);
  }
  video.addEventListener(
    "play",
    () => {
      cancelAnimationFrame(raf);
      tick();
    },
    { signal },
  );
  video.addEventListener(
    "pause",
    () => {
      preview = false;
      q("#playClip").textContent = "Play selection";
    },
    { signal },
  );
  video.addEventListener("seeked", sync, { signal });
  signal.addEventListener("abort", () => cancelAnimationFrame(raf), {
    once: true,
  });
  sync();
  const seek = (t) => {
    video.pause();
    video.currentTime = Math.max(0, Math.min(t, duration));
  };
  slider.oninput = () => seek(+slider.value);
  q("#prevFrame").onclick = () => seek(video.currentTime - 1 / fps);
  q("#nextFrame").onclick = () => seek(video.currentTime + 1 / fps);
  q("#speed").onchange = (e) => (video.playbackRate = +e.target.value);
  q("#playClip").onclick = () => {
    if (!video.paused) return video.pause();
    if (+start.value >= +end.value || +start.value < 0 || +end.value > duration)
      return (q("#sceneInfo").textContent = "Check the start and end times.");
    video.currentTime = +start.value;
    preview = true;
    video.play().catch(() => {
      preview = false;
      q("#playClip").textContent = "Play selection";
    });
    q("#playClip").textContent = "Pause";
  };
  q("#scenes").onchange = (e) => {
    const i = e.target.selectedIndex - 1;
    start.value = (cuts[i] || 0).toFixed(3);
    end.value =
      Math.floor((i < 0 ? duration : (cuts[i + 1] ?? duration)) * 1000) / 1000;
    seek(+start.value);
    start.dispatchEvent(new Event("input", { bubbles: true }));
  };
  async function scan() {
    const { Input, BlobSource, ALL_FORMATS, CanvasSink } =
      await import("mediabunny");
    if (signal.aborted) return;
    const input = new Input({
      formats: ALL_FORMATS,
      source: new BlobSource(file),
    });
    const dispose = () => input.dispose();
    signal.addEventListener("abort", dispose, { once: true });
    try {
      const track = await input.getPrimaryVideoTrack();
      const stats = await track.computePacketStats(300);
      const rate = stats.averagePacketRate;
      if (rate > 0 && isFinite(rate)) {
        fps = rate;
        q("#sourceRate").textContent = "Source ≈ " + rate.toFixed(2) + " FPS";
        const option = new Option(
          "Match source (" + Math.min(120, rate).toFixed(2) + ")",
          Math.min(120, rate),
        );
        q("#fps").add(option, 0);
        if (q("#fps").value === "30") q("#fps").selectedIndex = 0;
        sync();
      }
      const sink = new CanvasSink(track, { width: 144 });
      const count = Math.min(120, Math.max(12, Math.ceil(duration * 3)));
      const times = Array.from(
        { length: count },
        (_, i) => (i * duration) / count,
      );
      const sample = document.createElement("canvas");
      sample.width = 24;
      sample.height = 14;
      const ctx = sample.getContext("2d", { willReadFrequently: true });
      let last,
        i = 0;
      for await (const item of sink.canvasesAtTimestamps(times)) {
        if (signal.aborted) return;
        const time = times[i++];
        if (!item) continue;
        ctx.drawImage(item.canvas, 0, 0, 24, 14);
        const pixels = ctx.getImageData(0, 0, 24, 14).data;
        let delta = 0;
        if (last)
          for (let j = 0; j < pixels.length; j++)
            delta += Math.abs(last[j] - pixels[j]);
        if (delta / pixels.length > 32 && time - cuts.at(-1) > 0.4)
          cuts.push(time);
        last = pixels;
        if ((i - 1) % Math.ceil(count / 12) === 0) {
          const b = document.createElement("button"),
            c = document.createElement("canvas");
          c.width = 144;
          c.height = 81;
          c.getContext("2d").drawImage(item.canvas, 0, 0, 144, 81);
          b.append(c, time.toFixed(2) + "s");
          b.onclick = () => seek(time);
          reel.append(b);
        }
      }
      cuts.forEach((t, i) =>
        q("#scenes").add(
          new Option("Scene " + (i + 1) + " · " + t.toFixed(2) + "s"),
        ),
      );
      q("#sceneInfo").textContent =
        cuts.length +
        " scene" +
        (cuts.length === 1 ? "" : "s") +
        " · sampled cuts";
    } finally {
      signal.removeEventListener("abort", dispose);
      dispose();
    }
  }
  scan().catch(() => {
    if (!signal.aborted) {
      if (q("#sourceRate").textContent.startsWith("Reading"))
        q("#sourceRate").textContent = "Unknown FPS · stepping at 30";
      q("#sceneInfo").textContent =
        "Scene scanning unavailable for this codec. Use the playhead.";
    }
  });
}
