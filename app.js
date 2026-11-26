(() => {
  "use strict";

  const paper = document.getElementById("paper");
  const canvas = document.getElementById("ink");
  const ctx = canvas.getContext("2d", { alpha: true, desynchronized: true });
  const image = document.getElementById("background");
  const placeholder = document.getElementById("placeholder");
  const workspace = document.querySelector(".workspace");
  const widthInput = document.getElementById("width");
  const widthValue = document.getElementById("width-value");
  const status = document.getElementById("status");
  const strokeCount = document.getElementById("stroke-count");

  let strokes = [];
  let redoStack = [];
  let activeStroke = null;
  let activeTool = "pen";
  let color = "#20242b";
  let baseWidth = 3;
  let dpr = 1;
  let framePending = false;
  let pageScale = 1;
  let panPointer = null;
  let panStart = null;
  let backgroundDataUrl = null;

  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  function setStatus(message) { status.textContent = message; }

  function resizeCanvas() {
    const w = paper.clientWidth, h = paper.clientHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 3);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    redraw();
  }

  function requestRender() {
    if (framePending) return;
    framePending = true;
    requestAnimationFrame(() => { framePending = false; redraw(); });
  }

  function strokeWidth(stroke, pressure) {
    if (stroke.tool === "highlighter") return stroke.width * 3.2;
    if (stroke.tool === "eraser") return stroke.width * 5;
    // Pression progressive, avec une épaisseur minimale pour les stylets sans pression.
    return stroke.width * (0.35 + clamp(pressure || 0.5, 0.05, 1) * 1.15);
  }

  function drawStroke(target, stroke) {
    const pts = stroke.points;
    if (!pts || !pts.length) return;
    target.save();
    target.lineCap = "round";
    target.lineJoin = "round";
    target.globalCompositeOperation = stroke.tool === "eraser" ? "destination-out" : "source-over";
    target.globalAlpha = stroke.tool === "highlighter" ? 0.28 : 1;
    target.strokeStyle = stroke.color;
    target.fillStyle = stroke.color;

    if (pts.length === 1) {
      const p = pts[0];
      target.beginPath();
      target.arc(p.x * paper.clientWidth, p.y * paper.clientHeight,
        strokeWidth(stroke, p.p) / 2, 0, Math.PI * 2);
      target.fill();
    } else {
      // Courbes quadratiques entre les milieux des points : tracé visuellement plus doux
      // qu'une succession de segments droits.
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1];
        const ax = a.x * paper.clientWidth, ay = a.y * paper.clientHeight;
        const bx = b.x * paper.clientWidth, by = b.y * paper.clientHeight;
        const midX = (ax + bx) / 2, midY = (ay + by) / 2;
        target.beginPath();
        if (i === 0) target.moveTo(ax, ay);
        else {
          const prev = pts[i - 1];
          target.moveTo((prev.x + a.x) / 2 * paper.clientWidth,
                        (prev.y + a.y) / 2 * paper.clientHeight);
        }
        target.quadraticCurveTo(ax, ay, midX, midY);
        target.lineWidth = (strokeWidth(stroke, a.p) + strokeWidth(stroke, b.p)) / 2;
        target.stroke();
      }
      const last = pts[pts.length - 1];
      const prev = pts[pts.length - 2];
      target.beginPath();
      target.moveTo((prev.x + last.x) / 2 * paper.clientWidth,
                    (prev.y + last.y) / 2 * paper.clientHeight);
      target.lineTo(last.x * paper.clientWidth, last.y * paper.clientHeight);
      target.lineWidth = strokeWidth(stroke, last.p);
      target.stroke();
    }
    target.restore();
  }

  function redraw() {
    ctx.clearRect(0, 0, paper.clientWidth, paper.clientHeight);
    for (const stroke of strokes) drawStroke(ctx, stroke);
    if (activeStroke) drawStroke(ctx, activeStroke);
    strokeCount.textContent = `${strokes.length + (activeStroke ? 1 : 0)} trait${strokes.length + (activeStroke ? 1 : 0) > 1 ? "s" : ""}`;
    document.getElementById("undo").disabled = strokes.length === 0;
    document.getElementById("redo").disabled = redoStack.length === 0;
  }

  function pointFromEvent(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: clamp((e.clientX - rect.left) / rect.width, 0, 1),
      y: clamp((e.clientY - rect.top) / rect.height, 0, 1),
      p: e.pointerType === "pen" && e.pressure > 0 ? e.pressure : 0.5
    };
  }

  function addEventPoints(event) {
    const events = typeof event.getCoalescedEvents === "function"
      ? event.getCoalescedEvents() : [event];
    for (const e of events) activeStroke.points.push(pointFromEvent(e));
    requestRender();
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch") {
      // Le doigt sert à faire défiler la copie ; il ne dessine pas.
      panPointer = e.pointerId;
      panStart = { x: e.clientX, y: e.clientY, left: workspace.scrollLeft, top: workspace.scrollTop };
      canvas.setPointerCapture(e.pointerId);
      e.preventDefault();
      return;
    }
    if (e.pointerType !== "pen" && e.pointerType !== "mouse") return;
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    activeStroke = { tool: activeTool, color, width: baseWidth, points: [pointFromEvent(e)] };
    addEventPoints(e);
  });

  canvas.addEventListener("pointermove", (e) => {
    if (panPointer === e.pointerId && panStart) {
      workspace.scrollLeft = panStart.left - (e.clientX - panStart.x);
      workspace.scrollTop = panStart.top - (e.clientY - panStart.y);
      return;
    }
    if (!activeStroke || !canvas.hasPointerCapture(e.pointerId)) return;
    addEventPoints(e);
  });

  function finishPointer(e) {
    if (panPointer === e.pointerId) { panPointer = null; panStart = null; return; }
    if (!activeStroke) return;
    strokes.push(activeStroke);
    activeStroke = null;
    redoStack = [];
    redraw();
  }
  canvas.addEventListener("pointerup", finishPointer);
  canvas.addEventListener("pointercancel", finishPointer);
  canvas.addEventListener("lostpointercapture", () => {
    if (activeStroke) { strokes.push(activeStroke); activeStroke = null; redoStack = []; redraw(); }
    panPointer = null; panStart = null;
  });

  document.querySelectorAll("[data-tool]").forEach(button => {
    button.addEventListener("click", () => {
      activeTool = button.dataset.tool;
      document.querySelectorAll("[data-tool]").forEach(b => {
        const selected = b === button;
        b.classList.toggle("active", selected);
        b.setAttribute("aria-pressed", String(selected));
      });
      setStatus(`Outil sélectionné : ${button.querySelector("span")?.textContent || button.title}.`);
    });
  });
  document.querySelectorAll("[data-color]").forEach(button => {
    button.addEventListener("click", () => {
      color = button.dataset.color;
      document.querySelectorAll("[data-color]").forEach(b => b.classList.toggle("selected", b === button));
    });
  });

  widthInput.addEventListener("input", () => {
    baseWidth = Number(widthInput.value);
    widthValue.value = String(baseWidth);
  });

  document.getElementById("undo").addEventListener("click", () => {
    if (strokes.length) redoStack.push(strokes.pop());
    redraw();
  });
  document.getElementById("redo").addEventListener("click", () => {
    if (redoStack.length) strokes.push(redoStack.pop());
    redraw();
  });
  document.getElementById("clear").addEventListener("click", () => {
    if (!strokes.length) return;
    if (confirm("Effacer toutes les annotations ?")) { strokes = []; redoStack = []; redraw(); }
  });

  function applyZoom() {
    paper.style.transform = `scale(${pageScale})`;
    paper.style.marginBottom = `${paper.clientHeight * (pageScale - 1)}px`;
    paper.style.marginRight = `${paper.clientWidth * (pageScale - 1)}px`;
    document.getElementById("zoom-label").textContent = `${Math.round(pageScale * 100)} %`;
  }
  document.getElementById("zoom-in").addEventListener("click", () => { pageScale = clamp(pageScale + 0.1, 0.5, 2); applyZoom(); });
  document.getElementById("zoom-out").addEventListener("click", () => { pageScale = clamp(pageScale - 0.1, 0.5, 2); applyZoom(); });
  document.getElementById("fit").addEventListener("click", () => {
    const available = workspace.clientWidth - 24;
    pageScale = clamp(Math.min(1, available / paper.clientWidth), 0.5, 1);
    applyZoom();
    workspace.scrollTo({ top: 0, left: 0, behavior: "smooth" });
  });

  document.getElementById("background-file").addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) { alert("Choisis un fichier image."); return; }
    backgroundDataUrl = await fileToDataURL(file);
    image.onload = () => {
      image.style.display = "block";
      placeholder.style.display = "none";
      setStatus(`Document chargé : ${file.name}`);
    };
    image.src = backgroundDataUrl;
    e.target.value = "";
  });

  function fileToDataURL(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  function download(name, content, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  document.getElementById("save-project").addEventListener("click", () => {
    const data = {
      format: "annotation-stylet-v1",
      savedAt: new Date().toISOString(),
      background: backgroundDataUrl,
      strokes
    };
    download("annotations-copie.json", JSON.stringify(data), "application/json");
    setStatus("Travail sauvegardé au format JSON.");
  });

  document.getElementById("project-file").addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (data.format !== "annotation-stylet-v1" || !Array.isArray(data.strokes)) throw new Error("Format inconnu");
      strokes = data.strokes;
      redoStack = [];
      backgroundDataUrl = data.background || null;
      if (backgroundDataUrl) {
        image.onload = () => { image.style.display = "block"; placeholder.style.display = "none"; };
        image.src = backgroundDataUrl;
      } else {
        image.removeAttribute("src"); image.style.display = "none"; placeholder.style.display = "flex";
      }
      redraw();
      setStatus("Travail chargé.");
    } catch (err) {
      alert("Impossible d'ouvrir ce fichier de travail : " + err.message);
    }
    e.target.value = "";
  });

  document.getElementById("export-pdf").addEventListener("click", () => {
    // Le navigateur ouvre sa boîte d'impression : choisir « Enregistrer au format PDF ».
    setStatus("Dans la fenêtre d'impression, choisis « Enregistrer au format PDF ».");
    window.print();
  });

  paper.addEventListener("dragover", e => { e.preventDefault(); });
  paper.addEventListener("drop", async e => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (!file || !file.type.startsWith("image/")) return;
    backgroundDataUrl = await fileToDataURL(file);
    image.onload = () => { image.style.display = "block"; placeholder.style.display = "none"; };
    image.src = backgroundDataUrl;
  });

  window.addEventListener("resize", resizeCanvas);
  resizeCanvas();
  applyZoom();
})();
