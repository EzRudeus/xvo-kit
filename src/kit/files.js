export async function run(k, [prefix], files, send) {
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
    const data = new Uint8Array(await f.slice(0, 65536).arrayBuffer());
    const hex = Array.from(data, (v) => v.toString(16).padStart(2, "0")).join(
      "",
    );
    if (k === 372) return hex.match(/.{1,32}/g)?.join("\n") || "Empty file";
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
