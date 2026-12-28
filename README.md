# [XVO Kit](https://xvo-kit.vercel.app)

A browser toolbox for images, documents, media, code and everyday tasks. Press Ctrl K to find a tool. Files stay on your device. Only the HTTP Client sends the requests you explicitly submit to your chosen endpoint. Keep the tab visible while exporting a video.

## Development

Use Node 22.12 or newer. Run `npm ci`, then `npm run dev`. Use `npm test` and `npm run build` before publishing.

Run `npm run preview -- --port 5196` in a separate terminal. With Chrome installed, run `npm run check:browser`, `node studio-check.mjs` `node interaction-check.mjs` and `node catalog-check.mjs`. The interaction suite uses simulated capture devices. Set KIT_MOBILE=1 for phone emulation in the browser and catalog checks. Set KIT_HEIC to a local HEIC sample for conversion coverage. Set KIT_VIDEO to a local 1.5-second WebM test clip for consistent video checks. KIT_URL overrides the test origin. For PDF editing and audio/video round trips, set KIT_SOUND to a 1.5 second WebM clip with an audio track and run `node conversion-check.mjs`.

## Structure

React renders the shell in `src/main.jsx`. The catalog in `src/kit/catalog.json` uses stable zero-based indices. Append new entries without reordering old ones. Register controls and a processing module in `src/kit/registry.js`. Unregistered entries are hidden. The original editors live in `src/app.js`, `src/audio.js` and `src/media.js`.



Rust handles pixel filters and integer operations. The compiled module is bundled with the site. Rebuild it after changing the Rust source with `npm run build:wasm` after installing the wasm32-unknown-unknown target.

The production build serves static files from `dist`. It requires no upload endpoint or database. Browser codec support, file size and device memory affect media exports.
