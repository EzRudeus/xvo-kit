import rows from "./catalog.json" with { type: "json" };
import { tool as original } from "../tools.js";
export const categories = [...new Set(rows.map((r) => r[0]))];
const originals = {
  526: "compress-video",
  527: "resize-video",
  549: "rotate-flip-video",
  550: "change-video-speed",
  551: "video-converter",
  5: "crop",
  88: "album",
  93: "merge",
  95: "split",
  98: "rotate",
  152: "json",
  161: "csv",
  162: "jcsv",
  178: "diff",
  187: "uuid",
  270: "clean",
  272: "words",
  276: "sort",
  283: "case",
  333: "contrast",
  363: "unzip",
  364: "zip",
  373: "date",
  420: "qr",
  503: "hash",
  514: "atrim",
  516: "still",
  522: "gain",
  524: "trim",
  525: "vcrop",
  528: "mute",
  541: "wav",
};
export const tools = original.map((t) => {
  const key = Object.keys(originals).find((k) => originals[k] === t.id);
  if (t.id === "diff")
    return {
      ...t,
      key: 178,
      name: "Diff Checker",
      group: "Developer",
      desc: "Compare code and JSON side by side and export a patch.",
    };
  return key ? { ...t, group: rows[key][0], key: +key } : t;
});
// Keys follow the supplied catalog order. Keep indices stable when extending the manifest.
const fields = new Map();
const descriptions = {
  141: "Save an unprotected copy by entering the owner password. Re-saving invalidates existing signatures.",
  143: "Change the password used to open the PDF. The owner password stays the same. Re-saving invalidates signatures.",
  0: "Crop, adjust light and color, and add layers on a live canvas.",
  1: "Design a frame, background, shadow and annotations.",
  2: "Compare original and compressed images before saving.",
  3: "Convert images to PNG, JPEG, WebP or AVIF.",
  13: "Cover a rectangle with solid black before exporting.",
  21: "Drag the split control or view pixel differences.",
  23: "Interpolate across a small rectangle using neighboring pixels.",
  45: "Approximate four kinds of color vision deficiency.",
  46: "Browse images with arrow keys and zoom in to check details.",
  73: "Save a PNG or a ZIP with favicon.ico, touch and web app icons.",
  76: "Export a single size or a ZIP of mobile launcher PNGs.",
  89: "Place text, signatures and images, fill fields and arrange pages.",
  90: "Preview and rotate pages, add labels and export a custom page order.",
  91: "Render a selected page at your preferred zoom.",
  92: "Rebuild pages as JPEG images. Text and interactive forms will be lost. File size can increase.",
  94: "Split by ranges, individual pages or fixed-size groups.",
  102: "Place a text note on every page.",
  103: "Place a typed signature on selected pages. This is not a digital certificate.",
  104: "Export a page range as PNG, JPEG or WebP.",
  107: "Copy pages into a new document. Check embedded metadata separately.",
  110: "Remove stamp and watermark annotations. Flattened marks remain.",
  112: "Export decodable embedded RGB images.",
  115: "Compare document size, page counts and dimensions.",
  116: "Rasterize all pages and cover the same rectangle on each. Verify every page before sharing.",
  117: "Add a repeated header to the document.",
  120: "Flatten interactive form fields.",
  125: "List font families reported by the text layer.",
  127: "List named page color spaces.",
  129: "Export the text of your Markdown document.",
  130: "Export text from DOCX without original styling.",
  131: "Export slide text from PPTX without original styling.",
  132: "Export cell contents as text from XLSX.",
  133: "Turn HTML text into a simple PDF.",
  135: "Wrap extracted text in a preformatted HTML block.",
  136: "Render one presentation slide at a time.",
  142: "Set owner and open passwords for a PDF.",
  144: "Set viewer permissions for printing, editing and copying. Readers may ignore these flags.",
  145: "Place 2, 4, 6, 9 or 16 pages per sheet.",
  149: "Expand page edges. Annotation positions are unchanged.",
  151: "Filter and sort a CSV column, then export the result.",
  155: "Plot labeled bars, lines or points and export a PNG.",
  166: "Infer JSON Schema from every record, including mixed arrays.",
  173: "Explore quartiles, outliers, modes, variance and percentiles.",
  174: "Find population and sample standard deviation.",
  175: "Interpolate one percentile in a numerical list.",
  176: "Inspect matches and capture groups or replace with backreferences.",
  179: "Inspect claims and optionally verify an HMAC signature locally.",
  180: "Encode text or a file as Base64, URL-safe Base64 or a data URL.",
  181: "Decode Base64 or data URLs to text or a binary file.",
  186: "Hash files or UTF-8 text with a selected SHA algorithm.",
  197: "Search common HTTP response codes.",
  198: "Look up common extensions and MIME types.",
  205: "Convert text to decimal character codes and back.",
  216: "Rebuild an object from JSON Pointer paths. Numeric keys stay object keys.",
  228: "Convert a basic cURL URL and method to fetch syntax.",
  233: "Search common HTTP request and response headers.",
  234: "Find common commands for a Git working tree.",
  246: "Generate sample users, orders or products for JSON, CSV, SQL and TypeScript.",
  249: "Format HTML using Prettier.",
  250: "Remove HTML comments and spaces between tags. Review inline spacing.",
  252: "Compact CSS whitespace and comments.",
  269: "Preview LaTeX as MathML.",
  300: "Count repeated groups of consecutive words.",
  315: "Count sentences, average length and estimated English readability.",
  328: "Compare HEX, RGB, HSL, HSV and CMYK values.",
  338: "Strip metadata and compact SVG markup. Use only trusted SVGs.",
  342: "Generate a CSS text shadow.",
  351: "Approximate three color vision simulations.",
  370: "Summarize a folder by file type, path and size.",
  371: "Inspect names inside a ZIP archive.",
  372: "Inspect 64 KiB at any offset or find a text or hex sequence.",
  375: "Calculate with degrees or radians, roots, powers and logarithms.",
  398: "Calculate with degrees or radians, roots, powers and logarithms.",
  430: "Watch the time remaining or elapsed for a date.",
  446: "Adult BMI screening estimate from kilograms and centimeters.",
  447: "Mifflin–St Jeor estimate for adults aged 19–78. Not a dietary prescription.",
  487: "Compare character counts with platform limits as you type.",
  493: "Generate a passphrase from a local list of 2,048 words.",
  505: "Open an XVO Kit file encrypted with your passphrase.",
  510: "Export an SSH public key and an Ed25519 private key in PKCS#8 format.",
  511: "Create an RSA-OAEP key pair in PEM format.",
  516: "Save a chosen frame to PNG.",
  520: "Render a frequency and time heatmap.",
  521: "Trim and fade a browser-supported soundtrack and save as WAV.",
  530: "Record a selected display with available system audio.",
  532: "Record microphone audio using the browser’s supported format.",
  539: "Trim leading and trailing silence.",
  548: "Choose tempo, meter and volume with accented downbeats.",
};
const ranges = (spec) =>
  spec.split(" ").flatMap((part) => {
    const [a, b = a] = part.split("-").map(Number);
    return Array.from({ length: b - a + 1 }, (_, i) => a + i);
  });
