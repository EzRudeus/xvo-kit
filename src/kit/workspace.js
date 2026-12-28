export function setupPanel(host, editable, compressor) {
  const pane = host.querySelector(".inspector");
  for (const select of pane.querySelectorAll("select[data-setting]")) {
    if (select.options.length > 6 && select.dataset.setting !== "mode")
      continue;
    const row = document.createElement("div");
    row.className = "segments";
    row.setAttribute("role", "group");
    row.setAttribute("aria-label", select.getAttribute("aria-label"));
    const update = () =>
      Array.from(row.children).forEach((button, i) =>
        button.setAttribute("aria-pressed", String(i === select.selectedIndex)),
      );
    Array.from(select.options).forEach((opt, i) => {
      const button = document.createElement("button");
      button.textContent = opt.text;
      button.onclick = () => {
        select.selectedIndex = i;
        select.dispatchEvent(new Event("input", { bubbles: true }));
        update();
      };
      row.append(button);
    });
    select.hidden = true;
    select.parentElement.after(row);
    select.addEventListener("input", update);
    select.addEventListener("syncChoice", update);
    update();
  }
  if (editable) {
    const tabs = document.createElement("div");
    tabs.className = "panel-tabs";
    const groups = [];
    for (const child of [...pane.children]) {
      if (child.tagName === "H3") {
        const section = document.createElement("section");
        const button = document.createElement("button");
        button.textContent = child.textContent;
        tabs.append(button);
        pane.append(section);
        groups.push({ section, button });
        button.onclick = () => {
          for (const g of groups) {
            g.section.hidden = g.section !== section;
            g.button.setAttribute(
              "aria-pressed",
              String(g.section === section),
            );
          }
          pane.scrollTop = 0;
        };
      }
      groups.at(-1).section.append(child);
    }
    pane.prepend(tabs);
    groups[0].button.click();
    const draw = Array.from(host.querySelectorAll(".art-actions button")).find(
      (b) => b.textContent === "Draw",
    );
    draw?.addEventListener("click", () =>
      groups
        .find((g) => g.button.textContent === "Annotations")
        ?.button.click(),
    );
  }
  if (!compressor) return;
  const stage = host.querySelector(".stage"),
    slider = pane.querySelector("[data-setting=split]");
  slider.parentElement.remove();
  const stats = document.createElement("div");
  stats.className = "compression-stats";
  stats.innerHTML =
    "<span>Original<b>…</b></span><span>Output<b>…</b></span><span>Savings<b>…</b></span>";
  pane.querySelector("h3").replaceWith(stats);
  const overlay = document.createElement("div");
  overlay.className = "divider-mask";
  overlay.innerHTML = "<span>Original</span><span></span><i>↔</i>";
  stage.append(overlay, slider);
  slider.className = "swipe";
  function sync() {
    overlay.style.setProperty("--split", slider.value + "%");
    const format = pane.querySelector("[data-setting=format]").value;
    overlay.children[1].textContent =
      format +
      (format === "PNG"
        ? ""
        : " " + pane.querySelector("[data-setting=quality]").value + "%");
  }
  slider.addEventListener("input", sync);
  pane.addEventListener("input", sync);
  sync();
}
