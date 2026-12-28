import list from "./images.json";
export const featured = [2, 4, 3, 5, 0, 1, 89, 8];
const options = {
  5: "Ratio~Original;1:1;4:5;16:9;9:16;4:3~select|Clockwise~0;90;180;270~select|Horizontal position (%)~50~number|Vertical position (%)~50~number",
  89: "Photo size~35 × 45 mm;2 × 2 in;30 × 40 mm~select|Horizontal position (%)~50~number|Vertical position (%)~50~number|Output~Portrait;10 × 15 cm sheet~select",
};
const topics = {
  Convert: [3, 11, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 75, 84, 87],
  "Resize & crop": [2, 4, 5, 6, 9, 10, 12, 48, 49, 50, 52, 53, 89],
  Inspect: [7, 8, 18, 19, 20, 21, 45, 46],
  Design: [
    1, 15, 16, 17, 22, 51, 54, 55, 56, 57, 58, 59, 60, 72, 73, 74, 76, 81, 82,
    83, 85, 86,
  ],
};
export const groups = ["All", ...Object.keys(topics), "Edit & filter"];
export const tools = list.map((t) => ({
  ...t,
  topic:
    Object.keys(topics).find((g) => topics[g].includes(t.key)) ||
    "Edit & filter",
  options: (options[t.key] ?? t.options)
    .split("|")
    .filter(Boolean)
    .map((item) => {
      const [label, raw = "", type = "text"] = item.split("~");
      return { label, type, value: raw.split(";")[0], choices: raw.split(";") };
    }),
}));
export const studioKey = (k) =>
  k === 88 ? 3 : [0, 1, 2, 3, 21, 46].includes(k) ? k : null;
export async function processFiles(tool, values, files, send, valid) {
  const k = tool.key;
  if (k === 62) {
    const { heicTo } = await import("heic-to/csp");
    for (const [i, file] of files.entries()) {
      if (!valid()) return;
      send(
        await heicTo({ blob: file, type: "image/jpeg", quality: 0.93 }),
        "converted-" + (i + 1) + ".jpg",
      );
    }
    return;
  }
  const { run, canvas, encode } = await import("./kit/picture.js");
  if (k !== 5 && k !== 89) return run(k, values, files, send, valid);
  const im = await createImageBitmap(files[0]);
  try {
    const [ratio, angle, x, y] =
      k === 5 ? values : [values[0], 0, values[1], values[2]];
    if (![x, y].every((v) => v !== "" && +v >= 0 && +v <= 100))
      throw Error("Position must be between 0 and 100%.");
    const [w, h] =
      k === 89
        ? [
            [413, 531],
            [600, 600],
            [354, 472],
          ][tool.options[0].choices.indexOf(ratio)]
        : ratio === "Original"
          ? [im.width, im.height]
          : ratio.split(":").map(Number);
    const sw = Math.min(im.width, (im.height * w) / h),
      sh = (sw * h) / w;
    const width = k === 89 ? w : Math.round(sw),
      height = k === 89 ? h : Math.round(sh);
    const c = angle % 180 ? canvas(height, width) : canvas(width, height),
      ctx = c.getContext("2d");
    ctx.translate(c.width / 2, c.height / 2);
    ctx.rotate((angle * Math.PI) / 180);
    if (k === 89) {
      ctx.fillStyle = "white";
      ctx.fillRect(-width / 2, -height / 2, width, height);
    }
    ctx.drawImage(
      im,
      ((im.width - sw) * x) / 100,
      ((im.height - sh) * y) / 100,
      sw,
      sh,
      -width / 2,
      -height / 2,
      width,
      height,
    );
    if (k === 89 && values[3] === "10 × 15 cm sheet") {
      const sheet = canvas(1181, 1772),
        g = sheet.getContext("2d");
      g.fillStyle = "white";
      g.fillRect(0, 0, 1181, 1772);
      const cols = Math.floor(1181 / (width + 14)),
        rows = Math.floor(1772 / (height + 14));
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < cols; i++) {
          const left = (1181 - cols * (width + 14)) / 2 + i * (width + 14) + 7,
            top = (1772 - rows * (height + 14)) / 2 + j * (height + 14) + 7;
          g.drawImage(c, left, top);
          g.strokeStyle = "#999";
          g.strokeRect(left, top, width, height);
        }
      return send(await encode(sheet, "image/jpeg", 0.96), "print-10x15cm.jpg");
    }
    send(
      await encode(c, k === 89 ? "image/jpeg" : "image/png"),
      k === 89 ? "passport.jpg" : "crop.png",
    );
  } finally {
    im.close();
  }
}
