import { canvas, encode } from "./picture.js";
import "./image-studio.css";
import "./workspace.css";

const sizes = [
  ["35 × 45 mm", 413, 531],
  ["2 × 2 in", 600, 600],
  ["30 × 40 mm", 354, 472],
  ["25 × 35 mm", 295, 413],
  ["40 × 50 mm", 472, 591],
  ["Job application · 200 × 230 px", 200, 230],
  ["Job application · 300 × 400 px", 300, 400],
  ["Exam form · 150 × 200 px", 150, 200],
  ["Profile · 600 × 600 px", 600, 600],
  ["Custom pixels", 300, 400],
];
export async function framing(host, key, files, signal, clear) {
  const portrait = key === 89;
  const im = await createImageBitmap(files[0]);
  if (signal.aborted) {
    im.close();
    signal.throwIfAborted();
  }
  host.innerHTML = `<div class="artboard"><div class="art-actions"></div><div class="mat"><div class="stage"><canvas aria-label="Live preview"></canvas></div></div><div class="image-meta" role="status"></div></div><div class="inspector"></div>`;
  const pane = host.querySelector(".inspector"),
    actions = host.querySelector(".art-actions"),
    stage = host.querySelector(".stage"),
    preview = stage.querySelector("canvas"),
    info = host.querySelector(".image-meta");
  let rotation = 0,
    flipX = false,
    flipY = false,
    x = 50,
    y = 50,
    zoom = 1,
    ratio = "Original",
    sheet = false,
    raf,
    drag;
  const add = (tag, parent, text = "") => {
    const node = document.createElement(tag);
    node.textContent = text;
    parent.append(node);
    return node;
  };
  function action(parent, label, fn) {
    const b = add("button", parent, label);
    b.onclick = () => {
      fn(b);
      refresh();
    };
    return b;
  }
  function choices(label, labels, set) {
    add("h3", pane, label);
    const row = add("div", pane);
    row.className = "segments";
    labels.forEach((v, i) => {
      const btn = action(row, v, (b) => {
        for (const c of row.children)
          c.setAttribute("aria-pressed", String(b === c));
        set(v);
      });
      btn.setAttribute("aria-pressed", String(!i));
    });
  }
  function range(label, min, max, value, set) {
    const l = add("label", pane, label),
      o = add("output", l, String(value)),
      r = add("input", l);
    r.type = "range";
    r.min = min;
    r.max = max;
    r.value = value;
    r.setAttribute("aria-label", label);
    r.oninput = () => {
      o.textContent = r.value;
      set(+r.value);
      refresh();
    };
    return (v) => {
      r.value = v;
      o.textContent = r.value;
    };
  }
  action(actions, "↶ Left", () => (rotation = (rotation + 270) % 360));
  action(actions, "↷ Right", () => (rotation = (rotation + 90) % 360));
  action(actions, "Flip horizontal", (b) =>
    b.setAttribute("aria-pressed", String((flipX = !flipX))),
  );
  action(actions, "Flip vertical", (b) =>
    b.setAttribute("aria-pressed", String((flipY = !flipY))),
  );
  const size = add("select", document.createDocumentFragment());
  let width, height;
  if (portrait) {
    add("h3", pane, "Photo size");
    pane.append(size);
    size.setAttribute("aria-label", "Photo size");
    sizes.forEach(([label], i) => size.add(new Option(label, i)));
    const custom = add("div", pane);
    custom.hidden = true;
    function number(title, defaultValue) {
      const el = add("input", add("label", custom, title));
      el.type = "number";
      el.value = defaultValue;
      el.min = 1;
      el.max = 4096;
      el.oninput = refresh;
      return el;
    }
    width = number("Width (px)", 300);
    height = number("Height (px)", 400);
    size.onchange = () => {
      custom.hidden = size.selectedIndex !== sizes.length - 1;
      refresh();
    };
    add(
      "small",
      pane,
      "Print presets use 300 pixels per inch. Check the exact dimensions required by your application.",
    );
    choices(
      "Output",
      ["Portrait", "10 × 15 cm sheet"],
      (v) => (sheet = v !== "Portrait"),
    );
  } else
    choices(
      "Crop ratio",
      ["Original", "1:1", "4:5", "16:9", "9:16", "4:3", "3:2", "2:3"],
      (v) => (ratio = v),
    );
  add("h3", pane, "Position");
  const setZoom = range("Zoom %", 100, 400, 100, (v) => (zoom = v / 100)),
    setX = range("Horizontal", 0, 100, 50, (v) => (x = v)),
    setY = range("Vertical", 0, 100, 50, (v) => (y = v));
  action(pane, "Recenter", () => {
    x = y = 50;
    zoom = 1;
    setZoom(100);
    setX(50);
    setY(50);
  });
  add(
    "small",
    pane,
    "Drag the preview to adjust the crop. Zoom in for more room to move.",
  );
  function draw(small, source = im) {
    const odd = rotation % 180 !== 0,
      W = odd ? source.height : source.width,
      H = odd ? source.width : source.height;
    let [w, h] = portrait
      ? size.selectedIndex === sizes.length - 1
        ? [+width.value, +height.value]
        : sizes[size.selectedIndex].slice(1)
      : ratio === "Original"
        ? [W, H]
        : ratio.split(":").map(Number);
    if (
      portrait &&
      ![w, h].every((n) => Number.isInteger(n) && n >= 1 && n <= 4096)
    )
      throw Error("Enter dimensions from 1 to 4096 pixels.");
    const sw = Math.min(W, (H * w) / h) / zoom,
      sh = (sw * h) / w;
    if (!portrait) {
      w = Math.max(1, Math.round(sw));
      h = Math.max(1, Math.round(sh));
    }
    if (w * h > 32000000) throw Error("Crop to 32 megapixels or less.");
    const scale = small && !sheet ? Math.min(1, 1400 / Math.max(w, h)) : 1;
    const c = canvas(
        Math.max(1, Math.round(w * scale)),
        Math.max(1, Math.round(h * scale)),
      ),
      g = c.getContext("2d");
    if (portrait) {
      g.fillStyle = "white";
      g.fillRect(0, 0, c.width, c.height);
    }
    g.scale(c.width / sw, c.height / sh);
    g.translate(W / 2 - ((W - sw) * x) / 100, H / 2 - ((H - sh) * y) / 100);
    g.scale(flipX ? -1 : 1, flipY ? -1 : 1);
    g.rotate((rotation * Math.PI) / 180);
    g.drawImage(source, -source.width / 2, -source.height / 2);
    if (small)
      info.textContent =
        w +
        " × " +
        h +
        " px · " +
        rotation +
        "° · " +
        (portrait ? "JPEG" : "PNG");
    if (!sheet) return c;
    const page = canvas(1181, 1772),
      ctx = page.getContext("2d"),
      cols = Math.floor(1181 / (w + 14)),
      rows = Math.floor(1772 / (h + 14));
    if (!cols || !rows || cols * rows > 120)
      throw Error("Choose a size that fits 1–120 photos per sheet.");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, page.width, page.height);
    ctx.strokeStyle = "#aaa";
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const left = Math.round(
            (1181 - cols * (w + 14)) / 2 + i * (w + 14) + 7,
          ),
          top = Math.round((1772 - rows * (h + 14)) / 2 + j * (h + 14) + 7);
        ctx.drawImage(c, left, top);
        ctx.strokeRect(left, top, w, h);
      }
    info.textContent += " · " + cols * rows + " copies · Print at 10 × 15 cm";
    return page;
  }
  function refresh() {
    clear();
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      try {
        const c = draw(true);
        preview.width = c.width;
        preview.height = c.height;
        stage.style.setProperty("--ratio", c.width / c.height);
        preview.getContext("2d").drawImage(c, 0, 0);
      } catch (e) {
        preview.width = 1;
        info.textContent = e.message;
      }
    });
  }
  preview.style.touchAction = "none";
  preview.style.cursor = "grab";
  preview.onpointerdown = (e) => {
    drag = [e.clientX, e.clientY, x, y];
    preview.setPointerCapture(e.pointerId);
  };
  preview.onpointermove = (e) => {
    if (!drag) return;
    const clamp = (n) => Math.round(Math.min(100, Math.max(0, n)));
    x = clamp(drag[2] - ((e.clientX - drag[0]) * 100) / preview.clientWidth);
    y = clamp(drag[3] - ((e.clientY - drag[1]) * 100) / preview.clientHeight);
    setX(x);
    setY(y);
    refresh();
  };
  preview.onpointerup = preview.onpointercancel = () => (drag = null);
  signal.addEventListener(
    "abort",
    () => {
      cancelAnimationFrame(raf);
      im.close();
    },
    { once: true },
  );
  if (files.length > 1)
    add(
      "small",
      pane,
      "Previewing the first photo. These edits apply to all " +
        files.length +
        " photos.",
    );
  refresh();
  return {
    async exportFile(send) {
      for (const [i, file] of files.entries()) {
        signal.throwIfAborted();
        const bitmap = i ? await createImageBitmap(file) : im;
        try {
          const result = draw(false, bitmap);
          send(
            await encode(result, portrait ? "image/jpeg" : "image/png", 0.96),
            sheet
              ? "print-10x15cm.jpg"
              : portrait
                ? "passport.jpg"
                : "crop-" + (i + 1) + ".png",
          );
        } finally {
          if (i) bitmap.close();
        }
      }
    },
  };
}
