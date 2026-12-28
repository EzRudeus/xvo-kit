import { identify } from "./kit/file-kind.js";
import { audioIds, audioUI, mountAudio } from "./audio.js";
import {
  createElement,
  Download,
  Copy,
  ArrowUp,
  ArrowDown,
  X,
  Upload,
  ImageDown,
  FileText,
  Film,
  Music,
  ArrowUpRight,
} from "lucide";
import { tools as tool, form, perform } from "./kit/registry.js";
import { controls } from "./controls";
import { run } from "./process";
import { mediaIds, mediaUI, mount } from "./media";
import { bytes, convert, route } from "./logic";
const $ = (q) => document.querySelector(q),
  esc = (s) =>
    String(s)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
const icon = (i) =>
  createElement(i, {
    width: 19,
    height: 19,
    "stroke-width": 1.7,
    "aria-hidden": true,
  }).outerHTML;
export const get = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem("xvo:" + key)) ?? fallback;
  } catch {
    return fallback;
  }
};
export const put = (key, value) => {
  try {
    localStorage.setItem("xvo:" + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
};
const fileTools = [
  ...tool.filter((t) => t.accept).map((t) => t.id),
  "image",
  "album",
  "merge",
  "split",
  "rotate",
  "csv",
  "json",
  "jcsv",
  "zip",
  "unzip",
  "hash",
  ...mediaIds,
  ...audioIds,
];
const choices = {
  ...Object.fromEntries(
    tool.filter((t) => t.accept).map((t) => [t.id, t.accept]),
  ),
  "video-converter": "audio/*,video/*",
  atrim: "audio/*",
  wav: "audio/*",
  gain: "audio/*",
  image: "image/*",
  album: "image/*",
  crop: "image/*",
  passport: "image/*",
  merge: ".pdf",
  split: ".pdf",
  rotate: ".pdf",
  csv: ".csv",
  json: ".json",
  jcsv: ".json",
  unzip: ".zip",
};
const actions = {
  atrim: "Export WAV",
  wav: "Export WAV",
  gain: "Export WAV",
  image: "Convert images",
  merge: "Merge PDFs",
  split: "Extract pages",
  album: "Create PDF",
  rotate: "Rotate PDF",
  unzip: "Inspect archive",
  zip: "Build ZIP",
  still: "Save frame",
  trim: "Export clip",
  mute: "Export muted video",
  vcrop: "Export video",
  passport: "Create photo",
  crop: "Export image",
  qr: "Generate QR",
  hash: "Calculate checksum",
  uuid: "Generate IDs",
  contrast: "Check contrast",
  words: "Count words",
};
let active = "",
  files = [],
  pending = [],
  epoch = 0,
  urls = [],
  editor;
const multi = (id) =>
  !id ||
  tool.find((t) => t.id === id)?.multi ||
  ["image", "album", "merge", "zip", "hash"].includes(id);
const status = (text) => {
  $("#status").textContent = text;
};
function promptFor(t) {
  if (t.key === 370) return "Select a folder";
  const explicit = {
    0: "Drop a photo to edit",
    1: "Drop a screenshot to frame",
    2: "Drop an image to compress",
    3: "Drop images to convert",
    4: "Drop images to resize",
    5: "Drop an image to crop",
    6: "Drop an image to rotate",
    7: "Drop an image to inspect",
    88: "Drop images to make a PDF",
    93: "Drop PDFs to merge",
    95: "Drop a PDF to split",
    515: "Drop a video to inspect",
    516: "Drop a video to extract frames",
    517: "Drop a video to make thumbnails",
    518: "Drop a video to make a GIF",
    521: "Drop a video to extract audio",
    524: "Drop a video to trim",
    525: "Drop a video to crop",
    526: "Drop a video to compress",
    527: "Drop a video to resize",
    528: "Drop a video to mute",
    549: "Drop a video to rotate",
    550: "Drop a video to change speed",
    551: "Drop video or audio to convert",
  };
  const type = choices[t.id];
  const nouns = {
    "image/*": ["an image", "images"],
    ".pdf": ["a PDF", "PDFs"],
    "audio/*": ["audio", "audio files"],
    "video/*": ["a video", "videos"],
    ".zip": ["a ZIP archive", "ZIP archives"],
  };
  return (
    explicit[t.key] ||
    "Drop " +
      (nouns[type] || ["a file", "files"])[multi(t.id) ? 1 : 0] +
      " here"
  );
}
export const drop = (home = false) =>
  home
    ? '<div class="drop universal" id="drop"><small>Universal drop</small><label for="files"><strong>＋</strong><b>Drop anything</b>We’ll suggest tools for your file.</label><input id="files" type="file" multiple><label class="pick" for="files">Choose file</label><button type="button" id="pasteFile">Paste · Ctrl V</button><p role="status"></p></div>'
    : '<div class="drop" id="drop"><label for="files">' +
      icon(
        {
          Images: ImageDown,
          PDF: FileText,
          Media: current.accept?.includes?.("audio") ? Music : Film,
        }[current.group] || Upload,
      ) +
      "<strong>" +
      esc(promptFor(current)) +
      "</strong><small>" +
      esc(current.desc) +
      "</small>" +
      "<em><b>" +
      (active
        ? current?.key === 370
          ? "Choose folder"
          : multi(active)
            ? "Choose files"
            : "Choose file"
        : "Drop files or browse") +
      "</b>" +
      (current.key === 370 ? "" : " or paste <kbd>Ctrl</kbd> <kbd>V</kbd>") +
      "</em><span>" +
      (active ? "Your files stay on this device" : "We’ll suggest a tool") +
      '</span></label><input id="files" type="file" ' +
      (current?.key === 370 ? "webkitdirectory " : "") +
      (multi(active) ? "multiple" : "") +
      ' accept="' +
      (choices[active] || (mediaIds.includes(active) ? "video/*" : "")) +
      '"></div>';
function clear() {
  epoch++;
  urls.forEach(URL.revokeObjectURL);
  urls = [];
  $("#out")?.replaceChildren();
  if ($("#run")) $("#run").disabled = false;
  status("");
}
let current;
export function render(t = current) {
  clearTimeout(previewTimer);
  clearInterval(clockTick);
  current = t;
  editor?.dispose();
  editor = null;
  epoch++;
  urls.forEach(URL.revokeObjectURL);
  urls = [];

  active = t?.id || "";
  files = pending;
  pending = [];
  if (!t) return;
  const message = '<div id="status" role="status"></div>';
  const media = mediaIds.includes(active);
  $("#workbench").innerHTML =
    '<section class="panel"><small>' +
    t.group +
    "</small><h1>" +
    esc(t.name) +
    "</h1><p>" +
    esc(t.desc) +
    "</p>" +
    (fileTools.includes(active) ? drop() + '<div id="queue"></div>' : "") +
    (isStudio(t)
      ? '<div id="imageStudio"></div>'
      : active === "hash"
        ? '<div class="row"><label>Algorithm<select id="hashMode"><option>SHA-256</option><option>SHA-384</option><option>SHA-512</option><option>SHA-1</option></select></label><label>Expected digest (optional)<input id="expected"></label></div>'
        : audioIds.includes(active)
          ? audioUI(active)
          : media
            ? mediaUI(active)
            : t.engine
              ? '<div class="tool-fields">' + form(t, esc) + "</div>"
              : controls(active, get, esc)) +
    '<div id="live"></div><div class="row"><button class="primary" id="run">' +
    (actions[active] ||
      {
        141: "Unlock PDF",
        142: "Protect PDF",
        143: "Change password",
        144: "Apply permissions",
        94: "Split PDF",
        179: "Inspect token",
        89: "Save PDF",
        90: "Save PDF",
        103: "Sign PDF",
      }[t.key] ||
      {
        text: "Update output",
        calc: "Calculate",
        picture: "Create image",
        pdf: "Process PDF",
      }[t.engine] ||
      t.name) +
    " " +
    icon(ArrowUpRight) +
    '</button><button id="reset">Reset</button></div>' +
    message +
    '<div id="out"></div></section>';
  const panel = $("#workbench .panel");
  panel.dataset.engine = isStudio(t) ? "studio" : t.engine || active;
  if (isStudio(t))
    $("#run").textContent = t.key === 3 ? "Convert images" : "Export image";
  if (
    t.accept ||
    media ||
    audioIds.includes(active) ||
    ["image", "merge", "album", "split", "rotate", "zip", "unzip"].includes(
      active,
    )
  )
    panel.classList.add("needs-file");
  if (t.engine === "picture" && t.accept === "image/*") {
    const quality = [...panel.querySelectorAll("label")].find((l) =>
      l.textContent.startsWith("Quality"),
    );
    const number = quality?.querySelector('input[type="number"]');
    if (number) {
      const slider = document.createElement("input");
      slider.type = "range";
      slider.min = "1";
      slider.max = "100";
      slider.value = number.value;
      slider.setAttribute("aria-label", "Quality slider");
      slider.oninput = () => (number.value = slider.value);
      number.oninput = () => (slider.value = number.value);
      quality.append(slider);
    }
  }
  if (
    (t.engine === "text" || t.engine === "calc") &&
    $(".tool-fields")?.children.length &&
    !t.accept
  ) {
    panel.classList.add("transform");
    const bar = document.createElement("div");
    bar.className = "row text-actions";
    bar.innerHTML = "<b>Input</b>";
    const area = panel.querySelector("textarea");
    if (area) {
      const count = document.createElement("small");
      function measure() {
        count.textContent = area.value.length + " characters";
      }
      measure();
      area.oninput = measure;
      const clearText = document.createElement("button");
      clearText.textContent = "Clear";
      clearText.onclick = () => {
        area.value = "";
        area.dispatchEvent(new Event("input", { bubbles: true }));
        area.focus();
      };
      bar.append(count, clearText);
    }
    $(".tool-fields").before(bar);
    const label = document.createElement("strong");
    label.className = "output-title";
    label.textContent = "Output";
    $("#out").before(label);
  }
  if (active === "image")
    $("#format").value = get("recipe", {}).format || "image/webp";
  if (active === "words") {
    panel.classList.add("counter");
    const area = $("#text");
    const label = panel.querySelector("label[for=text]");
    const sheet = document.createElement("section");
    sheet.className = "sheet";
    area.before(sheet);
    sheet.innerHTML =
      '<div class="caption"><label for="text">Text</label><label title="Open file">Open file<input type="file" accept="text/*"></label><button>Clear</button></div>';
    label.remove();
    sheet.append(area);
    sheet.querySelector("button").onclick = () => {
      area.value = "";
      area.dispatchEvent(new Event("input", { bubbles: true }));
      area.focus();
    };
    sheet.querySelector("input").onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const data = await file.text();
      if (area.isConnected) {
        area.value = data;
        area.dispatchEvent(new Event("input", { bubbles: true }));
      }
      e.target.value = "";
    };
    $("#live").insertAdjacentHTML(
      "afterend",
      '<label class="speed">Reading speed (words per minute)<input type="number" id="speed" value="220" min="1"></label>',
    );
  }
  if (t.key === 430 || t.key === 487) {
    const display = document.createElement("p");
    $("#arg0").after(display);
    const refresh = () => {
      const v = $("#arg0")?.value || "";
      if (t.key === 430) {
        const ms = Date.parse(v) - Date.now(),
          s = Math.floor(Math.abs(ms) / 1000);
        display.textContent = Number.isFinite(s)
          ? Math.floor(s / 86400) +
            "d " +
            Math.floor((s / 3600) % 24) +
            "h " +
            Math.floor((s / 60) % 60) +
            "m " +
            (s % 60) +
            "s " +
            (ms < 0 ? "elapsed" : "remaining")
          : "";
      } else {
        const count = Array.from(v).length;
        display.textContent =
          Object.entries({
            X: 280,
            Instagram: 2200,
            LinkedIn: 3000,
            TikTok: 4000,
            YouTube: 5000,
            SMS: 160,
          })
            .map(([name, n]) => name + " " + count + "/" + n)
            .join(" · ") + " (approximate)";
      }
    };
    $("#arg0").addEventListener("input", refresh);
    if (t.key === 430) clockTick = setInterval(refresh, 1000);
    refresh();
  }
  if ([375, 398].includes(t.key)) {
    const history = document.createElement("div");
    history.className = "row";
    history.id = "localHistory";
    $(".tool-fields").after(history);
    let memory = 0;
    for (const op of ["M+", "MR", "MC", "Clear history"]) {
      const b = document.createElement("button");
      b.textContent = op;
      b.onclick = () => {
        if (op === "M+") memory += Number($("#out pre")?.textContent) || 0;
        if (op === "MC") memory = 0;
        if (op === "MR") {
          $("#arg1").value = memory;
          $("#arg1").dispatchEvent(new Event("input", { bubbles: true }));
        }
        if (op === "Clear history")
          history.querySelectorAll("[data-value]").forEach((el) => el.remove());
        b.title = "Memory " + memory;
      };
      history.append(b);
    }
  }
  if (files.length) queue();
  preview();
}
const isStudio = (t) => [0, 1, 2, 3, 21, 46].includes(t?.key);
function queue() {
  clear();
  editor?.dispose();
  editor = null;
  const box = $("#queue");
  $("#drop").classList.toggle("loaded", files.length > 0);
  box.innerHTML = files
    .map(
      (f, i) =>
        '<div class="item"><span>' +
        esc(f.name) +
        " <small>" +
        bytes(f.size) +
        "</small></span>" +
        [
          ["up", ArrowUp, i > 0],
          ["down", ArrowDown, i < files.length - 1],
          ["remove", X, true],
        ]
          .map(([name, img, ok]) =>
            ok
              ? '<button data-move="' +
                name +
                '" data-index="' +
                i +
                '" aria-label="' +
                name +
                " " +
                esc(f.name) +
                '">' +
                icon(img) +
                "</button>"
              : "",
          )
          .join("") +
        "</div>",
    )
    .join("");
  if (isStudio(current)) {
    const host = $("#imageStudio");
    host.replaceChildren();
    if (!files.length) return;
    const controller = new AbortController(),
      snapshot = [...files],
      key = current.key;
    const work = import("./kit/imageStudio.js").then((m) =>
      m.mount(host, key, snapshot, controller.signal, clear),
    );
    work.catch((e) => {
      if (!controller.signal.aborted) status(e.message);
    });
    editor = {
      dispose: () => controller.abort(),
      exportFile: async (link) => {
        const studio = await work;
        await studio.exportFile(link);
      },
    };
    return;
  }
  if (files.length) {
    const options =
      suggestions(files).label === "Video"
        ? suggestions(files).options.filter((t) => t.id !== active)
        : tool.filter(
            (t) =>
              !t.engine &&
              t.id !== active &&
              ((choices[t.id] && choices[active] === choices[t.id]) ||
                (t.group === "Video" &&
                  mediaIds.includes(active) &&
                  !choices[active])),
          );
    if (
      options.length &&
      (!current.engine || suggestions(files).label === "Video")
    )
      box.insertAdjacentHTML(
        "beforeend",
        '<div class="row">' +
          options
            .map(
              (t) => '<button data-send="' + t.id + '">' + t.name + "</button>",
            )
            .join("") +
          "</div>",
      );
  }
  if ([89, 90].includes(current.key)) {
    document.querySelector(".paper")?.remove();
    if (files.length) {
      const host = document.createElement("div");
      host.className = "paper";
      box.after(host);
      const file = files[0];
      const controller = new AbortController();
      const work = import("./kit/paper.js").then((m) =>
        m.openPaper(host, file, controller.signal, clear),
      );
      work.catch((e) => {
        if (host.isConnected) status(e.message);
      });
      editor = {
        dispose: () => controller.abort(),
        exportFile: async (link) => {
          const paper = await work;
          await paper.save(link);
        },
      };
    }
  }
  if ($(".editor")) {
    $(".editor").hidden = true;
    if (files.length)
      editor = (audioIds.includes(active) ? mountAudio : mount)(
        active,
        files[0],
        status,
      );
  }
  if ($("#text")) $("#text").disabled = !!files.length;
  schedulePreview();
}
let previewTimer, clockTick;
function schedulePreview() {
  clearTimeout(previewTimer);
  const version = epoch;
  if (
    isStudio(current) ||
    files.length !== 1 ||
    files[0].size > 12582912 ||
    ![0, 1, 2, 3, 4, 6, 8, 9].includes(current?.key)
  )
    return;
  previewTimer = setTimeout(() => {
    if (version === epoch && current) execute();
  }, 420);
}
const detected = new WeakMap();
function suggestions(list) {
  const first = list[0];
  const kind =
    (list.length === 1 && detected.get(first)?.[0]) ||
    (list.length === 1 &&
    /\.(mkv|avi|m2ts|3gp|mpg|mpeg|ogv|flv|wmv)$/i.test(first.name)
      ? "trim"
      : route(list));
  const menu = {
    trim: [
      "Video",
      "still",
      "video-to-gif",
      "video-metadata",
      "trim",
      "compress-video",
      "extract-audio-from-video",
      "video-converter",
      "vcrop",
      "resize-video",
      "mute",
      "rotate-flip-video",
      "change-video-speed",
      "video-thumbnails",
    ],
    heic: ["Image", tool.find((t) => t.key === 62)?.id, "hash"],
    image: [
      "Image",
      "image",
      "crop",
      "passport",
      "image-compressor",
      "image-resizer",
      "image-converter",
      "image-metadata",
      "photo-editor",
      "album",
    ],
    atrim: [
      "Audio",
      "atrim",
      "gain",
      "wav",
      "audio-inspector",
      "waveform-viewer",
      "video-converter",
    ],
    split: ["PDF", "split", "rotate", "merge"],
    merge: ["PDFs", "merge", "zip"],
    unzip: ["Archive", "unzip", "hash"],
    csv: ["CSV", "csv", "hash"],
    json: ["JSON", "jcsv", "hash"],
    zip: ["File", "zip", "hash"],
  };
  const [label, ...ids] = menu[kind] || menu.zip;
  return {
    label,
    options: ids
      .map((id) => tool.find((t) => t.id === id))
      .filter(
        (t) =>
          t && fileTools.includes(t.id) && (list.length === 1 || multi(t.id)),
      ),
  };
}

let selection = 0;
async function choose(list) {
  const box = $("#chooser");
  if (!box) return;
  const request = ++selection;
  if (list.length === 1) {
    const header = await identify(list[0]).catch(() => null);
    if (request !== selection || !box.isConnected) return;
    if (header) detected.set(list[0], header);
  }
  const { label, options } = suggestions(list);
  const first = list[0];
  const format =
    detected.get(first)?.[1] ||
    first.name.split(".").pop().toUpperCase().slice(0, 12);
  const names = {
    still: "Extract frames",
    "video-to-gif": "Make GIF",
    "video-metadata": "Inspect video",
    trim: "Trim",
    "compress-video": "Compress",
    "extract-audio-from-video": "Extract audio",
  };
  box.innerHTML =
    '<div><button aria-label="Clear selection">×</button><b>' +
    label +
    " detected</b><h3>" +
    esc(first.name) +
    (list.length > 1 ? " +" + (list.length - 1) : "") +
    "</h3><small>" +
    esc(format) +
    " · " +
    bytes(list.reduce((sum, f) => sum + f.size, 0)) +
    "</small><p>Processed locally in this tab.</p></div><div><small>Open with</small>" +
    options
      .map(
        (t) =>
          '<button data-open="' +
          t.id +
          '"><strong>' +
          esc(names[t.id] || t.name) +
          "</strong><small>" +
          esc(names[t.id] ? t.name : t.desc) +
          "</small>" +
          icon(ArrowUpRight) +
          "</button>",
      )
      .join("") +
    "</div>";
  box.hidden = false;
  $("#drop").parentElement.hidden = true;
  box.onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    selection++;
    box.onclick = null;
    box.hidden = true;
    $("#drop").parentElement.hidden = false;
    if (!b.dataset.open) return $("#files").focus();
    pending = list;
    location.hash = b.dataset.open;
  };
  box.querySelector("[data-open]")?.focus();
}

