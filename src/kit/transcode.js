import {
  Input,
  BlobSource,
  ALL_FORMATS,
  Output,
  BufferTarget,
  Conversion,
  WebMOutputFormat,
  Mp4OutputFormat,
  Mp3OutputFormat,
  WavOutputFormat,
  canEncodeAudio,
} from "mediabunny";
let mp3, aac;
export async function convert(
  file,
  { start, end, format, frameRate, bitrate, silent },
  status,
  signal,
) {
  const input = new Input({
    source: new BlobSource(file),
    formats: ALL_FORMATS,
  });
  const [Container, ext, videoCodec, audioCodec] = {
    "video/webm": [WebMOutputFormat, "webm", "vp8", "opus"],
    "video/mp4": [Mp4OutputFormat, "mp4", "avc", "aac"],
    "audio/mpeg": [Mp3OutputFormat, "mp3", null, "mp3"],
    "audio/wav": [WavOutputFormat, "wav", null, "pcm-s16"],
  }[format];
  let job;
  const stop = () => job?.cancel().catch(() => {});
  try {
    const sound = await input.getPrimaryAudioTrack();
    if (!videoCodec && !sound)
      throw Error("This file has no audio track. Choose a file with audio.");
    if (videoCodec && !(await input.getPrimaryVideoTrack()))
      throw Error("For audio files select MP3 or WAV.");
    const withAudio = sound && (!videoCodec || !silent);
    if (withAudio && audioCodec === "mp3")
      await (mp3 ??= import("@mediabunny/mp3-encoder").then((m) =>
        m.registerMp3Encoder(),
      ));
    if (withAudio && audioCodec === "aac" && !(await canEncodeAudio("aac")))
      await (aac ??= import("@mediabunny/aac-encoder").then((m) =>
        m.registerAacEncoder(),
      ));
    const target = new BufferTarget();
    const output = new Output({ format: new Container(), target });
    job = await Conversion.init({
      input,
      output,
      tracks: "primary",
      trim: { start, end },
      video: videoCodec ? { codec: videoCodec, frameRate } : { discard: true },
      audio: withAudio
        ? { codec: audioCodec, ...(ext === "wav" ? {} : { bitrate }) }
        : { discard: true },
      showWarnings: false,
    });
    if (
      !job.isValid ||
      job.discardedTracks.some((d) =>
        d.track.isVideoTrack() ? !!videoCodec : !!withAudio,
      )
    )
      throw Error(
        "This browser cannot convert all selected tracks. Try another format or remove audio.",
      );
    signal.throwIfAborted();
    signal.addEventListener("abort", stop, { once: true });
    let last = -1;
    job.onProgress = (p) => {
      const n = Math.floor(100 * p);
      if (last !== n) {
        last = n;
        status("Converting " + n + "%");
      }
    };
    await job.execute();
    if (!target.buffer?.byteLength)
      throw Error("No samples exported. Choose a longer selection.");
    return { blob: new Blob([target.buffer], { type: format }), ext };
  } finally {
    signal.removeEventListener("abort", stop);
    input.dispose();
  }
}