function define(spec, engine, inputs = "", accept = "", multi = false) {
  for (const key of ranges(spec)) {
    const [group, name, desc] = rows[key];
    const id = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/-$/, "");
    if (tools.some((t) => t.id === id || t.key === key))
      throw Error("Duplicate " + name);
    tools.push({
      id,
      group,
      name,
      desc: descriptions[key] ?? desc,
      engine,
      key,
      accept,
      multi,
    });
    fields.set(key, inputs);
  }
}
export function form({ key }, esc) {
  const file = [180, 186].includes(key)
    ? '<label>Optional file instead of text<input id="binaryInput" type="file"></label>'
    : "";
  return (
    file +
    fields
      .get(key)
      .split("|")
      .filter(Boolean)
      .map((entry, i) => {
        const [label, value = "", type = "text"] = entry.split("~"),
          id = "arg" + i;
        const input =
          type === "area"
            ? `<textarea id="${id}" rows="7">${esc(value)}</textarea>`
            : type === "select"
              ? `<select id="${id}">${value
                  .split(";")
                  .map((x) => "<option>" + esc(x) + "</option>")
                  .join("")}</select>`
              : `<input id="${id}" type="${type}" value="${esc(value)}" step="any">`;
        return `<label>${esc(label)}${input}</label>`;
      })
      .join("")
  );
}
export async function perform(t, args, files, valid, link, output) {
  if (t.accept && !files.length) throw Error("Choose a file first.");
  const values = fields
    .get(t.key)
    .split("|")
    .filter(Boolean)
    .map((_, i) => args["arg" + i]);
  if (t.key >= 543 && t.key <= 548)
    values.push({
      level: args.level ?? 1,
      meter: args.meter,
      seconds: args.seconds,
    });
  const module = await engines[t.engine]();
  if (!valid()) return;
  const result = await module.run(
    t.key,
    values,
    files,
    (blob, name, preview) => {
      if (valid()) link(blob, name, name, preview);
    },
    valid,
  );
  if (valid() && result !== undefined)
    output(
      typeof result === "string" ? result : JSON.stringify(result, null, 2),
    );
}
const engines = {
  protection: () => import("./protection.js"),
  advanced: () => import("./advanced.js"),
  extra: () => import("./extra.js"),
  text: () => import("./text.js"),
  calc: () => import("./calc.js"),
  picture: () => import("./picture.js"),
  pdf: () => import("./pdf.js"),
  files: () => import("./files.js"),
  media: () => import("./av.js"),
  design: () => import("./design.js"),
};
const text = (spec, extra = "", input = "Text") =>
  define(spec, "text", input + "~~area" + (extra ? "|" + extra : ""));
