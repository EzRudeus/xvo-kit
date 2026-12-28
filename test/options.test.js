import { test } from "node:test";
import assert from "node:assert/strict";
import { run as calc } from "../src/kit/advanced.js";
import { run as design } from "../src/kit/design.js";
import { run as extra } from "../src/kit/extra.js";
import { run as text } from "../src/kit/text.js";
import { tools } from "../src/kit/registry.js";
test("every reference entry maps to one route", () => {
  assert.equal(new Set(tools.map((t) => t.id)).size, tools.length);
  assert.equal(
    new Set(tools.map((t) => t.key).filter(Number.isInteger)).size,
    552,
  );
});
test("degree mode converts both input and inverse results", async () => {
  assert.equal(await calc(375, ["sin", 90, 0, "Degrees"], []), 1);
  assert.equal(await calc(398, ["acos", 0, 0, "Degrees"], []), 90);
  await assert.rejects(calc(375, ["tan", 90, 0, "Degrees"], []));
});
test("color conversions handle black and saturated hues", async () => {
  assert.deepEqual((await design(328, ["#000000"])).approximateCMYK, [
    "0%",
    "0%",
    "0%",
    "100%",
  ]);
  assert.deepEqual((await design(328, ["#00ff00"])).hsl, [120, "100%", "50%"]);
});
test("sample records honor schema and export format", async () => {
  assert.match(await extra(246, [3, "Orders", "SQL"]), /^INSERT INTO orders/);
  assert.match(
    await extra(246, [3, "Products", "CSV"]),
    /^id,sku,priceCents,stock/,
  );
});
test("JWT checks a signature with a supplied secret", async () => {
  const raw = Buffer.from("local test signing secret only");
  const input = [{ alg: "HS256" }, { sub: "test" }]
    .map((v) => Buffer.from(JSON.stringify(v)).toString("base64url"))
    .join(".");
  const key = await crypto.subtle.importKey(
    "raw",
    raw,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = Buffer.from(
    await crypto.subtle.sign("HMAC", key, Buffer.from(input)),
  ).toString("base64url");
  const token = input + "." + sig;
  assert.equal(
    (await text(179, [token, raw.toString(), "HS256"])).signatureValid,
    true,
  );
  await assert.rejects(text(179, [token, raw.toString(), "HS512"]));
});
