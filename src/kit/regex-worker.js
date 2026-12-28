self.onmessage = ({ data: { k, s, a, b, c, replacement } }) => {
  try {
    const regex = new RegExp(a, k === 176 || b.includes("g") ? b : b + "g");
    if (k === 176 && c === "Replace") {
      if (
        replacement.length > 1000 ||
        s.length * Math.max(1, replacement.length) > 5000000 ||
        /\$[\x27\x60]/.test(replacement)
      )
        throw Error(
          "Use a shorter replacement without prefix or suffix tokens.",
        );
      self.postMessage({ value: s.replace(new RegExp(a, b), replacement) });
      return;
    }
    const value = k === 257 ? s.split(regex, 10000) : [];
    if (k !== 257)
      for (const m of regex.global
        ? s.matchAll(regex)
        : [regex.exec(s)].filter(Boolean)) {
        if (value.length === 10000)
          throw Error("Over 10,000 matches. Narrow your pattern.");
        value.push(
          k === 176
            ? { index: m.index, match: m[0], groups: m.slice(1) }
            : m[0],
        );
      }
    self.postMessage({ value });
  } catch (e) {
    self.postMessage({ error: e.message });
  }
};
