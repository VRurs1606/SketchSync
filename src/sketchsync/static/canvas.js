/* SketchSync client — SKELETON.
 * DOM plumbing is done. Implement:
 *   A) drawSegment / redrawAll   — painting on the canvas
 *   B) the pointer handlers' emit — send strokes + cursor to the server
 *   C) the socket.on(...) handlers — react to server pushes
 * Coordinates travel NORMALISED (0..1). Convert to pixels when painting;
 * store the raw 0..1 values so a resize can redraw.
 */
(() => {
  "use strict";

  const socket = io(); // connects back to the server that served this page

  // DOM handles (given)
  const canvas = document.getElementById("board");
  const ctx = canvas.getContext("2d");
  const cursorsLayer = document.getElementById("cursors");
  const statusEl = document.getElementById("status");
  const userCountEl = document.getElementById("userCount");
  const brushInput = document.getElementById("brush");
  const brushValue = document.getElementById("brushValue");
  const customColor = document.getElementById("customColor");
  const swatchesEl = document.getElementById("swatches");

  // Local state (given)
  let myColor = "#222222";
  let myBrush = Number(brushInput.value);
  let mySid = null;
  const strokes = [];
  const remoteCursors = new Map();
  const onlineSids = new Set();
  let drawing = false;
  let last = null;
  let lastCursorSent = 0;

  // Toolbar swatches (given)
  const PRESETS = ["#222222", "#e6194b", "#3cb44b", "#4363d8", "#f58231", "#911eb4"];
  PRESETS.forEach((c, i) => {
    const b = document.createElement("button");
    b.className = "swatch" + (i === 0 ? " active" : "");
    b.style.background = c;
    b.title = c;
    b.addEventListener("click", () => setColor(c, b));
    swatchesEl.appendChild(b);
  });
  function setColor(color, swatchEl) {
    myColor = color;
    customColor.value = color;
    document.querySelectorAll(".swatch").forEach((s) => s.classList.remove("active"));
    if (swatchEl) swatchEl.classList.add("active");
  }
  customColor.addEventListener("input", (e) => setColor(e.target.value, null));
  brushInput.addEventListener("input", (e) => {
    myBrush = Number(e.target.value);
    brushValue.textContent = myBrush;
  });

  // Canvas sizing for crisp HiDPI lines (given)
  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    redrawAll();
  }
  function cssSize() {
    const rect = canvas.getBoundingClientRect();
    return { w: rect.width, h: rect.height };
  }
  function pointerToNorm(evt) {
    const rect = canvas.getBoundingClientRect();
    return { x: (evt.clientX - rect.left) / rect.width, y: (evt.clientY - rect.top) / rect.height };
  }

  // ===== A) PAINTING — implement =====
  function drawSegment(seg) {
    // TODO: line from (seg.x0,seg.y0) to (seg.x1,seg.y1); multiply by cssSize()
    //   w/h to get pixels. Use beginPath/moveTo/lineTo/stroke.
    //   ctx.strokeStyle = seg.color; ctx.lineWidth = seg.width;
    //   ctx.lineCap = "round"; ctx.lineJoin = "round";
  }
  function redrawAll() {
    // TODO: ctx.clearRect(0,0,canvas.width,canvas.height); then drawSegment() each stroke.
  }

  // ===== B) POINTER INPUT — add the two emits =====
  canvas.addEventListener("pointerdown", (evt) => {
    drawing = true;
    last = pointerToNorm(evt);
    canvas.setPointerCapture(evt.pointerId);
  });
  canvas.addEventListener("pointermove", (evt) => {
    const p = pointerToNorm(evt);
    sendCursor(p);
    if (!drawing || !last) return;
    const seg = { x0: last.x, y0: last.y, x1: p.x, y1: p.y, color: myColor, width: myBrush };
    strokes.push(seg);
    drawSegment(seg);
    // TODO: socket.emit("draw", seg);
    last = p;
  });
  function endStroke() { drawing = false; last = null; }
  canvas.addEventListener("pointerup", endStroke);
  canvas.addEventListener("pointercancel", endStroke);
  canvas.addEventListener("pointerleave", endStroke);

  function sendCursor(p) {
    const now = Date.now();
    if (now - lastCursorSent < 40) return;
    lastCursorSent = now;
    // TODO: socket.emit("cursor", { x: p.x, y: p.y });
  }

  // Remote cursor overlay helpers (given)
  function upsertRemoteCursor(data) {
    const { w, h } = cssSize();
    let entry = remoteCursors.get(data.sid);
    if (!entry) {
      const el = document.createElement("div");
      el.className = "remote-cursor";
      el.innerHTML =
        `<div class="dot" style="background:${data.color}"></div>` +
        `<div class="tag" style="background:${data.color}">${escapeHtml(data.name)}</div>`;
      cursorsLayer.appendChild(el);
      entry = { el };
      remoteCursors.set(data.sid, entry);
    }
    entry.el.style.left = data.x * w + "px";
    entry.el.style.top = data.y * h + "px";
  }
  function removeRemoteCursor(sid) {
    const entry = remoteCursors.get(sid);
    if (entry) { entry.el.remove(); remoteCursors.delete(sid); }
  }
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function updateCount() { userCountEl.textContent = onlineSids.size || 1; }
  function setStatus(cls, text) { statusEl.className = "status status--" + cls; statusEl.textContent = text; }

  // ===== C) SOCKET EVENTS — implement =====
  socket.on("connect", () => setStatus("online", "online"));
  socket.on("disconnect", () => setStatus("offline", "offline"));

  socket.on("init", (payload) => {
    // { you, strokes, users } — sent to you alone on connect.
    // TODO:
    //   mySid = payload.you.sid
    //   onlineSids reset from payload.users (add each u.sid), then add mySid
    //   updateCount()
    //   strokes.length = 0; push every payload.strokes item; redrawAll()  <- replay
  });
  socket.on("draw", (seg) => {
    // TODO: strokes.push(seg); drawSegment(seg);
  });
  socket.on("cursor", (data) => {
    // TODO: upsertRemoteCursor(data);
  });
  socket.on("user_joined", (user) => {
    // TODO: onlineSids.add(user.sid); updateCount();
  });
  socket.on("user_left", (data) => {
    // TODO: onlineSids.delete(data.sid); removeRemoteCursor(data.sid); updateCount();
  });

  // Boot (given)
  window.addEventListener("resize", resizeCanvas);
  resizeCanvas();
})();