text(
  "163-165 182-185 192-195 202-203 210 212-215 217-218 221-223 225 235 238 241 245 249 251 256 267-268 271 273-275 277-282 284-288 292-299 301-314 315-317 319-321 323 326-327 487-490 498 499",
);
text("204-208", "Mode~Encode;Decode~select");
text("176", "Pattern~[0-9]+|Flags~gi|Mode~Matches;Replace~select|Replacement");
text("257-258", "Pattern~[0-9]+|Flags~gi");
text(
  "179",
  "HMAC secret (optional)~~password|Expected algorithm~HS256;HS384;HS512~select",
  "Token",
);
text("291", "Find|Replace with");
text("300", "Words per phrase~2~number");
text("491", "Characters per post~280~number");
text("180", "Output~Base64;URL-safe;Data URL~select");
text("181", "Output~UTF-8 text;Binary download~select");
text("186", "Algorithm~SHA-256;SHA-384;SHA-512;SHA-1~select");
text("153-154 156-157 168-169 171-172 242", "", "Table");
text("170", "Output separator~,", "CSV");
text(
  "173-175 406",
  "Percentile (0–100)~50~number",
  "Numbers separated by commas or spaces",
);
text("243-244 224", "", "JSON object or array");
text("167 290 318", "Modified~~area", "Original");
text("229-232", "Method~GET;POST;PUT;PATCH;DELETE~select", "URL");
text("226", "Source|Medium|Campaign", "URL");
define(
  "188 492 494 495 500 501 502",
  "text",
  "Length (bytes for keys)~24~number",
);
define("200 435 438", "text");
define("434", "text", "Minimum~1~number|Maximum~100~number");
text("437", "", "Choices, one per line");
define("189 428 429 430", "text", "Date or ISO timestamp");

const img = (s, f = "", multi = false) =>
  define(s, "picture", f, "image/*", multi);
