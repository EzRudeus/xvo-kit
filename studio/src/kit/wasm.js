// Vite packages the binary only when a Rust-backed tool is opened.
let module;
export function core() {
  return module ??= import("./core.wasm?init")
    .then(({default: init}) => init())
    .then(instance => instance.exports);
}
