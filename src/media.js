import { timeline } from "./kit/timeline.js";
import { cropBox, clipBounds } from "./logic.js";
export const mediaIds = [
  "compress-video",
  "resize-video",
  "rotate-flip-video",
  "change-video-speed",
  "video-converter",
  "passport",
  "crop",
  "trim",
  "vcrop",
  "mute",
  "still",
];
const $ = (q) => document.querySelector(q);
const slider = (id, name, min, max, start) =>
  "<label>" +
  name +
  '<input type="range" id="' +
  id +
  '" min="' +
  min +
  '" max="' +
  max +
  '" value="' +
  start +
  '"></label>';
export function mediaUI(id) {
  const passport = id === "passport",
    image = passport || id === "crop";
  const framing = image || id === "vcrop";
  const sizes = passport
    ? '<option value="413/531">35 × 45 mm · 300 dpi</option><option value="600/600">2 × 2 in · 300 dpi</option><option value="295/413">25 × 35 mm · 300 dpi</option>'
    : '<option value="auto">Original</option><option value="1/1">Square</option><option value="9/16">9:16 vertical</option><option value="16/9">16:9 wide</option><option value="4/5">4:5 portrait</option>';
  return (
    '<div class="editor" hidden><div class="screen">' +
    (image ? "" : '<video playsinline controls preload="auto"></video>') +
    '<canvas id="preview"></canvas></div><div class="options">' +
    (framing
      ? '<label>Frame<select id="ratio">' +
        sizes +
        "</select></label>" +
        slider("zoom", "Zoom", 100, 400, 100) +
        slider("pan", "Horizontal position", 0, 100, 50) +
        slider("tilt", "Vertical position", 0, 100, 50)
      : "") +
    (image
      ? '<label>Rotate<select id="turn"><option value="0">0°</option><option>90</option><option>180</option><option>270</option></select></label>'
      : id === "still"
        ? "<p>Pause at the frame you want to save.</p>"
        : '<div class="row"><label>Start (s)<input id="start" type="number" step=".01" min="0" value="0"></label><label>End (s)<input id="end" type="number" step=".01" min="0"></label></div><div class="row"><button data-mark="start">Set start here</button><button data-mark="end">Set end here</button></div><p>Keep this tab open until export finishes.</p>') +
    (["compress-video", "resize-video"].includes(id)
      ? '<label>Maximum long edge (px)<input id="edge" type="number" value="1280" min="2" max="1920"/></label><label>Bitrate (Mbps)<input id="mbps" type="number" value="2" min=".1" max="20" step=".1"/></label>'
      : id === "rotate-flip-video"
        ? '<label>Transform<select id="turnVideo"><option>90</option><option>180</option><option>270</option><option>Mirror</option></select></label>'
        : id === "change-video-speed"
          ? '<label>Playback multiplier<input id="rate" type="number" value="1.5" min=".25" max="4" step=".25"/></label>'
          : ["video-converter", "trim"].includes(id)
            ? '<label>Format<select id="container"><option value="video/webm">WebM · VP8</option><option value="video/mp4">MP4 · H.264</option><option value="audio/mpeg">MP3 · audio</option><option value="audio/wav">WAV · audio</option></select></label><label>Audio quality<select id="audioRate"><option>128</option><option selected>192</option><option>256</option><option>320</option></select> kbps (compressed)</label><label><input type="checkbox" id="silent"> Remove audio from video</label>'
            : "") +
    (passport
      ? "<p>Print at the selected physical dimensions. Check the photo rules for your application. Background and face position are up to you.</p>"
      : "") +
    "</div></div>"
  );
}
const blob = (canvas, mime = "image/png") =>
  new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(Error("Could not encode this image."))),
      mime,
      0.96,
    ),
  );
