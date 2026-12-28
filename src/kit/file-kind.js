// Read only the header. A container signature identifies the possible tools,
// while playback and export still depend on the codecs supported by the browser.
export async function identify(file) {
  const data = new Uint8Array(await file.slice(0, 64).arrayBuffer());
  const header = String.fromCharCode(...data);
  const at = (offset, value) => header.startsWith(value, offset);
  if (at(0, "%PDF-")) return ["split", "PDF"];
  if (at(0, "\x89PNG")) return ["image", "PNG"];
  if (at(0, "\xff\xd8\xff")) return ["image", "JPEG"];
  if (at(0, "GIF8")) return ["image", "GIF"];
  if (at(0, "RIFF")) {
    if (at(8, "WEBP")) return ["image", "WebP"];
    if (at(8, "WAVE")) return ["atrim", "WAV"];
    if (at(8, "AVI ")) return ["trim", "AVI"];
  }
  if (at(0, "\x1aE\xdf\xa3")) {
    const audio = file.type.startsWith("audio/") || /\.weba$/i.test(file.name);
    return [audio ? "atrim" : "trim", "WebM / Matroska"];
  }
  if (at(4, "ftyp")) {
    if (at(8, "avif") || at(8, "avis")) return ["image", "AVIF"];
    if (/^(heic|heix|mif1)/.test(header.slice(8))) return ["heic", "HEIC"];
    if (file.type.startsWith("audio/") || at(8, "M4A "))
      return ["atrim", "M4A"];
    return ["trim", at(8, "qt  ") ? "QuickTime" : "MP4"];
  }
  if (at(0, "fLaC") || at(0, "ID3"))
    return ["atrim", at(0, "ID3") ? "MP3" : "FLAC"];
  if (at(0, "OggS") && header.includes("theora")) return ["trim", "Ogg video"];
  if (at(0, "PK\x03\x04") && !/\.(docx|xlsx|pptx|epub)$/i.test(file.name))
    return ["unzip", "ZIP"];
  return null;
}
