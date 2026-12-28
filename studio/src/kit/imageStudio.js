import { setupPanel } from "./workspace.js";
import "./workspace.css";
import { drawImage, compress } from "./image-render.js";
import { bytes } from "../logic.js";
import "./image-studio.css";

export async function mount(host, key, files, signal, clear) {
  signal.throwIfAborted();
  if ([5, 6, 48, 89].includes(key))
    return (await import("./framing.js")).framing(
      host,
      key,
      files,
      signal,
      clear,
    );
  const shot = key === 1,
    photo = key === 0,
    editable = shot || photo,
    compare = key === 21,
    compressor = key === 2;
  const settings = {
    format: compressor ? "WebP" : "PNG",
    quality: 85,
    limit: 0,
    suffix: "",
    crop: "Original",
    panX: 50,
    panY: 50,
    background: "Gradient",
    first: "#246758",
    second: "#94dbc4",
    angle: 135,
    frame: "macOS",
    theme: "Dark",
    padding: 12,
    radius: 14,
    shadow: 50,
    spin: 0,
    tiltX: 0,
    tiltY: 0,
    aspect: "Auto",
    mode: "Move",
    color: "#ff643f",
    stroke: 3,
    size: 22,
    text: "",
    split: 50,
    zoom: 100,
    view: "Split",
  };
  const layers = [],
    redo = [],
    controls = new Map();
  for (const k of [
    "brightness",
    "contrast",
    "saturation",
    "temperature",
    "vibrance",
    "tint",
    "exposure",
    "highlights",
    "shadows",
  ])
    settings[k] = 0;
  host.innerHTML = `<div class="artboard">
 <div class="art-actions"></div>
 <div class="mat"><div class="stage"><canvas></canvas><img alt="Encoded preview" hidden></div></div>
 <div class="image-meta" role="status">Decoding image…</div>
 <div class="zoom-tools"></div></div><div class="inspector"></div>`;
  const q = (s) => host.querySelector(s),
    pane = q(".inspector"),
    stage = q(".stage"),
    preview = q("canvas"),
    overlay = q("img"),
    info = q(".image-meta"),
    actions = q(".art-actions");
  let image,
    second,
    index = 0,
    revision = 0,
    timer,
    frame,
    previewURL,
    drawing,
    drag,
    cached;
  const button = (parent, label, fn) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = label;
    b.onclick = fn;
    parent.append(b);
    return b;
  };
  function group(text) {
    const h = document.createElement("h3");
    h.textContent = text;
    pane.append(h);
  }
  function field(id, label, type = "range", min = -100, max = 100, step = 1) {
    const l = document.createElement("label");
    l.textContent = label;
    const o = document.createElement("output");
    const input = document.createElement(
      Array.isArray(type) ? "select" : "input",
    );
    input.dataset.setting = id;
    input.setAttribute("aria-label", label);
    if (Array.isArray(type))
      for (const v of type)
        input.add(new Option(v === 0 ? "Original" : String(v), v));
    else {
      input.type = type;
      if (type === "range") {
        input.min = min;
        input.max = max;
        input.step = step;
        l.append(o);
      }
    }
    const sync = () => {
      input.value = settings[id];
      if (input.hidden) input.dispatchEvent(new Event("syncChoice"));
      o.textContent = settings[id];
    };
    sync();
    controls.set(id, sync);
    input.oninput = () => {
      settings[id] =
        typeof settings[id] === "number" ? Number(input.value) : input.value;
      o.textContent = input.value;
      change(id);
    };
    l.append(input);
    pane.append(l);
    return input;
  }
  function change(id) {
    if (id === "split" && !compare) {
      stage.style.setProperty("--cut", 100 - settings.split + "%");
      overlay.style.clipPath = "inset(0 0 0 " + settings.split + "%)";
      return;
    }
    if (id === "zoom") {
      stage.style.width =
        "min(" +
        settings.zoom +
        "%," +
        settings.zoom * 0.47 +
        "vh * var(--ratio))";
      return;
    }
    if (id === "mode") {
      preview.style.touchAction = settings.mode === "Move" ? "auto" : "none";
      return;
    }
    if (id === "format")
      q('[data-setting="quality"]').parentElement.hidden =
        settings.format === "PNG";
    cached = null;
    if (compressor)
      for (const el of pane.querySelectorAll(".compression-stats b"))
        el.textContent = "…";
    revision++;
    clear();
    clearTimeout(timer);
    overlay.hidden = true;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      try {
        paint();
      } catch (e) {
        info.textContent = e.message;
      }
    });
  }
  if (editable) {
    button(actions, "Undo", () => {
      if (layers.length) redo.push(layers.pop());
      change();
    });
    button(actions, "Redo", () => {
      if (redo.length) layers.push(redo.pop());
      change();
    });
    button(actions, "Clear marks", () => {
      layers.length = redo.length = 0;
      change();
    });
    const hint = document.createElement("small");
    hint.textContent = "Choose a mark and drag on the preview.";
    actions.append(hint);
  }
  if (files.length > 1 && !compare) {
    const pick = document.createElement("select");
    pick.setAttribute("aria-label", "Preview image");
    files.forEach((file, i) => pick.add(new Option(file.name, i)));
    pick.onchange = async () => {
      try {
        const selected = +pick.value,
          bitmap = await createImageBitmap(files[selected]);
        if (signal.aborted || selected !== +pick.value) {
          bitmap.close();
          return;
        }
        image.close();
        image = bitmap;
        index = selected;
        change();
      } catch (e) {
        info.textContent = e.message;
      }
    };
    actions.append(pick);
    const step = (n) => {
      pick.selectedIndex =
        (pick.selectedIndex + n + files.length) % files.length;
      pick.onchange();
    };
    button(actions, "Previous", () => step(-1));
    button(actions, "Next", () => step(1));
    document.addEventListener(
      "keydown",
      (e) => {
        if (e.target.matches("input,select,textarea")) return;
        if (e.key === "ArrowRight") step(1);
        if (e.key === "ArrowLeft") step(-1);
      },
      { signal },
    );
  }
  if (compressor || compare) {
    group("Compare");
    if (compare) field("view", "View", ["Split", "Difference"]);
    field("split", "Original / result", "range", 0, 100);
  }
  if (photo) {
    group("Crop");
    field("crop", "Ratio", ["Original", "1:1", "4:3", "16:9", "4:5", "9:16"]);
    field("panX", "Horizontal", "range", 0, 100);
    field("panY", "Vertical", "range", 0, 100);
    group("Light");
    field("exposure", "Exposure", "range", -3, 3, 0.1);
    for (const id of [
      "brightness",
      "contrast",
      "highlights",
      "shadows",
      "saturation",
      "vibrance",
      "temperature",
      "tint",
    ]) {
      if (id === "saturation") group("Color");
      field(id, id[0].toUpperCase() + id.slice(1));
    }
  }
  if (shot) {
    group("Background");
    field("background", "Style", ["Gradient", "Solid", "Blur", "None"]);
    const swatches = document.createElement("div");
    swatches.className = "swatches";
    pane.append(swatches);
    for (const [a, b] of [
      ["#246758", "#94dbc4"],
      ["#663dc7", "#65c7ed"],
      ["#e2493e", "#ffcc78"],
      ["#112036", "#6073af"],
      ["#bb4b77", "#f5c6ce"],
    ]) {
      const choice = button(swatches, "", () => {
        Object.assign(settings, {
          first: a,
          second: b,
          background: "Gradient",
        });
        for (const id of ["first", "second", "background"]) controls.get(id)();
        change();
      });
      choice.style.background = "linear-gradient(135deg," + a + "," + b + ")";
      choice.setAttribute("aria-label", "Gradient " + a + " to " + b);
    }
    field("first", "Base", "color");
    field("second", "Accent", "color");
    field("angle", "Angle", "range", 0, 360);
    group("Frame");
    field("frame", "Window", ["None", "macOS", "Windows", "Browser"]);
    field("theme", "Theme", ["Dark", "Light"]);
    field("radius", "Corner radius", "range", 0, 80);
    field("padding", "Padding %", "range", 0, 55);
    field("shadow", "Shadow", "range", 0, 100);
    field("aspect", "Canvas", ["Auto", "16:9", "4:3", "1:1", "4:5", "9:16"]);
    group("Transform");
    field("spin", "Rotate", "range", -45, 45, 0.5);
    field("tiltX", "Horizontal skew", "range", -30, 30);
    field("tiltY", "Vertical skew", "range", -30, 30);
  }
  if (editable) {
    group("Annotations");
    const mode = field("mode", "Tool", [
      "Move",
      "Pen",
      "Arrow",
      "Line",
      "Box",
      "Circle",
      "Cover",
      "Text",
    ]);
    field("color", "Ink", "color");
    field("stroke", "Stroke", "range", 1, 20);
    field("text", "Text", "text");
    field("size", "Text size", "range", 8, 90);
    const pen = button(actions, "Draw", () => {
      mode.value = "Pen";
      mode.dispatchEvent(new Event("input"));
      mode.scrollIntoView({ block: "nearest" });
    });
    pen.title = "Draw freehand";
    function point(e) {
      const r = preview.getBoundingClientRect();
      return [
        Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)),
        Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)),
      ];
    }
    preview.onpointerdown = (e) => {
      if (settings.mode === "Move") {
        const mat = q(".mat");
        drag = [e.clientX + mat.scrollLeft, e.clientY + mat.scrollTop];
        preview.setPointerCapture(e.pointerId);
        return;
      }
      if (settings.mode === "Text" && !settings.text) {
        q('[data-setting="text"]').focus();
        return;
      }
      const [x, y] = point(e);
      const { mode, color, stroke, text, size } = settings;
      drawing = { mode, color, stroke, text, size, x, y, u: x, v: y, path: [] };
      layers.push(drawing);
      redo.length = 0;
      preview.setPointerCapture(e.pointerId);
      change();
    };
    preview.onpointermove = (e) => {
      if (drag) {
        q(".mat").scrollTo(drag[0] - e.clientX, drag[1] - e.clientY);
        return;
      }
      if (!drawing) return;
      const [u, v] = point(e);
      Object.assign(drawing, { u, v });
      if (drawing.mode === "Pen") drawing.path.push([u, v]);
      change();
    };
    preview.onlostpointercapture = () => {
      drawing = null;
      drag = null;
    };
  }
  group("Output");
  field("format", "Format", ["PNG", "JPEG", "WebP", "AVIF"]);
  field("quality", "Quality %", "range", 1, 100).parentElement.hidden =
    settings.format === "PNG";
  field(
    "limit",
    "Maximum edge (px)",
    [0, 4096, 2560, 1920, 1280, 800, 512, 256],
  );
  if (!editable) field("suffix", "File suffix", "text");
  if (!compare || files.length < 2)
    button(
      actions,
      compare || files.length > 1 || compressor || key === 3
        ? "Add files"
        : "Replace",
      () => document.querySelector("#files").click(),
    );
  const zoom = q(".zoom-tools");
  for (const [name, value] of [
    ["−", -1],
    ["Fit", 100],
    ["2×", 200],
    ["4×", 400],
    ["+", 1],
  ])
    button(zoom, name, () => {
      settings.zoom = Math.min(
        800,
        Math.max(
          25,
          Math.abs(value) === 1 ? settings.zoom + value * 25 : value,
        ),
      );
      change("zoom");
    });
  const save = button(
    actions,
    key === 3
      ? "Convert " + files.length + " image" + (files.length === 1 ? "" : "s")
      : "Export",
    () => {
      const run = document.querySelector("#run");
      if (!run.disabled) run.click();
    },
  );
  save.className = "primary";
  setupPanel(host, editable, compressor);
  function render(im, small) {
    const c = drawImage(im, key, settings, layers, small);
    if (compare && settings.view === "Split" && !small) {
      const ctx = c.getContext("2d");
      ctx.save();
      ctx.beginPath();
      ctx.rect((c.width * settings.split) / 100, 0, c.width, c.height);
      ctx.clip();
      ctx.drawImage(second, 0, 0, c.width, c.height);
      ctx.restore();
    }
    if (compare && settings.view === "Difference") {
      const ctx = c.getContext("2d");
      ctx.globalCompositeOperation = "difference";
      ctx.drawImage(second, 0, 0, c.width, c.height);
      ctx.globalCompositeOperation = "source-over";
    }
    return c;
  }
  async function encode(im) {
    const c = render(im, false);
    const blob = await compress(c, settings.format, settings.quality);
    return { blob, width: c.width, height: c.height };
  }
  function paint() {
    if (!image || signal.aborted || (compare && !second)) return;
    const c = compressor
      ? drawImage(
          image,
          key,
          { ...settings, limit: 0, format: "PNG" },
          [],
          true,
        )
      : render(image, true);
    preview.width = c.width;
    preview.height = c.height;
    preview.getContext("2d").drawImage(c, 0, 0);
    stage.style.aspectRatio = c.width + "/" + c.height;
    stage.style.setProperty("--ratio", String(c.width / c.height));
    info.textContent =
      image.width +
      " × " +
      image.height +
      " · " +
      bytes(files[index].size) +
      (editable ? " · " + layers.length + " marks" : "");
    if (compare && settings.view === "Split") {
      const ctx = preview.getContext("2d");
      ctx.save();
      ctx.beginPath();
      ctx.rect((c.width * settings.split) / 100, 0, c.width, c.height);
      ctx.clip();
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.drawImage(second, 0, 0, c.width, c.height);
      ctx.restore();
    }
    if (!compressor) return;
    const token = revision;
    timer = setTimeout(async () => {
      try {
        const result = await encode(image);
        if (token !== revision || signal.aborted) return;
        cached = result;
        URL.revokeObjectURL(previewURL);
        previewURL = URL.createObjectURL(result.blob);
        overlay.src = previewURL;
        overlay.hidden = false;
        change("split");
        const savings = Math.round(
          100 * (1 - result.blob.size / files[index].size),
        );
        const stats = pane.querySelectorAll(".compression-stats b");
        stats[0].textContent = bytes(files[index].size);
        stats[1].textContent = bytes(result.blob.size);
        stats[2].textContent = savings + "%";
        info.textContent =
          bytes(files[index].size) +
          " → " +
          bytes(result.blob.size) +
          " · " +
          (savings >= 0 ? savings + "% smaller" : -savings + "% larger") +
          " · " +
          result.width +
          " × " +
          result.height;
      } catch (e) {
        if (token === revision) info.textContent = e.message;
      }
    }, 250);
  }
  signal.addEventListener(
    "abort",
    () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      image?.close();
      second?.close();
      URL.revokeObjectURL(previewURL);
    },
    { once: true },
  );
  if (compare && files.length !== 2) throw Error("Choose two images.");
  image = await createImageBitmap(files[0]);
  if (signal.aborted) {
    image.close();
    signal.throwIfAborted();
  }
  if (compare) {
    second = await createImageBitmap(files[1]);
    if (signal.aborted) {
      second.close();
      signal.throwIfAborted();
    }
  }
  paint();
  return {
    async exportFile(link) {
      const batch = compressor || key === 3;
      const selected = batch ? files : [files[index]];
      const names = new Set();
      host.inert = true;
      try {
        for (const file of selected) {
          signal.throwIfAborted();
          const im =
            file === files[index] ? image : await createImageBitmap(file);
          try {
            const result = im === image && cached ? cached : await encode(im);
            signal.throwIfAborted();
            const ext = result.blob.type.split("/")[1],
              stem =
                file.name.replace(/\.[^.]+$/, "") +
                settings.suffix.replace(/[^\w.-]/g, "_");
            let name = stem + "." + ext,
              i = 2;
            while (names.has(name)) name = stem + "-" + i++ + "." + ext;
            names.add(name);
            link(result.blob, name);
          } finally {
            if (im !== image) im.close();
          }
        }
      } finally {
        host.inert = false;
      }
      if (!signal.aborted) {
        const output = document.querySelector("#out");
        output.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    },
  };
}
