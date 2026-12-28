self.onmessage = ({ data: { k, s, a, b } }) => {
  try {
    const regex = new RegExp(a, b.includes("g") ? b : b + "g");
    const value = k === 257 ? s.split(regex, 10000) : [];
    if (k !== 257)
      for (const m of s.matchAll(regex)) {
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
