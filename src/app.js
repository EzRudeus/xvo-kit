import { audioIds, audioUI, mountAudio } from "./audio.js";
import "@fontsource/space-grotesk/400.css";
import "@fontsource/space-grotesk/600.css";
import "@fontsource/ibm-plex-mono/500.css";
import "./style.css";
import {
  createElement,
  Image,
  FileText,
  Film,
  Music,
  Braces,
  Type,
  Palette,
  Folder,
  Shapes,
  LayoutGrid,
  Star,
  History,
  Search,
  Upload,
  ArrowUpRight,
  ShieldCheck,
  Download,
  Copy,
  ArrowUp,
  ArrowDown,
  X,
  ChevronLeft,
  ScanFace,
  Scissors,
  Crop,
  FilePlus,
  FileOutput,
  RotateCw,
  VolumeX,
  Camera,
  FileArchive,
  QrCode,
  Hash,
  Clock,
  Link,
  Code,
  AlignLeft,
  ListOrdered,
  Columns2,
  CaseSensitive,
  Table,
  Contrast,
  Layers,
} from "lucide";
import { tool } from "./tools";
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
const icons = {
  Images: Image,
  PDF: FileText,
  Video: Film,
  Audio: Music,
  Data: Braces,
  Text: Type,
  Design: Palette,
  Files: Folder,
  Utilities: Shapes,
  "All tools": LayoutGrid,
  Favorites: Star,
  Recent: History,
  passport: ScanFace,
  trim: Scissors,
  crop: Crop,
  vcrop: Crop,
  merge: FilePlus,
  split: FileOutput,
  rotate: RotateCw,
  mute: VolumeX,
  still: Camera,
  unzip: FileArchive,
  zip: FileArchive,
  qr: QrCode,
  hash: Hash,
  date: Clock,
  url: Link,
  base: Code,
  words: AlignLeft,
  sort: ListOrdered,
  diff: Columns2,
  case: CaseSensitive,
  csv: Table,
  jcsv: Table,
  contrast: Contrast,
  album: Layers,
};
const icon = (i) =>
  createElement(i, {
    width: 19,
    height: 19,
    "stroke-width": 1.7,
    "aria-hidden": true,
  }).outerHTML;
