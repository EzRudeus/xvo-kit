import {
  Input,
  BlobSource,
  ALL_FORMATS,
  Conversion,
  Output,
  BufferTarget,
  WebMOutputFormat,
  Mp4OutputFormat,
} from "mediabunny";

// Browser recorders often omit the duration and seek index. Remux the encoded
// packets into a seekable local copy and leave the original File unchanged.
export async function seekable(file, signal, progress) {
  const input = new Input({
    formats: ALL_FORMATS,
    source: new BlobSource(file),
  });
  let job;
  const stop = () => job?.cancel().catch(() => {});
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track) throw Error("This file has no readable video track.");
    const codec = await track.getCodec();
    const webm = ["vp8", "vp9", "av1"].includes(codec);
    const target = new BufferTarget();
    const output = new Output({
      target,
      format: webm ? new WebMOutputFormat() : new Mp4OutputFormat(),
    });
    const audio = await input.getPrimaryAudioTrack();
    job = await Conversion.init({
      input,
      output,
      tracks: "primary",
      showWarnings: false,
    });
    if (
      !job.isValid ||
      job.discardedTracks.some(({ track: t }) => t === track || t === audio)
    )
      throw Error("This browser cannot read all tracks in this file.");
    signal.throwIfAborted();
    signal.addEventListener("abort", stop, { once: true });
    let last = 0;
    job.onProgress = (p) => {
      const n = Math.floor(p * 100);
      if (n > last) {
        progress("Preparing timeline · " + n + "%");
        last = n;
      }
    };
    await job.execute();
    signal.throwIfAborted();
    return new File([target.buffer], file.name, {
      type: webm ? "video/webm" : "video/mp4",
    });
  } finally {
    signal.removeEventListener("abort", stop);
    input.dispose();
  }
}
