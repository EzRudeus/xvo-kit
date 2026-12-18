# XVO Kit

Browser-local tools for images, PDFs, data, text, design and files. No user files are uploaded. Only favorites, recent tool IDs and an optional image recipe are stored in browser local storage.

`npm ci && npm run dev` for development. `npm test && npm run build` to verify. Host `dist/` on HTTPS (or use localhost) for reliable Web Crypto support.

Tools include batch image resize/convert/compress, PDF merge and page extraction, JSON and CSV converters, text compare, case and word tools, QR PNG, contrast, ZIP and SHA-256. Image exports never upscale. Image processing has a 32 MP output canvas cap for stability. Password-protected PDFs are not supported.