function rotate(image, angle) {
  if (!angle) return image;
  const c = document.createElement("canvas"),
    side = angle % 180;
  c.width = side ? image.height : image.width;
  c.height = side ? image.width : image.height;
  const ctx = c.getContext("2d");
  ctx.translate(c.width / 2, c.height / 2);
  ctx.rotate((angle * Math.PI) / 180);
  ctx.drawImage(image, -image.width / 2, -image.height / 2);
  return c;
}
export function mount(id, file, fail) {
  const editor = $(".editor"),
    video = editor.querySelector("video"),
    canvas = $("#preview"),
    ctrl = new AbortController(),
    signal = ctrl.signal;
  let bitmap,
    source,
    url,
    ready = false,
    raf,
    abort,
    ctx,
    stream,
    rec;
  const val = (name) => Number(editor.querySelector("#" + name)?.value);
  const passport = id === "passport";
  function draw(dest = canvas, full = false) {
    if (!ready) return;
    const w = video ? video.videoWidth : source.width,
      h = video ? video.videoHeight : source.height;
    const ratio = editor.querySelector("#ratio")?.value;
    const [a, b] =
      ratio && ratio !== "auto" ? ratio.split("/").map(Number) : [w, h];
    const box = cropBox(
      w,
      h,
      a / b,
      (val("zoom") || 100) / 100,
      ratio ? val("pan") : 50,
      ratio ? val("tilt") : 50,
    );
    const scale = full
      ? Math.min(
          1,
          ...(video && id !== "still"
            ? [
                Math.max(2, Math.min(1920, val("edge") || 1920)) /
                  Math.max(box[2], box[3]),
                1080 / Math.min(box[2], box[3]),
              ]
            : [Math.sqrt(32000000 / (box[2] * box[3]))]),
        )
      : Math.min(1, 600 / Math.max(box[2], box[3]));
    const dim = (n) =>
      video && id !== "still"
        ? Math.max(2, Math.floor(n / 2) * 2)
        : Math.max(1, Math.round(n));
    const width = full && passport ? a : dim(box[2] * scale),
      height = full && passport ? b : dim(box[3] * scale);
    const turn = editor.querySelector("#turnVideo")?.value,
      swap = Number(turn) % 180 === 90;
    if (
      dest.width !== (swap ? height : width) ||
      dest.height !== (swap ? width : height)
    ) {
      dest.width = swap ? height : width;
      dest.height = swap ? width : height;
    }
    const context = dest.getContext("2d");
    context.clearRect(0, 0, width, height);
    if (passport) {
      context.fillStyle = "#fff";
      context.fillRect(0, 0, width, height);
    }
    context.save();
    context.translate(dest.width / 2, dest.height / 2);
    if (turn === "Mirror") context.scale(-1, 1);
    else if (turn) context.rotate((+turn * Math.PI) / 180);
    context.drawImage(source, ...box, -width / 2, -height / 2, width, height);
    context.restore();
  }
  let duration;
  function setup() {
    if (signal.aborted) return;
    ready = true;
    editor.hidden = false;
    draw();
    editor.addEventListener(
      "input",
      (e) => {
        if (e.target.id === "turn") source = rotate(bitmap, val("turn"));
        if (
          video &&
          ["start", "end"].includes(e.target.id) &&
          Number.isFinite(e.target.valueAsNumber)
        )
          video.currentTime = Math.min(
            duration,
            Math.max(0, e.target.valueAsNumber),
          );
        draw();
      },
      { signal },
    );
  }
  if (video) {
    source = video;
    url = URL.createObjectURL(file);
    let attempted = false;
    async function recover() {
      if (signal.aborted || ready) return;
      if (attempted)
        return fail(
          "This codec cannot play in this browser. Open Video Metadata to inspect its tracks.",
        );
      attempted = true;
      fail("Preparing a seekable timeline…");
      try {
        const { seekable } = await import("./kit/repair.js");
        if (signal.aborted) return;
        file = await seekable(file, signal, fail);
        if (signal.aborted) return;
        URL.revokeObjectURL(url);
        url = URL.createObjectURL(file);
        video.src = url;
      } catch (error) {
        if (!signal.aborted) fail("Could not prepare video. " + error.message);
      }
    }
    video.onerror = recover;
    video.onloadeddata = async () => {
      if (signal.aborted || ready) return;
      if (
        !attempted &&
        !Number.isFinite(video.duration) &&
        file.size <= 128 * 1024 * 1024
      )
        return recover();
      fail("");
      duration = video.duration;
      if (!Number.isFinite(duration) || duration <= 0) {
        fail("Reading recording timestamps…");
        try {
          const { Input, ALL_FORMATS, BlobSource } = await import("mediabunny");
          if (signal.aborted) return;
          const input = new Input({
            formats: ALL_FORMATS,
            source: new BlobSource(file),
          });
          try {
            duration = await input.computeDuration();
          } finally {
            input.dispose();
          }
        } catch {
          duration = video.duration;
        }
        if (signal.aborted) return;
        if (!Number.isFinite(duration) || duration <= 0)
          return fail(
            "Cannot read the recording timestamps. Check that recording has finished.",
          );
        fail("");
      }
      if ($("#end")) $("#end").value = Math.floor(duration * 1000) / 1000;
      canvas.hidden = id !== "vcrop";
      video.onseeked = () => draw();
      video.ontimeupdate = () => {
        if (!canvas.hidden) draw();
      };
      editor.onclick = (e) => {
        if (e.target.dataset.mark)
          $("#" + e.target.dataset.mark).value = video.currentTime.toFixed(2);
      };
      if (id === "video-converter" && !video.videoWidth)
        $("#container").value = "audio/mpeg";
      setup();
      if (
        ["trim", "video-converter"].includes(id) &&
        video.videoWidth &&
        !signal.aborted
      )
        timeline(video, file, editor, signal, duration);
    };
    video.src = url;
  } else
    createImageBitmap(file)
      .then((im) => {
        if (signal.aborted) {
          im.close();
          return;
        }
        source = bitmap = im;
        setup();
      })
      .catch(() => {
        if (!signal.aborted) fail("Choose a supported photo.");
      });
  async function exportFile(link, status) {
    if (!ready) throw Error("Choose a file and wait for its preview.");
    const out = document.createElement("canvas");
    if (!video || id === "still") {
      if (video) video.pause();
      draw(out, true);
      const result = await blob(out, passport ? "image/jpeg" : "image/png");
      if (signal.aborted) return;
      link(
        result,
        id + (passport ? ".jpg" : ".png"),
        "Download " + out.width + " × " + out.height,
        true,
      );
      if (passport) {
        const { PDFDocument } = await import("pdf-lib");
        const pdf = await PDFDocument.create(),
          jpg = await pdf.embedJpg(await result.arrayBuffer());
        const unit = 72 / 25.4,
          w = 100 * unit,
          h = 150 * unit,
          page = pdf.addPage([w, h]);
        const pw = (out.width * 72) / 300,
          ph = (out.height * 72) / 300,
          gap = 2 * unit;
        const nx = Math.floor((w - gap) / (pw + gap)),
          ny = Math.floor((h - gap) / (ph + gap));
        for (let i = 0; i < nx; i++)
          for (let j = 0; j < ny; j++)
            page.drawImage(jpg, {
              x: (w - nx * pw - (nx - 1) * gap) / 2 + i * (pw + gap),
              y: (h - ny * ph - (ny - 1) * gap) / 2 + j * (ph + gap),
              width: pw,
              height: ph,
            });
        const sheet = await pdf.save();
        if (!signal.aborted)
          link(
            new Blob([sheet], { type: "application/pdf" }),
            "photo-sheet.pdf",
            "Print sheet · 10 × 15 cm",
          );
      }
      return;
    }
    if (id === "trim" || id === "video-converter") {
      const [start, end] = clipBounds(
        $("#start").value,
        $("#end").value,
        duration,
      );
      video.pause();
      const controls = [...editor.querySelectorAll("input,select,button")];
      controls.forEach((c) => (c.disabled = true));
      try {
        const { convert } = await import("./kit/transcode.js");
        if (signal.aborted) return;
        const result = await convert(
          file,
          {
            start,
            end,
            format: $("#container").value,
            frameRate: val("fps") || undefined,
            bitrate: val("audioRate") * 1000,
            silent: $("#silent").checked,
          },
          status,
          signal,
        );
        if (!signal.aborted) link(result.blob, "xvo-" + id + "." + result.ext);
      } finally {
        controls.forEach((c) => (c.disabled = false));
      }
      return;
    }
    if (!window.MediaRecorder || !out.captureStream)
      throw Error("Use a browser with MediaRecorder and canvas recording.");
    const [start, end] = clipBounds(
      $("#start").value,
      $("#end").value,
      duration,
    );
    const mime = ["video/webm;codecs=vp8,opus", "video/webm", "video/mp4"].find(
      (t) => MediaRecorder.isTypeSupported(t),
    );
    if (!mime) throw Error("No supported video encoder.");
    video.pause();
    video.controls = false;
    const rate = Math.max(0.25, Math.min(4, val("rate") || 1));
    video.playbackRate = rate;
    const options = editor.querySelectorAll("input,select,button");
    options.forEach((el) => (el.disabled = true));
    try {
      if (id !== "mute" && !ctx) {
        ctx = new AudioContext();
        const node = ctx.createMediaElementSource(video);
        const bus = ctx.createMediaStreamDestination();
        node.connect(bus);
        node.connect(ctx.destination);
        stream = bus.stream;
      }
      if (ctx) await ctx.resume();
      if (Math.abs(video.currentTime - start) > 0.001 || video.seeking)
        await new Promise((resolve, reject) => {
          video.addEventListener("seeked", resolve, { once: true });
          signal.addEventListener("abort", () => reject(Error("Cancelled")), {
            once: true,
          });
          video.currentTime = start;
        });
      if (signal.aborted) return;
      draw(out, true);
      const feed = out.captureStream(val("fps") || 30);
      if (stream) feed.addTrack(stream.getAudioTracks()[0]);
      const parts = [];
      rec = new MediaRecorder(feed, {
        mimeType: mime,
        videoBitsPerSecond:
          Math.min(20, Math.max(0.1, val("mbps") || 6)) * 1000000,
      });
      const complete = new Promise((resolve, reject) => {
        rec.ondataavailable = (e) => {
          if (e.data.size) parts.push(e.data);
        };
        rec.onerror = () => reject(Error("Video encoding failed."));
        rec.onstop = resolve;
        abort = () => {
          if (rec.state !== "inactive") rec.stop();
        };
      });
      video.muted = id === "mute";
      await video.play();
      rec.start(1000);
      const tick = () => {
        if (
          video.currentTime >= end ||
          video.ended ||
          video.paused ||
          document.hidden
        ) {
          abort();
          return;
        }
        draw(out, true);
        status(
          "Exporting " +
            Math.floor(((video.currentTime - start) / (end - start)) * 100) +
            "%",
        );
        raf = requestAnimationFrame(tick);
      };
      tick();
      const hide = () => {
        if (document.hidden) abort();
      };
      document.addEventListener("visibilitychange", hide);
      try {
        await complete;
      } finally {
        document.removeEventListener("visibilitychange", hide);
        video.pause();
      }
      feed.getVideoTracks().forEach((t) => t.stop());
      if (signal.aborted) return;
      if (!parts.length || video.currentTime < end - 0.1)
        throw Error("Export interrupted. Keep the tab visible and try again.");
      let result = new Blob(parts, { type: mime });
      if (mime.includes("webm")) {
        const { default: fix } = await import("fix-webm-duration");
        result = await fix(result, Math.round(((end - start) * 1000) / rate), {
          logger: false,
        });
      }
      if (signal.aborted) return;
      link(result, "xvo-" + id + (mime.includes("webm") ? ".webm" : ".mp4"));
    } finally {
      video.pause();
      video.controls = true;
      video.playbackRate = val("speed") || 1;
      video.muted = false;
      cancelAnimationFrame(raf);
      options.forEach((el) => (el.disabled = false));
    }
  }
  return {
    exportFile,
    dispose() {
      ctrl.abort();
      editor.querySelector(".timeline")?.remove();
      abort?.();
      cancelAnimationFrame(raf);
      bitmap?.close();
      if (video) {
        video.pause();
        video.removeAttribute("src");
        video.load();
        URL.revokeObjectURL(url);
        ctx?.close();
      }
    },
  };
}
