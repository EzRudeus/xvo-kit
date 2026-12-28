import list from "./images.json";
export const featured = [2, 4, 3, 5, 0, 1, 89, 8];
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
  options: t.options
    .split("|")
    .filter(Boolean)
    .map((item) => {
      const [label, raw = "", type = "text"] = item.split("~");
      return { label, type, value: raw.split(";")[0], choices: raw.split(";") };
    }),
}));
export const studioKey = (k) =>
  k === 88 ? 3 : [0, 1, 2, 3, 5, 6, 48, 89, 21, 46].includes(k) ? k : null;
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
  const { run } = await import("./kit/picture.js");
  return run(k, values, files, send, valid);
}
