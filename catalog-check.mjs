import { chromium } from "playwright-core";
import { tools } from "./src/kit/registry.js";
import { PDFDocument } from "pdf-lib";
import { wav } from "./src/audio.js";
import fs from "node:fs";
import Zip from "jszip";
import QR from "qrcode";
const zip = new Zip();
zip.file("word/document.xml", "<doc><p><t>Sample</t></p></doc>");
zip.file("ppt/slides/slide1.xml", "<slide><p><t>Sample</t></p></slide>");
zip.file("xl/worksheets/sheet1.xml", "<sheet><row><c>42</c></row></sheet>");
const archive = [...(await zip.generateAsync({ type: "uint8array" }))],
  qr = [...(await QR.toBuffer("fixture"))];
const heic = process.env.KIT_HEIC
  ? [...fs.readFileSync(process.env.KIT_HEIC)]
  : [];
const browser = await chromium.launch({ channel: "chrome" });
const doc = await PDFDocument.create();
doc.addPage([320, 240]).drawText("XVO sample");
doc.addPage([320, 240]);
const pdf = [...(await doc.save())];
const { encryptPDF } = await import("@pdfsmaller/pdf-encrypt");
const owner = "owner-test-123456";
const protectedPdf = [
  ...(await encryptPDF(Uint8Array.from(pdf), "reader-test-123456", {
    ownerPassword: owner,
    algorithm: "AES-256",
  })),
];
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
  const p = await browser.newPage(
    process.env.KIT_MOBILE
      ? {
          viewport: { width: 375, height: 812 },
          isMobile: true,
          hasTouch: true,
        }
      : { viewport: { width: 1440, height: 900 } },
  );
  p.on("pageerror", (e) => console.log("page error", e.message));
  await p.goto(process.env.KIT_URL || "http://localhost:5196/");
  await p.waitForSelector(".card");
  const result = await p.evaluate(
    async ({
      tools,
      pdf,
      audio,
      movie,
      protectedPdf,
      owner,
      archive,
      qr,
      heic,
    }) => {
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
        141: [owner],
        142: [owner, "reader-test-123456"],
        143: [owner, "new-reader-12345", "new-reader-12345"],
        144: [owner, "reader-test-123456"],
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
        179: ["e30.e30.", ""],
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
      let locked;
      let tested = 0,
        checked = 0,
        skip = [],
        bad = [];
      for (const t of tools) {
        try {
          location.hash = t.id;
          let timeout = performance.now() + 5000;
          while ($("h1")?.textContent !== t.name) {
            if (performance.now() > timeout) throw Error("route");
            await wait(20);
          }
          checked++;
          if (document.documentElement.scrollWidth > innerWidth + 1)
            bad.push([t.id, "overflow", document.documentElement.scrollWidth]);
          if (!t.engine) continue;
          const k = t.key;
          if (k === 384) {
            while (!$(".percentages output")) {
              if (performance.now() > timeout) throw Error("missing calculator");
              await wait(25);
            }
            const field = $("#arg0");
            Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(field, "25");
            field.dispatchEvent(new Event("input", { bubbles: true }));
            await wait(30);
            if ($(".percentages output").textContent !== "60") throw Error("expected 25% of 240 to equal 60");
            tested++;
            continue;
          }
          if (k === 176) {
            while (!$(".regex-lab article")) {
              if (performance.now() > timeout) throw Error("missing live regex matches");
              await wait(25);
            }
            if ($(".regex-lab article").textContent.indexOf("hello@example.org") < 0)
              throw Error("wrong capture");
            tested++;
            continue;
          }
          if (k >= 543 && k <= 548) {
            while (!$(".sound-lab") || !$("#tool-actions .primary")) {
              if (performance.now() > timeout) throw Error("missing sound toolbar");
              await wait(25);
            }
            const play = $("#tool-actions .primary");
            if (!play) throw Error("missing playback control");
            play.click();
            while (play.textContent !== "Stop") {
              if (performance.now() > timeout) throw Error("audio preview");
              await wait(25);
            }
            play.click();
            tested++;
            continue;
          }
          if (
            [163, 498].includes(k) ||
            (k === 62 && !heic.length) ||
            t.engine === "interactive" ||
            (t.accept === "video/*" && !movie.length)
          ) {
            skip.push(k);
            continue;
          }
          if (t.accept) {
            const files = new DataTransfer(),
              file =
                k === 62
                  ? sample(heic, "sample.heic", "image/heic")
                  : k === 505
                    ? locked
                    : k === 423
                      ? sample(qr, "qr.png", "image/png")
                      : k === 519
                        ? sample(
                            [
                              ...atob(
                                "R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==",
                              ),
                            ].map((c) => c.charCodeAt(0)),
                            "pixel.gif",
                            "image/gif",
                          )
                        : [130, 131, 132, 371].includes(k)
                          ? sample(
                              archive,
                              "test." +
                                {
                                  130: "docx",
                                  131: "pptx",
                                  132: "xlsx",
                                  371: "zip",
                                }[k],
                              "application/zip",
                            )
                          : [141, 143].includes(k)
                            ? sample(
                                protectedPdf,
                                "locked.pdf",
                                "application/pdf",
                              )
                            : samples[t.accept.split(",")[0]] || photo;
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
          if (k === 504) locked = new File([blob], "test.xvo");
          if (k === 506)
            fields[507] = ["sufficiently long test only", await blob.text()];
          if (k === 423 && !(await blob.text()).includes("fixture"))
            throw Error("QR mismatch");
          if (k === 507 && (await blob.text()) !== "demo")
            throw Error("Text round trip");
          tested++;
        } catch (e) {
          bad.push([t.key, t.name, e.message]);
        }
      }
      return { checked, tested, skip, bad };
    },
    { tools, pdf, audio, movie, protectedPdf, owner, archive, qr, heic },
  );
  console.log(JSON.stringify(result));
  if (result.bad.length) process.exitCode = 1;
} finally {
  await browser.close();
}