function accept(list) {
  if (!list.length) return;
  if (!active) {
    choose(list);
    return;
  }
  if (!fileTools.includes(active)) return;
  if (!multi(active) && list.length > 1)
    return status("Choose one file for this tool.");
  files = multi(active) ? files.concat(list) : list;
  queue();
}
function link(blob, name, label = name, preview = false) {
  const url = URL.createObjectURL(blob);
  urls.push(url);
  const el = document.createElement("div");
  el.className = "item";
  if (preview) {
    const img = document.createElement("img");
    img.src = url;
    img.alt = name;
    el.append(img);
  }
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.innerHTML = icon(Download) + esc(label) + " · " + bytes(blob.size);
  el.append(a);
  $("#out").append(el);
}
function output(text, name = "output.txt", type = "text/plain") {
  const history = $("#localHistory");
  if (history && Number.isFinite(Number(text))) {
    const b = document.createElement("button");
    b.dataset.value = text;
    b.textContent = $("#arg0").value + " → " + text;
    b.onclick = () => {
      $("#arg1").value = text;
      $("#arg1").dispatchEvent(new Event("input", { bubbles: true }));
    };
    history.append(b);
    if (history.children.length > 14)
      history.querySelector("[data-value]").remove();
  }
  const pre = document.createElement("pre");
  pre.textContent =
    text.length > 150000
      ? text.slice(0, 150000) +
        "\n… Preview truncated. Download for the full result."
      : text;
  const copy = document.createElement("button");
  copy.innerHTML = icon(Copy) + "Copy result";
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(text);
      status("Copied.");
    } catch {
      status("Clipboard blocked. Select the text manually.");
    }
  };
  if (current?.key === 512) {
    const grid = document.createElement("div");
    grid.className = "metrics";
    for (const [label, value] of Object.entries(JSON.parse(text))) {
      const field = document.createElement("div"),
        title = document.createElement("small"),
        data = document.createElement("b");
      title.textContent = label;
      data.textContent = value;
      field.append(title, data);
      grid.append(field);
    }
    $("#out").append(grid, copy);
  } else {
    if ([267, 268, 269].includes(current?.key)) {
      const preview = document.createElement("iframe");
      preview.setAttribute("sandbox", "");
      preview.title = "Preview";
      preview.srcdoc =
        '<meta http-equiv="Content-Security-Policy" content="default-src &apos;none&apos;; img-src data:"><body>' +
        text;
      $("#out").append(preview);
    }
    $("#out").append(pre, copy);
  }
  link(new Blob([text], { type }), name);
}
function preview() {
  if (active === "contrast")
    $("#live").innerHTML =
      '<div class="sample" style="background:' +
      $("#bg").value +
      ";color:" +
      $("#fg").value +
      '">Readable text · ' +
      $("#fg").value +
      "</div>";
  if (active === "words") {
    const t = $("#text").value;
    const words = t.match(/\S+/gu) || [],
      count = words.length;
    const speed = Math.max(1, +$("#speed").value || 220);
    const sentences = t.trim()
      ? t
          .trim()
          .split(/[.!?]+(?:\s+|$)/)
          .filter(Boolean).length
      : 0;
    const freq = new Map();
    let longest = "";
    for (const word of words) {
      if (word.length > longest.length) longest = word;
      const normal = word
        .toLowerCase()
        .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
      if (normal) freq.set(normal, (freq.get(normal) || 0) + 1);
    }
    const common = /^(the|a|an|and|or|to|is|in|of|for|on|it|with|this|that)$/i;
    const top = [];
    for (const pair of freq) {
      if (common.test(pair[0]) || (top.length === 5 && pair[1] <= top[4][1]))
        continue;
      top.push(pair);
      top.sort((a, b) => b[1] - a[1]);
      if (top.length > 5) top.pop();
    }
    const chars = Array.from(t).length,
      letters = Array.from(t.replace(/\s/g, "")).length;
    const stats = (rows) =>
      rows
        .map(
          ([n, label]) =>
            "<div><strong>" + esc(n) + "</strong> " + label + "</div>",
        )
        .join("");
    $("#live").innerHTML =
      "<b>Counts</b>" +
      stats([
        [count, "words"],
        [chars, "characters"],
        [letters, "without spaces"],
        [sentences, "sentences"],
        [t.trim() ? t.trim().split(/\n\s*\n/).length : 0, "paragraphs"],
        [t ? t.split(/\r?\n/).length : 0, "lines"],
        [freq.size, "unique words"],
        [new TextEncoder().encode(t).length, "bytes (UTF-8)"],
      ]) +
      "<b>Readability</b>" +
      stats([
        [Math.ceil((count * 60) / speed) + " sec", "reading time"],
        [Math.ceil((count * 60) / 150) + " sec", "speaking time"],
        [
          (count / Math.max(1, sentences)).toFixed(1) + " words",
          "avg sentence",
        ],
        [(letters / Math.max(1, count)).toFixed(1) + " chars", "avg word"],
        [longest.slice(0, 60) || "—", "longest word"],
      ]) +
      "<b>Most frequent words</b>" +
      stats(top.map(([word, n]) => [n, esc(word.slice(0, 60))]));
  }
}
async function execute() {
  clear();
  const ticket = epoch,
    valid = () => ticket === epoch;
  $("#run").disabled = true;
  status("Working…");
  const args = Object.fromEntries(
    [
      ...document.querySelectorAll(
        ".panel input,.panel select,.panel textarea",
      ),
    ].map((el) => [el.id, el.value]),
  );
  try {
    if (isStudio(current)) {
      if (!editor) throw Error("Choose an image first.");
      await editor.exportFile((...args) => {
        if (valid()) link(...args);
      });
    } else if ([89, 90].includes(current.key) && editor)
      await editor.exportFile(link);
    else if (current.engine)
      await perform(
        current,
        args,
        [...($("#binaryInput")?.files || files)],
        valid,
        link,
        output,
      );
    else if (mediaIds.includes(active) || audioIds.includes(active)) {
      if (!editor) throw Error("Choose a file first.");
      await editor.exportFile(link, (s) => {
        if (valid()) status(s);
      });
    } else if (active === "rotate") {
      if (!files.length) throw Error("Choose a PDF first.");
      const { PDFDocument, degrees } = await import("pdf-lib");
      if (!valid()) return;
      const doc = await PDFDocument.load(await files[0].arrayBuffer());
      doc
        .getPages()
        .forEach((p) =>
          p.setRotation(
            degrees((p.getRotation().angle + Number(args.mode)) % 360),
          ),
        );
      const b = await doc.save();
      if (valid())
        link(new Blob([b], { type: "application/pdf" }), "rotated.pdf");
    } else if (active === "unzip") {
      if (!files.length) throw Error("Choose a ZIP file first.");
      const file = files[0],
        { default: Zip } = await import("jszip");
      const z = await Zip.loadAsync(file),
        entries = Object.values(z.files).filter((f) => !f.dir);
      if (!entries.length) throw Error("The archive contains no files.");
      if (!valid()) return;
      for (const entry of entries.slice(0, 500)) {
        const b = document.createElement("button");
        b.textContent = "Extract " + entry.name;
        b.onclick = () => {
          b.disabled = true;
          const chunks = [];
          let total = 0;
          const reader = entry.internalStream("uint8array");
          reader
            .on("data", (buf) => {
              total += buf.length;
              if (total > 128 * 1024 * 1024 || !valid()) {
                reader.pause();
                chunks.length = 0;
                if (valid()) status("Entry exceeds 128 MB.");
                return;
              }
              chunks.push(buf);
            })
            .on("error", () => {
              if (valid()) status("Cannot extract this entry.");
            })
            .on("end", () => {
              if (valid() && total <= 128 * 1024 * 1024) {
                link(new Blob(chunks), entry.name.split(/[\\/]/).pop());
                b.remove();
              }
            })
            .resume();
        };
        $("#out").append(b);
      }
      status(
        entries.length +
          " files. Showing up to 500. Extract up to 128 MB per entry.",
      );
      return;
    } else if (active === "uuid") {
      if (
        !Number.isInteger(+args.count) ||
        +args.count < 1 ||
        +args.count > 500
      )
        throw Error("Choose 1 to 500 IDs.");
      output(
        Array.from({ length: +args.count }, () => crypto.randomUUID()).join(
          "\n",
        ),
      );
    } else if (
      ["base", "url", "date", "sort", "clean", "color"].includes(active)
    )
      output(convert(active, args.text || args.color || "", args.mode));
    else
      await run(active, [...files], args, valid, {
        link,
        output,
        status: (s) => {
          if (valid()) status(s);
        },
      });
    if (valid()) status("Done.");
  } catch (e) {
    if (valid()) status(e.message || "Could not process this file.");
  } finally {
    if (valid()) $("#run").disabled = false;
  }
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.id === "pasteFile") {
    const hint = $("#drop p");
    navigator.clipboard?.read
      ? navigator.clipboard
          .read()
          .then(async (items) => {
            const list = await Promise.all(
              items.map(async (item) => {
                const type =
                  item.types.find((t) => t.startsWith("image/")) ||
                  item.types[0];
                return new File(
                  [await item.getType(type)],
                  "clipboard." + type.split("/")[1],
                  { type },
                );
              }),
            );
            if (hint.isConnected && list.length) choose(list);
          })
          .catch(
            () =>
              (hint.textContent = "Paste a copied file with Ctrl V or ⌘ V."),
          )
      : (hint.textContent = "Paste a copied file with Ctrl V or ⌘ V.");
  }
  const { move, index, send } = b.dataset;
  if (move) {
    const i = Number(index),
      j = i + (move === "up" ? -1 : 1);
    if (move === "remove") files.splice(i, 1);
    else [files[i], files[j]] = [files[j], files[i]];
    queue();
  }
  if (send) {
    pending = multi(send) ? files : [files[0]];
    location.hash = send;
  }
  if (b.id === "save")
    status(
      put("recipe", {
        width: $("#width").value,
        quality: $("#quality").value,
        format: $("#format").value,
      })
        ? "Recipe saved on this device."
        : "Storage unavailable.",
    );
  if (current && b.id === "run") execute();
  if (current && b.id === "reset") render();
});
document.addEventListener("input", (e) => {
  if (current && e.target.closest(".panel") && !e.target.closest(".editor")) {
    clear();
    preview();
    schedulePreview();
    const version = epoch;
    if (
      ["text", "calc"].includes(current.engine) &&
      !current.accept &&
      !$(".panel input[type=password]") &&
      !$("#binaryInput") &&
      ![257, 258, 267, 268, 269].includes(current.key) &&
      e.target.value &&
      e.target.value.length < 32000
    ) {
      previewTimer = setTimeout(() => {
        if (version === epoch && current) execute();
      }, 350);
    }
  }
});
document.addEventListener("change", (e) => {
  if ($("#drop") && e.target.id === "files") {
    accept([...e.target.files]);
    e.target.value = "";
  }
});
for (const name of ["dragover", "dragleave", "drop"])
  document.addEventListener(name, (e) => {
    if (!$("#drop") || !e.dataTransfer?.types.includes("Files")) return;
    e.preventDefault();
    const d = $("#drop");
    if (!d) return;
    d.classList.toggle("over", name === "dragover");
    if (name === "drop") accept([...e.dataTransfer.files]);
  });
document.addEventListener("paste", (e) => {
  if (
    $("#drop") &&
    (!active || fileTools.includes(active)) &&
    e.clipboardData.files.length
  ) {
    e.preventDefault();
    accept([...e.clipboardData.files]);
  }
});