const get = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem("xvo:" + key)) ?? fallback;
  } catch {
    return fallback;
  }
};
const put = (key, value) => {
  try {
    localStorage.setItem("xvo:" + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
};
const saved = (k) =>
  Array.isArray(get(k, []))
    ? get(k, []).filter((id) => tool.some((t) => t.id === id))
    : [];
const groups = [
  "All tools",
  "Favorites",
  "Recent",
  "Images",
  "Video",
  "Audio",
  "PDF",
  "Data",
  "Text",
  "Design",
  "Files",
  "Utilities",
];
const fileTools = [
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
  view = "All tools",
  files = [],
  pending = [],
  epoch = 0,
  urls = [],
  editor;
const multi = (id) =>
  !id || ["image", "album", "merge", "zip", "hash"].includes(id);
const status = (text) => {
  $("#status").textContent = text;
};
const mark = (id) =>
  '<button class="star" data-star="' +
  id +
  '" aria-label="Favorite ' +
  esc(tool.find((t) => t.id === id).name) +
  '" aria-pressed="' +
  saved("favorites").includes(id) +
  '">' +
  icon(Star) +
  "</button>";
const matches = () =>
  view === "Favorites" || view === "Recent"
    ? saved(view.toLowerCase()).map((id) => tool.find((t) => t.id === id))
    : tool.filter((t) => view === "All tools" || view === t.group);
function nav() {
  $("#nav").innerHTML = groups
    .map(
      (x) =>
        '<button data-view="' +
        x +
        '" ' +
        (view === x && !active ? 'aria-current="page"' : "") +
        ">" +
        icon(icons[x]) +
        x +
        "</button>",
    )
    .join("");
}
const drop = () =>
  '<div class="drop" id="drop"><label for="files">' +
  icon(Upload) +
  "<b>" +
  (active ? "Choose a file" : "Drop files or browse") +
  "</b><span>" +
  (active ? "Drag here or paste from clipboard" : "We’ll suggest a tool") +
  '</span></label><input id="files" type="file" ' +
  (multi(active) ? "multiple" : "") +
  ' accept="' +
  (choices[active] || (mediaIds.includes(active) ? "video/*" : "")) +
  '"></div>';
function catalog() {
  const list = matches();
  $("#catalog").innerHTML =
    "<h2>" +
    view +
    " <small>" +
    list.length +
    '</small></h2><div class="grid">' +
    list
      .map(
        (t) =>
          '<article class="card"><a href="#' +
          t.id +
          '"><div class="symbol">' +
          icon(icons[t.id] || icons[t.group]) +
          "</div><small>" +
          t.group +
          "</small><h3>" +
          t.name +
          "</h3><p>" +
          t.desc +
          "</p></a>" +
          mark(t.id) +
          "</article>",
      )
      .join("") +
    (list.length
      ? ""
      : "<p>" +
        (view === "Favorites"
          ? "Star a tool to keep it here."
          : "Open a tool to see it here.") +
        "</p>") +
    "</div>";
}
function clear() {
  epoch++;
  urls.forEach(URL.revokeObjectURL);
  urls = [];
  $("#out")?.replaceChildren();
  if ($("#run")) $("#run").disabled = false;
  status("");
}
function render() {
  editor?.dispose();
  editor = null;
  epoch++;
  urls.forEach(URL.revokeObjectURL);
  urls = [];
  const t = tool.find((t) => t.id === location.hash.slice(1));
  active = t?.id || "";
  files = pending;
  pending = [];
  nav();
  document.title = t ? t.name + " · XVO Kit" : "XVO Kit · Browser tools";
  const message = '<div id="status" role="status"></div>';
  if (!t) {
    $("#workspace").innerHTML =
      '<section class="hero"><div><small>' +
      tool.length +
      " TOOLS / ON DEVICE</small><h1>Your browser toolbox<span>.</span></h1><p>From a passport photo to a trimmed clip. Your files stay on this device.</p></div>" +
      drop() +
      "</section>" +
      message +
      '<div id="catalog"></div>';
    catalog();
    return;
  }
  put(
    "recent",
    [active, ...saved("recent").filter((i) => i !== active)].slice(0, 20),
  );
  const media = mediaIds.includes(active);
  $("#workspace").innerHTML =
    '<div class="trail"><a href="#home">' +
    icon(ChevronLeft) +
    " All tools</a>" +
    mark(active) +
    '</div><section class="panel"><small>' +
    t.group +
    "</small><h1>" +
    t.name +
    "</h1><p>" +
    t.desc +
    "</p>" +
    (fileTools.includes(active) ? drop() + '<div id="queue"></div>' : "") +
    (audioIds.includes(active)
      ? audioUI(active)
      : media
        ? mediaUI(active)
        : controls(active, get, esc)) +
    '<div id="live"></div><div class="row"><button class="primary" id="run">' +
    (actions[active] || "Run tool") +
    " " +
    icon(ArrowUpRight) +
    '</button><button id="reset">Reset</button></div>' +
    message +
    '<div id="out"></div></section>';
  if (active === "image")
    $("#format").value = get("recipe", {}).format || "image/webp";
  if (files.length) queue();
  preview();
}
function queue() {
  clear();
  editor?.dispose();
  editor = null;
  const box = $("#queue");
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
  if (files.length) {
    const options = tool.filter(
      (t) =>
        t.id !== active &&
        ((choices[t.id] && choices[active] === choices[t.id]) ||
          (t.group === "Video" &&
            mediaIds.includes(active) &&
            !choices[active])),
    );
    if (options.length)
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
}
function accept(list) {
  if (!list.length) return;
  if (!active) {
    pending = list;
    location.hash = route(list);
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
  $("#out").append(pre, copy);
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
    $("#live").textContent =
      (t.match(/\S+/g) || []).length +
      " words · " +
      [...t].length +
      " characters";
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
    if (mediaIds.includes(active) || audioIds.includes(active)) {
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
  const { star, view: v, move, index, send } = b.dataset;
  if (star) {
    const list = saved("favorites"),
      on = list.includes(star);
    if (
      !put("favorites", on ? list.filter((x) => x !== star) : [star, ...list])
    )
      return status("Browser storage unavailable.");
    b.setAttribute("aria-pressed", String(!on));
    if (!active && view === "Favorites") catalog();
  }
  if (v) {
    view = v;
    if (active) location.hash = "home";
    else {
      render();
      window.scrollTo(0, 0);
    }
  }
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
  if (b.id === "run") execute();
  if (b.id === "reset") render();
  if (b.id === "searchButton") openSearch();
});
document.addEventListener("input", (e) => {
  if (e.target.closest(".panel") && !e.target.closest(".editor")) {
    clear();
    preview();
  }
});
document.addEventListener("change", (e) => {
  if (e.target.id === "files") {
    accept([...e.target.files]);
    e.target.value = "";
  }
});
for (const name of ["dragover", "dragleave", "drop"])
  document.addEventListener(name, (e) => {
    if (!e.dataTransfer?.types.includes("Files")) return;
    e.preventDefault();
    const d = $("#drop");
    if (!d) return;
    d.classList.toggle("over", name === "dragover");
    if (name === "drop") accept([...e.dataTransfer.files]);
  });
document.addEventListener("paste", (e) => {
  if ((!active || fileTools.includes(active)) && e.clipboardData.files.length) {
    e.preventDefault();
    accept([...e.clipboardData.files]);
  }
});
function search() {
  const q = $("#query").value.toLowerCase().trim();
  $("#matches").innerHTML =
    tool
      .filter((t) =>
        [t.name, t.group, t.desc].join(" ").toLowerCase().includes(q),
      )
      .map(
        (t) =>
          '<a href="#' +
          t.id +
          '">' +
          icon(icons[t.id] || icons[t.group]) +
          t.name +
          "</a>",
      )
      .join("") || "<p>No matches.</p>";
}
function openSearch() {
  $("#search").showModal();
  $("#query").value = "";
  search();
  $("#query").focus();
}
$("#query").oninput = search;
$("#query").onkeydown = (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    $("#matches a")?.click();
  }
};
$("#matches").onclick = (e) => {
  if (e.target.closest("a")) $("#search").close();
};
document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    openSearch();
  }
});
$("#searchButton").insertAdjacentHTML("afterbegin", icon(Search));
$(".local").innerHTML = icon(ShieldCheck) + " On device";
window.addEventListener("hashchange", () => {
  if (location.hash === "#workspace") return;
  render();
  window.scrollTo(0, 0);
  $("#workspace").focus({ preventScroll: true });
});
render();
