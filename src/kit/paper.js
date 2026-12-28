import { PDFDocument, PDFTextField, PDFCheckBox, rgb, degrees } from "pdf-lib";
import * as viewer from "pdfjs-dist";
import worker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { pageRange } from "../logic.js";
viewer.GlobalWorkerOptions.workerSrc = worker;
export async function openPaper(host, file, signal, clear) {
  signal.throwIfAborted();
  host.innerHTML = '<div role="status">Opening pages…</div>';
  const bytes = await file.arrayBuffer();
  signal.throwIfAborted();
  const task = viewer.getDocument({
    data: bytes.slice(0),
    isEvalSupported: false,
  });
  signal.addEventListener("abort", () => task.destroy(), { once: true });
  const [pdf, source] = await Promise.all([
    task.promise,
    PDFDocument.load(bytes),
  ]);
  signal.throwIfAborted();
  const count = pdf.numPages,
    edits = [],
    rotations = Array(count).fill(0);
  host.innerHTML = `<div class="paper-tools"><button id="backPage">Previous</button><span id="pageInfo"></span><button id="nextPage">Next</button><button id="rotatePage">Rotate 90°</button><button id="undoEdit">Undo</button><span role="status" id="editInfo"></span></div>
 <div class="paper-view"><canvas aria-label="Page preview"></canvas></div>
 <p>Click or tap the page to place your text or image. Add each edit before moving on. Unplaced text is included on export.</p>
 <div class="paper-tools"><button id="place">Add text</button><label>Image or signature <input type="file" id="stamp" accept="image/png,image/jpeg"></label><label>Image width (pt)<input type="number" id="stampSize" min="1" value="100"></label></div>
 <label>Export pages in order (blank keeps all pages, reordering flattens form fields)<input id="order" placeholder="3,1-2"></label><div id="formFields"></div>`;
  const q = (s) => host.querySelector(s),
    arg = (i) => host.closest(".panel").querySelector("#arg" + i);
  const canvas = q("canvas"),
    ctx = canvas.getContext("2d"),
    base = document.createElement("canvas");
  const form = [];
  for (const field of source.getForm().getFields()) {
    if (
      field.isReadOnly() ||
      !(field instanceof PDFTextField || field instanceof PDFCheckBox)
    )
      continue;
    const label = document.createElement("label"),
      input = document.createElement("input");
    label.textContent = field.getName();
    if (field instanceof PDFCheckBox) {
      input.type = "checkbox";
      input.checked = field.isChecked();
    } else input.value = field.getText() || "";
    label.append(input);
    q("#formFields").append(label);
    form.push([field.getName(), input]);
  }
  let index = 0,
    viewport,
    ticket = 0;
  signal.addEventListener(
    "abort",
    () => {
      for (const mark of edits) mark.image?.close();
    },
    { once: true },
  );
  function paint() {
    if (!viewport) return;
    ctx.drawImage(base, 0, 0);
    for (const mark of edits) {
      if (!mark.pages.includes(index)) continue;
      ctx.save();
      ctx.transform(...viewport.transform);
      ctx.translate(mark.x, mark.y);
      ctx.rotate((mark.angle * Math.PI) / 180);
      ctx.scale(1, -1);
      ctx.globalAlpha = mark.opacity;
      if (mark.image)
        ctx.drawImage(mark.image, 0, -mark.height, mark.width, mark.height);
      else {
        ctx.font = mark.size + "px Arial";
        ctx.fillStyle = mark.color;
        ctx.fillText(mark.text, 0, 0);
      }
      ctx.restore();
    }
    q("#editInfo").textContent = edits.length + " placed";
    q("#undoEdit").disabled = !edits.length;
  }
  async function render() {
    const turn = ++ticket;
    viewport = null;
    q("#backPage").disabled = !index;
    q("#nextPage").disabled = index === count - 1;
    q("#pageInfo").textContent = index + 1 + " / " + count;
    const page = await pdf.getPage(index + 1);
    if (turn !== ticket || signal.aborted) return;
    const size = page.getViewport({ scale: 1 }),
      v = page.getViewport({
        scale: Math.min(2, 1500 / Math.max(size.width, size.height)),
        rotation: (page.rotate + rotations[index]) % 360,
      });
    const tmp = document.createElement("canvas");
    tmp.width = v.width;
    tmp.height = v.height;
    await page.render({ canvasContext: tmp.getContext("2d"), viewport: v })
      .promise;
    if (turn !== ticket || signal.aborted) return;
    canvas.width = base.width = tmp.width;
    canvas.height = base.height = tmp.height;
    base.getContext("2d").drawImage(tmp, 0, 0);
    viewport = v;
    paint();
  }
  function show() {
    render().catch((e) => {
      if (!signal.aborted) q("#editInfo").textContent = e.message;
    });
  }
  q("#backPage").onclick = () => {
    index--;
    show();
  };
  q("#nextPage").onclick = () => {
    index++;
    show();
  };
  q("#rotatePage").onclick = () => {
    rotations[index] = (rotations[index] + 90) % 360;
    clear();
    show();
  };
  q("#undoEdit").onclick = () => {
    edits.pop()?.image?.close();
    clear();
    paint();
  };
  function draft() {
    const range = arg(4).value.trim();
    const m = {
      text: arg(0).value,
      size: +arg(1).value,
      x: +arg(2).value,
      y: +arg(3).value,
      pages: pageRange(range.toLowerCase() === "all" ? "" : range, count),
      color: arg(5).value,
      opacity: +arg(6).value / 100,
      angle: +arg(7).value,
    };
    if (!(m.opacity > 0 && m.opacity <= 1 && m.size > 0))
      throw Error("Check size and opacity.");
    return m;
  }
  function place() {
    const mark = draft();
    if (!mark.text.trim()) throw Error("Enter text below first.");
    edits.push(mark);
    arg(0).value = "";
    clear();
    paint();
  }
  q("#place").onclick = () => {
    try {
      place();
    } catch (e) {
      q("#editInfo").textContent = e.message;
    }
  };
  canvas.onclick = async (e) => {
    if (!viewport) return;
    const rect = canvas.getBoundingClientRect(),
      [x, y] = viewport.convertToPdfPoint(
        ((e.clientX - rect.left) * canvas.width) / rect.width,
        ((e.clientY - rect.top) * canvas.height) / rect.height,
      );
    arg(2).value = x.toFixed(2);
    arg(3).value = y.toFixed(2);
    arg(4).value = index + 1;
    clear();
    try {
      const f = q("#stamp").files[0];
      if (!f) return place();
      const mark = draft(),
        width = +q("#stampSize").value;
      if (!(width > 0) || !["image/png", "image/jpeg"].includes(f.type))
        throw Error("Choose PNG or JPEG and a positive width.");
      const image = await createImageBitmap(f);
      if (signal.aborted) {
        image.close();
        return;
      }
      edits.push({
        ...mark,
        image,
        f,
        width,
        height: (width * image.height) / image.width,
      });
      q("#stamp").value = "";
      paint();
    } catch (e) {
      q("#editInfo").textContent = e.message;
    }
  };
  show();
  return {
    async save(link) {
      const doc = await PDFDocument.load(bytes),
        pages = doc.getPages();
      for (const [name, input] of form) {
        const field = doc.getForm().getField(name);
        if (input.type === "checkbox") {
          if (input.checked) field.check();
          else field.uncheck();
        } else if ((field.getText() || "") !== input.value)
          field.setText(input.value);
      }
      const marks = arg(0).value.trim() ? [...edits, draft()] : edits;
      for (const mark of marks) {
        const image = mark.f
          ? await (mark.f.type === "image/png"
              ? doc.embedPng(await mark.f.arrayBuffer())
              : doc.embedJpg(await mark.f.arrayBuffer()))
          : null;
        for (const i of mark.pages) {
          const props = {
            x: mark.x,
            y: mark.y,
            opacity: mark.opacity,
            rotate: degrees(mark.angle),
          };
          if (image)
            pages[i].drawImage(image, {
              ...props,
              width: mark.width,
              height: mark.height,
            });
          else
            pages[i].drawText(mark.text, {
              ...props,
              size: mark.size,
              color: rgb(
                ...mark.color
                  .slice(1)
                  .match(/../g)
                  .map((c) => parseInt(c, 16) / 255),
              ),
            });
        }
      }
      rotations.forEach((angle, i) => {
        if (angle)
          pages[i].setRotation(
            degrees((pages[i].getRotation().angle + angle) % 360),
          );
      });
      let result = doc;
      if (q("#order").value.trim()) {
        const ids = pageRange(q("#order").value, count);
        if (doc.getForm().getFields().length) doc.getForm().flatten();
        result = await PDFDocument.create();
        for (const p of await result.copyPages(doc, ids)) result.addPage(p);
      }
      const output = await result.save();
      signal.throwIfAborted();
      link(new Blob([output], { type: "application/pdf" }), "edited.pdf");
    },
  };
}
