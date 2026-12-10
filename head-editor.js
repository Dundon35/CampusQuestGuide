/* Campus Quest - Head Pixel Editor (Head Sculpt)
   A 32x32 pixel editor for the character head, modelled on the editor in the game website:
   pen / eraser / bucket / eyedropper, undo + redo, colour wheel, shades, basics, recent colours,
   zoom + pan, Shift-click lines, Alt-click eyedropper and 5 save slots. */
(() => {
  'use strict';

  const SIZE = 32;
  const EDITABLE_ROWS = 28;           // rows 28-31 sit under the body, so they are off-limits and striped
  const OVERLAY_SCALE = 8;            // overlay canvas is 256x256 so outlines stay crisp
  const MAX_HISTORY = 100;
  const MAX_RECENT = 8;
  const BUCKET_TOLERANCE = 12;
  const SLOT_COUNT = 5;
  const SLOTS_KEY = 'campusQuestHeadSlotsV1';
  const BASICS = ['#201413', '#6e6964', '#ffffff', '#f3c4b2', '#e03c3c', '#f4d03f', '#4caf50', '#2879e9'];
  const SHADE_LIGHTNESS = [0.10, 0.20, 0.30, 0.40, 0.50, 0.62, 0.74, 0.86];
  const SHADE_SATURATION = [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1];
  /* First frame of head1.webp: the bare base head that always sits under every sculpt,
     so erasing never leaves the player without a head. */
  const BASE_HEAD = new Image();
  BASE_HEAD.onload = () => { if (typeof render === 'function' && session) render(); };
  BASE_HEAD.src = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAAtElEQVR42mNgGAUjHTASq1BBRPgvDikmRkZGhv////9DFnzw5i0zVRwAs/jyhvlMpPhMNyDxHzGOYCRkOakWk+oIJlpZDgs1PFGH2wHUsBzZEYqiIv9JcgAjIyMTvXIBVovQUzSl4P///6SnASqDfwPtAIZRB5DqAIIO47P1J0uOWIv+Dfoo+HR4I1lydE8DhOoDrA548OYts25A4r8RkQsIVcf/KS0BiW2YjIJRMApGwcgFAKPAQvFuz6/5AAAAAElFTkSuQmCC';
  const TOOL_NAMES = { pen: 'Pen', eraser: 'Eraser', bucket: 'Bucket', picker: 'Eyedropper' };
  const WHEEL_SIZE = 150;
  const WHEEL_RADIUS = 70;

  const $ = id => document.getElementById(id);
  const modal = $('headEditor');
  if (!modal) return;

  const stage = $('heStage');
  const zoomBox = $('heZoom');
  const canvas = $('heCanvas');
  const overlay = $('heOverlay');
  const ctx = canvas.getContext('2d');
  const octx = overlay.getContext('2d');
  const work = document.createElement('canvas');   // the editable pixels
  work.width = work.height = SIZE;
  const wctx = work.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = octx.imageSmoothingEnabled = wctx.imageSmoothingEnabled = false;

  const undoBtn = $('heUndo');
  const redoBtn = $('heRedo');
  const toolButtons = [...modal.querySelectorAll('[data-tool]')];
  const modeName = $('heMode');
  const coordsEl = $('heCoords');
  const zoomLabel = $('heZoomReset');
  const colorInput = $('heColor');
  const colorValue = $('heColorValue');
  const colorSwatch = $('heColorSwatch');
  const shadeGrid = $('heShades');
  const basicGrid = $('heBasics');
  const recentGrid = $('heRecent');
  const wheel = $('heWheel');
  const wctx2 = wheel.getContext('2d');
  const brightness = $('heBrightness');
  const slotsOverlay = $('heSlots');
  const slotsList = $('heSlotsList');
  const slotsMsg = $('heSlotsMsg');

  let session = null;       // { original, onApply, returnFocus }
  let tool = 'pen';
  let previousTool = 'pen';
  let color = '#201413';
  let recent = [];
  let altHeld = false, shiftHeld = false, spaceHeld = false;
  let hover = null, anchor = null, lineFrom = null, strokeLast = null;
  let pressed = false, linePressed = false, strokeBackup = null;
  let history = [], historyIndex = -1;
  let zoom = 1, panX = 0, panY = 0;

  /* ---------- colour helpers ---------- */
  const hexToRgb = hex => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const rgbToHex = (r, g, b) => '#' + [r, g, b].map(n => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0')).join('');
  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
    let h = 0, s = 0;
    if (d) {
      s = d / (1 - Math.abs(2 * l - 1));
      h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
      h = (h * 60 + 360) % 360;
    }
    return [h, s, l];
  }
  function hslToHex(h, s, l) {
    const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2;
    const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    return rgbToHex(...[r + m, g + m, b + m].map(n => Math.round(n * 255)));
  }
  function hsvToRgb(h, s, v) {
    const c = v * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = v - c;
    const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    return [r + m, g + m, b + m].map(n => Math.round(n * 255));
  }
  function rgbToHsv(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
    let h = 0;
    if (d) {
      h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
      h = (h * 60 + 360) % 360;
    }
    return [h, max ? d / max : 0, max];
  }

  /* ---------- hints / mode ---------- */
  function pickingActive() { return altHeld || tool === 'picker'; }
  function lineModeActive() { return shiftHeld && (tool === 'pen' || tool === 'eraser') && !altHeld; }
  function updateMode() {
    const active = pickingActive() ? 'picker' : tool;
    canvas.dataset.mode = active;
    modeName.textContent = TOOL_NAMES[active];
    toolButtons.forEach(b => { const on = b.dataset.tool === tool; b.classList.toggle('active', on); b.setAttribute('aria-pressed', String(on)); });
    renderOverlay();
  }
  function setTool(next) { tool = next; updateMode(); }

  /* ---------- rendering ---------- */
  function render() {
    ctx.clearRect(0, 0, SIZE, SIZE);
    if (BASE_HEAD.complete) ctx.drawImage(BASE_HEAD, 0, 0, SIZE, SIZE);
    ctx.drawImage(work, 0, 0);
  }
  /* base head + the player's pixels, flattened (used for saving, applying and the eyedropper) */
  function flatten() {
    const out = document.createElement('canvas');
    out.width = out.height = SIZE;
    const c = out.getContext('2d');
    c.imageSmoothingEnabled = false;
    if (BASE_HEAD.complete) c.drawImage(BASE_HEAD, 0, 0, SIZE, SIZE);
    c.drawImage(work, 0, 0);
    return out;
  }
  function linePixels(x0, y0, x1, y1) {
    const out = [];
    const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;
    for (;;) {
      out.push([x0, y0]);
      if (x0 === x1 && y0 === y1) break;
      const e2 = err * 2;
      if (e2 > -dy) { err -= dy; x0 += sx; }
      if (e2 < dx) { err += dx; y0 += sy; }
    }
    return out;
  }
  function renderOverlay() {
    const S = OVERLAY_SCALE;
    octx.clearRect(0, 0, SIZE * S, SIZE * S);
    for (let y = EDITABLE_ROWS; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        octx.fillStyle = ((x + y) % 4 < 2) ? 'rgba(255,210,63,.92)' : 'rgba(11,29,66,.94)';
        octx.fillRect(x * S, y * S, S, S);
      }
    }
    octx.fillStyle = '#0b1d42';
    octx.fillRect(0, EDITABLE_ROWS * S - 2, SIZE * S, 2);
    const showLine = linePressed || lineModeActive();
    const from = linePressed ? lineFrom : anchor;
    if (showLine && from && hover) {
      octx.globalAlpha = 0.8;
      octx.fillStyle = tool === 'eraser' ? '#ff5a5a' : color;
      linePixels(from.x, from.y, hover.x, hover.y).forEach(([x, y]) => { if (y < EDITABLE_ROWS) octx.fillRect(x * S, y * S, S, S); });
      octx.globalAlpha = 1;
    }
    if (showLine && from) {
      octx.fillStyle = '#0b1d42'; octx.fillRect(from.x * S + 2, from.y * S + 2, S - 4, S - 4);
      octx.fillStyle = '#ffd23f'; octx.fillRect(from.x * S + 3, from.y * S + 3, S - 6, S - 6);
    }
    if (hover && hover.y < EDITABLE_ROWS) {
      octx.lineWidth = 2; octx.strokeStyle = '#0b1d42';
      octx.strokeRect(hover.x * S + 1, hover.y * S + 1, S - 2, S - 2);
      octx.lineWidth = 1; octx.strokeStyle = pickingActive() ? '#ffd23f' : '#ffffff';
      octx.strokeRect(hover.x * S + 1.5, hover.y * S + 1.5, S - 3, S - 3);
    }
  }

  /* ---------- history ---------- */
  function updateHistoryButtons() {
    undoBtn.disabled = historyIndex <= 0;
    redoBtn.disabled = historyIndex >= history.length - 1;
  }
  function pushHistory() {
    const image = wctx.getImageData(0, 0, SIZE, SIZE);
    const prev = history[historyIndex];
    if (prev) {
      let same = true;
      for (let i = 0; i < image.data.length; i++) if (prev.image.data[i] !== image.data[i]) { same = false; break; }
      if (same) return false;
    }
    history.splice(historyIndex + 1);
    history.push({ image, anchor: anchor ? { ...anchor } : null });
    if (history.length > MAX_HISTORY) history.shift();
    historyIndex = history.length - 1;
    updateHistoryButtons();
    return true;
  }
  function restoreHistory(index) {
    if (index < 0 || index >= history.length) return;
    historyIndex = index;
    wctx.putImageData(history[index].image, 0, 0);
    anchor = history[index].anchor ? { ...history[index].anchor } : null;
    render(); renderOverlay(); updateHistoryButtons();
  }

  /* ---------- colour state ---------- */
  let wheelH = 0, wheelS = 0, wheelV = 0.43, wheelDrawnV = -1, wheelImage = null, wheelDragging = false;

  function renderWheel() {
    if (wheelDrawnV !== wheelV) {
      wheelImage = wctx2.createImageData(WHEEL_SIZE, WHEEL_SIZE);
      const center = WHEEL_SIZE / 2;
      for (let y = 0; y < WHEEL_SIZE; y++) for (let x = 0; x < WHEEL_SIZE; x++) {
        const dx = x + 0.5 - center, dy = y + 0.5 - center, dist = Math.hypot(dx, dy);
        const alpha = Math.max(0, Math.min(1, WHEEL_RADIUS - dist + 0.5));
        if (!alpha) continue;
        const hue = (Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360;
        const [r, g, b] = hsvToRgb(hue, Math.min(1, dist / WHEEL_RADIUS), wheelV);
        const i = (y * WHEEL_SIZE + x) * 4;
        wheelImage.data[i] = r; wheelImage.data[i + 1] = g; wheelImage.data[i + 2] = b; wheelImage.data[i + 3] = alpha * 255;
      }
      wheelDrawnV = wheelV;
    }
    wctx2.clearRect(0, 0, WHEEL_SIZE, WHEEL_SIZE);
    wctx2.putImageData(wheelImage, 0, 0);
    const a = wheelH * Math.PI / 180;
    wctx2.beginPath();
    wctx2.arc(WHEEL_SIZE / 2 + Math.cos(a) * wheelS * WHEEL_RADIUS, WHEEL_SIZE / 2 + Math.sin(a) * wheelS * WHEEL_RADIUS, 6, 0, Math.PI * 2);
    wctx2.lineWidth = 3; wctx2.strokeStyle = '#0b1d42'; wctx2.stroke();
    wctx2.lineWidth = 1.5; wctx2.strokeStyle = '#ffffff'; wctx2.stroke();
  }
  function updateBrightness() {
    const [r, g, b] = hsvToRgb(wheelH, wheelS, 1);
    brightness.style.background = `linear-gradient(to right, #000, rgb(${r}, ${g}, ${b}))`;
    brightness.value = Math.round(wheelV * 100);
  }
  function syncWheelFromHex(hex) {
    const [h, s, v] = rgbToHsv(...hexToRgb(hex));
    if (s > 0.001 && v > 0.001) wheelH = h;
    if (v > 0.001) wheelS = s;
    wheelV = v;
    renderWheel(); updateBrightness();
  }
  function makeSwatch(hex, keepShades) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'he-swatch'; b.dataset.color = hex;
    b.style.backgroundColor = hex; b.title = hex.toUpperCase(); b.setAttribute('aria-label', `Use colour ${hex.toUpperCase()}`);
    b.addEventListener('click', () => setColor(hex, false, keepShades));
    return b;
  }
  function buildShades(hex) {
    const [h, s, l] = rgbToHsl(...hexToRgb(hex));
    const hue = s > 0.05 ? h : wheelH;
    const midL = Math.max(0.25, Math.min(0.75, l));
    const colors = [...SHADE_LIGHTNESS.map(v => hslToHex(hue, s, v)), ...SHADE_SATURATION.map(v => hslToHex(hue, v, midL))];
    if (!shadeGrid.children.length) shadeGrid.replaceChildren(...colors.map(c => makeSwatch(c, true)));
    [...shadeGrid.children].forEach((sw, i) => {
      sw.dataset.color = colors[i]; sw.style.backgroundColor = colors[i];
      sw.title = colors[i].toUpperCase(); sw.setAttribute('aria-label', `Use colour ${colors[i].toUpperCase()}`);
    });
  }
  function refreshSwatchSelection() {
    modal.querySelectorAll('.he-swatch').forEach(sw => sw.classList.toggle('selected', sw.dataset.color === color));
  }
  function setColor(hex, fromWheel = false, keepShades = false) {
    color = hex.toLowerCase();
    colorInput.value = color;
    colorValue.textContent = color.toUpperCase();
    colorSwatch.style.backgroundColor = color;
    if (!fromWheel) syncWheelFromHex(color);
    if (!keepShades) buildShades(color);
    refreshSwatchSelection();
    renderOverlay();
  }
  function addRecent(hex) {
    hex = hex.toLowerCase();
    recent = [hex, ...recent.filter(c => c !== hex)].slice(0, MAX_RECENT);
    recentGrid.replaceChildren(...recent.map(c => makeSwatch(c, false)));
    refreshSwatchSelection();
  }
  function wheelFromPointer(e) {
    const r = wheel.getBoundingClientRect();
    const dx = (e.clientX - r.left) * WHEEL_SIZE / r.width - WHEEL_SIZE / 2;
    const dy = (e.clientY - r.top) * WHEEL_SIZE / r.height - WHEEL_SIZE / 2;
    wheelH = (Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360;
    wheelS = Math.min(1, Math.hypot(dx, dy) / WHEEL_RADIUS);
    applyWheel();
  }
  function applyWheel() {
    setColor(rgbToHex(...hsvToRgb(wheelH, wheelS, wheelV)), true);
    renderWheel(); updateBrightness();
  }

  /* ---------- drawing ---------- */
  function pixelFromEvent(e) {
    const r = canvas.getBoundingClientRect();
    const x = Math.floor((e.clientX - r.left) / r.width * SIZE), y = Math.floor((e.clientY - r.top) / r.height * SIZE);
    return { x: Math.max(0, Math.min(SIZE - 1, x)), y: Math.max(0, Math.min(SIZE - 1, y)) };
  }
  function paintPixel(x, y) {
    if (y >= EDITABLE_ROWS) return;
    if (tool === 'eraser') wctx.clearRect(x, y, 1, 1);
    else { wctx.clearRect(x, y, 1, 1); wctx.fillStyle = color; wctx.fillRect(x, y, 1, 1); }
  }
  function paintLine(a, b) { linePixels(a.x, a.y, b.x, b.y).forEach(([x, y]) => paintPixel(x, y)); }
  function pickColorAt(p) {
    const d = flatten().getContext('2d').getImageData(p.x, p.y, 1, 1).data;
    if (!d[3]) { return; }
    const hex = rgbToHex(d[0], d[1], d[2]);
    setColor(hex); addRecent(hex);
    if (!altHeld && tool === 'picker') setTool(previousTool === 'picker' ? 'pen' : previousTool);
  }
  function bucketFill(x, y) {
    if (y >= EDITABLE_ROWS) return;
    const img = wctx.getImageData(0, 0, SIZE, SIZE), d = img.data;
    const idx = (px, py) => (py * SIZE + px) * 4;
    const t = idx(x, y), target = [d[t], d[t + 1], d[t + 2], d[t + 3]];
    const [fr, fg, fb] = hexToRgb(color);
    if (target[3] === 255 && target[0] === fr && target[1] === fg && target[2] === fb) return;
    const match = i => Math.abs(d[i] - target[0]) <= BUCKET_TOLERANCE && Math.abs(d[i + 1] - target[1]) <= BUCKET_TOLERANCE
      && Math.abs(d[i + 2] - target[2]) <= BUCKET_TOLERANCE && Math.abs(d[i + 3] - target[3]) <= BUCKET_TOLERANCE;
    const seen = new Uint8Array(SIZE * SIZE), stack = [[x, y]];
    while (stack.length) {
      const [px, py] = stack.pop();
      if (px < 0 || py < 0 || px >= SIZE || py >= EDITABLE_ROWS || seen[py * SIZE + px]) continue;
      seen[py * SIZE + px] = 1;
      const i = idx(px, py);
      if (!match(i)) continue;
      d[i] = fr; d[i + 1] = fg; d[i + 2] = fb; d[i + 3] = 255;
      stack.push([px + 1, py], [px - 1, py], [px, py + 1], [px, py - 1]);
    }
    wctx.putImageData(img, 0, 0);
  }

  /* ---------- zoom / pan ---------- */
  const touchPoints = new Map();
  let panPointer = null, pinchLast = null;
  function clampPan() {
    const max = (zoom - 1) * stage.offsetWidth / 2;
    panX = Math.max(-max, Math.min(max, panX));
    panY = Math.max(-max, Math.min(max, panY));
  }
  function applyZoom() {
    clampPan();
    zoomBox.style.transform = `translate(${panX}px, ${panY}px) scale(${zoom})`;
    zoomLabel.textContent = `${Math.round(zoom * 100)}%`;
    stage.classList.toggle('pan-ready', zoom > 1 || spaceHeld);
    renderOverlay();
  }
  function setZoom(next, cx, cy) {
    next = Math.max(1, Math.min(8, next));
    if (next === zoom) return;
    const r = stage.getBoundingClientRect();
    const ox = (cx ?? r.left + r.width / 2) - (r.left + r.width / 2), oy = (cy ?? r.top + r.height / 2) - (r.top + r.height / 2);
    const k = next / zoom;
    panX = ox - (ox - panX) * k; panY = oy - (oy - panY) * k;
    zoom = next;
    if (zoom === 1) { panX = panY = 0; }
    applyZoom();
  }
  const resetZoom = () => { zoom = 1; panX = panY = 0; applyZoom(); };

  /* ---------- pointer handling ---------- */
  function finishPress(e, cancelled) {
    if (!pressed) return;
    pressed = false;
    try { canvas.releasePointerCapture(e.pointerId); } catch { /* not captured */ }
    if (cancelled) { restoreHistory(historyIndex); linePressed = false; strokeLast = null; return; }
    if (linePressed) {
      const p = pixelFromEvent(e);
      paintLine(lineFrom, p);
      anchor = p;
    }
    linePressed = false; strokeLast = null;
    render(); renderOverlay();
    if (pushHistory()) addRecent(color);
  }
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch') {
      touchPoints.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touchPoints.size === 2) {           // second finger: cancel the stroke, switch to pinch / pan
        if (pressed) { pressed = false; linePressed = false; strokeLast = null; restoreHistory(historyIndex); }
        const [a, b] = [...touchPoints.values()];
        pinchLast = { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
        return;
      }
      if (touchPoints.size > 2) return;
    }
    if (spaceHeld || e.button === 1 || (zoom > 1 && e.button === 2)) {
      panPointer = { id: e.pointerId, x: e.clientX, y: e.clientY };
      stage.classList.add('panning'); canvas.setPointerCapture(e.pointerId); e.preventDefault(); return;
    }
    if (e.button > 0 && e.pointerType === 'mouse') return;
    altHeld = e.altKey;
    const p = pixelFromEvent(e);
    hover = p;
    canvas.setPointerCapture(e.pointerId);
    pressed = true;
    if (pickingActive()) { pressed = false; pickColorAt(p); renderOverlay(); return; }
    if (tool === 'bucket') { pressed = false; bucketFill(p.x, p.y); render(); if (pushHistory()) addRecent(color); anchor = p; renderOverlay(); return; }
    if ((e.shiftKey || shiftHeld) && anchor && (tool === 'pen' || tool === 'eraser')) {
      linePressed = true; lineFrom = { ...anchor };
    } else {
      paintPixel(p.x, p.y); strokeLast = p; anchor = p; render();
    }
    renderOverlay();
  });
  canvas.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch' && touchPoints.has(e.pointerId)) {
      touchPoints.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touchPoints.size === 2 && pinchLast) {
        const [a, b] = [...touchPoints.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        panX += mx - pinchLast.mx; panY += my - pinchLast.my;
        if (pinchLast.d > 0) setZoom(zoom * d / pinchLast.d, mx, my); else applyZoom();
        pinchLast = { d, mx, my };
        return;
      }
    }
    if (panPointer && panPointer.id === e.pointerId) {
      panX += e.clientX - panPointer.x; panY += e.clientY - panPointer.y;
      panPointer.x = e.clientX; panPointer.y = e.clientY; applyZoom(); return;
    }
    altHeld = e.altKey; shiftHeld = e.shiftKey;
    const p = pixelFromEvent(e);
    hover = p;
    coordsEl.innerHTML = `X ${p.x}&nbsp; Y ${p.y}`;
    if (pressed && !linePressed && tool !== 'bucket') {
      if (strokeLast) paintLine(strokeLast, p); else paintPixel(p.x, p.y);
      strokeLast = p; anchor = p; render();
    }
    updateMode();
  });
  const endPointer = (e, cancelled) => {
    touchPoints.delete(e.pointerId);
    if (touchPoints.size < 2) pinchLast = null;
    if (panPointer && panPointer.id === e.pointerId) { panPointer = null; stage.classList.remove('panning'); return; }
    finishPress(e, cancelled);
  };
  canvas.addEventListener('pointerup', e => endPointer(e, false));
  canvas.addEventListener('pointercancel', e => endPointer(e, true));
  canvas.addEventListener('pointerleave', () => { if (!pressed) { hover = null; coordsEl.innerHTML = 'X –&nbsp; Y –'; renderOverlay(); } });
  stage.addEventListener('wheel', e => { e.preventDefault(); setZoom(zoom * (e.deltaY < 0 ? 1.2 : 1 / 1.2), e.clientX, e.clientY); }, { passive: false });

  /* ---------- controls ---------- */
  toolButtons.forEach(b => b.addEventListener('click', () => { previousTool = tool === 'picker' ? previousTool : tool; setTool(b.dataset.tool); }));
  undoBtn.addEventListener('click', () => restoreHistory(historyIndex - 1));
  redoBtn.addEventListener('click', () => restoreHistory(historyIndex + 1));
  $('heZoomIn').addEventListener('click', () => setZoom(zoom * 1.5));
  $('heZoomOut').addEventListener('click', () => setZoom(zoom / 1.5));
  zoomLabel.addEventListener('click', resetZoom);
  colorInput.addEventListener('input', () => setColor(colorInput.value));
  brightness.addEventListener('input', () => { wheelV = brightness.value / 100; applyWheel(); });
  wheel.addEventListener('pointerdown', e => { wheelDragging = true; wheel.focus(); wheel.setPointerCapture(e.pointerId); wheelFromPointer(e); });
  wheel.addEventListener('pointermove', e => { if (wheelDragging) wheelFromPointer(e); });
  wheel.addEventListener('pointerup', () => { wheelDragging = false; addRecent(color); });
  wheel.addEventListener('keydown', e => {
    const step = e.shiftKey ? 0.1 : 0.03;
    if (e.key === 'ArrowLeft') wheelH = (wheelH - 6 + 360) % 360;
    else if (e.key === 'ArrowRight') wheelH = (wheelH + 6) % 360;
    else if (e.key === 'ArrowUp') wheelS = Math.min(1, wheelS + step);
    else if (e.key === 'ArrowDown') wheelS = Math.max(0, wheelS - step);
    else return;
    e.preventDefault(); applyWheel();
  });

  /* ---------- open / close / apply ---------- */
  function drawSource(src) {
    wctx.clearRect(0, 0, SIZE, SIZE);
    if (src) wctx.drawImage(src, 0, 0, SIZE, SIZE);
  }
  function open(options) {
    session = { ...options, returnFocus: document.activeElement };
    altHeld = shiftHeld = spaceHeld = false; hover = anchor = lineFrom = strokeLast = null; pressed = linePressed = false;
    drawSource(options.source);
    render();
    history = []; historyIndex = -1; pushHistory();
    if (!recent.length) { recentGrid.replaceChildren(); }
    setColor(color);
    previousTool = 'pen'; setTool('pen');
    resetZoom();
    slotsOverlay.hidden = true;
    modal.hidden = false;
    document.body.classList.add('he-open');
    renderOverlay();
    toolButtons[0].focus();
  }
  function close() {
    modal.hidden = true; slotsOverlay.hidden = true;
    document.body.classList.remove('he-open');
    const back = session && session.returnFocus;
    session = null;
    if (back && back.isConnected) back.focus({ preventScroll: true });
  }
  function apply() {
    if (!session) return;
    const out = flatten();
    const cb = session.onApply;
    close();
    if (cb) cb(out.toDataURL('image/png'));
  }
  function reset() {
    if (!session) return;
    drawSource(session.original);
    anchor = null; render(); pushHistory(); renderOverlay();
  }
  $('heApply').addEventListener('click', apply);
  $('heCancel').addEventListener('click', close);
  $('heClose').addEventListener('click', close);
  $('heReset').addEventListener('click', reset);
  modal.addEventListener('pointerdown', e => { if (e.target === modal) close(); });

  /* ---------- save slots ---------- */
  function readSlots() {
    try {
      const raw = JSON.parse(localStorage.getItem(SLOTS_KEY));
      if (Array.isArray(raw)) return Array.from({ length: SLOT_COUNT }, (_, i) => (typeof raw[i] === 'string' ? raw[i] : null));
    } catch { /* storage unavailable */ }
    return Array(SLOT_COUNT).fill(null);
  }
  let slots = readSlots();
  function writeSlots() { try { localStorage.setItem(SLOTS_KEY, JSON.stringify(slots)); return true; } catch { return false; } }
  function slotSay(text) { slotsMsg.textContent = text; }
  function renderSlots() {
    slotsList.replaceChildren(...slots.map((data, i) => {
      const li = document.createElement('li');
      li.className = 'he-slot';
      const thumb = document.createElement('canvas');
      thumb.width = thumb.height = SIZE; thumb.className = 'he-slot-thumb';
      if (data) { const img = new Image(); img.onload = () => thumb.getContext('2d').drawImage(img, 0, 0); img.src = data; }
      const label = document.createElement('span');
      label.textContent = `Slot ${i + 1}${data ? '' : ' - empty'}`;
      const save = document.createElement('button');
      save.type = 'button'; save.className = 'he-mini'; save.textContent = 'Save';
      save.addEventListener('click', () => {
        const out = flatten();
        slots[i] = out.toDataURL('image/png');
        slotSay(writeSlots() ? `Saved to slot ${i + 1}.` : 'Could not save - browser storage is unavailable.');
        renderSlots();
      });
      const load = document.createElement('button');
      load.type = 'button'; load.className = 'he-mini'; load.textContent = 'Load'; load.disabled = !data;
      load.addEventListener('click', () => {
        const img = new Image();
        img.onload = () => { drawSource(img); render(); pushHistory(); slotsOverlay.hidden = true; };
        img.src = data;
      });
      const clear = document.createElement('button');
      clear.type = 'button'; clear.className = 'he-mini he-mini-danger'; clear.textContent = 'Clear'; clear.disabled = !data;
      clear.addEventListener('click', () => { slots[i] = null; writeSlots(); slotSay(`Cleared slot ${i + 1}.`); renderSlots(); });
      li.append(thumb, label, save, load, clear);
      return li;
    }));
  }
  $('heOpenSlots').addEventListener('click', () => { slots = readSlots(); slotSay('Save the head you are drawing into any slot.'); renderSlots(); slotsOverlay.hidden = false; $('heCloseSlots').focus(); });
  $('heCloseSlots').addEventListener('click', () => { slotsOverlay.hidden = true; $('heOpenSlots').focus(); });

  /* ---------- keyboard ---------- */
  document.addEventListener('keydown', e => {
    if (modal.hidden) return;
    const typing = e.target.matches && e.target.matches('input[type="color"]');
    if (e.key === 'Escape') { e.preventDefault(); if (!slotsOverlay.hidden) { slotsOverlay.hidden = true; } else close(); return; }
    if (e.key === 'Alt') { altHeld = true; updateMode(); }
    if (e.key === 'Shift') { shiftHeld = true; updateMode(); }
    if (e.key === ' ' && !(e.target instanceof HTMLButtonElement)) { spaceHeld = true; stage.classList.add('pan-ready'); e.preventDefault(); }
    if (e.key === 'Tab') {                                   // keep focus inside the dialog
      const scope = slotsOverlay.hidden ? modal : slotsOverlay;
      const items = [...scope.querySelectorAll('button:not([disabled]), input, canvas[tabindex]')].filter(el => el.offsetParent !== null);
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      return;
    }
    if (typing || e.ctrlKey && e.altKey) return;
    const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); restoreHistory(e.shiftKey ? historyIndex + 1 : historyIndex - 1); }
    else if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); restoreHistory(historyIndex + 1); }
    else if (!e.ctrlKey && !e.metaKey && !e.altKey) {
      if (k === 'b') setTool('pen'); else if (k === 'e') setTool('eraser'); else if (k === 'g') setTool('bucket');
      else if (k === 'i') { previousTool = tool; setTool('picker'); }
      else if (k === '+' || k === '=') setZoom(zoom * 1.5);
      else if (k === '-' || k === '_') setZoom(zoom / 1.5);
      else if (k === '0') resetZoom();
    }
  });
  document.addEventListener('keyup', e => {
    if (modal.hidden) return;
    if (e.key === 'Alt') { altHeld = false; updateMode(); }
    if (e.key === 'Shift') { shiftHeld = false; updateMode(); }
    if (e.key === ' ') { spaceHeld = false; stage.classList.toggle('pan-ready', zoom > 1); }
  });
  window.addEventListener('blur', () => { altHeld = shiftHeld = spaceHeld = false; if (!modal.hidden) updateMode(); });
  window.addEventListener('resize', () => { if (!modal.hidden) applyZoom(); });

  /* ---------- static swatches ---------- */
  basicGrid.replaceChildren(...BASICS.map(c => makeSwatch(c, false)));
  syncWheelFromHex('#6e6964');

  window.CampusHeadEditor = { open };
})();
