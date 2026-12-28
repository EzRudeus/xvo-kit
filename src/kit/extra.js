import { canvas, encode } from "./picture.js";
import { wav } from "../audio.js";
import rows from "./catalog.json" with { type: "json" };
const need = (ok, msg = "Check the supplied values.") => {
  if (!ok) throw Error(msg);
};
const ascii = (s) => new TextEncoder().encode(s);
const base64 = (data) => {
  let s = "";
  const arr = new Uint8Array(data);
  for (let i = 0; i < arr.length; i += 8192)
    s += String.fromCharCode(...arr.subarray(i, i + 8192));
  return btoa(s);
};
const decode = (x) => Uint8Array.from(atob(x), (s) => s.charCodeAt(0));
function describe(v, ts) {
  if (Array.isArray(v)) {
    const variants = [
      ...new Map(
        v.map((item) => {
          const type = describe(item, ts);
          return [JSON.stringify(type), type];
        }),
      ).values(),
    ];
    const child = ts
      ? variants.join(" | ") || "unknown"
      : variants.length > 1
        ? { anyOf: variants }
        : variants[0] || {};
    return ts ? "Array<" + child + ">" : { type: "array", items: child };
  }
  if (v && typeof v === "object") {
    const props = Object.entries(v).map(([k, x]) => [k, describe(x, ts)]);
    return ts
      ? "{ " +
          props.map(([k, x]) => JSON.stringify(k) + ": " + x).join("; ") +
          " }"
      : { type: "object", properties: Object.fromEntries(props) };
  }
  const type = v === null ? "null" : typeof v;
  return ts ? type : { type };
}
export async function run(k, args, files, send, valid) {
  const [a = "", b = "", c = "", d = "", e = "", f = ""] = args;
  if (k <= 160) {
    const papa = (await import("papaparse")).default;
    const { data, errors } = papa.parse(a, { skipEmptyLines: true });
    need(
      !errors.length &&
        data.length > 1 &&
        data.every((row) => row.length === data[0].length),
      "Enter a CSV table with headers.",
    );
    const [head, ...body] = data,
      i = b - 1,
      j = c - 1;
    need(head[i] != null, "Check column number.");
    if (k === 155) {
      need(head[d - 1] != null, "Choose a valid label column.");
      const values = body.map((row) => (row[i].trim() ? Number(row[i]) : NaN));
      need(
        values.every(Number.isFinite) && values.length < 5000,
        "Select a numeric column with fewer than 5000 rows.",
      );
      const cv = canvas(1000, 500),
        g = cv.getContext("2d");
      g.fillStyle = "#152b23";
      g.fillRect(0, 0, 1000, 500);
      g.fillStyle = "#a3e5c3";
      g.font = "20px sans-serif";
      g.fillText(head[i], 20, 30);
      const max = Math.max(1, ...values.map(Math.abs)),
        w = 940 / values.length;
      values.forEach((v, n) => {
        const x = 30 + (n + 0.5) * w,
          y = 250 - (v / max) * 190;
        if (c === "Line" || c === "Points") {
          g.strokeStyle = g.fillStyle;
          g.lineWidth = 3;
          if (c === "Line" && n) {
            g.beginPath();
            g.moveTo(x - w, 250 - (values[n - 1] / max) * 190);
            g.lineTo(x, y);
            g.stroke();
          }
          g.beginPath();
          g.arc(x, y, 4, 0, Math.PI * 2);
          g.fill();
        } else g.fillRect(30 + n * w, 250, w * 0.85, y - 250);
        if (n < 20 && w > 46)
          g.fillText(body[n][d - 1] + " · " + v, 30 + n * w, 475, w - 4);
      });
      return send(await encode(cv), "chart.png", true);
    }
    if (k === 158) {
      need(d);
      const n = Math.max(...body.map((r) => r[i].split(d).length));
      data.forEach((r, m) => {
        const split = r[i].split(d);
        r.splice(
          i,
          1,
          ...Array.from({ length: n }, (_, j) =>
            m ? (split[j] ?? "") : head[i] + "_" + (j + 1),
          ),
        );
      });
    }
    if (k === 159) {
      need(head[j] !== undefined && i !== j);
      data.forEach((r) => {
        r[i] += d + r[j];
        r.splice(j, 1);
      });
    }
    if (k === 160 || k === 151) {
      const seen = new Set();
      return papa.unparse([
        head,
        ...body
          .filter((r) => {
            if (!r[i].toLowerCase().includes(e.toLowerCase())) return false;
            if (d !== "Remove") return true;
            const key = JSON.stringify(r);
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
          })
          .sort((x, y) =>
            c === "Original order"
              ? 0
              : (c === "Descending" ? -1 : 1) *
                x[i].localeCompare(y[i], undefined, { numeric: true }),
          ),
      ]);
    }
    return papa.unparse(data);
  }
  if (k === 166 || k === 220) return describe(JSON.parse(a), k === 220);
  if (k === 219)
    return (await import("jsonpath-plus")).JSONPath({
      json: JSON.parse(a),
      path: b,
      eval: false,
    });
  const references = {
    177: [
      "Email · ^[^@ ]+@[^@ ]+[.][^@ ]+$",
      "ISO date · ^[0-9]{4}-[0-9]{2}-[0-9]{2}$",
      "Digits · [0-9]+",
      "Hex color · ^#[a-fA-F0-9]{6}$",
    ],
    197: [
      "200 OK",
      "201 Created",
      "204 No Content",
      "301 Moved Permanently",
      "302 Found",
      "304 Not Modified",
      "400 Bad Request",
      "401 Unauthorized",
      "403 Forbidden",
      "404 Not Found",
      "409 Conflict",
      "413 Content Too Large",
      "429 Too Many Requests",
      "500 Internal Server Error",
      "502 Bad Gateway",
      "503 Service Unavailable",
      "504 Gateway Timeout",
    ],
    198: [
      "html text/html",
      "js text/javascript",
      "css text/css",
      "json application/json",
      "pdf application/pdf",
      "png image/png",
      "jpg jpeg image/jpeg",
      "svg image/svg+xml",
      "webp image/webp",
      "mp4 video/mp4",
      "wav audio/wav",
      "csv text/csv",
      "txt text/plain",
      "zip application/zip",
    ],
    233: [
      "Accept · Response formats the client understands",
      "Content-Type · Format of the body",
      "Content-Length · Size in bytes",
      "Cache-Control · Caching policy",
      "ETag · Resource version",
      "Location · Redirect target",
      "User-Agent · Client description",
      "Vary · Request fields used by caches",
    ],
    234: [
      "git status · Working tree",
      "git diff · Unstaged changes",
      "git diff --cached · Staged changes",
      "git branch · Local branches",
      "git log --oneline · History",
      "git switch NAME · Change branch",
      "git add FILE · Stage file",
      "git commit · Record staged changes",
      "git fetch · Refresh remote refs",
    ],
  };
  if (references[k])
    return (
      references[k]
        .filter((x) => x.toLowerCase().includes(a.toLowerCase()))
        .join("\n") || "No matches in this quick reference."
    );
  if (k === 199) {
    const ua = a || navigator.userAgent;
    return {
      ua,
      tokens: ua.match(/[\w.-]+\/[\d.]+/g),
      mobile: /Mobile|Android/i.test(ua),
    };
  }
  if (k === 190) return (await import("sql-formatter")).format(a);
  if (k === 209 || k === 508) {
    const { base32 } = await import("@scure/base");
    if (b === "Encode") return base32.encode(ascii(a));
    const data = base32.decode(
      a
        .replace(/\s/g, "")
        .toUpperCase()
        .replace(/=+$/, "")
        .padEnd(Math.ceil(a.replace(/[\s=]/g, "").length / 8) * 8, "="),
    );
    if (k === 209) return new TextDecoder().decode(data);
    const secret = await crypto.subtle.importKey(
      "raw",
      data,
      { name: "HMAC", hash: "SHA-1" },
      false,
      ["sign"],
    );
    const counter = new DataView(new ArrayBuffer(8));
    counter.setBigUint64(0, BigInt(Math.floor(Date.now() / 30000)));
    const mac = new DataView(await crypto.subtle.sign("HMAC", secret, counter));
    return String(
      (mac.getUint32(mac.getUint8(19) & 15) & 0x7fffffff) % 1000000,
    ).padStart(6, "0");
  }
  if (k === 211) {
    const source = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789".split(""),
      target =
        ".- -... -.-. -.. . ..-. --. .... .. .--- -.- .-.. -- .- -. --- .--. --.- .-. ... - ..- ...- .-- -..- -.-- --.. ----- .---- ..--- ...-- ....- ..... -.... --... ---.. ----.".split(
          " ",
        );
    return b === "Encode"
      ? a
          .toUpperCase()
          .split("")
          .map((x) => (x === " " ? "/" : target[source.indexOf(x)] || "?"))
          .join(" ")
      : a
          .trim()
          .split(/\s+/)
          .map((x) => (x === "/" ? " " : source[target.indexOf(x)] || "?"))
          .join("");
  }
  if (k === 216) {
    let root = Object.create(null);
    for (const [path, value] of Object.entries(JSON.parse(a))) {
      if (!path) return JSON.stringify(value);
      need(path.startsWith("/"), "Use JSON Pointer keys starting with /.");
      let obj = root;
      const parts = path
        .slice(1)
        .split("/")
        .map((x) => x.replaceAll("~1", "/").replaceAll("~0", "~"));
      for (const part of parts.slice(0, -1))
        obj = obj[part] ??= Object.create(null);
      obj[parts.at(-1)] = value;
    }
    return root;
  }
  if (k === 236)
    return (
      {
        Node: "node_modules/\ndist/\ncoverage/",
        Python: "__pycache__/\n*.pyc\n.venv/",
        Rust: "/target/",
        Java: "*.class\ntarget/\nbuild/",
      }[a] + "\n.env\n.DS_Store"
    );
  if (k === 237) {
    need(c);
    return a + (b ? "(" + b + ")" : "") + ": " + c;
  }
  if (k === 239 || k === 240) {
    const semver = (await import("semver")).default;
    need(semver.valid(a), "Use a valid version such as 1.2.3");
    return k === 239 ? semver.inc(a, b) : semver.parse(a);
  }
  if ([246, 247, 248, 436].includes(k)) {
    need(+a > 0 && a <= 10000 && Number.isInteger(+a));
    const pick = (list) => list[Math.floor(Math.random() * list.length)];
    const data = Array.from({ length: +a }, (_, i) => ({
      id: i + 1,
      name:
        pick(["Alex", "Asha", "Maris", "Lee", "Lina", "Sam"]) +
        " " +
        pick(["Kim", "Rao", "Baker", "Mori", "Diaz"]),
      email: "user" + i + "@example.test",
    }));
    if (k === 246) {
      const rows = data.map((user, i) =>
        b === "Orders"
          ? {
              id: user.id,
              customer: user.email,
              totalCents: 100 + ((i * 317) % 50000),
              status: pick(["paid", "pending", "shipped"]),
            }
          : b === "Products"
            ? {
                id: user.id,
                sku: "ITEM-" + (1000 + i),
                priceCents: 500 + ((i * 311) % 9000),
                stock: i % 73,
              }
            : user,
      );
      if (c === "CSV") return (await import("papaparse")).default.unparse(rows);
      const table =
        b === "Products" ? "products" : b === "Orders" ? "orders" : "users";
      if (c === "SQL")
        return (
          "INSERT INTO " +
          table +
          " (" +
          Object.keys(rows[0]).join(", ") +
          ") VALUES\n" +
          rows
            .map(
              (row) =>
                "(" +
                Object.values(row)
                  .map((v) =>
                    typeof v === "string"
                      ? "'" + v.replaceAll("'", "''") + "'"
                      : v,
                  )
                  .join(", ") +
                ")",
            )
            .join(",\n") +
          ";"
        );
      if (c === "TypeScript")
        return (
          "export const " +
          table +
          " = " +
          JSON.stringify(rows, null, 2) +
          " as const;"
        );
      return rows;
    }
    return k === 436
      ? data.map((x) => x.name).join("\n")
      : k === 248
        ? (await import("papaparse")).default.unparse(data)
        : data;
  }
  if (k === 265) {
    need(/^[0-7]{3}$/.test(a));
    return [...a]
      .map(
        (n) => (n & 4 ? "r" : "-") + (n & 2 ? "w" : "-") + (n & 1 ? "x" : "-"),
      )
      .join("");
  }
  if (k === 266) {
    const lines = a.split("\n"),
      cv = canvas(1280, 80 + lines.length * 28),
      g = cv.getContext("2d");
    g.fillStyle = "#14231f";
    g.fillRect(0, 0, cv.width, cv.height);
    g.font = "20px monospace";
    g.fillStyle = "#adeac9";
    lines.forEach((x, i) => g.fillText(x, 36, 52 + 28 * i, 1208));
    return send(await encode(cv), "code.png", true);
  }
  if (k === 289) {
    need(a > 0 && a <= 1000);
    return Array(+a)
      .fill(
        "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Morbi accumsan velit quis dolor tincidunt, eget ornare ligula vulputate.",
      )
      .join("\n\n");
  }
  if (k === 322 || k === 324 || k === 325) {
    const chars =
      k === 322
        ? "𝓪𝓫𝓬𝓭𝓮𝓯𝓰𝓱𝓲𝓳𝓴𝓵𝓶𝓷𝓸𝓹𝓺𝓻𝓼𝓽𝓾𝓿𝔀𝔁𝔂𝔃"
        : k === 324
          ? "ɐqɔpǝɟƃɥᴉɾʞןɯuodbɹsʇnʌʍxʎz"
          : "ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀꜱᴛᴜᴠᴡxʏᴢ";
    const out = a
      .toLowerCase()
      .replace(/[a-z]/g, (x) => [...chars][x.charCodeAt(0) - 97]);
    return k === 324 ? [...out].reverse().join("") : out;
  }
  if (k === 334)
    return Array.from(
      { length: 10 },
      (_, i) => (a * b ** (i - 3)).toFixed(2) + "px",
    ).join("\n");
  if (k === 337 || k === 339 || k === 340) {
    const doc = new DOMParser().parseFromString(a, "image/svg+xml");
    need(doc.documentElement.localName === "svg", "Provide valid SVG markup.");
    if (k === 340)
      return {
        elements: doc.querySelectorAll("*").length,
        paths: doc.querySelectorAll("path").length,
        viewBox: doc.documentElement.getAttribute("viewBox"),
      };
    const clean = (await import("dompurify")).default.sanitize(a, {
      USE_PROFILES: { svg: true, svgFilters: true },
      FORBID_TAGS: ["style", "image", "use", "foreignObject"],
    });
    const blob = new Blob([clean], { type: "image/svg+xml" });
    if (k === 337) return send(blob, "preview.svg", true);
    const im = new Image();
    im.src = URL.createObjectURL(blob);
    try {
      await im.decode();
      const cv = canvas(im.width, im.height);
      cv.getContext("2d").drawImage(im, 0, 0);
      return send(await encode(cv), "converted.png", true);
    } finally {
      URL.revokeObjectURL(im.src);
    }
  }
  if (k === 348 || k === 355) {
    need(a <= 2048);
    const cv = canvas(a, a),
      ctx = cv.getContext("2d"),
      image = ctx.createImageData(+a, +a);
    for (let i = 0; i < image.data.length; i += 4) {
      const x = Math.random() * 255;
      image.data.set([x, x, x, 255], i);
    }
    ctx.putImageData(image, 0, 0);
    const blob = await encode(cv);
    send(blob, "noise.png", true);
    if (k === 348)
      return (
        "background-image:url(data:image/png;base64," +
        base64(await blob.arrayBuffer()) +
        ");"
      );
    return;
  }
  if (k === 349 || k === 350) {
    need(+d > +c && +b >= +a);
    const m = (b - a) / (d - c);
    return `font-size: clamp(${a}px, ${a - m * c}px + ${100 * m}vw, ${b}px);`;
  }
  if (k === 370) {
    const types = Object.create(null);
    for (const file of files) {
      const ext = file.name.includes(".")
        ? file.name.split(".").at(-1).toLowerCase()
        : "(none)";
      const entry = (types[ext] ??= { count: 0, bytes: 0 });
      entry.count++;
      entry.bytes += file.size;
    }
    return {
      count: files.length,
      types,
      files: files.map((x) => ({
        path: x.webkitRelativePath || x.name,
        bytes: x.size,
      })),
    };
  }
  if (k === 371)
    return Object.keys(
      (await (await import("jszip")).default.loadAsync(files[0])).files,
    );
  if (k === 376) {
    const { units } = await import("./registry.js");
    return (await import("./calc.js")).run(
      +Object.keys(units).find((x) => b in units[x]),
      args,
    );
  }
  if (k === 393) {
    const seconds = a * 3600 + b * 60 + Number(c);
    return { hours: seconds / 3600, minutes: seconds / 60, seconds };
  }
  if (k === 407) {
    const x = a.split(",").map(Number),
      w = b.split(",").map(Number);
    need(
      x.length === w.length &&
        w.every((v) => v >= 0) &&
        w.some(Boolean) &&
        x.every(Number.isFinite),
    );
    return x.reduce((s, v, i) => s + v * w[i], 0) / w.reduce((s, v) => s + v);
  }
  if (k === 415) {
    need(+b && +e);
    let n =
        c === "*"
          ? a * d
          : c === "/"
            ? a * e
            : a * e + (c === "+" ? 1 : -1) * b * d,
      m = c === "/" ? b * d : b * e;
    need(m && Number.isSafeInteger(n) && Number.isSafeInteger(m));
    let x = Math.abs(n),
      y = Math.abs(m);
    while (y) [x, y] = [y, x % y];
    return (n / x) * Math.sign(m) + "/" + Math.abs(m) / x;
  }
  if (k === 423) {
    const im = await createImageBitmap(files[0]);
    try {
      const g = canvas(im.width, im.height).getContext("2d");
      g.drawImage(im, 0, 0);
      const img = g.getImageData(0, 0, im.width, im.height);
      return (
        (await import("jsqr")).default(img.data, img.width, img.height)?.data ||
        "No QR code found."
      );
    } finally {
      im.close();
    }
  }
  if (k === 440) {
    let n = +a;
    need(Number.isInteger(n) && n >= 1 && n <= 3999);
    let out = "";
    for (const [v, x] of [
      [1000, "M"],
      [900, "CM"],
      [500, "D"],
      [400, "CD"],
      [100, "C"],
      [90, "XC"],
      [50, "L"],
      [40, "XL"],
      [10, "X"],
      [9, "IX"],
      [5, "V"],
      [4, "IV"],
      [1, "I"],
    ])
      while (n >= v) {
        out += x;
        n -= v;
      }
    return out;
  }
  if (k === 441 || k === 442) {
    need(Number.isSafeInteger(+a));
    return (
      (await import("number-to-words")).default.toWords(+a) +
      (k === 442 ? " only" : "")
    );
  }
  if (k >= 452 && k <= 473) {
    const money = new Intl.NumberFormat("en", {
      style: "currency",
      currency: d,
    });
    const Big = (await import("big.js")).default;
    let total = new Big(0);
    const lines = e
      .trim()
      .split("\n")
      .map((line) => {
        const [name, q, v] = line.split(",");
        need(
          name && q && (v || k === 457),
          "One item per line, e.g. Design, 2, 50",
        );
        const amount = new Big(q.trim()).times(v?.trim() || 0);
        total = total.plus(amount);
        return (
          name +
          " × " +
          q +
          (k === 457 ? "" : "   " + money.format(amount.toString()))
        );
      });
    const title = rows[k][1].replace(" Generator", "");
    const text = [
      title + " #" + c,
      "From " + a,
      "To " + b,
      new Date().toISOString().slice(0, 10),
      "",
      ...lines,
    ].join("\n");
    return k === 457
      ? text
      : text +
          "\n\nSubtotal " +
          money.format(total.toString()) +
          "\nTax " +
          f +
          "%\nTotal " +
          money.format(total.times(new Big(f).div(100).plus(1)).toString());
  }
  if (k >= 504 && k <= 507) {
    need(a.length >= 12, "Use a passphrase with at least 12 characters.");
    const encrypt = k === 504 || k === 506;
    const data =
      k < 506
        ? new Uint8Array(await files[0].arrayBuffer())
        : encrypt
          ? ascii(b)
          : decode(b);
    const salt = encrypt
        ? crypto.getRandomValues(new Uint8Array(16))
        : data.slice(0, 16),
      iv = encrypt
        ? crypto.getRandomValues(new Uint8Array(12))
        : data.slice(16, 28);
    const base = await crypto.subtle.importKey(
      "raw",
      ascii(a),
      "PBKDF2",
      false,
      ["deriveKey"],
    );
    const key = await crypto.subtle.deriveKey(
      { name: "PBKDF2", iterations: 600000, hash: "SHA-256", salt },
      base,
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"],
    );
    const result = encrypt
      ? new Blob([
          salt,
          iv,
          await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, data),
        ])
      : new Blob([
          await crypto.subtle.decrypt(
            { name: "AES-GCM", iv },
            key,
            data.slice(28),
          ),
        ]);
    if (k < 506)
      return send(
        result,
        encrypt ? files[0].name + ".xvo" : files[0].name.replace(/\.xvo$/, ""),
      );
    return encrypt ? base64(await result.arrayBuffer()) : await result.text();
  }
  if (k === 509 || k === 511) {
    const pair = await crypto.subtle.generateKey(
      {
        name: "RSA-OAEP",
        modulusLength: +a,
        publicExponent: new Uint8Array([1, 0, 1]),
        hash: "SHA-256",
      },
      true,
      ["encrypt", "decrypt"],
    );
    for (const [label, format, key] of [
      ["PUBLIC", "spki", pair.publicKey],
      ["PRIVATE", "pkcs8", pair.privateKey],
    ]) {
      const pem = base64(await crypto.subtle.exportKey(format, key))
        .match(/.{1,64}/g)
        .join("\n");
      send(
        new Blob([
          "-----BEGIN " +
            label +
            " KEY-----\n" +
            pem +
            "\n-----END " +
            label +
            " KEY-----\n",
        ]),
        label.toLowerCase() + ".pem",
      );
    }
    return;
  }
  if (k === 547 || k === 548) {
    const { level = 1, meter, seconds } = args.at(-1) ?? {};
    const keys = "123A456B789C*0#D",
      n = k === 547 ? a.length : +b,
      step = k === 547 ? 0.25 : 60 / a;
    need(
      k === 547
        ? /^[0-9A-D*# -]{1,100}$/.test(a)
        : a >= 30 && a <= 260 && n > 0 && n <= 130,
    );
    const audio = new AudioBuffer({
        length: Math.floor((k === 548 && seconds ? seconds : n * step) * 44100),
        sampleRate: 44100,
        numberOfChannels: 1,
      }),
      p = audio.getChannelData(0);
    for (let i = 0; i < p.length; i++) {
      const t = (i / 44100) % step,
        j = keys.indexOf(a[Math.floor(i / 44100 / step)]),
        r = t * Math.PI * 2;
      p[i] =
        k === 548
          ? level *
            0.14 *
            Math.sin(
              (meter && Math.floor(i / 44100 / step) % meter === 0
                ? 1600
                : 1100) * r,
            ) *
            Math.exp(-90 * t)
          : j >= 0 && t < 0.18
            ? level *
              0.09 *
              (Math.sin([697, 770, 852, 941][Math.floor(j / 4)] * r) +
                Math.sin([1209, 1336, 1477, 1633][j % 4] * r))
            : 0;
    }
    return send(wav(audio, 0, audio.duration, 1), "tones.wav");
  }
  throw Error("Unknown operation");
}
