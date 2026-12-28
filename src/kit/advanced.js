import { canvas, encode } from "./picture.js";
import { wav } from "../audio.js";
const requireInput = (ok, msg = "Check your inputs.") => {
  if (!ok) throw Error(msg);
};
const b64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const utf8 = (s) => new TextEncoder().encode(s);
const url64 = (bytes) =>
  b64(bytes).replaceAll("/", "_").replaceAll("+", "-").replaceAll("=", "");
export async function run(
  k,
  [a = "", b = "", c = "", d = "", e = ""],
  files,
  send,
  valid,
) {
  const file = files[0];
  if (k === 62) {
    const { heicTo } = await import("heic-to/csp");
    return send(
      await heicTo({ blob: file, type: "image/jpeg", quality: 0.93 }),
      "converted.jpg",
      true,
    );
  }
  if (k === 110 || k === 145 || k === 146) {
    const { PDFDocument, PDFName } = await import("pdf-lib");
    const doc = await PDFDocument.load(await file.arrayBuffer());
    if (k === 110) {
      let removed = 0;
      for (const page of doc.getPages()) {
        const list = page.node.Annots();
        if (!list) continue;
        for (let i = list.size() - 1; i >= 0; i--)
          if (
            ["/Watermark", "/Stamp"].includes(
              String(list.lookup(i).get(PDFName.of("Subtype"))),
            )
          ) {
            list.remove(i);
            removed++;
          }
      }
      if (!removed)
        return "No removable stamp or watermark annotations found. Flattened artwork is unchanged.";
      send(
        new Blob([await doc.save()], { type: "application/pdf" }),
        "without-stamps.pdf",
      );
      return removed + " annotations removed.";
    }
    const dest = await PDFDocument.create();
    const pages = doc.getPages(),
      n = k === 146 ? Math.ceil(pages.length / 4) * 4 : pages.length;
    const slots = k === 145 ? Number(a) : 2,
      cols = Math.ceil(Math.sqrt(slots)),
      w = 842 / cols,
      h = 595 / Math.ceil(slots / cols);
    for (let i = 0; i < n; i += slots) {
      const page = dest.addPage([842, 595]);
      const pair =
        k === 145
          ? Array.from({ length: slots }, (_, j) => i + j)
          : i % 4 === 0
            ? [n - 1 - i / 2, i / 2]
            : [i / 2, n - 1 - i / 2];
      for (const [j, index] of pair.entries()) {
        const source = pages[index];
        if (!source || !source.node.Contents()) continue;
        const image = await dest.embedPage(source),
          scale = Math.min(w / image.width, h / image.height);
        page.drawPage(image, {
          x: (j % cols) * w + (w - image.width * scale) / 2,
          y:
            595 -
            h * (1 + Math.floor(j / cols)) +
            (h - image.height * scale) / 2,
          xScale: scale,
          yScale: scale,
        });
      }
    }
    return send(
      new Blob([await dest.save()], { type: "application/pdf" }),
      "print.pdf",
    );
  }
  if (k >= 130 && k <= 132) {
    const zip = await (await import("jszip")).default.loadAsync(file);
    const paths = Object.keys(zip.files)
      .filter((x) =>
        [
          /^word\/document.xml$/,
          /^ppt\/slides\/slide\d+\.xml$/,
          /^xl\/worksheets\/sheet\d+\.xml$/,
        ][k - 130].test(x),
      )
      .sort((x, y) => x.localeCompare(y, undefined, { numeric: true }));
    requireInput(paths.length, "Choose a matching modern Office file.");
    const load = async (p) =>
      new DOMParser().parseFromString(
        await zip.file(p).async("string"),
        "application/xml",
      );
    const nodes = (el, name) => [...el.getElementsByTagNameNS("*", name)];
    const strings = zip.file("xl/sharedStrings.xml")
      ? nodes(await load("xl/sharedStrings.xml"), "si").map(
          (n) => n.textContent,
        )
      : [];
    const blocks = [];
    for (const path of paths) {
      const xml = await load(path);
      if (k === 132)
        blocks.push(
          nodes(xml, "row")
            .map((row) =>
              nodes(row, "c")
                .map((cell) =>
                  cell.getAttribute("t") === "s"
                    ? strings[Number(cell.textContent)]
                    : cell.textContent,
                )
                .join("  "),
            )
            .join("\n"),
        );
      else
        blocks.push(
          nodes(xml, "p")
            .map((p) =>
              nodes(p, "t")
                .map((t) => t.textContent)
                .join(""),
            )
            .join("\n"),
        );
    }
    return (await import("./pdf.js")).run(
      128,
      [blocks.join("\n\n")],
      [],
      send,
      valid,
    );
  }
  if (k === 142 || k === 144) {
    requireInput(
      a.length >= 12 && (k !== 142 || b.length >= 12),
      "Use at least 12 characters for each required password.",
    );
    const { encryptPDF } = await import("@pdfsmaller/pdf-encrypt");
    const result = await encryptPDF(
      new Uint8Array(await file.arrayBuffer()),
      b,
      {
        algorithm: "AES-256",
        ownerPassword: a,
        allowPrinting: k === 142,
        allowModifying: k === 142,
        allowCopying: k === 142,
      },
    );
    return send(
      new Blob([result], { type: "application/pdf" }),
      "protected.pdf",
    );
  }
  if (k === 196) return (await import("cronstrue")).default.toString(a);
  if (k === 191 || k === 252) {
    // Keep quoted strings and line comments intact.
    const token =
      /'(?:''|\\.|[^'\\])*'|"(?:""|\\.|[^"\\])*"|--[^\n]*\n?|\/\*[\s\S]*?\*\/|\s+|[^'"/\s-]+|./g;
    return (a.match(token) || [])
      .map((x) =>
        /^\s+$/.test(x)
          ? " "
          : x.startsWith("/*") && !x.startsWith("/*!")
            ? " "
            : x,
      )
      .join("")
      .trim();
  }
  if (k === 250)
    return a
      .split(
        /(<(?:pre|textarea|script|style)\b[^>]*>[\s\S]*?<\/(?:pre|textarea|script|style)>)/gi,
      )
      .map((part, i) =>
        i % 2
          ? part
          : part.replace(/<!--[\s\S]*?-->/g, "").replace(/>\s+</g, "><"),
      )
      .join("")
      .trim();
  if (k === 228) {
    const url = a.match(/https?:\/\/[^\s"']+/)?.[0];
    requireInput(url, "Enter a curl command containing an HTTP URL.");
    const method = a.match(/(?:-X|--request)\s+["']?([A-Za-z]+)/)?.[1] || "GET";
    return (
      "fetch(" +
      JSON.stringify(url) +
      ", {method:" +
      JSON.stringify(method) +
      "})"
    );
  }
  if (k === 259) {
    requireInput(utf8(b).length >= 32, "Use a 32-byte or longer HMAC secret.");
    const body =
      url64(utf8('{"alg":"HS256","typ":"JWT"}')) +
      "." +
      url64(utf8(JSON.stringify(JSON.parse(a))));
    const key = await crypto.subtle.importKey(
      "raw",
      utf8(b),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    return (
      body + "." + url64(await crypto.subtle.sign("HMAC", key, utf8(body)))
    );
  }
  if (k >= 260 && k <= 264) {
    const ip = (await import("ipaddr.js")).default;
    const number = (str) => {
      const addr = ip.parse(str);
      requireInput(addr.kind() === "ipv4");
      return addr.toByteArray().reduce((n, x) => n * 256 + x, 0);
    };
    const str = (n) => [24, 16, 8, 0].map((i) => (n >>> i) & 255).join(".");
    if (k === 263) {
      const addr = ip.IPv6.parse(a);
      return {
        compressed: addr.toString(),
        expanded: addr.toNormalizedString(),
        network: ip.IPv6.networkAddressFromCIDR(a + "/" + b).toString(),
      };
    }
    if (k === 264) {
      const n = number(a);
      return {
        decimal: n,
        hex: n.toString(16).padStart(8, "0"),
        binary: n.toString(2).padStart(32, "0"),
      };
    }
    if (k === 262) {
      let start = number(a),
        end = number(b);
      requireInput(start <= end);
      const blocks = [];
      while (start <= end) {
        let size = 1;
        while (
          size < 2 ** 32 &&
          start % (size * 2) === 0 &&
          start + 2 * size <= end + 1
        )
          size *= 2;
        blocks.push(str(start) + "/" + (32 - Math.log2(size)));
        start += size;
      }
      return blocks;
    }
    const [host, prefix] = a.split("/");
    requireInput(
      prefix && Number.isInteger(+prefix) && prefix >= 0 && prefix <= 32,
    );
    const count = 2 ** (32 - prefix),
      base = Math.floor(number(host) / count) * count;
    if (k === 261) {
      requireInput(
        Number.isInteger(+b) && b >= +prefix && b <= 32 && b - prefix <= 12,
        "Choose a longer prefix, up to 4096 subnets.",
      );
      return Array.from(
        { length: 2 ** (b - prefix) },
        (_, i) => str(base + i * 2 ** (32 - b)) + "/" + b,
      );
    }
    return {
      network: str(base),
      mask: str(2 ** 32 - count),
      lastAddress: str(base + count - 1),
      addresses: count,
    };
  }
  if (k === 269) {
    const katex = await import("katex");
    await import("katex/dist/katex.min.css");
    return katex.default.renderToString(a, { trust: false, output: "mathml" });
  }
  if (k === 338) {
    const xml = new DOMParser().parseFromString(a, "image/svg+xml");
    requireInput(xml.documentElement.localName === "svg");
    xml.querySelectorAll("metadata,desc").forEach((el) => el.remove());
    return new XMLSerializer()
      .serializeToString(xml.documentElement)
      .replace(/>\s+</g, "><");
  }
  if (k === 351) {
    const [r, g, b] = a.match(/\w\w/g).map((x) => parseInt(x, 16)),
      rgb = (v) => "rgb(" + v.map(Math.round).join(", ") + ")";
    return {
      achromatopsia: rgb(Array(3).fill(0.2126 * r + 0.7152 * g + 0.0722 * b)),
      protanopia: rgb([
        0.567 * r + 0.433 * g,
        0.558 * r + 0.442 * g,
        0.242 * g + 0.758 * b,
      ]),
      deuteranopia: rgb([
        0.625 * r + 0.375 * g,
        0.7 * r + 0.3 * g,
        0.3 * g + 0.7 * b,
      ]),
      tritanopia: rgb([
        0.95 * r + 0.05 * g,
        0.433 * g + 0.567 * b,
        0.475 * g + 0.525 * b,
      ]),
    };
  }
  if (k === 375 || k === 398) {
    const binary = [
      "add",
      "subtract",
      "multiply",
      "divide",
      "pow",
      "hypot",
      "combinations",
    ].includes(a);
    requireInput(
      b !== "" && (!binary || c !== ""),
      "Enter the required values.",
    );
    const trig = ["sin", "cos", "tan"].includes(a);
    const x = +b * (d === "Degrees" && trig ? Math.PI / 180 : 1),
      y = +c;
    if (a === "tan" && Math.abs(Math.cos(x)) < Number.EPSILON)
      throw Error("Tangent is undefined here.");
    const result =
      {
        add: () => x + y,
        subtract: () => x - y,
        multiply: () => x * y,
        divide: () => x / y,
        combinations: () => {
          requireInput(
            Number.isSafeInteger(x) &&
              Number.isSafeInteger(y) &&
              x >= y &&
              y >= 0 &&
              x <= 10000,
            "Use integers 0 ≤ r ≤ n ≤ 10000.",
          );
          let total = 1n;
          for (let i = 1; i <= Math.min(y, x - y); i++)
            total = (total * BigInt(x - i + 1)) / BigInt(i);
          return Number(total);
        },
        factorial: () => {
          requireInput(Number.isInteger(x) && x >= 0 && x <= 170);
          let n = 1;
          for (let j = 2; j <= x; j++) n *= j;
          return n;
        },
      }[a]?.() ?? Math[a](x, y);
    requireInput(Number.isFinite(result), "Outside real-number range.");
    return d === "Degrees" && ["asin", "acos", "atan"].includes(a)
      ? (result * 180) / Math.PI
      : result;
  }
  if (k === 446 || k === 447) {
    requireInput(a > 0 && b > 0);
    if (k === 446)
      return {
        adultBMI: +(a / (b / 100) ** 2).toFixed(2),
        note: "Screening estimate only.",
      };
    requireInput(c >= 19 && c <= 78 && e >= 1 && e <= 2.5);
    const rest = 10 * a + 6.25 * b - 5 * c + (d === "Female" ? -161 : 5);
    requireInput(rest > 0);
    return {
      restingKcal: Math.round(rest),
      estimatedDailyKcal: Math.round(rest * e),
      note: "Mifflin–St Jeor adult estimate using your activity multiplier.",
    };
  }
  if (k === 493) {
    requireInput(Number.isInteger(+a) && +a >= 6 && +a <= 30);
    const { wordlist } = await import("@scure/bip39/wordlists/english.js");
    return Array.from(
      crypto.getRandomValues(new Uint16Array(+a)),
      (n) => wordlist[n % 2048],
    ).join("-");
  }
  if (k === 510) {
    const pair = await crypto.subtle.generateKey({ name: "Ed25519" }, true, [
      "sign",
      "verify",
    ]);
    const pub = new Uint8Array(
      await crypto.subtle.exportKey("raw", pair.publicKey),
    );
    const wire = Uint8Array.from([
      0,
      0,
      0,
      11,
      ...utf8("ssh-ed25519"),
      0,
      0,
      0,
      32,
      ...pub,
    ]);
    const secret = b64(await crypto.subtle.exportKey("pkcs8", pair.privateKey));
    send(
      new Blob([
        "-----BEGIN PRIVATE KEY-----\n" +
          secret +
          "\n-----END PRIVATE KEY-----\n",
      ]),
      "private.pkcs8.pem",
    );
    return "ssh-ed25519 " + b64(wire);
  }
  if ([520, 535, 536, 539].includes(k)) {
    const buffer = await new OfflineAudioContext(2, 1, 44100).decodeAudioData(
      await file.arrayBuffer(),
    );
    const left = buffer.getChannelData(0);
    if (k === 520) {
      const energy = new Float64Array(128);
      const cv = canvas(900, 128),
        ctx = cv.getContext("2d"),
        image = ctx.createImageData(900, 128);
      for (let x = 0; x < 900; x++)
        for (let y = 0; y < 128; y++) {
          let re = 0,
            im = 0,
            at = Math.floor(((left.length - 256) * x) / 900);
          for (let j = 0; j < 256; j++) {
            const value =
                (left[j + at] || 0) * Math.sin((Math.PI * j) / 256) ** 2,
              t = (2 * Math.PI * j * y) / 256;
            re += value * Math.cos(t);
            im += value * Math.sin(t);
          }
          energy[y] += re * re + im * im;
          const amp = 40 * Math.log1p(8 * Math.hypot(re, im));
          image.data.set(
            [amp * 0.7, amp, amp * 0.85, 255],
            4 * ((127 - y) * 900 + x),
          );
        }
      ctx.putImageData(image, 0, 0);
      send(await encode(cv), "spectrum.png", true);
      const peak = Math.max(...energy.slice(1));
      return {
        dominantBandHz: peak
          ? Math.round((energy.indexOf(peak) * buffer.sampleRate) / 256)
          : null,
        binWidthHz: buffer.sampleRate / 256,
      };
    }
    if (k === 539) {
      let start = 0,
        end = buffer.length;
      const quiet = (i) =>
        Math.abs(left[i]) < 0.003 &&
        (buffer.numberOfChannels < 2 ||
          Math.abs(buffer.getChannelData(1)[i]) < 0.003);
      while (start < end && quiet(start)) start++;
      while (end > start && quiet(end - 1)) end--;
      requireInput(end > start, "Only silence detected.");
      return send(wav(buffer, start / 44100, end / 44100, 1), "trimmed.wav");
    }
    const { SoundTouch, SimpleFilter, WebAudioBufferSource } =
      await import("soundtouchjs");
    const fx = new SoundTouch();
    if (k === 535) {
      requireInput(a >= 0.5 && a <= 2, "Use 0.5 to 2.");
      fx.tempo = +a;
    } else {
      requireInput(a >= -12 && a <= 12);
      fx.pitchSemitones = +a;
    }
    const n = Math.ceil(buffer.length / (k === 535 ? a : 1));
    requireInput(n < 25000000, "Select a shorter recording.");
    const padded = new AudioBuffer({
      length: buffer.length + 32768,
      sampleRate: 44100,
      numberOfChannels: 2,
    });
    for (let i = 0; i < 2; i++)
      padded.copyToChannel(
        buffer.getChannelData(i % buffer.numberOfChannels),
        i,
      );
    const filter = new SimpleFilter(new WebAudioBufferSource(padded), fx);
    const output = new AudioBuffer({
      length: n,
      sampleRate: 44100,
      numberOfChannels: 2,
    });
    const chunk = new Float32Array(8192);
    let offset = 0;
    while (offset < n) {
      const written = filter.extract(chunk, Math.min(4096, n - offset));
      if (!written) break;
      for (let channel = 0; channel < 2; channel++) {
        const out = output.getChannelData(channel);
        for (let i = 0; i < written; i++)
          out[offset + i] = chunk[i * 2 + channel];
      }
      offset += written;
    }
    requireInput(offset > 0, "Could not decode audio.");
    return send(wav(output, 0, offset / 44100, 1), "processed.wav");
  }
  throw Error("Unknown operation");
}
