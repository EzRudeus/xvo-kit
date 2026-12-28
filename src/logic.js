export function pageRange(s, n) {
  if (!s.trim()) return Array.from({ length: n }, (_, i) => i);
  const pages = [];
  for (const term of s.split(",")) {
    const m = term.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    if (!m) throw Error("Use page numbers or ranges such as 3,1-2.");
    const a = Number(m[1]),
      b = m[2] ? Number(m[2]) : a;
    if (a < 1 || b < a || b > n || pages.length + b - a + 1 > 10000)
      throw Error("Invalid page range for this document.");
    for (let i = a; i <= b; i++) pages.push(i - 1);
  }
  return pages;
}
export function contrast(a, b) {
  function luminance(c) {
    return [0, 1, 2]
      .map((i) => parseInt(c.slice(1 + 2 * i, 3 + 2 * i), 16) / 255)
      .map((s) => (s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4))
      .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  }
  const x = luminance(a),
    y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

export function uniqueName(used, name) {
  const dot = name.lastIndexOf(".");
  let out = name,
    i = 1;
  while (used.has(out.toLowerCase()))
    out = name.slice(0, dot) + "-" + ++i + name.slice(dot);
  used.add(out.toLowerCase());
  return out;
}
export function route(files) {
  if (
    files.length === 1 &&
    (files[0].type?.startsWith("audio/") ||
      /\.(m4a|wav|mp3|ogg|flac)$/i.test(files[0].name))
  )
    return "atrim";
  if (
    files.length === 1 &&
    (files[0].type.startsWith("video/") ||
      /\.(mp4|mov|webm|m4v|mkv|avi|mpg|mpeg|ogv|3gp|m2ts|mts|ts|flv)$/i.test(
        files[0].name,
      ))
  )
    return "trim";
  if (files.length === 1 && /\.zip$/i.test(files[0].name)) return "unzip";
  const all = (re) => files.every((f) => re.test(f.name));
  if (
    files.every(
      (f) =>
        f.type.startsWith("image/") ||
        /\.(png|webp|jpe?g|avif|bmp)$/i.test(f.name),
    )
  )
    return "image";
  if (all(/\.pdf$/i)) return files.length === 1 ? "split" : "merge";
  if (files.length === 1 && all(/\.csv$/i)) return "csv";
  if (files.length === 1 && all(/\.json$/i)) return "json";
  return "zip";
}
export function bytes(n) {
  return n < 1024
    ? n + " B"
    : n < 1048576
      ? (n / 1024).toFixed(1) + " KB"
      : (n / 1048576).toFixed(1) + " MB";
}

export function cropBox(w, h, ratio, zoom = 1, x = 50, y = 50) {
  const width = Math.min(w, h * ratio) / zoom,
    height = width / ratio;
  return [((w - width) * x) / 100, ((h - height) * y) / 100, width, height];
}
export function clipBounds(start, end, duration) {
  if (
    start === "" ||
    end === "" ||
    ![+start, +end, duration].every(Number.isFinite) ||
    start < 0 ||
    +start >= +end ||
    +end > duration + 0.001
  )
    throw Error("Choose a start before the end, within the video.");
  return [+start, Math.min(duration, +end)];
}
export function convert(id, text, mode) {
  if (id === "clean")
    return text
      .split(/\r?\n/)
      .map((s) => s.trim().replace(/\s+/g, " "))
      .filter(Boolean)
      .join("\n");
  if (id === "sort") {
    const a = text
      .split(/\r?\n/)
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    return (mode === "reverse" ? a.reverse() : a).join("\n");
  }
  if (id === "url")
    return mode === "decode"
      ? decodeURIComponent(text)
      : encodeURIComponent(text);
  if (id === "base") {
    if (mode === "decode")
      return new TextDecoder("utf-8", { fatal: true }).decode(
        Uint8Array.from(atob(text), (c) => c.charCodeAt(0)),
      );
    const bytes = new TextEncoder().encode(text);
    let out = "";
    for (let i = 0; i < bytes.length; i += 8192)
      out += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return btoa(out);
  }
  if (id === "date") {
    if (!/^-?\d+(\.\d+)?$/.test(text.trim()))
      throw Error("Enter a Unix timestamp.");
    const d = new Date(Number(text) * (mode === "ms" ? 1 : 1000));
    return d.toISOString() + "\n" + d.toLocaleString();
  }
  if (id === "color") {
    const rgb = text.match(/[a-f0-9]{2}/gi).map((v) => parseInt(v, 16)),
      [r, g, b] = rgb.map((v) => v / 255);
    const max = Math.max(r, g, b),
      min = Math.min(r, g, b),
      l = (max + min) / 2,
      d = max - min;
    const h = !d
      ? 0
      : 60 *
        (max === r
          ? (g - b) / d
          : max === g
            ? (b - r) / d + 2
            : (r - g) / d + 4);
    return [
      text.toUpperCase(),
      "rgb(" + rgb.join(", ") + ")",
      "hsl(" +
        (Math.round((h + 360) % 360) % 360) +
        ", " +
        Math.round(d ? (d / (1 - Math.abs(2 * l - 1))) * 100 : 0) +
        "%, " +
        Math.round(l * 100) +
        "%)",
    ].join("\n");
  }
}