img("2 9 12", "Quality (%)~82~number|Output~WebP;JPEG~select", true);
img("3", "Output~PNG;JPEG;WebP;AVIF~select|Quality (%)~90~number", true);
img("11 361", "Output~PNG;JPEG;WebP~select|Quality (%)~90~number", true);
img("4 10", "Width (px)~1280~number|Height (optional)~~number", true);
img("6 49", "Clockwise~90;180;270~select", true);
img("46", "", true);
img("7 8 18-20 26-28 38 53 61 63-71 78 79 84 87 496 497 486");
img("14 36", "Block size~12~number");
img("16 54 55", "", true);
img("22 81-83", "Text~XVO Kit|Ink~#ffffff~color|Font size~48~number");
img("29", "Shadow~#13261e~color|Highlight~#a2dec1~color");
img("30", "Levels~5~number");
img("31 44", "Threshold~128~number");
img("37 51 77", "Color~#50ad81~color|Width or tolerance~20~number");
img(
  "39 40 42 43 80",
  "Strength (grain %, blur px, gamma, degrees or tolerance)~2~number",
);
img("48", "Direction~Horizontal;Vertical~select", true);
img("50", "Aspect ratio~1:1;16:9;4:5;9:16~select", true);
img("52", "Radius~45~number");
img("73 76", "Icon size~64;16;32;128;180;192;256;512;1024;ZIP bundle~select");
img("477-485");
img("475 476", "Width~1080~number|Height~1080~number");
img("72 529", "Milliseconds per frame~200~number", true);
define(
  "74 86",
  "picture",
  "Text~X|Background~#17352c~color|Width~256~number|Height~256~number",
);
const pdf = (s, f = "") => define(s, "pdf", f, ".pdf");
pdf("94", "Pages per file~1~number|Optional groups (e.g. 1-2 / 3-4)~Auto");
pdf("96 97 99 101 114", "Pages or ranges~1");
pdf("100 106-108 118 120 122-124 105 134 135");
pdf(
  "104",
  "Pages or ranges~1|Scale (4.167 for 300 dpi)~1.5~number|Format~PNG;JPEG;WebP~select",
);
pdf("137-139", "Pages or ranges~1|Scale~1.5~number");
pdf("113", "Page number~1~number|Scale~1.5~number");
pdf("109 117 102", "Text~Draft|Size~20~number");
pdf("111 119", "Starting number~1~number");
pdf("140", "Keep~Odd;Even~select");
pdf("147 149", "Points per side~24~number");
pdf("148", "Scale (%)~75~number");
define("128", "pdf", "Text~~area");
define(
  "372",
  "files",
  "Byte offset~0~number|Search mode~Off;Text;Hex~select|Find",
  "*/*",
);
define("362 365 366 368 369", "files", "", "*/*", true);
define("367", "files", "Prefix~file", "*/*", true);
define(
  "521",
  "media",
  "Start (s)~0~number|End (0 for full track)~0~number|Fade in (s)~0~number|Fade out (s)~0~number",
  "audio/*,video/*",
);
define("512 513 537 538 540", "media", "", "audio/*,video/*");
define(
  "523",
  "media",
  "Fade in (seconds)~1~number|Fade out (seconds)~1~number",
  "audio/*",
);
define("534", "media", "Playback rate~1.25~number", "audio/*");
define("542", "media", "", "audio/*", true);
define(
  "515 517 518",
  "media",
  "Start (seconds)~0~number|Duration (seconds)~3~number",
  "video/*",
);
define("519", "media", "", "image/gif");
define(
  "543 544 545 546",
  "media",
  "Duration (seconds)~3~number|Frequency (Hz)~440~number|End or second frequency (Hz)~444~number|Noise~White;Pink;Brown~select",
);
const nums = (ids, names) =>
  define(
    ids,
    "calc",
    names
      .split(",")
      .map((x) => x + "~~number")
      .join("|"),
  );
