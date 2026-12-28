export async function run(k, [prefix, mode, term], files, send, valid) {
  if (k === 367) {
    const { default: Zip } = await import("jszip"),
      zip = new Zip();
    if (!/^[\w -]+$/.test(prefix)) throw Error("Choose a simple file prefix.");
    files.forEach((f, i) =>
      zip.file(
        prefix + "-" + (i + 1) + (f.name.match(/\.[a-z0-9]+$/i)?.[0] || ""),
        f,
      ),
    );
    return send(await zip.generateAsync({ type: "blob" }), "renamed.zip");
  }
  if (k === 369 && files.length !== 2) throw Error("Choose two files.");
  const results = [];
  for (const f of files) {
    if (k === 372) {
      let offset = Number(prefix);
      if (!Number.isSafeInteger(offset) || offset < 0 || offset >= f.size)
        throw Error("Choose a byte offset inside the file.");
      if (mode !== "Off") {
        const clean = term.replace(/\s/g, "");
        if (
          !term ||
          term.length > 4096 ||
          (mode === "Hex" && !/^(?:[a-f0-9]{2})+$/i.test(clean))
        )
          throw Error("Enter text or pairs of hex digits.");
        const needle =
          mode === "Hex"
            ? Uint8Array.from(clean.match(/../g), (v) => parseInt(v, 16))
            : new TextEncoder().encode(term);
        let found = false;
        while (offset < f.size && valid()) {
          const chunk = new Uint8Array(
            await f
              .slice(offset, offset + 1048576 + needle.length - 1)
              .arrayBuffer(),
          );
          for (
            let i = chunk.indexOf(needle[0]);
            i >= 0;
            i = chunk.indexOf(needle[0], i + 1)
          )
            if (needle.every((b, j) => chunk[i + j] === b)) {
              offset += i;
              found = true;
              break;
            }
          if (found) break;
          offset += 1048576;
        }
        if (!found) return "No matching bytes";
      }
      const bytes = new Uint8Array(
        await f.slice(offset, offset + 65536).arrayBuffer(),
      );
      const rows = [];
      for (let i = 0; i < bytes.length; i += 16) {
        const row = bytes.subarray(i, i + 16);
        rows.push(
          (offset + i).toString(16).padStart(8, "0") +
            "  " +
            Array.from(row, (b) => b.toString(16).padStart(2, "0"))
              .join(" ")
              .padEnd(47) +
            "  " +
            Array.from(row, (b) =>
              b >= 32 && b < 127 ? String.fromCharCode(b) : ".",
            ).join(""),
        );
      }
      return rows.join("\n");
    }
    const data = new Uint8Array(await f.slice(0, 65536).arrayBuffer());
    const hex = Array.from(data, (v) => v.toString(16).padStart(2, "0")).join(
      "",
    );

    const signature = Object.entries({
      25504446: "PDF",
      "89504e47": "PNG",
      ffd8ff: "JPEG",
      47494638: "GIF",
      "504b0304": "ZIP container",
      52494646: "RIFF",
      "1a45dfa3": "WebM / Matroska",
      494433: "MP3 / ID3",
    }).find(([sig]) => hex.startsWith(sig))?.[1];
    let digest;
    if (k === 368 || k === 369) {
      if (f.size > 268435456) throw Error("Compare files up to 256 MB.");
      digest = Array.from(
        new Uint8Array(
          await crypto.subtle.digest("SHA-256", await f.arrayBuffer()),
        ),
      ).join("-");
    }
    results.push({
      name: f.name,
      bytes: f.size,
      type: f.type,
      signature: signature || "Unrecognized",
      modified: new Date(f.lastModified),
      digest,
    });
  }
  if (k === 369)
    return results[0].digest === results[1].digest
      ? "Identical SHA-256"
      : "Different contents";
  if (k === 368) {
    const groups = new Map();
    for (const r of results)
      groups.set(r.digest, [...(groups.get(r.digest) || []), r.name]);
    return [...groups.values()].filter((g) => g.length > 1);
  }
  return { totalBytes: files.reduce((s, f) => s + f.size, 0), files: results };
}
