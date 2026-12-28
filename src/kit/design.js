import { encode } from "./picture.js";
export async function run(k, [a, b, c, d], files, send) {
  if (k >= 421) {
    const canvas = document.createElement("canvas");
    if (k >= 424) {
      const barcode = (await import("jsbarcode")).default;
      barcode(canvas, a, {
        format: k === 425 ? "EAN13" : k === 426 ? "UPC" : "CODE128",
      });
    } else {
      const qr = (await import("qrcode")).default;
      const escape = (x) => x.replace(/[\\;,:"]/g, "\\$&");
      await qr.toCanvas(
        canvas,
        k === 421
          ? "WIFI:T:" + c + ";S:" + escape(a) + ";P:" + escape(b) + ";;"
          : "BEGIN:VCARD\nVERSION:3.0\nFN:" +
              escape(a) +
              "\nTEL:" +
              escape(b) +
              "\nEMAIL:" +
              escape(c) +
              "\nEND:VCARD",
        { width: 512 },
      );
    }
    return send(await encode(canvas), "code.png", true);
  }
  const rgb = (x) => x.match(/\w\w/g).map((v) => parseInt(v, 16));
  if (k === 328) {
    const [r, g, b] = rgb(a).map((v) => v / 255);
    const hi = Math.max(r, g, b),
      lo = Math.min(r, g, b),
      delta = hi - lo,
      light = (hi + lo) / 2;
    const hue =
      delta === 0
        ? 0
        : ((hi === r
            ? (g - b) / delta
            : hi === g
              ? (b - r) / delta + 2
              : (r - g) / delta + 4) *
            60 +
            360) %
          360;
    const pct = (x) => +(100 * x).toFixed(2) + "%";
    return {
      hex: a,
      rgb: rgb(a),
      hsl: [
        +hue.toFixed(2),
        pct(delta ? delta / (1 - Math.abs(2 * light - 1)) : 0),
        pct(light),
      ],
      hsv: [+hue.toFixed(2), pct(hi ? delta / hi : 0), pct(hi)],
      approximateCMYK: [
        ...[r, g, b].map((v) => pct(hi ? 1 - v / hi : 0)),
        pct(1 - hi),
      ],
    };
  }
  const mix = (p) =>
    "#" +
    rgb(a)
      .map((v, i) =>
        Math.round(v * (1 - p) + rgb(b)[i] * p)
          .toString(16)
          .padStart(2, "0"),
      )
      .join("");
  const size = Number(c) + "px",
    angle = Number(d) + "deg";
  const shadow = "0 " + size + " " + 2 * c + "px " + a + "66";
  const grad = "linear-gradient(" + angle + ", " + a + ", " + b + ")";
  const pattern =
    "repeating-linear-gradient(" +
    angle +
    ", " +
    a +
    " 0 " +
    size +
    ", " +
    b +
    " " +
    size +
    " " +
    2 * c +
    "px)";
  const css = {
    329: Array.from(
      { length: 7 },
      (_, i) => "--tone-" + i + ": " + mix(i / 6) + ";",
    ).join("\n"),
    330: "background: " + grad,
    331: "box-shadow: " + shadow,
    332: "border-radius: " + size,
    342: "text-shadow: " + shadow,
    343:
      "background: " +
      b +
      "55; backdrop-filter: blur(" +
      size +
      "); border: 1px solid " +
      a +
      "44",
    344:
      "background: " +
      b +
      "; box-shadow: " +
      shadow +
      ", 0 -" +
      size +
      " " +
      2 * c +
      "px #ffffff88",
    345:
      "background: " +
      b +
      "; border: 3px solid " +
      a +
      "; box-shadow: 6px 6px " +
      a,
    346:
      "color: " +
      a +
      "; background: " +
      b +
      "; border: none; padding: 12px 20px; border-radius: " +
      size,
    347:
      "background: " + a + "; border-radius: 35% 65% 70% 30% / 60% 35% 65% 40%",
    352: "background: " + grad,
    353:
      "background: radial-gradient(at 20% 20%, " +
      a +
      ", transparent 70%), radial-gradient(at 80% 60%, " +
      b +
      ", transparent), " +
      mix(0.5),
    354: "background: " + pattern,
    356: "background: " + pattern,
  }[k];
  return css;
}