nums("374 386 409", "First integer,Second integer");
nums("384", "Percentage,Value");
nums("385", "Initial value,Final value");
nums("387 399 401", "Starting amount,Annual rate (%),Years");
nums("388", "Initial value,Final value,Years");
nums("389 390 418", "Principal,Annual interest (%),Term (months)");
nums("391", "Price,Discount (%)");
nums("392", "Bill,Tip (%),People");
nums("396", "Pixels,DPI");
nums("397", "Width,Height");
nums("400", "Monthly deposit,Annual return (%),Months");
nums("402", "Savings target,Months");
nums("403", "Annual rate (%)");
nums("404", "First cost,First quantity,Second cost,Second quantity");
nums("405", "Net price,Tax (%)");
nums("408 410", "Whole number");
nums("411", "Base,Exponent");
nums("412", "Number,Base");
nums("413", "Dividend,Divisor");
nums("414", "a,b,c");
nums("416", "Bill,People");
nums("417", "a,b,c (a/b = c/x)");
nums("449", "Distance (km),Efficiency (km/L),Price per litre");
nums("450", "Power (W),Hours,Price per kWh");
nums("451", "Distance (km),Minutes");
nums("458", "Cost,Selling price");
nums("459", "Cost,Markup (%)");
nums("460", "Fixed cost,Price per unit,Cost per unit");
nums("461", "Price,Units,Monthly growth (%),Months");
nums("462", "Sales,Commission (%),Base pay");
nums("463", "Hourly rate,Hours per week,Weeks per year");
nums("464", "Investment,Final value,Years");
nums("465", "Revenue,Ad cost");
nums("466", "Conversions,Visitors");
nums("467", "Clicks,Impressions");
nums("468", "Cost,Impressions");
nums("469", "Cost,Clicks");
nums("474", "Annual target,Annual expenses,Billable hours per year");
nums("341 359", "Grid steps");
nums("357", "Pixels,Root font size");
nums("358", "Pixels,Viewport width");
nums("360", "Length");
define("394 431 432", "calc", "From~~date|To~~date");
define("433", "calc", "Date~~date|Days~1~number");
define("439", "calc", "Integer|From base~10~number|To base~16~number");
define("427 448", "calc", "Date~~date");
define(
  "395 419",
  "calc",
  "IANA time zone~Asia/Kolkata|ISO instant (blank for now)",
);
export const units = {
  377: {
    m: 1,
    km: 1000,
    cm: 0.01,
    mm: 0.001,
    in: 0.0254,
    ft: 0.3048,
    mi: 1609.344,
    yd: 0.9144,
  },
  378: { kg: 1, g: 0.001, lb: 0.45359237, oz: 0.028349523125 },
  379: { C: 1, F: 1, K: 1 },
  380: { "m/s": 1, "km/h": 1 / 3.6, mph: 0.44704, knots: 1852 / 3600 },
  381: {
    "m²": 1,
    "km²": 1e6,
    "ft²": 0.09290304,
    acre: 4046.8564224,
    hectare: 1e4,
  },
  382: { L: 1, mL: 0.001, "m³": 1000, "US gal": 3.785411784 },
  383: {
    B: 1,
    kB: 1000,
    MB: 1e6,
    GB: 1e9,
    KiB: 1024,
    MiB: 1048576,
    GiB: 1073741824,
  },
};
for (const [k, v] of Object.entries(units))
  define(
    k,
    "calc",
    "Value~~number|Unit~" + Object.keys(v).join(";") + "~select",
  );
define(
  "329 330 331 332 342 343 344 345 346 347 352 353 354 356",
  "design",
  "Color~#337b61~color|Secondary~#a7e5ca~color|Size (px)~16~number|Angle~135~number",
);
define("424-426", "design", "Value");
define(
  "421",
  "design",
  "Network|Password~~password|Security~WPA;WEP;nopass~select",
);
define("422", "design", "Name|Phone|Email");

const extra = (spec, fields = "", file = "", many = false) =>
  define(spec, "extra", fields, file, many);
extra(
  "158 159",
  "CSV~~area|Column (1-based)~1~number|Second column (merge)~2~number|Separator~;|Filter contains",
);
extra(
  "151 160",
  "CSV~~area|Column (1-based)~1~number|Sort~Ascending;Descending;Original order~select|Duplicate rows~Keep;Remove~select|Filter contains",
);
extra(
  "155",
  "CSV~~area|Value column~2~number|Chart~Bars;Line;Points~select|Label column~1~number",
);
extra("166 220", "JSON~~area");
extra("219", "JSON~~area|Path~$.*");
extra("177 197 198 233 234", "Filter");
extra("199", "User agent (optional)");
extra("190", "SQL~~area");
extra("209 211", "Text~~area|Mode~Encode;Decode~select");
extra("216", "Flattened JSON pointers~~area");
extra("236", "Stack~Node;Python;Rust;Java~select");
extra(
  "237",
  "Type~feat;fix;refactor;test;docs;build;chore~select|Scope|Summary",
);
extra("239 240", "Version~1.0.0|Increment~patch;minor;major;prerelease~select");
define("328", "design", "Color~#337b61~color");
extra(
  "246",
  "Records~10~number|Dataset~Users;Orders;Products~select|Output~JSON;CSV;SQL;TypeScript~select",
);
extra("247-248", "Records~10~number");
extra("265", "Octal mode~755");
extra("266", "Code~~area");
extra("289", "Paragraph count~3~number");
extra("322 324 325", "Text~~area");
extra("334", "Base px~16~number|Ratio~1.25~number");
extra("337 339 340", "SVG markup~~area");
extra("348 355", "Size~256~number");
extra(
  "349 350",
  "Minimum size~16~number|Maximum size~36~number|Minimum viewport~320~number|Maximum viewport~1440~number",
);
extra("376", "Value~1~number|Unit~m;km;mi;in;ft;g;kg;lb;L;mL;C;F;K~select");
extra("393", "Hours~0~number|Minutes~0~number|Seconds~0~number");
extra("407", "Values (comma separated)|Weights (comma separated)");
extra(
  "415",
  "Numerator~1~number|Denominator~2~number|Operation~+;-;*;/~select|Second numerator~1~number|Second denominator~4~number",
);
extra("423", "", "image/*");
extra("436", "Names~10~number");
extra("440-442", "Integer~2026~number");
extra(
  "452-457 470-473",
  "From|To|Document number~001|Currency~USD|Description, quantity or hours, unit price~~area|Tax (%)~0~number",
);
extra("504 505", "Passphrase~~password", "*/*");
extra("506 507", "Passphrase~~password|Text~~area");
extra("509 511", "RSA modulus~3072;2048;4096~select");
extra("508", "Base32 secret~~password");

