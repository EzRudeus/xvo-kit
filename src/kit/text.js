const bytes = (s) => new TextEncoder().encode(s);
const decode = (a) =>
  new TextDecoder("utf8", { fatal: true }).decode(Uint8Array.from(a));
const hex = (a) => [...a].map((x) => x.toString(16).padStart(2, "0")).join("");
function b64(a) {
  let s = "";
  for (let i = 0; i < a.length; i += 8192)
    s += String.fromCharCode(...a.subarray(i, i + 8192));
  return btoa(s);
}
function random(n) {
  if (!Number.isSafeInteger(n) || n < 1 || n > 2 ** 32)
    throw Error("Invalid random range");
  let x;
  do {
    x = crypto.getRandomValues(new Uint32Array(1))[0];
  } while (x >= 2 ** 32 - (2 ** 32 % n));
  return x % n;
}
const ordered = (x) =>
  Array.isArray(x)
    ? x.map(ordered)
    : x && typeof x === "object"
      ? Object.fromEntries(
          Object.keys(x)
            .sort()
            .map((k) => [k, ordered(x[k])]),
        )
      : x;
const quote = (x) =>
  x === null
    ? "NULL"
    : typeof x === "number"
      ? String(x)
      : "'" + String(x).replaceAll("'", "''") + "'";
