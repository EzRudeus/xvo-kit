import { audioIds, audioUI, mountAudio } from "./audio.js";
import {
  createElement,
  Download,
  Copy,
  ArrowUp,
  ArrowDown,
  X,
  Upload,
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
export const drop = (home = false) =>
  home
    ? '<div class="drop universal" id="drop"><small>Universal drop</small><label for="files"><strong>＋</strong><b>Drop anything</b>We’ll suggest tools for your file.</label><input id="files" type="file" multiple><label class="pick" for="files">Choose file</label><button type="button" id="pasteFile">Paste · Ctrl V</button><p role="status"></p></div>'
    : '<div class="drop" id="drop"><label for="files">' +
      icon(Upload) +
      (active
        ? "<strong>" +
          (current?.key === 370
            ? "Select a folder"
            : multi(active)
              ? "Drop your files here"
              : "Drop a file here") +
          "</strong>"
        : "") +
      "<b>" +
      (active
        ? current?.key === 370
          ? "Choose folder"
          : multi(active)
            ? "Choose files"
            : "Choose file"
        : "Drop files or browse") +
      "</b><span>" +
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
    (audioIds.includes(active)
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
        text: "Process text",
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
}
function suggestions(list) {
  const first = list[0];
  const kind =
    list.length === 1 &&
    /\.(mkv|avi|m2ts|3gp|mpg|mpeg|ogv|flv|wmv)$/i.test(first.name)
      ? "trim"
      : route(list);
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
    image: [
      "Image",
      "image",
      "crop",
      "passport",
      "image-compressor",
      "photo-editor",
      "album",
    ],
    atrim: ["Audio", "atrim", "gain", "wav", "video-converter"],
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

function choose(list) {
  const box = $("#chooser");
  if (!box) return;
  const { label, options } = suggestions(list);
  const first = list[0];
  const format = first.name.split(".").pop().toUpperCase().slice(0, 12);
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
    "</small><p>Only this tab can read these files.</p></div><div><small>Open with</small>" +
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
    if ([89, 90].includes(current.key) && editor) await editor.exportFile(link);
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
