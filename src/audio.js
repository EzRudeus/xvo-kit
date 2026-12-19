import { clipBounds } from "./logic.js";
export const audioIds = ["atrim", "wav", "gain"];
export function audioUI(id) {
  return (
    '<div class="editor audio" hidden><audio controls></audio><div class="options">' +
    (id === "atrim"
      ? '<div class="row"><label>Start (s)<input id="from" type="number" min="0" step=".01" value="0"></label><label>End (s)<input id="to" type="number" min="0" step=".01"></label></div><div class="row"><button data-cue="from">Set start here</button><button data-cue="to">Set end here</button></div>'
      : id === "gain"
        ? '<label>Volume (%)<input id="gain" type="number" min="0" max="400" value="100"></label><p>High gain can cause distortion.</p>'
        : "") +
    "<p>Export as a 16-bit WAV with up to two channels.</p></div></div>"
  );
}
export function wav(buffer, start, end, gain) {
  const rate = buffer.sampleRate,
    first = Math.round(start * rate),
    last = Math.min(buffer.length, Math.round(end * rate));
  const channels = Math.min(2, buffer.numberOfChannels),
    size = (last - first) * channels * 2;
  if (size <= 0 || size > 268435456)
    throw Error("Choose audio with an output size up to 256 MB.");
  const view = new DataView(new ArrayBuffer(44 + size));
  const str = (i, s) =>
    [...s].forEach((c, j) => view.setUint8(i + j, c.charCodeAt(0)));
  const u32 = (i, x) => view.setUint32(i, x, true),
    u16 = (i, x) => view.setUint16(i, x, true);
  str(0, "RIFF");
  u32(4, 36 + size);
  str(8, "WAVEfmt ");
  u32(16, 16);
  u16(20, 1);
  u16(22, channels);
  u32(24, rate);
  u32(28, rate * channels * 2);
  u16(32, channels * 2);
  u16(34, 16);
  str(36, "data");
  u32(40, size);
  for (let c = 0; c < channels; c++) {
    const vals = buffer.getChannelData(c);
    for (let i = first; i < last; i++) {
      const x = Math.max(-1, Math.min(1, vals[i] * gain));
      view.setInt16(
        44 + ((i - first) * channels + c) * 2,
        Math.round(x * (x < 0 ? 32768 : 32767)),
        true,
      );
    }
  }
  return new Blob([view], { type: "audio/wav" });
}
export function mountAudio(id, file, status) {
  const editor = document.querySelector(".audio"),
    audio = editor.querySelector("audio");
  const url = URL.createObjectURL(file);
  let disposed = false;
  audio.onloadedmetadata = () => {
    if (disposed) return;
    editor.hidden = false;
    if (id === "atrim")
      editor.querySelector("#to").value = audio.duration.toFixed(3);
  };
  audio.onerror = () => {
    if (!disposed)
      status("This audio file cannot be played here. Try a different format.");
  };
  audio.src = url;
  editor.onclick = (e) => {
    const cue = e.target.dataset.cue;
    if (cue)
      editor.querySelector("#" + cue).value = audio.currentTime.toFixed(3);
  };
  return {
    dispose() {
      disposed = true;
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      URL.revokeObjectURL(url);
    },
    async exportFile(link) {
      audio.pause();
      const ctx = new AudioContext();
      try {
        const buf = await ctx.decodeAudioData(await file.arrayBuffer());
        if (disposed) return;
        const [start, end] =
          id === "atrim"
            ? clipBounds(
                editor.querySelector("#from").value,
                editor.querySelector("#to").value,
                buf.duration,
              )
            : [0, buf.duration];
        const gain =
          id === "gain" ? editor.querySelector("#gain").valueAsNumber / 100 : 1;
        if (!Number.isFinite(gain) || gain < 0 || gain > 4)
          throw Error("Set the volume from 0 to 400 percent.");
        link(
          wav(buf, start, end, gain),
          file.name.replace(/\.[^.]+$/, "") + "-" + id + ".wav",
        );
      } finally {
        await ctx.close();
      }
    },
  };
}
