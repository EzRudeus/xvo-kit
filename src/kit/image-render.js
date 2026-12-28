import { canvas, encode } from "./picture.js";

export function drawImage(im, key, s, layers, preview = false) {
  const shot = key === 1,
    photo = key === 0;
  let w = im.width,
    h = im.height,
    x = 0,
    y = 0;
  if (photo && s.crop !== "Original") {
    const [a, b] = s.crop.split(":").map(Number);
    w = Math.min(w, (h * a) / b);
    h = (w * b) / a;
    x = ((im.width - w) * s.panX) / 100;
    y = ((im.height - h) * s.panY) / 100;
  }
  const size = Math.max(w, h),
    pad = shot ? (size * s.padding) / 100 : 0;
  const bar = shot && s.frame !== "None" ? Math.max(14, size * 0.042) : 0;
  let W = w + pad * 2,
    H = h + pad * 2 + bar;
  if (shot && s.aspect !== "Auto") {
    const [a, b] = s.aspect.split(":").map(Number);
    W = Math.max(W, (H * a) / b);
    H = (W * b) / a;
  }
  const scale = Math.min(
    1,
    (preview ? 1180 : Infinity) / Math.max(W, H),
    s.limit ? +s.limit / Math.max(W, H) : 1,
  );
  const out = canvas(
    Math.max(1, Math.round(W * scale)),
    Math.max(1, Math.round(H * scale)),
  );
  const g = out.getContext("2d", { willReadFrequently: photo });
  g.scale(out.width / W, out.height / H);
  if (s.format === "JPEG") {
    g.fillStyle = "#fff";
    g.fillRect(0, 0, W, H);
  }
  if (shot && s.background !== "None") {
    let fill = s.first;
    if (s.background === "Gradient") {
      const angle = (s.angle * Math.PI) / 180,
        dx = (W * Math.cos(angle)) / 2,
        dy = (H * Math.sin(angle)) / 2;
      fill = g.createLinearGradient(
        W / 2 - dx,
        H / 2 - dy,
        W / 2 + dx,
        H / 2 + dy,
      );
      fill.addColorStop(0, s.first);
      fill.addColorStop(1, s.second);
    }
    g.fillStyle = fill;
    g.fillRect(0, 0, W, H);
    if (s.background === "Blur") {
      g.save();
      g.filter = "blur(" + Math.max(3, size * scale * 0.025) + "px)";
      g.drawImage(im, -0.1 * W, -0.1 * H, W * 1.2, H * 1.2);
      g.restore();
    }
  }
  g.save();
  g.translate(W / 2, H / 2);
  if (shot) {
    g.rotate((s.spin * Math.PI) / 180);
    g.transform(
      1,
      Math.tan((s.tiltY * Math.PI) / 180),
      Math.tan((s.tiltX * Math.PI) / 180),
      1,
      0,
      0,
    );
    g.beginPath();
    g.roundRect(-w / 2, -(h + bar) / 2, w, h + bar, s.radius);
    g.shadowColor = "rgba(0,0,0," + s.shadow / 100 + ")";
    g.shadowBlur = size * scale * 0.05;
    g.shadowOffsetY = size * scale * 0.02;
    g.fillStyle = s.theme === "Light" ? "#f5f4f1" : "#212228";
    g.fill();
    g.shadowColor = "transparent";
    g.clip();
    if (bar) {
      const r = Math.min(bar * 0.15, w / 28);
      if (s.frame === "Windows") {
        g.fillStyle = "#999";
        g.font = bar * 0.45 + "px sans-serif";
        g.fillText(
          "−   □   ×",
          w / 2 - Math.min(bar * 3, w),
          -h / 2 + bar * 0.16,
          Math.min(bar * 2.8, w),
        );
      } else
        ["#fb635b", "#ffc045", "#47c580"].forEach((c, i) => {
          g.fillStyle = c;
          g.beginPath();
          g.arc(-w / 2 + r * (3 + 3 * i), -h / 2, r, 0, 7);
          g.fill();
        });
      if (s.frame === "Browser") {
        g.fillStyle = "#80808055";
        g.fillRect(-w * 0.1, -h / 2 - bar * 0.25, w * 0.5, bar * 0.5);
      }
    }
  }
  g.drawImage(im, x, y, w, h, -w / 2, (-h + bar) / 2, w, h);
  g.restore();
  if (photo) {
    const buf = g.getImageData(0, 0, out.width, out.height),
      p = buf.data;
    const exposure = 2 ** s.exposure,
      contrast = 1 + s.contrast / 100;
    for (let i = 0; i < p.length; i += 4) {
      const l = p[i] * 0.2126 + p[i + 1] * 0.7152 + p[i + 2] * 0.0722;
      const delta =
        (Math.max(p[i], p[i + 1], p[i + 2]) -
          Math.min(p[i], p[i + 1], p[i + 2])) /
        255;
      const saturation = 1 + (s.saturation + s.vibrance * (1 - delta)) / 100;
      const light =
        s.brightness +
        s.highlights * (l / 255) ** 2 +
        s.shadows * (1 - l / 255) ** 2;
      for (let c = 0; c < 3; c++) {
        const tint =
          c === 1
            ? -s.tint * 0.6
            : (c === 0 ? s.temperature : -s.temperature) + s.tint * 0.25;
        p[i + c] =
          ((l + (p[i + c] - l) * saturation) * exposure - 128) * contrast +
          128 +
          light +
          tint;
      }
    }
    g.putImageData(buf, 0, 0);
  }
  for (const layer of layers) {
    const x = layer.x * W,
      y = layer.y * H,
      u = layer.u * W,
      v = layer.v * H;
    g.save();
    g.strokeStyle = g.fillStyle = layer.color;
    g.lineWidth = (layer.stroke * Math.max(W, H)) / 500;
    g.lineCap = "round";
    g.beginPath();
    if (layer.mode === "Text") {
      g.font = "bold " + (layer.size * Math.max(W, H)) / 500 + "px sans-serif";
      g.fillText(layer.text, x, y);
    } else if (layer.mode === "Box") g.strokeRect(x, y, u - x, v - y);
    else if (layer.mode === "Cover") g.fillRect(x, y, u - x, v - y);
    else if (layer.mode === "Circle") {
      g.ellipse(
        (x + u) / 2,
        (y + v) / 2,
        Math.abs(u - x) / 2,
        Math.abs(v - y) / 2,
        0,
        0,
        7,
      );
      g.stroke();
    } else if (layer.mode === "Pen") {
      g.moveTo(x, y);
      for (const [px, py] of layer.path) g.lineTo(px * W, py * H);
      g.stroke();
    } else {
      g.moveTo(x, y);
      g.lineTo(u, v);
      if (layer.mode === "Arrow") {
        const angle = Math.atan2(v - y, u - x);
        for (const d of [-0.55, 0.55]) {
          g.moveTo(u, v);
          g.lineTo(
            u - g.lineWidth * 5 * Math.cos(angle + d),
            v - g.lineWidth * 5 * Math.sin(angle + d),
          );
        }
      }
      g.stroke();
    }
    g.restore();
  }
  return out;
}
export async function compress(canvas, format, quality) {
  if (format === "AVIF") {
    const { default: encodeAVIF } = await import("./avif.js");
    const data = canvas
      .getContext("2d")
      .getImageData(0, 0, canvas.width, canvas.height);
    return new Blob([await encodeAVIF(data, { quality, speed: 7 })], {
      type: "image/avif",
    });
  }
  const blob = await encode(
    canvas,
    "image/" + format.toLowerCase(),
    quality / 100,
  );
  if (blob.type !== "image/" + format.toLowerCase())
    throw Error("This browser cannot export " + format);
  return blob;
}
