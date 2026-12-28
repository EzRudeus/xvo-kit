import { uniqueName, contrast, pageRange } from "./logic.js";
export async function run(id, fs, args, valid, { link, output, status }) {
  const txt = () => (fs[0] ? fs[0].text() : Promise.resolve(args.text ?? ""));
  const must = () => {
    if (!fs.length) throw Error("Choose a file first.");
    return fs;
  };
  let result;
  if (id === "json")
    result = () =>
      output(
        JSON.stringify(
          JSON.parse(args.source),
          null,
          args.mode === "min" ? 0 : 2,
        ),
        "output.json",
        "application/json",
      );
  if (id === "json") args.source = await txt();
  if (id === "csv" || id === "jcsv") {
    const { default: Papa } = await import("papaparse");
    const src = await txt();
    if (id === "csv") {
      const p = Papa.parse(src, { header: true, skipEmptyLines: "greedy" });
      if (p.errors.length) throw Error(p.errors[0].message);
      result = () =>
        output(
          JSON.stringify(p.data, null, 2),
          "output.json",
          "application/json",
        );
    } else {
      const a = JSON.parse(src);
      if (
        !Array.isArray(a) ||
        !a.length ||
        a.some((v) => !v || typeof v !== "object" || Array.isArray(v))
      )
        throw Error("Enter a non-empty array of objects.");
      const h = [...new Set(a.flatMap(Object.keys))];
      result = () =>
        output(
          Papa.unparse(
            { fields: h, data: a.map((x) => h.map((k) => x[k])) },
            { escapeFormulae: true },
          ),
          "output.csv",
          "text/csv",
        );
    }
  }
  if (id === "case") {
    let s = args.text;
    result = () =>
      output(
        {
          upper: () => s.toUpperCase(),
          lower: () => s.toLowerCase(),
          title: () =>
            s.toLowerCase().replace(/(?:^|\s)\p{L}/gu, (x) => x.toUpperCase()),
          unique: () => [...new Set(s.split(/\r?\n/))].join("\n"),
        }[args.mode](),
      );
  }
  if (id === "words") {
    let s = args.text;
    result = () =>
      output(
        "Words: " +
          (s.match(/\S+/gu)?.length ?? 0) +
          "\nCharacters: " +
          [...s].length +
          "\nLines: " +
          (s ? s.split(/\r?\n/).length : 0),
      );
  }
  if (id === "diff") {
    if (args.text.length + args.other.length > 100000)
      throw Error("Use up to 100,000 characters for text comparison.");
    const { diffLines } = await import("diff");
    const d = diffLines(args.text, args.other, { timeout: 1500 });
    if (!d) throw Error("Comparison took too long; use a smaller input.");
    result = () =>
      output(
        d
          .map(
            (o) =>
              (o.added ? "+ " : o.removed ? "− " : "  ") +
              o.value.replace(
                /\n(?=.)/g,
                "\n" + (o.added ? "+ " : o.removed ? "− " : "  "),
              ),
          )
          .join(""),
      );
  }
  if (id === "contrast") {
    let n = contrast(args.fg, args.bg);
    result = () =>
      output(
        n.toFixed(2) +
          ":1\nAA normal text: " +
          (n >= 4.5 ? "Pass" : "Fail") +
          "\nAA large text: " +
          (n >= 3 ? "Pass" : "Fail") +
          "\nAAA normal text: " +
          (n >= 7 ? "Pass" : "Fail"),
      );
  }
  if (id === "qr") {
    if (!args.text.trim()) throw Error("Enter text or a link first.");
    const { default: QR } = await import("qrcode");
    const canvas = await QR.toCanvas(
      document.createElement("canvas"),
      args.text,
      { width: 420, margin: 4 },
    );
    const blob = await new Promise((r) => canvas.toBlob(r));
    result = () => link(blob, "xvo-qr.png", "Download QR code", true);
  }
  if (id === "zip") {
    const { default: JSZip } = await import("jszip");
    const z = new JSZip();
    must().forEach((f, i) =>
      z.file(String(i + 1) + "-" + f.name.replace(/[/\\]/g, "_"), f),
    );
    const b = await z.generateAsync({ type: "blob" });
    result = () => link(b, "xvo-files.zip");
  }
  if (id === "hash") {
    const hashes = [];
    for (const f of must()) {
      const b = await crypto.subtle.digest(
        args.hashMode || "SHA-256",
        await f.arrayBuffer(),
      );
      hashes.push(
        Array.from(new Uint8Array(b), (n) =>
          n.toString(16).padStart(2, "0"),
        ).join("") +
          "  " +
          f.name,
      );
    }
    const expected = args.expected?.trim().toLowerCase();
    if (expected)
      hashes.forEach(
        (line, i) =>
          (hashes[i] =
            (line.split(" ")[0] === expected ? "Match · " : "Mismatch · ") +
            line),
      );
    result = () =>
      output(
        hashes.join("\n"),
        "checksums." +
          (args.hashMode || "SHA-256").toLowerCase().replace("-", ""),
      );
  }
  if (id === "merge" || id === "split") {
    const { PDFDocument } = await import("pdf-lib");
    const target = await PDFDocument.create();
    const sources = must();
    if (id === "split" && sources.length !== 1)
      throw Error("Choose exactly one PDF to extract pages.");
    for (const file of sources) {
      const doc = await PDFDocument.load(await file.arrayBuffer());
      const pages =
        id === "split"
          ? pageRange(args.pages, doc.getPageCount())
          : doc.getPageIndices();
      (await target.copyPages(doc, pages)).forEach((p) => target.addPage(p));
    }
    const b = await target.save();
    result = () =>
      link(new Blob([b], { type: "application/pdf" }), "xvo-" + id + ".pdf");
  }
  if (id === "image") {
    must();
    const width = Number(args.width),
      quality = Number(args.quality) / 100;
    if (
      !Number.isInteger(width) ||
      width < 1 ||
      width > 10000 ||
      quality < 0.01 ||
      quality > 1 ||
      !Number.isFinite(quality)
    )
      throw Error("Set maximum width from 1–10,000 and quality from 1–100.");
    const images = [];
    const errors = [];
    const names = new Set();
    for (const f of fs) {
      try {
        if (!valid()) return;
        status(
          "Processing image " +
            (images.length + errors.length + 1) +
            " of " +
            fs.length,
        );
        const im = await createImageBitmap(f);
        const c = document.createElement("canvas");
        const scale = Math.min(
          1,
          width / im.width,
          Math.sqrt(32000000 / (im.width * im.height)),
        );
        c.width = Math.max(1, Math.round(im.width * scale));
        c.height = Math.max(1, Math.round(im.height * scale));
        const ctx = c.getContext("2d");
        if (args.format === "image/jpeg") {
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, c.width, c.height);
        }
        ctx.drawImage(im, 0, 0, c.width, c.height);
        im.close();
        const b = await new Promise((r) => c.toBlob(r, args.format, quality));
        if (!b || b.type !== args.format)
          throw Error("Output format unsupported");
        images.push([
          b,
          uniqueName(
            names,
            f.name.replace(/\.[^.]+$/, "") +
              "." +
              { "image/webp": "webp", "image/jpeg": "jpg", "image/png": "png" }[
                b.type
              ],
          ),
          c.width + "×" + c.height,
          f.size,
        ]);
        c.width = c.height = 0;
      } catch (e) {
        errors.push(f.name + ": " + e.message);
      }
    }
    if (!images.length) throw Error(errors.join("; "));
    let bundle;
    if (images.length > 1) {
      const { default: Zip } = await import("jszip");
      const archive = new Zip();
      for (const [blob, name] of images) archive.file(name, blob);
      bundle = await archive.generateAsync({ type: "blob" });
    }
    result = () => {
      if (bundle) link(bundle, "xvo-images.zip", "Download all images");
      images.forEach(([b, n, d, size]) =>
        link(
          b,
          n,
          n +
            " · " +
            d +
            (size && b.size < size
              ? " · " + Math.round((1 - b.size / size) * 100) + "% smaller"
              : ""),
          true,
        ),
      );
      if (errors.length) {
        const p = document.createElement("p");
        p.textContent = errors.join("; ");
        $("#out").append(p);
      }
    };
  }

  if (id === "album") {
    const { PDFDocument } = await import("pdf-lib");
    const doc = await PDFDocument.create();
    for (const file of must()) {
      if (!valid()) return;
      const image = await createImageBitmap(file);
      try {
        const canvas = document.createElement("canvas");
        const k = Math.min(1, 3000 / Math.max(image.width, image.height));
        canvas.width = Math.max(1, Math.round(image.width * k));
        canvas.height = Math.max(1, Math.round(image.height * k));
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
        const blob = await new Promise((resolve) =>
          canvas.toBlob(resolve, "image/jpeg", 0.92),
        );
        const jpg = await doc.embedJpg(await blob.arrayBuffer());
        const [w, h] = canvas.width > canvas.height ? [842, 595] : [595, 842];
        const page = doc.addPage([w, h]),
          fit = jpg.scaleToFit(w - 48, h - 48);
        page.drawImage(jpg, {
          ...fit,
          x: (w - fit.width) / 2,
          y: (h - fit.height) / 2,
        });
      } finally {
        image.close();
      }
    }
    const pdf = await doc.save();
    result = () =>
      link(new Blob([pdf], { type: "application/pdf" }), "xvo-images.pdf");
  }
  if (valid()) result?.();
}