extra("371", "", ".zip");
extra("547", "Keypad sequence~123#");
extra("548", "Beats per minute~100~number|Beats~32~number");
extra("370", "", "*/*", true);
img(
  "0 24 25",
  "Brightness (%)~100~number|Contrast (%)~100~number|Saturation (%)~100~number|Caption",
);
img("1 56-60", "Background~#86cba9~color");
img("13", "Left~0~number|Top~0~number|Width~100~number|Height~50~number");
img("17 85", "Columns~3~number", true);
img("15", "Columns~2~number|Rows~2~number");
img("21", "", true);
img("32-35 41 75");
img("45", "Simulate~Protanopia;Deuteranopia;Tritanopia;Achromatopsia~select");
pdf("91 136", "Page number~1~number|Zoom~1.5~number");
pdf(
  "89 90 103",
  "Text or typed signature|Size~18~number|Left~30~number|Bottom~60~number|Pages or ranges~All|Color~#172e29~color|Opacity (%)~100~number|Rotation~0~number",
);
pdf("121 125 126 127");
define("115 150", "pdf", "", ".pdf", true);
define("129 133", "pdf", "Content~~area");

define("201 253-255 335 336 443-445 530-533", "interactive");
const advanced = (spec, inputs, accept = "") =>
  define(spec, "advanced", inputs, accept);
advanced("191 250 252 228 269 338", "Input~~area");
advanced("196", "Cron expression~0 9 * * 1-5");
advanced("259", "JSON claims~~area|HMAC secret (at least 32 bytes)~~password");
advanced("260 261", "IPv4 CIDR~192.168.0.0/24|New prefix~26~number");
advanced("262", "Start~192.168.0.1|End~192.168.0.24");
advanced("263", "IPv6 address~2001:db8::1|Prefix~64~number");
advanced("264", "IPv4 address~127.0.0.1");
advanced("351", "Color~#3ac194~color");
advanced(
  "375 398",
  "Operation~sin;cos;tan;asin;acos;atan;sqrt;cbrt;exp;log;log10;log2;pow;hypot;combinations;factorial;add;subtract;multiply;divide;abs;round;floor;ceil~select|First value~1~number|Second value~2~number|Angle unit~Radians;Degrees~select",
);
advanced("446", "Adult weight (kg)~~number|Height (cm)~~number");
advanced(
  "447",
  "Adult weight (kg)~~number|Height (cm)~~number|Age (years)~~number|Equation~Female;Male~select|Activity factor~1.2~number",
);
advanced("493", "Words~6~number");
advanced("510", "");
advanced("62", "", ".heic,.heif");
advanced("130-132", "", ".docx,.pptx,.xlsx");
advanced("142 144", "Owner password~~password|Open password~~password", ".pdf");
advanced("145", "Pages per sheet~2;4;6;9;16~select", ".pdf");
advanced("146", "", ".pdf");
advanced("110", "", ".pdf");
advanced("520 539", "", "audio/*");
advanced("535 536", "Tempo multiplier or semitones~1.2~number", "audio/*");
img("23", "Left~20~number|Top~20~number|Width~20~number|Height~20~number");
img(
  "47",
  "Clockwise degrees~90;180;270~select|Mirror~No;Yes~select|Ratio~1:1;16:9;9:16~select",
  true,
);
pdf("92", "Raster quality (%)~75~number");
pdf("112");
pdf("116", "Left~0~number|Top~0~number|Width~50~number|Height~50~number");

define("141", "protection", "Current owner password~~password", ".pdf");
define(
  "143",
  "protection",
  "Current owner password~~password|New open password~~password|Confirm new open password~~password",
  ".pdf",
);
define("227", "interactive");