const shell = (x) => "'" + x.replaceAll("'", "'\\''") + "'";
export async function run(
  k,
  [s = "", a = "", b = "", c = "", replacement = ""],
  files = [],
  send,
) {
  if (k === 180 || k === 181 || k === 186) return binary(k, s, a, files, send);
  const lines = s.split(/\r?\n/),
    words = s.match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu) || [];
  const parts =
    s
      .replace(/(\p{Ll})(\p{Lu})/gu, "$1 $2")
      .match(/[\p{L}\p{N}]+/gu)
      ?.map((x) => x.toLowerCase()) || [];
  const cap = (x) => x.charAt(0).toUpperCase() + x.slice(1);
  if ([153, 154, 156, 157, 168, 169, 170, 171, 172, 242].includes(k)) {
    const Papa = (await import("papaparse")).default;
    const { data, errors } = Papa.parse(s, {
      skipEmptyLines: true,
      delimiter: k === 168 ? "\t" : undefined,
    });
    if (!data.length) throw Error("Empty table");
    const [head, ...rest] = data;
    const issues = rest.flatMap((r, i) =>
      r.length === head.length ? [] : ["Wrong column count on row " + (i + 2)],
    );
    if (k === 171)
      return (
        [...errors.map((x) => x.message), ...issues].join("\n") || "Valid CSV"
      );
    if (issues.length || errors.some((e) => e.type === "Quotes"))
      throw Error("Check CSV quotes and row lengths.");
    if (k === 153 || k === 157)
      return head.map((name, i) => ({
        name,
        rows: rest.length,
        missing: rest.filter((r) => !r[i].trim()).length,
        unique: new Set(rest.map((r) => r[i])).size,
      }));
    if (k === 156) {
      const seen = new Set();
      return (
        Papa.unparse(
          rest.filter((r) => {
            const key = JSON.stringify(r);
            if (seen.has(key)) return true;
            seen.add(key);
          }),
        ) || "No duplicate rows"
      );
    }
    if (k === 242)
      return sql(
        rest.map((row) => Object.fromEntries(head.map((h, i) => [h, row[i]]))),
      );
    if (k === 170 && (a.length !== 1 || /[\r\n"]/.test(a)))
      throw Error("Choose one separator");
    return Papa.unparse(
      k === 154
        ? data.map((r) => r.map((x) => x.trim())).filter((r) => r.some(Boolean))
        : data,
      { delimiter: k === 169 ? "\t" : k === 170 ? a : ",", quotes: k === 172 },
    );
  }
  if ([163, 164, 165, 213, 214, 215, 218].includes(k)) {
    const j = JSON.parse(s);
    if (k === 164) return "Valid JSON";
    if (k === 213) return JSON.stringify(j);
    if (k === 215) {
      const flat = [];
      function walk(x, path) {
        if (x && typeof x === "object" && Object.keys(x).length)
          for (const [key, v] of Object.entries(x))
            walk(
              v,
              path + "/" + key.replaceAll("~", "~0").replaceAll("/", "~1"),
            );
        else flat.push([path, x]);
      }
      walk(j, "");
      return Object.fromEntries(flat);
    }
    return k === 218 ? j : JSON.stringify(k === 214 ? ordered(j) : j, null, 2);
  }
  if ([173, 174, 175, 406].includes(k)) {
    if (/(^|,)\s*(,|$)/.test(s)) throw Error("Missing number.");
    const arr = s
      .trim()
      .split(/[\s,]+/)
      .map(Number)
      .sort((x, y) => x - y);
    if (
      !s.trim() ||
      arr.some((x) => !Number.isFinite(x)) ||
      !(+a >= 0 && +a <= 100)
    )
      throw Error("Check numbers and percentile");
    const n = arr.length,
      mean = arr.reduce((x, y) => x + y) / n,
      p = ((n - 1) * a) / 100,
      variance = arr.reduce((t, x) => t + (x - mean) ** 2, 0) / n;
    const quantile = (q) => {
      const i = (n - 1) * q;
      return (
        arr[Math.floor(i)] + (arr[Math.ceil(i)] - arr[Math.floor(i)]) * (i % 1)
      );
    };
    const q1 = quantile(0.25),
      q3 = quantile(0.75),
      iqr = q3 - q1;
    const counts = new Map();
    let highest = 0;
    for (const value of arr) {
      const count = (counts.get(value) || 0) + 1;
      counts.set(value, count);
      highest = Math.max(highest, count);
    }
    return {
      count: n,
      median: quantile(0.5),
      q1,
      q3,
      iqr,
      range: arr.at(-1) - arr[0],
      modes:
        highest === 1
          ? []
          : [...counts]
              .filter(([, count]) => count === highest)
              .map(([v]) => v),
      outliers: arr.filter((v) => v < q1 - 1.5 * iqr || v > q3 + 1.5 * iqr),
      populationVariance: variance,
      sampleVariance: n > 1 ? (variance * n) / (n - 1) : null,
      mean,
      min: arr[0],
      max: arr.at(-1),
      populationSD: Math.sqrt(variance),
      sampleSD: n > 1 ? Math.sqrt((variance * n) / (n - 1)) : null,
      percentile:
        arr[Math.floor(p)] + (arr[Math.ceil(p)] - arr[Math.floor(p)]) * (p % 1),
    };
  }
  if ([176, 257, 258].includes(k)) {
    if (!a || s.length > 200000)
      throw Error("Provide a pattern and up to 200,000 characters");
    return new Promise((resolve, reject) => {
      const worker = new Worker(new URL("./regex-worker.js", import.meta.url), {
        type: "module",
      });
      const timer = setTimeout(() => {
        worker.terminate();
        reject(Error("Pattern took too long"));
      }, 2000);
      worker.onmessage = ({ data }) => {
        clearTimeout(timer);
        worker.terminate();
        if (data.error) reject(Error(data.error));
        else resolve(data.value);
      };
      worker.postMessage({ s, a, b, k, c, replacement });
    });
  }
  if ([167, 290, 318].includes(k)) {
    const format = (t) =>
      k === 167 ? JSON.stringify(ordered(JSON.parse(t)), null, 2) : t;
    return (
      (await import("diff")).createTwoFilesPatch(
        "Original",
        "Modified",
        format(s),
        format(a),
        undefined,
        undefined,
        { timeout: 1200 },
      ) ?? "Comparison timed out"
    );
  }
  if (k === 179 || k === 499) {
    const [h, p, sig, ...rest] = s.trim().split(".");
    if (!h || !p || sig === undefined || rest.length)
      throw Error("Expected three JWT segments.");
    const read = (x) =>
      JSON.parse(
        decode(
          [...atob(x.replaceAll("-", "+").replaceAll("_", "/"))].map((v) =>
            v.charCodeAt(0),
          ),
        ),
      );
    const header = read(h),
      payload = read(p);
    if (k !== 179 || !a) return { verified: false, header, payload };
    if (
      !["HS256", "HS384", "HS512"].includes(b) ||
      header.alg !== b ||
      header.crit ||
      header.b64 === false
    )
      throw Error("Unsupported or unexpected JWT algorithm or extension.");
    const key = await crypto.subtle.importKey(
      "raw",
      bytes(a),
      { name: "HMAC", hash: "SHA-" + b.slice(2) },
      false,
      ["verify"],
    );
    const signature = Uint8Array.from(
      atob(sig.replaceAll("-", "+").replaceAll("_", "/")),
      (v) => v.charCodeAt(0),
    );
    return {
      signatureValid: await crypto.subtle.verify(
        "HMAC",
        key,
        signature,
        bytes(h + "." + p),
      ),
      note: "Check issuer, audience and expiration separately.",
      header,
      payload,
    };
  }
  if (k === 182) return encodeURIComponent(s);
  if (k === 183) return decodeURIComponent(s);
  if (k === 184)
    return s.replace(/[&<>"']/g, (x) => "&#" + x.charCodeAt(0) + ";");
  if (k === 185) {
    const t = document.createElement("textarea");
    t.innerHTML = s.replaceAll("<", "&lt;");
    return t.value;
  }
  if ([188, 492, 494, 495, 500, 501, 502].includes(k)) {
    const n = Number(s);
    if (!Number.isInteger(n) || n < 1 || n > 4096)
      throw Error("Choose a length from 1 to 4096");
    const alphabet =
      k === 502
        ? "0123456789"
        : "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789" +
          (k === 492 ? "!@#$%^&*-_+" : "-_");
    if ([495, 500, 501].includes(k))
      return (k === 501 ? b64 : hex)(crypto.getRandomValues(new Uint8Array(n)));
    return Array.from(
      { length: n },
      () => alphabet[random(alphabet.length)],
    ).join("");
  }
  if ([189, 428, 429, 430].includes(k)) {
    const d = new Date(s),
      seconds = Math.round((d - Date.now()) / 1000);
    if (!isFinite(d)) throw Error("Invalid date");
    return k === 429
      ? new Intl.RelativeTimeFormat("en").format(seconds, "second")
      : k === 430
        ? Math.max(0, seconds) + " seconds remaining"
        : {
            iso: d.toISOString(),
            unix: Math.floor(+d / 1000),
            local: d.toString(),
          };
  }
  if (k === 192 || k === 193) {
    const y = await import("yaml");
    if (k === 193) {
      try {
        return y.stringify(JSON.parse(s));
      } catch {
        return JSON.stringify(y.parse(s), null, 2);
      }
    }
    return y.stringify(y.parse(s));
  }
  if (k === 194 || k === 195) {
    const doc = new DOMParser().parseFromString(s, "application/xml");
    const error = doc.querySelector("parsererror");
    if (error) throw Error(error.textContent);
    if (k === 195) return "Valid XML";
    function indent(el, depth) {
      if (
        !el.children.length ||
        [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())
      )
        return;
      for (const child of [...el.children]) {
        child.before("\n" + "  ".repeat(depth + 1));
        indent(child, depth + 1);
      }
      el.append("\n" + "  ".repeat(depth));
    }
    indent(doc.documentElement, 0);
    return new XMLSerializer().serializeToString(doc);
  }
  if (k === 200)
    return {
      browser: navigator.userAgent,
      languages: navigator.languages,
      screen: [screen.width, screen.height],
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    };
  if (k === 202) return hex(bytes(s));
  if (k === 203) {
    const str = s.replace(/\s/g, "");
    if (!/^([a-f\d]{2})+$/i.test(str)) throw Error("Enter pairs of hex digits");
    return decode(str.match(/../g).map((v) => parseInt(v, 16)));
  }
  if (k >= 204 && k <= 208) {
    const radix = [2, 10, 8, 16, 16][k - 204];
    if (a === "Decode") {
      if (k === 207)
        return s.replace(/\\u([0-9a-f]{4})/gi, (_, v) =>
          String.fromCharCode(parseInt(v, 16)),
        );
      return s
        .trim()
        .split(/\s+/)
        .map((x) => {
          const v = x.replace(/^U\+/i, "");
          if (
            !new RegExp(
              "^[0-" + (radix === 16 ? "9a-f" : radix - 1) + "]+$",
              "i",
            ).test(v)
          )
            throw Error("Invalid digits");
          return String.fromCodePoint(parseInt(v, radix));
        })
        .join("");
    }
    if (k === 207)
      return s
        .split("")
        .map((x) => "\\u" + x.charCodeAt(0).toString(16).padStart(4, "0"))
        .join("");
    return [...s]
      .map(
        (x) =>
          (k === 208 ? "U+" : "") +
          x
            .codePointAt(0)
            .toString(radix)
            .toUpperCase()
            .padStart(k === 204 ? 8 : 1, "0"),
      )
      .join(" ");
  }
  if (k === 210)
    return s.replace(/[a-z]/gi, (x) => {
      const base = x < "a" ? 65 : 97;
      return String.fromCharCode(base + ((x.charCodeAt(0) - base + 13) % 26));
    });
  if (k === 212)
    return [...s].map((x) => [
      x,
      "U+" + x.codePointAt(0).toString(16).toUpperCase(),
      x.codePointAt(0),
    ]);
  if (k === 217) return JSON.stringify(s);
  if (k === 224) return new URLSearchParams(JSON.parse(s)).toString();
  if (k === 225) return [...new URLSearchParams(s.split("?").at(-1))];
  if ([221, 222, 223, 226, 229, 230, 231, 232, 241].includes(k)) {
    const u = new URL(s);
    if (k === 221)
      return {
        origin: u.origin,
        path: u.pathname,
        query: [...u.searchParams],
        fragment: u.hash,
      };
    if (k === 241) {
      if (u.hostname !== "github.com") throw Error("Enter a GitHub URL");
      const [, owner, repo, section, ...path] = u.pathname.split("/");
      return { owner, repo, section, path };
    }
    if (k === 226) {
      for (const [key, value] of Object.entries({
        source: a,
        medium: b,
        campaign: c,
      }))
        if (value) u.searchParams.set("utm_" + key, value);
    }
    if (k >= 229) {
      const url = JSON.stringify(u.href);
      return [
        `curl -X ${a} ${shell(u.href)}`,
        `fetch(${url}, {method: "${a}"})`,
        `axios({url: ${url}, method: "${a}"})`,
        `http ${a} ${shell(u.href)}`,
      ][k - 229];
    }
    for (const key of [...u.searchParams.keys()])
      if (
        /^utm_/i.test(key) ||
        (k === 222 && /^(gclid|fbclid|msclkid)$/i.test(key))
      )
        u.searchParams.delete(key);
    return u.href;
  }
  if (k === 235)
    return Array.from(
      { length: 128 },
      (_, i) =>
        i +
        "  " +
        i.toString(16).padStart(2, "0") +
        "  " +
        JSON.stringify(String.fromCharCode(i)),
    ).join("\n");
  if (k === 243 || k === 244) return sql(JSON.parse(s));
  if (k === 245)
    return (
      "(" +
      s
        .split(/[,\n]/)
        .map((x) => quote(x.trim()))
        .join(", ") +
      ")"
    );
  if ([249, 251, 298].includes(k)) {
    const prettier = await import("prettier/standalone");
    const [parser, plugin] = await (k === 249
      ? Promise.all(["html", import("prettier/plugins/html")])
      : k === 251
        ? Promise.all(["css", import("prettier/plugins/postcss")])
        : Promise.all(["markdown", import("prettier/plugins/markdown")]));
    return prettier.format(s, { parser, plugins: [plugin] });
  }
  if (k === 256) return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if ([267, 268, 294].includes(k)) {
    const { marked } = await import("marked");
    return (await import("dompurify")).default.sanitize(marked.parse(s));
  }
  if (k === 295) return new (await import("turndown")).default().turndown(s);
  if (k === 296)
    return [...s.matchAll(/^(#{1,6})\s+(.+)$/gm)]
      .map(
        ([, h, t]) =>
          "  ".repeat(h.length - 1) +
          "- [" +
          t +
          "](#" +
          t
            .toLowerCase()
            .replace(/\s+/g, "-")
            .replace(/[^\p{L}\p{N}-]/gu, "") +
          ")",
      )
      .join("\n");
  if (k === 297)
    return [...s.matchAll(/\[([^\]]*)\]\(([^)]+)\)/g)].map(
      ([, label, url]) => ({ label, url }),
    );
  if ([271, 273, 274, 315, 316, 317, 487].includes(k)) {
    const stats = {
      characters: [...s].length,
      utf8Bytes: bytes(s).length,
      charactersWithoutSpaces: [...s.replace(/\s/g, "")].length,
      uniqueWords: new Set(words.map((w) => w.toLowerCase())).size,
      words: words.length,
      lines: s ? lines.length : 0,
      paragraphs: s.trim() ? s.trim().split(/\n\s*\n/).length : 0,
      sentences: [
        ...new Intl.Segmenter("en", { granularity: "sentence" }).segment(
          s.trim(),
        ),
      ].length,
      readingSecondsAt200WPM: Math.ceil(words.length * 0.3),
    };
    if (k === 315) {
      stats.wordsPerSentence = stats.sentences
        ? words.length / stats.sentences
        : 0;
      const syllables = words.reduce(
        (total, w) =>
          total +
          Math.max(
            1,
            w
              .toLowerCase()
              .replace(/e$/, "")
              .match(/[aeiouy]+/g)?.length || 0,
          ),
        0,
      );
      if (words.length)
        stats.estimatedEnglishReadingEase = +(
          206.835 -
          1.015 * stats.wordsPerSentence -
          (84.6 * syllables) / words.length
        ).toFixed(1);
    }
    return stats;
  }
  if (k === 275) return [...new Set(lines)].join("\n");
  if (k === 277) return lines.reverse().join("\n");
  if (k === 278) return lines.filter((x) => x.trim()).join("\n");
  const pattern = {
    279: /https?:\/\/[^\s<>"']+/gi,
    280: /[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi,
    281: /#[\p{L}\p{N}_]+/gu,
    282: /@[\w.]+/g,
    306: /[+-]?\d+(?:\.\d+)?/g,
    307: /\+?\d[\d ().-]{5,}\d/g,
  }[k];
  if (pattern) return s.match(pattern)?.join("\n") || "No matches";
  if (k === 284 || k === 285)
    return parts.map((w, i) => (i || k === 285 ? cap(w) : w)).join("");
  if ([238, 286, 287, 288, 308, 309, 310].includes(k)) {
    const str = parts.join(
      { 286: "_", 308: "_", 309: ".", 310: "/" }[k] || "-",
    );
    return k === 308 ? str.toUpperCase() : str;
  }
  if (k === 291) {
    if (!a) throw Error("Enter a search term");
    return s.replaceAll(a, () => b);
  }
  if (k === 292) return lines.map((l, i) => i + 1 + ". " + l).join("\n");
  if (k === 293)
    return s.replaceAll(" ", "·").replaceAll("\t", "→").replaceAll("\n", "↵\n");
  if (k === 299 || k === 300) {
    const size = k === 299 ? 1 : +a;
    if (!Number.isInteger(size) || size < 1 || size > 20)
      throw Error("Use 1–20 words");
    const counts = new Map();
    for (let i = 0; i <= words.length - size; i++) {
      const key = words
        .slice(i, i + size)
        .join(" ")
        .toLowerCase();
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    return Object.fromEntries([...counts].filter(([, n]) => n > 1));
  }
  if (k === 301) {
    for (let i = lines.length - 1; i; i--) {
      const j = random(i + 1);
      [lines[j], lines[i]] = [lines[i], lines[j]];
    }
    return lines.join("\n");
  }
  if (k === 302 || k === 488)
    return lines
      .map((l) => l.trim())
      .join("\n")
      .trim();
  if (k === 303) return s.replace(/[ \t]+/g, " ");
  if (k === 304) {
    const t = document.createElement("template");
    t.innerHTML = s;
    return t.content.textContent;
  }
  if (k === 305) return s.replace(/[“”]/g, '"').replace(/[‘’]/g, "'");
  if (k === 311) return s.toLowerCase();
  if (k === 312) return s.toUpperCase();
  if (k === 313)
    return s.toLowerCase().replace(/(^|\s)\p{L}/gu, (x) => x.toUpperCase());
  if (k === 314)
    return s
      .toLowerCase()
      .replace(/(^|[.!?]\s+)\p{L}/gu, (x) => x.toUpperCase());
  if ([319, 320, 321, 326].includes(k))
    return s.replace(/[a-z]/gi, (x) => {
      const i = x.charCodeAt(0) - (x < "a" ? 65 : 97);
      return k === 321 && x === "h"
        ? "ℎ"
        : String.fromCodePoint(
            { 319: 0x1d5d4, 320: 0x1d400, 321: 0x1d434, 326: 0x24b6 }[k] +
              i +
              (x < "a" ? 0 : 26),
          );
    });
  if (k === 323) return [...s].map((x) => x + "\u0336").join("");
  if (k === 327) return s.normalize("NFKC").replaceAll("\u0336", "");
  if (k === 434) {
    if (!Number.isSafeInteger(+s) || !Number.isSafeInteger(+a))
      throw Error("Use integers");
    return +s + random(+a - s + 1);
  }
  if (k === 435) return "#" + hex(crypto.getRandomValues(new Uint8Array(3)));
  if (k === 437)
    return lines.filter(Boolean)[random(lines.filter(Boolean).length)];
  if (k === 438)
    return { die: 1 + random(6), coin: random(2) ? "Heads" : "Tails" };
  if (k === 489) return lines.join("\n").replace(/\n{3,}/g, "\n\n");
  if (k === 490) return parts.map((x) => "#" + x).join(" ");
  if (k === 491) {
    if (!Number.isInteger(+a) || +a < 1) throw Error("Enter a positive limit");
    const chars = [...s],
      posts = [];
    for (let i = 0; i < chars.length; i += +a)
      posts.push(chars.slice(i, i + +a).join(""));
    return posts.join("\n\n");
  }
  if (k === 498)
    return s.replace(
      /[\w.+-]+@[\w.-]+\.\w+|\+?\d[\d ().-]{5,}\d/g,
      "[redacted]",
    );
  throw Error("Unknown transformation");
}
function sql(data) {
  const rows = Array.isArray(data) ? data : [data],
    keys = Object.keys(rows[0]);
  return (
    'INSERT INTO "records" (' +
    keys.map((k) => '"' + k.replaceAll('"', '""') + '"').join(", ") +
    ") VALUES\n" +
    rows
      .map((r) => "(" + keys.map((k) => quote(r[k] ?? null)).join(", ") + ")")
      .join(",\n") +
    ";"
  );
}

async function binary(k, s, a, files, send) {
  if (k === 180) {
    const file = files[0];
    if (file?.size > 64 * 1024 * 1024)
      throw Error("Choose a file up to 64 MiB.");
    const data = b64(
      file ? new Uint8Array(await file.arrayBuffer()) : bytes(s),
    );
    if (a === "URL-safe")
      return data.replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
    if (a === "Data URL")
      return (
        "data:" +
        (file
          ? file.type || "application/octet-stream"
          : "text/plain;charset=utf-8") +
        ";base64," +
        data
      );
    return data;
  }
  if (k === 181) {
    const data = Uint8Array.from(
      atob(
        s
          .trim()
          .replace(/^data:[^,]*;base64,/i, "")
          .replaceAll("-", "+")
          .replaceAll("_", "/"),
      ),
      (v) => v.charCodeAt(0),
    );
    if (a === "Binary download") return send(new Blob([data]), "decoded.bin");
    return decode(data);
  }
  if (k === 186)
    return hex(
      new Uint8Array(
        await crypto.subtle.digest(
          a,
          files[0] ? await files[0].arrayBuffer() : bytes(s),
        ),
      ),
    );
}
