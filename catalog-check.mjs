import { chromium } from "playwright-core";
import { tools } from "./src/kit/registry.js";
import { PDFDocument } from "pdf-lib";
import { wav } from "./src/audio.js";
import fs from "node:fs";
const browser = await chromium.launch({ channel: "chrome" });
const doc = await PDFDocument.create();
doc.addPage([320, 240]).drawText("XVO sample");
doc.addPage([320, 240]);
const pdf = [...(await doc.save())];
const audio = [
  ...new Uint8Array(
    await wav(
      {
        sampleRate: 8000,
        length: 8000,
        numberOfChannels: 1,
        getChannelData: () =>
          Float32Array.from({ length: 8000 }, (_, i) => Math.sin(i / 10) * 0.1),
      },
      0,
      1,
      1,
    ).arrayBuffer(),
  ),
];
const movie = process.env.KIT_VIDEO
  ? [...fs.readFileSync(process.env.KIT_VIDEO)]
  : [];
try {
  const p = await browser.newPage();
  p.on("pageerror", (e) => console.log("page error", e.message));
  await p.goto(process.env.KIT_URL || "http://localhost:5196/");
  await p.waitForSelector(".card");
  const result = await p.evaluate(
    async ({ tools, pdf, audio, movie }) => {
      const wait = (t) => new Promise((r) => setTimeout(r, t)),
        $ = (q) => document.querySelector(q);
      const cv = document.createElement("canvas");
      cv.width = 320;
      cv.height = 240;
      const ctx = cv.getContext("2d");
      ctx.fillStyle = "#a32198";
      ctx.fillRect(0, 0, 320, 240);
      const photo = new File(
        [await new Promise((r) => cv.toBlob(r))],
        "test.png",
        { type: "image/png" },
      );
      const sample = (data, name, type) =>
        new File([Uint8Array.from(data)], name, { type });
      const samples = {
        ".pdf": sample(pdf, "test.pdf", "application/pdf"),
        "audio/*": sample(audio, "test.wav", "audio/wav"),
        "video/*": sample(movie, "test.webm", "video/webm"),
      };
      const json = '[{"id":2,"name":"Zed"},{"id":1,"name":"Ana"}]',
        csv = "name,qty\nAda,5\nBen,2",
        svg =
          '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"><rect width="24" height="24"/></svg>';
      const fields = {
        23: [10, 10, 25, 25],
        155: [csv, 2],
        191: ["SELECT * FROM people"],
        228: ["curl https://example.test/"],
        259: ["{}", "a".repeat(32)],
        296: ["# Heading"],
        338: [svg],
        439: ["35", 10, 16],
        460: [100, 20, 10],
        446: [60, 160],
        447: [65, 170, 32],
        167: [json, json],
        179: ["e30.e30."],
        181: ["SGk="],
        193: [json],
        194: ["<x/>"],
        195: ["<x/>"],
        203: ["6162"],
        216: ['{"/a":1}'],
        218: ['"x"'],
        224: ['{"x":3}'],
        241: ["https://github.com/EzRudeus/how"],
        245: ["one,two"],
        249: ["<div>Hi</div>"],
        251: ["p{color:red}"],
        337: [svg],
        339: [svg],
        340: [svg],
        425: ["123456789012"],
        426: ["12345678901"],
        478: [],
        499: ["e30.e30."],
        508: ["JBSWY3DPEHPK3PXP"],
        407: ["1,2", "2,3"],
        190: ["SELECT 1"],
        148: ["50"],
        414: ["1", "5", "1"],
      };
      let tested = 0,
        checked = 0,
        skip = [],
        bad = [];
      for (const t of tools.filter((t) => t.engine)) {
        try {
          location.hash = t.id;
          let timeout = performance.now() + 5000;
          while ($("h1")?.textContent !== t.name) {
            if (performance.now() > timeout) throw Error("route");
            await wait(20);
          }
          checked++;
          const k = t.key;
          if (
            [
              163, 498, 370, 371, 423, 505, 507, 519, 62, 130, 131, 132, 141,
              142, 143, 144,
            ].includes(k) ||
            t.engine === "interactive" ||
            (t.accept === "video/*" && !movie.length)
          ) {
            skip.push(k);
            continue;
          }
          if (t.accept) {
            const files = new DataTransfer(),
              file = samples[t.accept.split(",")[0]] || photo;
            files.items.add(file);
            if (t.multi) files.items.add(file);
            $("#files").files = files.files;
            $("#files").dispatchEvent(new Event("change", { bubbles: true }));
          }
          const inputs = [...document.querySelectorAll("[id^=arg]")];
          inputs.forEach((el, i) => {
            const fallback =
              el.type === "date"
                ? "2025-01-12"
                : el.type === "number"
                  ? "2"
                  : el.type === "password"
                    ? "sufficiently long test only"
                    : k >= 452 && k <= 473 && i === 4
                      ? "Work, 2, 10"
                      : k >= 394 && k <= 433 && el.type === "text"
                        ? "2025-01-10"
                        : i
                          ? "demo"
                          : (k >= 151 && k <= 172 && !(k >= 163 && k <= 167)) ||
                              k === 242
                            ? csv
                            : (k >= 163 && k <= 167) ||
                                (k >= 213 && k <= 220) ||
                                k === 243 ||
                                k === 244
                              ? json
                              : (k >= 173 && k <= 175) || k === 406
                                ? "2,3,4"
                                : k >= 221 && k <= 232
                                  ? "https://example.test/?a=3"
                                  : k === 189 || (k >= 428 && k <= 430)
                                    ? "2025-02-02"
                                    : "Hello 123";
            el.value = fields[k]?.[i] ?? (el.value || fallback);
          });
          $("#run").click();
          timeout = performance.now() + 20000;
          while ($("#run").disabled) {
            if (performance.now() > timeout) throw Error("timeout");
            await wait(25);
          }
          if (!$("#status").innerText.startsWith("Done") || !$("#out a"))
            throw Error($("#status").innerText);
          const blob = await (await fetch($("#out a").href)).blob();
          if (!blob.size) throw Error("empty");
          tested++;
        } catch (e) {
          bad.push([t.key, t.name, e.message]);
        }
      }
      return { checked, tested, skip, bad };
    },
    { tools, pdf, audio, movie },
  );
  console.log(JSON.stringify(result));
  if (result.bad.length) process.exitCode = 1;
} finally {
  await browser.close();
}
