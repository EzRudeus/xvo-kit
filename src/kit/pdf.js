import { rgb, PDFName, PDFDocument, degrees, StandardFonts } from "pdf-lib";
import { pageRange } from "../logic.js";
import { canvas, encode } from "./picture.js";
export async function run(
  k,
  [a, b, x, y, range, color, opacity, angle],
  files,
  send,
  valid,
) {
  async function save(doc, name = "result.pdf") {
    send(new Blob([await doc.save()], { type: "application/pdf" }), name);
  }
  if (k === 128 || k === 129 || k === 133) {
    if (k !== 128) {
      const template = document.createElement("template");
      template.innerHTML =
        k === 129 ? (await import("marked")).marked.parse(a) : a;
      a = template.content.textContent;
    }
    const doc = await PDFDocument.create(),
      font = await doc.embedFont(StandardFonts.Helvetica);
    let page = doc.addPage(),
      y = 790;
    for (const line of a.split(/\r?\n/)) {
      let row = "";
      for (const ch of line + " ") {
        if (font.widthOfTextAtSize(row + ch, 12) > 510) {
          write(row);
          row = "";
        }
        row += ch;
      }
      write(row);
    }
    function write(s) {
      if (y < 40) {
        page = doc.addPage();
        y = 790;
      }
      page.drawText(s, { x: 40, y, font, size: 12 });
      y -= 16;
    }
    return save(doc);
  }
  const data = await files[0].arrayBuffer();
  if (
    [
      92, 112, 116, 91, 104, 105, 113, 125, 126, 134, 135, 136, 137, 138, 139,
    ].includes(k)
  ) {
    const pdf = await import("pdfjs-dist");
    pdf.GlobalWorkerOptions.workerSrc = (
      await import("pdfjs-dist/build/pdf.worker.min.mjs?url")
    ).default;
    const loading = pdf.getDocument({ data, isEvalSupported: false });
    const doc = await loading.promise;
    try {
      if (k === 92 || k === 116 || k === 112) {
        const target = await PDFDocument.create();
        let images = 0;
        for (let i = 1; i <= doc.numPages; i++) {
          if (!valid()) return;
          const page = await doc.getPage(i);
          if (k === 112) {
            const ops = await page.getOperatorList();
            for (let j = 0; j < ops.fnArray.length; j++) {
              if (ops.fnArray[j] !== pdf.OPS.paintImageXObject) continue;
              const id = ops.argsArray[j][0];
              const image = await new Promise((resolve) =>
                (id.startsWith("g_") ? page.commonObjs : page.objs).get(
                  id,
                  resolve,
                ),
              );
              const cv = canvas(image.width, image.height),
                ctx = cv.getContext("2d");
              if (image.bitmap) ctx.drawImage(image.bitmap, 0, 0);
              else if (image.data?.length === cv.width * cv.height * 4)
                ctx.putImageData(
                  new ImageData(
                    new Uint8ClampedArray(image.data),
                    cv.width,
                    cv.height,
                  ),
                  0,
                  0,
                );
              else if (image.data?.length === cv.width * cv.height * 3) {
                const out = ctx.createImageData(cv.width, cv.height);
                for (let j = 0; j < cv.width * cv.height; j++) {
                  out.data.set(image.data.subarray(3 * j, 3 * j + 3), 4 * j);
                  out.data[j * 4 + 3] = 255;
                }
                ctx.putImageData(out, 0, 0);
              } else continue;
              send(await encode(cv), "image-" + ++images + ".png", images <= 4);
            }
            continue;
          }
          const v = page.getViewport({ scale: 1.5 }),
            cv = canvas(v.width, v.height),
            ctx = cv.getContext("2d");
          await page.render({ canvasContext: ctx, viewport: v }).promise;
          if (k === 116) {
            if (!(
              +a >= 0 &&
              +b >= 0 &&
              x > 0 &&
              y > 0 &&
              (+a + Number(x)) * 1.5 <= v.width &&
              (+b + Number(y)) * 1.5 <= v.height
            ))
              throw Error(
                "Use a valid rectangle inside every page in PDF points.",
              );
            ctx.fillStyle = "#000";
            ctx.fillRect(
              Math.floor(a * 1.5),
              Math.floor(b * 1.5),
              Math.ceil(x * 1.5) + 1,
              Math.ceil(y * 1.5) + 1,
            );
          }
          const img = await target.embedJpg(
            await (
              await encode(
                cv,
                "image/jpeg",
                k === 92 ? Math.min(1, Math.max(0.05, a / 100)) : 0.95,
              )
            ).arrayBuffer(),
          );
          const out = target.addPage([v.width / 1.5, v.height / 1.5]);
          out.drawImage(img, { x: 0, y: 0, ...out.getSize() });
          page.cleanup();
        }
        if (k === 112) return images + " embedded images decoded.";
        return save(target);
      }
      if (k === 126) {
        const a = await doc.getAttachments();
        if (!a) return "No embedded attachments.";
        for (const item of Object.values(a))
          send(
            new Blob([item.content]),
            item.filename.replace(/[^a-zA-Z0-9_.-]/g, "_"),
          );
        return;
      }
      if (k === 125) {
        const fonts = new Set();
        for (let i = 1; i <= doc.numPages && valid(); i++) {
          const p = await doc.getPage(i),
            t = await p.getTextContent();
          for (const f of Object.values(t.styles)) fonts.add(f.fontFamily);
        }
        return [...fonts];
      }
      if ([105, 134, 135].includes(k)) {
        const pages = [];
        for (let i = 1; i <= doc.numPages && valid(); i++) {
          const p = await doc.getPage(i),
            text = await p.getTextContent();
          pages.push(
            text.items
              .map((t) => (t.str || "") + (t.hasEOL ? "\n" : " "))
              .join(""),
          );
        }
        const text = pages.join("\n\n");
        if (k === 134)
          return {
            words: text.trim().split(/\s+/).filter(Boolean).length,
            pages: pages.length,
          };
        if (k === 135)
          return (
            "<pre>" +
            text.replaceAll("&", "&amp;").replaceAll("<", "&lt;") +
            "</pre>"
          );
        return text.trim() || "No text layer found.";
      }
      if ([104, 137, 138, 139].includes(k)) {
        const ids = pageRange(a, doc.numPages);
        if (ids.length > 100 || !(+b > 0 && +b <= 6))
          throw Error("Choose up to 100 pages and a scale up to 6.");
        for (const i of ids) {
          if (!valid()) return;
          const page = await doc.getPage(i + 1),
            viewport = page.getViewport({ scale: +b }),
            cv = canvas(viewport.width, viewport.height);
          await page.render({ canvasContext: cv.getContext("2d"), viewport })
            .promise;
          const blob = await encode(
            cv,
            k === 104
              ? "image/" + x.toLowerCase()
              : k === 137
                ? "image/webp"
                : k === 138
                  ? "image/jpeg"
                  : "image/png",
          );
          send(
            blob,
            "page-" + (i + 1) + "." + blob.type.split("/")[1],
            ids.length <= 5,
          );
          cv.width = 0;
          page.cleanup();
        }
        return;
      }
      const p = await doc.getPage(+a),
        viewport = p.getViewport({ scale: +b }),
        c = canvas(viewport.width, viewport.height);
      await p.render({ canvasContext: c.getContext("2d"), viewport }).promise;
      const blob = await encode(c);
      return send(blob, "page-" + a + "." + blob.type.split("/")[1], true);
    } finally {
      await loading.destroy();
    }
  }
  const doc = await PDFDocument.load(data, { updateMetadata: false }),
    pages = doc.getPages(),
    n = pages.length,
    ids = pages.map((_, i) => i);
  if (k === 115 || k === 150) {
    if (files.length !== 2) throw Error("Choose two PDFs.");
    const other = await PDFDocument.load(await files[1].arrayBuffer());
    if (k === 115)
      return {
        first: {
          pages: n,
          bytes: data.byteLength,
          sizes: pages.map((p) => p.getSize()),
        },
        second: {
          pages: other.getPageCount(),
          bytes: files[1].size,
          sizes: other.getPages().map((p) => p.getSize()),
        },
      };
    const target = await PDFDocument.create(),
      front = await target.copyPages(doc, ids),
      back = await target.copyPages(other, other.getPageIndices());
    for (let i = 0; i < Math.max(front.length, back.length); i++) {
      if (front[i]) target.addPage(front[i]);
      if (back[i]) target.addPage(back[i]);
    }
    return save(target);
  }
  if (k === 121)
    return {
      pages: n,
      objects: doc.context.enumerateIndirectObjects().length,
      catalog: doc.catalog.keys().map(String),
    };
  if (k === 127)
    return pages.map((p, i) => ({
      page: i + 1,
      resources:
        p.node.Resources()?.get(PDFName.of("ColorSpace"))?.toString() ||
        "No named color space",
    }));
  async function copy(indices, name) {
    if (!indices.length) throw Error("Keep at least one page.");
    const target = await PDFDocument.create();
    for (const page of await target.copyPages(doc, indices))
      target.addPage(page);
    await save(target, name);
  }
  if (k === 94) {
    if (b?.trim() && b.trim().toLowerCase() !== "auto") {
      const groups = b.split("/").map((r) => pageRange(r.trim(), n));
      if (groups.length > 300 || groups.some((group) => !group.length))
        throw Error("Enter up to 300 page groups.");
      for (const [i, group] of groups.entries())
        if (valid()) await copy(group, "part-" + (i + 1) + ".pdf");
      return;
    }
    if (!Number.isInteger(+a) || a < 1 || Math.ceil(n / a) > 300)
      throw Error("Choose a positive page count for up to 300 files.");
    for (let i = 0; i < n && valid(); i += +a)
      await copy(ids.slice(i, i + Number(a)), "part-" + (1 + i / a) + ".pdf");
    return;
  }
  if ([96, 97, 99, 101, 114].includes(k)) {
    if (!a.trim()) throw Error("Enter pages.");
    const selection = pageRange(a, n),
      set = new Set(selection);
    return copy(
      k === 96 || k === 114
        ? ids.filter((i) => !set.has(i))
        : k === 99
          ? ids.flatMap((i) => (set.has(i) ? [i, i] : [i]))
          : selection,
    );
  }
  if (k === 100) return copy(ids.reverse());
  if (k === 140)
    return copy(ids.filter((i) => i % 2 === (a === "Odd" ? 0 : 1)));
  if (k === 122) return { pages: n };
  if (k === 124) return new TextDecoder().decode(data.slice(0, 8));
  if (k === 123)
    return pages.map((p, i) => ({
      page: i + 1,
      ...p.getSize(),
      rotation: p.getRotation().angle,
    }));
  if (k === 108)
    return {
      bytes: data.byteLength,
      pages: n,
      averageBytesPerPage: data.byteLength / n,
    };
  if (k === 106)
    return {
      title: doc.getTitle(),
      author: doc.getAuthor(),
      subject: doc.getSubject(),
      creator: doc.getCreator(),
      producer: doc.getProducer(),
      keywords: doc.getKeywords(),
    };
  if (k === 107) return copy(ids);
  const styled = [89, 90, 103].includes(k);
  const selected =
    styled && range && range.toLowerCase() !== "all"
      ? new Set(pageRange(range, n))
      : null;
  if (styled && (!a.trim() || !(+b > 0) || !(+opacity > 0 && +opacity <= 100)))
    throw Error("Enter text, a positive size and 1–100% opacity.");
  if (k === 120) doc.getForm().flatten();
  else
    pages.forEach((p, i) => {
      const { width: w, height: h } = p.getSize();
      if (k === 147) {
        if (!(a > 0 && 2 * a < Math.min(w, h))) throw Error("Check crop size.");
        p.setCropBox(+a, +a, w - 2 * a, h - 2 * a);
        return;
      }
      if (k === 148) {
        if (!(a > 0 && a <= 1000)) throw Error("Use 1–1000%.");
        p.scale(a / 100, a / 100);
        return;
      }
      if (k === 149) {
        if (!(a >= 0 && a <= 2000)) throw Error("Check margin.");
        p.setSize(w + 2 * a, h + 2 * a);
        p.translateContent(+a, +a);
        return;
      }
      if (selected && !selected.has(i)) return;
      const stamp = k === 109,
        txt =
          k === 118
            ? new Date().toISOString().slice(0, 10)
            : k === 111
              ? String(+a + i)
              : k === 119
                ? String(+a + i).padStart(6, "0")
                : a;
      p.drawText(txt, {
        size: +b || 12,
        x: x ? +x : stamp ? w * 0.2 : 20,
        y: y ? +y : stamp ? h * 0.35 : k === 117 ? h - 36 : 20,
        color: styled
          ? rgb(
              ...color
                .slice(1)
                .match(/../g)
                .map((v) => parseInt(v, 16) / 255),
            )
          : undefined,
        opacity: styled ? +opacity / 100 : stamp ? 0.27 : 1,
        rotate: degrees(styled ? +angle : stamp ? 30 : 0),
      });
    });
  return save(doc);
}
