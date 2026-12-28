import { core } from "./wasm.js";
export function canvas(w, h) {
  if (!(w >= 1 && h >= 1 && w <= 16384 && h <= 16384 && w * h <= 32000000))
    throw Error("Choose dimensions between 1 and 16,384 px, up to 32 MP.");
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}
export const encode = (c, type = "image/png", quality = 0.9) =>
  new Promise((resolve, reject) =>
    c.toBlob(
      (b) => (b ? resolve(b) : reject(Error("Image encoding failed"))),
      type,
      quality,
    ),
  );
export async function gif(frames, delay) {
  const { GIFEncoder, quantize, applyPalette } = await import("gifenc");
  const out = GIFEncoder();
  for (const c of frames) {
    const data = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
    const palette = quantize(data, 256);
    out.writeFrame(applyPalette(data, palette), c.width, c.height, {
      palette,
      delay,
    });
  }
  out.finish();
  return new Blob([out.bytes()], { type: "image/gif" });
}
export async function run(k, [a, b, d, e], files, send, valid) {
  if (k === 7 || k === 496)
    return (
      (await (await import("exifr")).parse(files[0])) ||
      "No readable EXIF metadata."
    );
  if (k === 87)
    return new Promise((ok, no) => {
      const r = new FileReader();
      r.onload = () => ok(r.result);
      r.onerror = no;
      r.readAsDataURL(files[0]);
    });
  if ([74, 86].includes(k)) {
    const c = canvas(+d, +e),
      g = c.getContext("2d");
    g.fillStyle = b;
    g.fillRect(0, 0, +d, +e);
    g.fillStyle = "white";
    g.font = "bold " + Math.floor(e * 0.55) + "px sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(a, d / 2, e / 2, d * 0.9);
    return send(await encode(c), "graphic.png", true);
  }
  const images = [];
  try {
    let pixels = 0;
    for (const f of files) {
      const im = await createImageBitmap(f);
      images.push(im);
      pixels += im.width * im.height;
      if (pixels > 64000000) throw Error("Use batches below 64 megapixels.");
      if (!valid()) return;
    }
    if (
      [
        23, 0, 1, 13, 15, 17, 21, 24, 25, 32, 33, 34, 35, 41, 45, 56, 57, 58,
        59, 60, 75, 85,
      ].includes(k)
    )
      return await (
        await import("./effects.js")
      ).effect(k, [a, b, d, e], images, send);
    const first = images[0];
    if ((k === 73 || k === 76) && a === "ZIP bundle") {
      const { default: Zip } = await import("jszip");
      const zip = new Zip();
      const sizes =
        k === 73
          ? [16, 32, 48, 96, 180, 192, 512]
          : [
              20, 29, 40, 48, 58, 60, 72, 76, 80, 87, 96, 114, 120, 144, 152,
              167, 180, 192, 256, 512, 1024,
            ];
      for (const size of sizes) {
        const icon = canvas(size, size),
          scale = size / Math.max(first.width, first.height),
          w = first.width * scale,
          h = first.height * scale;
        icon
          .getContext("2d")
          .drawImage(first, (size - w) / 2, (size - h) / 2, w, h);
        const png = await encode(icon);
        zip.file(
          (k === 73 && size === 180 ? "apple-touch-icon" : "icon-" + size) +
            ".png",
          png,
        );
        if (k === 73 && size === 32) {
          const head = new Uint8Array([
            0, 0, 1, 0, 1, 0, 32, 32, 0, 0, 1, 0, 32, 0, 0, 0, 0, 0, 22, 0, 0,
            0,
          ]);
          new DataView(head.buffer).setUint32(14, png.size, true);
          zip.file("favicon.ico", new Blob([head, png]));
        }
      }
      return send(await zip.generateAsync({ type: "blob" }), "icons.zip");
    }
    if (k === 20)
      return {
        width: first.width,
        height: first.height,
        megapixels: (first.width * first.height) / 1e6,
        bytes: files[0].size,
      };
    if ([16, 54, 55].includes(k)) {
      const vertical = k !== 55;
      const sum = (x) => images.reduce((n, i) => n + i[x], 0),
        max = (x) => Math.max(...images.map((i) => i[x]));
      const c = canvas(
        vertical ? max("width") : sum("width"),
        vertical ? sum("height") : max("height"),
      );
      let p = 0;
      for (const im of images) {
        c.getContext("2d").drawImage(im, vertical ? 0 : p, vertical ? p : 0);
        p += vertical ? im.height : im.width;
      }
      return send(await encode(c), "combined.png", true);
    }
    if (k === 72 || k === 529) {
      if (+a < 20 || !a || images.length < 2)
        throw Error("Use at least two frames and a delay of 20 ms or more.");
      const w = Math.min(640, first.width),
        h = Math.max(1, Math.round((first.height * w) / first.width));
      if (w * h * images.length > 20000000) throw Error("Choose fewer frames.");
      const frames = images.map((im) => {
        const c = canvas(w, h);
        c.getContext("2d").drawImage(im, 0, 0, w, h);
        return c;
      });
      return send(await gif(frames, +a), "animation.gif", true);
    }
    for (const [index, im] of images.entries()) {
      if (!valid()) return;
      let w = im.width,
        h = im.height,
        margin = 0;
      const rotate = k === 6 || k === 49 ? Number(a) : 0;
      if (rotate % 180) [w, h] = [h, w];
      if (k === 4 || k === 10) {
        w = +a;
        h = b ? +b : Math.round((im.height * w) / im.width);
      }
      if (k === 51) {
        margin = +b;
        if (margin < 0) throw Error("Use a positive border.");
        w += 2 * margin;
        h += 2 * margin;
      }
      if (k === 53 || k === 486) w = h = Math.min(w, h);
      if (k === 73 || k === 76) w = h = +a;
      if (k === 47 || k === 50) {
        const [x, y] = (k === 47 ? d : a).split(":");
        w = Math.min(w, (h * x) / y);
        h = (w * y) / x;
      }
      if (k === 475 || k === 476) {
        w = +a;
        h = +b;
      }
      if (k >= 477 && k <= 485)
        [w, h] = [
          [1080, 1080],
          [1080, 1920],
          [1600, 900],
          [1500, 500],
          [1200, 627],
          [1584, 396],
          [1280, 720],
          [2560, 1440],
          [1200, 630],
        ][k - 477];
      if (k === 84) {
        w = 100;
        h = Math.max(1, (50 * im.height) / im.width);
      }
      const c = canvas(w, h),
        g = c.getContext("2d");
      w = c.width;
      h = c.height;
      const format = [2, 9, 12].includes(k)
        ? b
        : [3, 11, 361].includes(k)
          ? a
          : [63, 66, 68].includes(k)
            ? "JPEG"
            : [64, 65].includes(k)
              ? "WebP"
              : "PNG";
      const q = Number(
        [2, 9, 12].includes(k) ? a : [3, 11, 361].includes(k) ? b : 94,
      );
      if (!(q > 0 && q <= 100)) throw Error("Use quality from 1 to 100.");
      if (format === "JPEG" || margin) {
        g.fillStyle = margin ? a : "white";
        g.fillRect(0, 0, w, h);
      }
      if ([53, 486, 52].includes(k)) {
        g.beginPath();
        g.roundRect(0, 0, w, h, k === 52 ? +a : w / 2);
        g.clip();
      }
      g.save();
      g.translate(w / 2, h / 2);
      g.rotate((rotate * Math.PI) / 180);
      if (k === 47) {
        const odd = +a % 180;
        g.rotate((+a * Math.PI) / 180);
        if (b === "Yes") g.scale(-1, 1);
        const scale = Math.max(
          (odd ? h : w) / im.width,
          (odd ? w : h) / im.height,
        );
        g.drawImage(
          im,
          (-im.width * scale) / 2,
          (-im.height * scale) / 2,
          im.width * scale,
          im.height * scale,
        );
        g.restore();
        send(await encode(c), "batch-" + index + ".png", true);
        continue;
      }
      if (k === 48)
        g.scale(a === "Horizontal" ? -1 : 1, a === "Vertical" ? -1 : 1);
      if (k === 27) g.filter = "sepia(1)";
      if (k === 40) g.filter = "blur(" + Number(a) + "px)";
      if (k === 43) g.filter = "hue-rotate(" + Number(a) + "deg)";
      if (k === 14 || k === 36) {
        if (!(+a >= 1)) throw Error("Block size must be positive.");
        const tiny = canvas(Math.max(1, w / a), Math.max(1, h / a));
        tiny.getContext("2d").drawImage(im, 0, 0, tiny.width, tiny.height);
        g.imageSmoothingEnabled = false;
        g.drawImage(tiny, -w / 2, -h / 2, w, h);
      } else if ([50, 53, 73, 76, 486].includes(k) || (k >= 475 && k <= 485)) {
        const scale = Math.max(w / im.width, h / im.height);
        g.drawImage(
          im,
          (-im.width * scale) / 2,
          (-im.height * scale) / 2,
          im.width * scale,
          im.height * scale,
        );
      } else {
        const [x, y] = rotate % 180 ? [h, w] : [w - 2 * margin, h - 2 * margin];
        g.drawImage(im, -x / 2, -y / 2, x, y);
      }
      g.restore();
      if ([22, 81, 82, 83].includes(k)) {
        g.font = "bold " + Number(d) + "px sans-serif";
        g.textAlign = "center";
        g.fillStyle = b;
        g.shadowBlur = 6;
        g.shadowColor = "#000";
        g.globalAlpha = k === 22 ? 0.6 : 1;
        g.fillText(a, w / 2, k === 22 ? h / 2 : h * 0.9, w * 0.95);
      }
      if (k === 38) {
        const grad = g.createRadialGradient(
          w / 2,
          h / 2,
          0,
          w / 2,
          h / 2,
          Math.hypot(w, h) / 2,
        );
        grad.addColorStop(0, "transparent");
        grad.addColorStop(1, "#000d");
        g.fillStyle = grad;
        g.fillRect(0, 0, w, h);
      }
      if ([26, 28, 30, 31, 44, 78, 79, 80].includes(k)) {
        const wasm = await core(),
          image = g.getImageData(0, 0, w, h),
          data = image.data;
        const buf = new Uint8Array(wasm.memory.buffer, wasm.buffer(), 65536);
        for (let i = 0; i < data.length; i += 65536) {
          const chunk = data.subarray(i, i + 65536);
          buf.set(chunk);
          wasm.filter(chunk.length, k, k === 78 ? 245 : +a);
          chunk.set(buf.subarray(0, chunk.length));
        }
        g.putImageData(image, 0, 0);
      }
      if ([18, 19, 29, 37, 39, 42, 77, 84].includes(k)) {
        const image = g.getImageData(0, 0, w, h),
          p = image.data,
          colors = new Map(),
          letters = [];
        const rgb = (x) =>
          x?.match(/[a-f\d]{2}/gi)?.map((y) => parseInt(y, 16)) || [];
        const low = rgb(a),
          high = rgb(b);
        if (k === 42 && !(+a > 0)) throw Error("Gamma must be positive");
        for (let i = 0; i < p.length; i += 4) {
          const t = (p[i] * 0.299 + p[i + 1] * 0.587 + p[i + 2] * 0.114) / 255;
          if (k === 84) {
            letters.push("@%#*+=-:. "[Math.round(t * 9)]);
            if ((i / 4 + 1) % w === 0) letters.push("\n");
            continue;
          }
          if (k === 18 || k === 19) {
            if (p[i + 3] > 0) {
              const key =
                ((p[i] & 240) << 16) |
                ((p[i + 1] & 240) << 8) |
                (p[i + 2] & 240);
              colors.set(key, (colors.get(key) || 0) + 1);
            }
            continue;
          }
          if (k === 77) {
            if (
              Math.hypot(p[i] - low[0], p[i + 1] - low[1], p[i + 2] - low[2]) <=
              +b
            )
              p[i + 3] = 0;
            continue;
          }
          const grain = (Math.random() - 0.5) * 5.1 * a;
          for (let j = 0; j < 3; j++)
            p[i + j] =
              k === 39
                ? p[i + j] + grain
                : k === 42
                  ? 255 * (p[i + j] / 255) ** (1 / a)
                  : k === 37
                    ? t * low[j]
                    : low[j] * (1 - t) + high[j] * t;
        }
        if (k === 84) return letters.join("");
        if (k === 18 || k === 19)
          return [...colors]
            .sort((x, y) => y[1] - x[1])
            .slice(0, 8)
            .map(([x]) => "#" + x.toString(16).padStart(6, "0"));
        g.putImageData(image, 0, 0);
      }
      const result =
        format === "AVIF"
          ? new Blob(
              [
                await (
                  await import("./avif.js")
                ).default(g.getImageData(0, 0, w, h), { quality: q, speed: 7 }),
              ],
              { type: "image/avif" },
            )
          : await encode(c, "image/" + format.toLowerCase(), q / 100);
      send(
        result,
        "image-" + (index + 1) + "." + result.type.split("/")[1],
        index < 5,
      );
    }
  } finally {
    images.forEach((x) => x.close());
  }
}
