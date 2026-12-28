import { wav } from "../audio.js";
import { canvas, encode, gif } from "./picture.js";
export async function run(k, [a, b, c, d, settings], files, send, valid) {
  if (k === 519) {
    const { parseGIF, decompressFrames } = await import("gifuct-js");
    const file = parseGIF(await files[0].arrayBuffer());
    if (file.lsd.width * file.lsd.height * file.frames.length > 40000000)
      throw Error("Use a shorter GIF.");
    const screen = canvas(file.lsd.width, file.lsd.height),
      ctx = screen.getContext("2d");
    let i = 0;
    for (const { patch, dims, disposalType } of decompressFrames(file, true)) {
      const { left, top, width, height } = dims,
        tile = canvas(width, height);
      const prev =
        disposalType === 3
          ? ctx.getImageData(0, 0, screen.width, screen.height)
          : null;
      tile
        .getContext("2d")
        .putImageData(new ImageData(patch, width, height), 0, 0);
      ctx.drawImage(tile, left, top);
      send(await encode(screen), "frame-" + ++i + ".png", i < 5);
      if (prev) ctx.putImageData(prev, 0, 0);
      if (disposalType === 2) ctx.clearRect(left, top, width, height);
      if (!valid()) break;
    }
    return;
  }
  if ([515, 517, 518].includes(k)) {
    const { Input, ALL_FORMATS, BlobSource, CanvasSink } =
      await import("mediabunny");
    const input = new Input({
      formats: ALL_FORMATS,
      source: new BlobSource(files[0]),
    });
    try {
      const track = await input.getPrimaryVideoTrack(),
        duration = await input.computeDuration();
      if (!track) throw Error("No video track.");
      const { averagePacketRate } = await track.computePacketStats(300);
      if (k === 515)
        return {
          duration,
          width: track.displayWidth,
          height: track.displayHeight,
          codec: track.codec,
          approximateFPS: averagePacketRate,
        };
      if (!(a >= 0 && a < duration && b > 0 && b <= 15))
        throw Error(
          "Choose a start within the clip and duration up to 15 seconds.",
        );
      const len = Math.min(+b, duration - a),
        n = k === 517 ? 9 : Math.max(2, Math.ceil(len * 8)),
        frames = [];
      const sink = new CanvasSink(track, { width: 320 });
      for await (const f of sink.canvasesAtTimestamps(
        Array.from({ length: n }, (_, i) => +a + (len * i) / n),
      )) {
        if (!valid()) return;
        if (f) frames.push(f.canvas);
      }
      if (!frames.length) throw Error("No frames decoded.");
      if (k === 518)
        return send(
          await gif(frames, (len * 1000) / frames.length),
          "clip.gif",
          true,
        );
      const h = frames[0].height,
        contact = canvas(960, h * 3);
      frames.forEach((f, i) =>
        contact
          .getContext("2d")
          .drawImage(f, (i % 3) * 320, Math.floor(i / 3) * h),
      );
      return send(await encode(contact), "thumbnails.png", true);
    } finally {
      input.dispose();
    }
  }
  let audio;
  if (k >= 543) {
    if (!(a > 0 && a <= 30 && b > 0 && b <= 20000 && c > 0 && c <= 20000))
      throw Error("Choose 0–30 seconds and frequencies up to 20 kHz.");
    audio = new AudioBuffer({
      length: Math.ceil(a * 44100),
      sampleRate: 44100,
      numberOfChannels: k === 546 ? 2 : 1,
    });
    for (let ch = 0; ch < audio.numberOfChannels; ch++) {
      const p = audio.getChannelData(ch);
      let phase = 0,
        last = 0,
        pink = 0;
      for (let i = 0; i < p.length; i++) {
        const noise = Math.random() * 2 - 1;
        last = (last + 0.02 * noise) / 1.02;
        pink = 0.9 * pink + 0.1 * noise;
        phase +=
          (2 *
            Math.PI *
            (k === 545 ? +b + ((c - b) * i) / p.length : ch ? +c : +b)) /
          44100;
        p[i] =
          (settings?.level ?? 1) *
          0.12 *
          (k === 544
            ? d === "White"
              ? noise
              : d === "Pink"
                ? pink
                : last
            : Math.sin(phase));
      }
    }
  } else {
    const context = new OfflineAudioContext(2, 1, 44100),
      buffers = [];
    for (const file of files) {
      if (file.size > 150000000) throw Error("Use files below 150 MB.");
      try {
        buffers.push(await context.decodeAudioData(await file.arrayBuffer()));
      } catch (error) {
        if (k !== 521) throw error;
        const { Input, BlobSource, ALL_FORMATS, AudioBufferSink } =
          await import("mediabunny");
        const input = new Input({
          source: new BlobSource(file),
          formats: ALL_FORMATS,
        });
        try {
          const track = await input.getPrimaryAudioTrack();
          if (!track)
            throw Error(
              "This video has no audio track. Choose a recording with sound.",
            );
          const sink = new AudioBufferSink(track),
            parts = [];
          let frames = 0;
          for await (const part of sink.buffers()) {
            if (!valid()) return;
            frames += part.buffer.length;
            if (frames * part.buffer.numberOfChannels > 30000000)
              throw Error("Choose a shorter soundtrack.");
            parts.push(part.buffer);
          }
          if (!parts.length) throw Error("No audio samples decoded.");
          const first = parts[0],
            joined = new AudioBuffer({
              numberOfChannels: first.numberOfChannels,
              length: frames,
              sampleRate: first.sampleRate,
            });
          let offset = 0;
          for (const part of parts) {
            for (let i = 0; i < joined.numberOfChannels; i++)
              joined.copyToChannel(part.getChannelData(i), i, offset);
            offset += part.length;
          }
          buffers.push(joined);
        } finally {
          input.dispose();
        }
      }
      if (!valid()) return;
    }
    audio = buffers[0];
    if (k === 521) {
      if (!(
        a >= 0 &&
        b >= 0 &&
        c >= 0 &&
        d >= 0 &&
        +a < (+b || audio.duration) &&
        +b <= audio.duration
      ))
        throw Error("Check start, end and fade lengths.");
      return send(
        wav(audio, +a, +b || audio.duration, 1, 16, +c, +d),
        "soundtrack.wav",
      );
    }
    if (k === 512 || k === 513) {
      const cv = canvas(1400, 300),
        ctx = cv.getContext("2d"),
        data = audio.getChannelData(0);
      ctx.fillStyle = "#13211d";
      ctx.fillRect(0, 0, 1400, 300);
      ctx.fillStyle = "#a7e5ca";
      for (let x = 0; x < 1400; x++) {
        let peak = 0;
        for (
          let i = Math.floor((x * data.length) / 1400);
          i < ((x + 1) * data.length) / 1400;
          i++
        )
          peak = Math.max(peak, Math.abs(data[i]));
        ctx.fillRect(x, 150 - peak * 149, 1, 1 + peak * 298);
      }
      send(await encode(cv), "waveform.png", true);
      if (k === 513) return;
      let peak = 0,
        sum = 0;
      for (let i = 0; i < audio.numberOfChannels; i++) {
        const p = audio.getChannelData(i);
        for (const v of p) {
          peak = Math.max(peak, Math.abs(v));
          sum += v * v;
        }
      }
      const db = (x) =>
        x > 0 ? (20 * Math.log10(x)).toFixed(2) + " dBFS" : "−∞ dBFS";
      const metadata = await (
        await import("music-metadata")
      )
        .parseBlob(files[0], { skipCovers: true })
        .catch(() => null);
      const info = metadata?.format || {};
      return {
        Duration: audio.duration.toFixed(2) + " s",
        Format: info.container || files[0].type,
        "Sample rate": info.sampleRate ? info.sampleRate + " Hz" : "Unknown",
        Channels: info.numberOfChannels || audio.numberOfChannels,
        "Average bitrate":
          Math.round((files[0].size * 8) / audio.duration / 1000) + " kbps",
        Size: files[0].size + " bytes",
        Peak: db(peak),
        "RMS level": db(Math.sqrt(sum / audio.length / audio.numberOfChannels)),
        ...(peak >= 1 ? { Warning: "Possible clipping" } : {}),
        Title: metadata?.common.title,
        Artist: metadata?.common.artist,
        Album: metadata?.common.album,
      };
    }
    if (k === 534 && !(a >= 0.25 && a <= 4))
      throw Error("Use speed between 0.25 and 4.");
    const total = buffers.reduce((n, x) => n + x.length, 0),
      rate = k === 534 ? +a : 1;
    const channels =
      k === 540
        ? audio.numberOfChannels === 1
          ? 2
          : 1
        : Math.min(2, Math.max(...buffers.map((x) => x.numberOfChannels)));
    if ((total * channels) / rate > 60000000)
      throw Error("Use a shorter file.");
    audio = new AudioBuffer({
      length: Math.ceil(total / rate),
      sampleRate: 44100,
      numberOfChannels: channels,
    });
    let offset = 0,
      peak = 0;
    for (const source of buffers) {
      for (let ch = 0; ch < channels; ch++) {
        const x = source.getChannelData(ch % source.numberOfChannels),
          y = audio.getChannelData(ch);
        const right =
          k === 540 && channels === 1 ? source.getChannelData(1) : null;
        for (let i = 0; i < source.length / rate; i++) {
          const t = i / 44100,
            pos = i * rate,
            j = Math.floor(pos);
          let v = x[j] + ((x[j + 1] ?? x[j]) - x[j]) * (pos - j);
          if (k === 537) v = x[x.length - 1 - i];
          if (right) v = (v + right[i]) * 0.5;
          if (k === 523)
            v *= Math.min(
              1,
              +a > 0 ? t / a : 1,
              +b > 0 ? (source.duration - t) / b : 1,
            );
          peak = Math.max(peak, Math.abs(v));
          y[offset + i] = v;
        }
      }
      offset += source.length;
    }
    if (k === 538 && peak)
      for (let ch = 0; ch < channels; ch++) {
        const x = audio.getChannelData(ch);
        for (let i = 0; i < x.length; i++) x[i] *= 0.98 / peak;
      }
  }
  send(wav(audio, 0, audio.duration, 1), "audio.wav");
}
