export function controls(id, get, esc) {
  const input = (id, label, type = "text", v = "") =>
    '<label for="' +
    id +
    '">' +
    label +
    '</label><input id="' +
    id +
    '" type="' +
    type +
    '" value="' +
    esc(v) +
    '">';
  const area = (id, label) =>
    '<label for="' +
    id +
    '">' +
    label +
    '</label><textarea id="' +
    id +
    '"></textarea>';
  const select = (id, label, ops) =>
    '<label for="' +
    id +
    '">' +
    label +
    '</label><select id="' +
    id +
    '">' +
    ops
      .map(([v, t]) => '<option value="' + v + '">' + t + "</option>")
      .join("") +
    "</select>";

  if (id === "uuid")
    return input("count", "Number of IDs (1–500)", "number", 5);
  if (id === "color") return input("color", "Select color", "color", "#bcf76a");
  if (id === "rotate")
    return select("mode", "Clockwise rotation", [
      ["90", "90°"],
      ["180", "180°"],
      ["270", "270°"],
    ]);
  if (id === "date")
    return (
      input("text", "Unix timestamp", "text", Math.floor(Date.now() / 1000)) +
      select("mode", "Unit", [
        ["s", "Seconds"],
        ["ms", "Milliseconds"],
      ])
    );
  if (["base", "url", "sort", "clean"].includes(id))
    return (
      area("text", "Input") +
      (id === "clean"
        ? ""
        : select(
            "mode",
            "Action",
            id === "sort"
              ? [
                  ["asc", "A to Z"],
                  ["reverse", "Z to A"],
                ]
              : [
                  ["encode", "Encode"],
                  ["decode", "Decode"],
                ],
          ))
    );
  if (id === "image") {
    let x = get("recipe", {});
    return (
      '<div class="row">' +
      input("width", "Maximum width (px)", "number", x.width ?? 1920) +
      input("quality", "Quality (1–100)", "number", x.quality ?? 85) +
      select("format", "Format", [
        ["image/webp", "WebP"],
        ["image/jpeg", "JPEG"],
        ["image/png", "PNG"],
      ]) +
      '<button id="save">Save recipe on this device</button></div>'
    );
  }
  if (id === "split") return input("pages", "Page order (e.g. 3,1-2)");
  if (["json", "csv", "jcsv", "diff", "case", "words", "qr"].includes(id))
    return (
      area("text", "Input") +
      (id === "diff"
        ? area("other", "Compare with")
        : id === "json"
          ? select("mode", "Output", [
              ["pretty", "Formatted"],
              ["min", "Minified"],
            ])
          : id === "case"
            ? select("mode", "Transform", [
                ["upper", "UPPERCASE"],
                ["lower", "lowercase"],
                ["title", "Title Case"],
                ["unique", "Remove duplicate lines"],
              ])
            : "")
    );
  if (id === "contrast")
    return (
      '<div class="row">' +
      input("fg", "Foreground", "color", "#f4f6f8") +
      input("bg", "Background", "color", "#0b0d10") +
      "</div>"
    );
  return "";
}
