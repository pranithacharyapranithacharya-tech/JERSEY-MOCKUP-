(function () {
  const params = new URLSearchParams(window.location.search);
  const mockupId = params.get("mockup");
  const mockup = MOCKUPS.find((m) => m.id === mockupId);

  const els = {
    title: document.getElementById("mockup-title"),
    eyebrow: document.getElementById("mockup-eyebrow"),
    sub: document.getElementById("mockup-sub"),
    slots: document.getElementById("slots"),
    status: document.getElementById("status-line"),
    loading: document.getElementById("preview-loading"),
    loadingLabel: document.getElementById("loading-label"),
    img: document.getElementById("preview-img"),
    downloadBtn: document.getElementById("download-btn"),
    resetBtn: document.getElementById("reset-view-btn"),
    ppFrame: document.getElementById("pp-frame"),
  };

  if (!mockup) {
    els.title.textContent = "Mockup not found";
    els.sub.textContent = "That mockup isn't in js/mockups.config.js. Go back and pick one from the gallery.";
    els.eyebrow.textContent = "Error";
    document.querySelectorAll(".view-tabs, #slots, .preview-toolbar").forEach((n) => (n.style.display = "none"));
    return;
  }

  els.eyebrow.textContent = "Customizing";
  els.title.textContent = mockup.name;
  els.sub.textContent = mockup.description;

  function setStatus(text) { els.status.textContent = text || ""; }

  function absoluteUrl(path) {
    return new URL(path, window.location.href).href;
  }

  // ---- Build the sidebar controls from config ----
  const svgUpload = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 16V4m0 0L7 9m5-5l5 5M5 20h14"/></svg>`;
  const svgCheck = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M20 6L9 17l-5-5"/></svg>`;

  const slotRefs = []; // {slot, groupEl, errorEl, controlEl}

  mockup.views.forEach((view) => {
    const heading = document.createElement("div");
    heading.className = "eyebrow";
    heading.style.margin = "18px 0 10px";
    heading.textContent = view.label;
    els.slots.appendChild(heading);

    view.slots.forEach((slot) => {
      const group = document.createElement("div");
      group.className = "tag-group";

      const labelRow = document.createElement("div");
      labelRow.className = "label-row";
      labelRow.innerHTML = `<span class="slot-label">${slot.label}</span><span class="slot-kind">${slot.type === "design" ? "Upload" : "Color"}</span>`;
      group.appendChild(labelRow);

      let controlEl;

      if (slot.type === "design") {
        const btn = document.createElement("label");
        btn.className = "upload-btn";
        btn.innerHTML = `${svgUpload}<span>Choose image…</span><input type="file" accept="image/*" />`;
        const input = btn.querySelector("input");
        input.addEventListener("change", () => {
          const file = input.files[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = () => handleDesignUpload(slot, reader.result, btn);
          reader.readAsDataURL(file);
        });
        group.appendChild(btn);
        controlEl = btn;
      } else {
        const row = document.createElement("div");
        row.className = "color-row";
        const defaultColor = slot.default || "#141414";
        row.innerHTML = `
          <span class="swatch" style="background:${defaultColor}">
            <input type="color" value="${defaultColor}" aria-label="${slot.label}" />
          </span>
          <span class="color-hex">${defaultColor.toUpperCase()}</span>
        `;
        const input = row.querySelector("input");
        const hexLabel = row.querySelector(".color-hex");
        const swatch = row.querySelector(".swatch");
        let debounceTimer;
        input.addEventListener("input", () => {
          swatch.style.background = input.value;
          hexLabel.textContent = input.value.toUpperCase();
          clearTimeout(debounceTimer);
          debounceTimer = setTimeout(() => handleColorChange(slot, input.value), 120);
        });
        group.appendChild(row);
        controlEl = row;
      }

      const errorEl = document.createElement("p");
      errorEl.className = "slot-error";
      errorEl.style.display = "none";
      group.appendChild(errorEl);

      els.slots.appendChild(group);
      slotRefs.push({ slot, controlEl, errorEl });
    });
  });

  function showSlotError(slot, message) {
    const ref = slotRefs.find((r) => r.slot === slot);
    if (!ref) return;
    ref.errorEl.style.display = message ? "block" : "none";
    ref.errorEl.textContent = message || "";
  }

  // ---- Photopea wiring ----
  const bridge = new PhotopeaBridge(els.ppFrame);
  let exportChain = Promise.resolve();
  let currentUrl = null;

  function queueExportAndShow() {
    exportChain = exportChain.then(async () => {
      try {
        const url = await bridge.exportPNG();
        els.img.src = url;
        els.img.classList.add("loaded");
        els.loading.classList.add("hidden");
        els.downloadBtn.disabled = false;
        if (currentUrl) URL.revokeObjectURL(currentUrl);
        currentUrl = url;
      } catch (err) {
        setStatus("Couldn't render a preview — see console for details.");
        console.error(err);
      }
    });
    return exportChain;
  }

  async function handleDesignUpload(slot, dataUrl, btnEl) {
    showSlotError(slot, null);
    setStatus(`Placing "${slot.label}"…`);
    try {
      await bridge.replaceSmartObject(slot.path, dataUrl);
      btnEl.classList.add("filled");
      btnEl.querySelector("span").textContent = "Replace image…";
      btnEl.innerHTML = `${svgCheck}<span>Replace image…</span><input type="file" accept="image/*" />`;
      btnEl.querySelector("input").addEventListener("change", (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => handleDesignUpload(slot, reader.result, btnEl);
        reader.readAsDataURL(file);
      });
      await queueExportAndShow();
      setStatus(`"${slot.label}" updated.`);
    } catch (err) {
      showSlotError(slot, err.message);
      setStatus("Couldn't place that image — see the note above the field.");
      console.error(err);
    }
  }

  async function handleColorChange(slot, hex) {
    showSlotError(slot, null);
    setStatus(`Updating "${slot.label}"…`);
    try {
      await bridge.setSolidColor(slot.path, hex);
      await queueExportAndShow();
      setStatus(`"${slot.label}" updated.`);
    } catch (err) {
      showSlotError(slot, err.message);
      setStatus("Couldn't update that color — see the note above the field.");
      console.error(err);
    }
  }

  els.resetBtn.addEventListener("click", async () => {
    setStatus("Resetting colors…");
    const colorSlots = mockup.views.flatMap((v) => v.slots).filter((s) => s.type === "color" && s.default);
    for (const slot of colorSlots) {
      try {
        await bridge.setSolidColor(slot.path, slot.default);
      } catch (err) {
        console.error(err);
      }
    }
    // reflect in UI
    slotRefs.forEach((ref) => {
      if (ref.slot.type === "color" && ref.slot.default) {
        const input = ref.controlEl.querySelector("input");
        input.value = ref.slot.default;
        ref.controlEl.querySelector(".swatch").style.background = ref.slot.default;
        ref.controlEl.querySelector(".color-hex").textContent = ref.slot.default.toUpperCase();
      }
    });
    await queueExportAndShow();
    setStatus("Colors reset.");
  });

  els.downloadBtn.addEventListener("click", () => {
    if (!currentUrl) return;
    const a = document.createElement("a");
    a.href = currentUrl;
    a.download = `${mockup.id}-mockup.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  });

  // ---- Boot sequence ----
  (async function boot() {
    try {
      els.loadingLabel.textContent = "Starting the render engine…";
      await bridge.waitUntilReady();

      els.loadingLabel.textContent = "Opening the jersey file…\nLarge files can take a little while.";
      await bridge.openDocument(absoluteUrl(mockup.psd));

      const colorSlots = mockup.views.flatMap((v) => v.slots).filter((s) => s.type === "color" && s.default);
      if (colorSlots.length) {
        els.loadingLabel.textContent = "Applying default colors…";
        for (const slot of colorSlots) {
          try {
            await bridge.setSolidColor(slot.path, slot.default);
          } catch (err) {
            console.error(err);
          }
        }
      }

      els.loadingLabel.textContent = "Rendering preview…";
      await queueExportAndShow();
      setStatus("Ready — upload a design or pick a color to customize.");
    } catch (err) {
      els.loadingLabel.textContent = "Couldn't load this mockup.";
      setStatus(err.message || "Something went wrong starting Photopea.");
      console.error(err);
    }
  })();
})();
