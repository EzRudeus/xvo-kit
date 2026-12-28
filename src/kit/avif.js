import encode, { init } from "@jsquash/avif/encode.js";
import binary from "@jsquash/avif/codec/enc/avif_enc.wasm?url";
import threaded from "@jsquash/avif/codec/enc/avif_enc_mt.wasm?url";
let ready;
export default async function encodeImage(data, options) {
  ready ??= init({
    locateFile: (name, base) =>
      name.endsWith(".wasm")
        ? name.includes("_mt")
          ? threaded
          : binary
        : base + name,
  });
  await ready;
  return encode(data, options);
}
