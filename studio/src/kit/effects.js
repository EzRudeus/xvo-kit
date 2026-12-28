import { canvas, encode } from "./picture.js";
export async function effect(k, [a, b, d, e], images, send) {
  const [im, other] = images,
    { width: w, height: h } = im;
  const c = canvas(w, h),
    g = c.getContext("2d");
  g.drawImage(im, 0, 0);
  if ([0, 24, 25].includes(k)) {
    g.filter = `brightness(${+a}%) contrast(${+b}%) saturate(${+d}%)`;
    g.drawImage(im, 0, 0);
    g.filter = "none";
    if (e) {
      g.fillStyle = "white";
      g.shadowBlur = 6;
      g.shadowColor = "black";
      g.font = "bold " + Math.floor(w / 14) + "px sans-serif";
      g.fillText(e, w * 0.06, h * 0.9, w * 0.88);
    }
  }
  if (k === 23) {
    if (!(
      +a > 0 &&
      +b > 0 &&
      d > 0 &&
      e > 0 &&
      +a + Number(d) < w &&
      +b + Number(e) < h
    ))
      throw Error("Select an interior rectangle.");
    const src = g.getImageData(0, 0, w, h).data,
      area = g.createImageData(+d, +e);
    for (let y = 0; y < +e; y++)
      for (let x = 0; x < +d; x++)
        for (let channel = 0; channel < 4; channel++) {
          const left = ((y + Number(b)) * w + Number(a) - 1) * 4 + channel;
          area.data[(y * d + x) * 4 + channel] =
            src[left] +
            ((src[left + (Number(d) + 1) * 4] - src[left]) * (x + 1)) /
              (Number(d) + 1);
        }
    g.putImageData(area, +a, +b);
  }
  if (k === 13) {
    if (!(
      +a >= 0 &&
      +b >= 0 &&
      d > 0 &&
      e > 0 &&
      +a + Number(d) <= w &&
      +b + Number(e) <= h
    ))
      throw Error("Choose a rectangle inside the image.");
    g.fillStyle = "black";
    g.fillRect(+a, +b, +d, +e);
  }
  if (k === 15) {
    if (!(
      +a >= 1 &&
      +b >= 1 &&
      Number.isInteger(+a) &&
      Number.isInteger(+b) &&
      a * b <= 100 &&
      a <= w &&
      b <= h
    ))
      throw Error("Choose up to 100 tiles.");
    for (let y = 0; y < b; y++)
      for (let x = 0; x < a; x++) {
        const left = Math.floor((x * w) / a),
          top = Math.floor((y * h) / b);
        const tile = canvas(
          Math.floor(((x + 1) * w) / a) - left,
          Math.floor(((y + 1) * h) / b) - top,
        );
        tile.getContext("2d").drawImage(im, -left, -top);
        send(await encode(tile), `tile-${x + 1}-${y + 1}.png`, x + y === 0);
      }
    return;
  }
  if (k === 17 || k === 85) {
    if (!Number.isInteger(+a) || +a < 1)
      throw Error("Choose a whole number of columns.");
    const gap = k === 17 ? 10 : 0,
      W = w + gap,
      H = h + gap,
      cv = canvas(a * W + gap, Math.ceil(images.length / a) * H + gap),
      ctx = cv.getContext("2d");
    images.forEach((m, i) =>
      ctx.drawImage(m, gap + (i % a) * W, gap + Math.floor(i / a) * H, w, h),
    );
    return send(await encode(cv), "sheet.png", true);
  }
  if (k === 21) {
    if (images.length !== 2 || other.width !== w || other.height !== h)
      throw Error("Choose two images of equal dimensions.");
    const x = g.getImageData(0, 0, w, h);
    g.drawImage(other, 0, 0);
    const y = g.getImageData(0, 0, w, h);
    for (let i = 0; i < x.data.length; i++)
      x.data[i] = i % 4 === 3 ? 255 : Math.abs(x.data[i] - y.data[i]);
    g.putImageData(x, 0, 0);
  }
  if ([32, 33, 34, 35, 41, 45].includes(k)) {
    const frame = g.getImageData(0, 0, w, h),
      p = frame.data,
      src = p.slice();
    const kernel =
      k === 32
        ? [-2, -1, 0, -1, 1, 1, 0, 1, 2]
        : k === 41
          ? [0, -1, 0, -1, 5, -1, 0, -1, 0]
          : [-1, -1, -1, -1, 8, -1, -1, -1, -1];
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = 4 * (x + y * w);
        if (k === 45) {
          const m =
            a === "Achromatopsia"
              ? Array(3).fill([0.2126, 0.7152, 0.0722]).flat()
              : a === "Protanopia"
                ? [
                    0.152, 1.053, -0.205, 0.115, 0.786, 0.099, -0.004, -0.048,
                    1.052,
                  ]
                : a === "Deuteranopia"
                  ? [
                      0.367, 0.861, -0.228, 0.28, 0.673, 0.047, -0.012, 0.043,
                      0.969,
                    ]
                  : [
                      1.256, -0.077, -0.179, -0.078, 0.931, 0.147, 0.005, 0.691,
                      0.304,
                    ];
          for (let j = 0; j < 3; j++)
            p[i + j] =
              src[i] * m[j * 3] +
              src[i + 1] * m[j * 3 + 1] +
              src[i + 2] * m[j * 3 + 2];
        } else if (k === 35) {
          const tone = (src[i] + src[i + 1] + src[i + 2]) / 765;
          p.fill(
            ((x % 7) - 3) ** 2 + ((y % 7) - 3) ** 2 < 16 * (1 - tone) ? 0 : 255,
            i,
            i + 3,
          );
        } else if (x && y && x < w - 1 && y < h - 1) {
          for (let j = 0; j < 3; j++) {
            let value = 0;
            for (let offset = 0; offset < 9; offset++)
              value +=
                kernel[offset] *
                src[
                  i +
                    j +
                    4 * ((Math.floor(offset / 3) - 1) * w + (offset % 3) - 1)
                ];
            p[i + j] =
              k === 34
                ? 255 - Math.abs(value)
                : k === 33
                  ? Math.abs(value)
                  : value;
          }
        }
      }
    g.putImageData(frame, 0, 0);
  }
  if (k === 1 || (k >= 56 && k <= 60)) {
    const pad = Math.max(16, Math.round(w * 0.06)),
      bar = Math.round(pad * 0.65);
    const cv = canvas(w + 2 * pad, h + 2 * pad + bar),
      ctx = cv.getContext("2d");
    ctx.fillStyle = a;
    ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.fillStyle = "#212322";
    ctx.beginPath();
    ctx.roundRect(pad - 6, pad - 6, w + 12, h + bar + 12, k === 59 ? 24 : 10);
    ctx.fill();
    ctx.drawImage(im, pad, pad + bar);
    if (k === 58) {
      ctx.fillStyle = "#fff";
      ctx.fillText("─   □   ×", pad + w - 58, pad + bar * 0.7);
    } else if (k === 59 || k === 60) {
      ctx.fillStyle = "#080808";
      ctx.fillRect(pad + w * 0.4, pad, w * 0.2, bar * 0.6);
      if (k === 60) ctx.fillRect(pad * 0.5, h + pad + bar, w + pad, bar * 0.6);
    } else
      ["#ff6754", "#ffd267", "#6edc93"].forEach((color, i) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(pad + bar * (i + 0.6), pad + bar * 0.45, bar * 0.2, 0, 7);
        ctx.fill();
      });
    return send(await encode(cv), "frame.png", true);
  }
  if (k === 75) {
    const cv = canvas(256, 256);
    cv.getContext("2d").drawImage(im, 0, 0, 256, 256);
    const png = await encode(cv),
      head = new DataView(new ArrayBuffer(22));
    for (const [i, v] of [
      [2, 1],
      [4, 1],
      [10, 1],
      [12, 32],
    ])
      head.setUint16(i, v, true);
    head.setUint32(14, png.size, true);
    head.setUint32(18, 22, true);
    return send(new Blob([head, png], { type: "image/x-icon" }), "icon.ico");
  }
  send(await encode(c), "image.png", true);
}
