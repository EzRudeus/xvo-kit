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
    '<div class="row"><label>PCM depth<select id="pcm"><option>16</option><option>24</option><option>32</option></select></label><label>Sample rate<select id="sampleRate"><option>44100</option><option>48000</option><option>96000</option><option>22050</option><option>16000</option><option>8000</option></select></label></div><div class="row"><label>Fade in (s)<input type="number" id="fadeIn" min="0" step=".1" value="0"></label><label>Fade out (s)<input type="number" id="fadeOut" min="0" step=".1" value="0"></label></div></div></div>'
  );
}
export function wav(
  buffer,
  start,
  end,
  gain,
  depth = 16,
  fadeIn = 0,
  fadeOut = 0,
) {
  const stride = depth / 8;
  const rate = buffer.sampleRate,
    first = Math.round(start * rate),
    last = Math.min(buffer.length, Math.round(end * rate));
  const channels = Math.min(2, buffer.numberOfChannels),
    size = (last - first) * channels * stride;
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
  u32(28, rate * channels * stride);
  u16(32, channels * stride);
  u16(34, depth);
  str(36, "data");
  u32(40, size);
  for (let c = 0; c < channels; c++) {
    const vals = buffer.getChannelData(c);
    for (let i = first; i < last; i++) {
      const envelope = Math.min(
        1,
        fadeIn > 0 ? (i - first) / rate / fadeIn : 1,
        fadeOut > 0 ? (last - i - 1) / rate / fadeOut : 1,
      );
      const x = Math.max(-1, Math.min(1, vals[i] * gain * envelope));
      const limit = 2 ** (depth - 1),
        sample = Math.round(x * (x < 0 ? limit : limit - 1));
      const offset = 44 + ((i - first) * channels + c) * stride;
      for (let j = 0; j < stride; j++)
        view.setUint8(offset + j, sample >>> (8 * j));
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
      const ctx = new AudioContext({
        sampleRate: +editor.querySelector("#sampleRate").value,
      });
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
          wav(
            buf,
            start,
            end,
            gain,
            +editor.querySelector("#pcm").value,
            +editor.querySelector("#fadeIn").value,
            +editor.querySelector("#fadeOut").value,
          ),
          file.name.replace(/\.[^.]+$/, "") + "-" + id + ".wav",
        );
      } finally {
        await ctx.close();
      }
    },
  };
}
