import { aspectNote, clamp, formatCm, layoutPieces, round1 } from "./geometry.js";
import { quadProblem, warpQuad } from "./perspective.js";
import { getFrame, listFrames } from "./frames.js";
import { drawPreview, drawScene } from "./render.js";
import { fileName, renderJpeg, shareOrDownload } from "./export.js";

const KEY = "frame-preview-v1";

const app = document.getElementById("app");
const stage = document.getElementById("stage");
const view = document.getElementById("view");
const empty = document.getElementById("empty");
const handlesEl = document.getElementById("handles");
const loupe = document.getElementById("loupe");
const photoInput = document.getElementById("photo");
const intro = document.getElementById("intro");
const straightenTools = document.getElementById("straighten-tools");
const previewTools = document.getElementById("preview-tools");
const doneBtn = document.getElementById("done");
const skipBtn = document.getElementById("skip");
const resetBtn = document.getElementById("reset-corners");
const straightenMsg = document.getElementById("straighten-msg");
const outside = document.getElementById("outside-size");
const readjustBtn = document.getElementById("readjust");
const artW = document.getElementById("art-w");
const artH = document.getElementById("art-h");
const aspectNoteEl = document.getElementById("aspect-note");
const mountOn = document.getElementById("mount-on");
const mountFields = document.getElementById("mount-fields");
const mountCustom = document.getElementById("mount-custom");
const mountW = document.getElementById("mount-w");
const mountWNum = document.getElementById("mount-w-num");
const extra = document.getElementById("extra");
const extraNum = document.getElementById("extra-num");
const mountDouble = document.getElementById("mount-double");
const doubleFields = document.getElementById("double-fields");
const innerCustom = document.getElementById("inner-custom");
const reveal = document.getElementById("reveal");
const revealNum = document.getElementById("reveal-num");
const frameList = document.getElementById("frame-list");
const frameEra = document.getElementById("frame-era");
const finishes = document.getElementById("finishes");
const frameWidthWrap = document.getElementById("frame-width-wrap");
const frameW = document.getElementById("frame-w");
const frameWNum = document.getElementById("frame-w-num");
const frameColourWrap = document.getElementById("frame-colour-wrap");
const finishLabel = document.getElementById("finish-label");
const frameCustom = document.getElementById("frame-custom");
const wallCustom = document.getElementById("wall-custom");
const pinBtn = document.getElementById("pin");
const compareBtn = document.getElementById("compare");
const clearPinBtn = document.getElementById("clear-pin");
const compareNote = document.getElementById("compare-note");
const favList = document.getElementById("fav-list");
const favName = document.getElementById("fav-name");
const favAdd = document.getElementById("fav-add");
const exportEdge = document.getElementById("export-edge");
const saveBtn = document.getElementById("save");
const stageSave = document.getElementById("stage-save");
const status = document.getElementById("status");
const hideBtn = document.getElementById("hide-controls");
const showBtn = document.getElementById("show-controls");
const clearBtn = document.getElementById("clear-image");
const handles = [...handlesEl.querySelectorAll(".handle")];

const stored = loadStore();
const state = {
  source: null,
  art: null,
  corners: [],
  mode: "empty",
  settings: stored ? mergeSettings(stored.settings) : defaultSettings(),
  pinned: null,
  compareOn: false,
  favourites: stored ? cleanFavourites(stored.favourites) : [],
  hadStoredSettings: !!stored,
};

let dragging = -1;
let raf = 0;
let persistTimer = 0;
let thumbArtCanvas = null;

photoInput.addEventListener("change", onPhoto);
doneBtn.addEventListener("click", onDone);
skipBtn.addEventListener("click", onSkip);
resetBtn.addEventListener("click", resetCorners);
readjustBtn.addEventListener("click", () => setMode("straighten"));
hideBtn.addEventListener("click", () => {
  document.body.classList.add("controls-hidden");
  requestRender();
});
showBtn.addEventListener("click", () => {
  document.body.classList.remove("controls-hidden");
  requestRender();
});
clearBtn.addEventListener("click", clearImage);
saveBtn.addEventListener("click", onSave);
stageSave.addEventListener("click", onSave);
pinBtn.addEventListener("click", pinA);
compareBtn.addEventListener("click", toggleCompare);
clearPinBtn.addEventListener("click", clearPin);
favAdd.addEventListener("click", addFavourite);
favName.addEventListener("keydown", (event) => {
  if (event.key === "Enter") addFavourite();
});
exportEdge.addEventListener("change", () => {
  state.settings.exportEdge = exportEdge.value;
  schedulePersist();
});

artW.addEventListener("input", () => onArtInput("width"));
artH.addEventListener("input", () => onArtInput("height"));
artW.addEventListener("blur", () => { artW.value = formatCm(state.settings.art.widthCm); });
artH.addEventListener("blur", () => { artH.value = formatCm(state.settings.art.heightCm); });

bindPair(mountW, mountWNum, 0, 15, (value) => { state.settings.mount.widthCm = value; });
bindPair(extra, extraNum, 0, 10, (value) => { state.settings.mount.extraBottomCm = value; });
bindPair(reveal, revealNum, 0.3, 1.5, (value) => { state.settings.mount.revealCm = value; });
bindPair(frameW, frameWNum, 1, 10, (value) => { state.settings.frame.widthCm = value; });

mountOn.addEventListener("change", () => {
  state.settings.mount.enabled = mountOn.checked;
  updateVisibility();
  changed();
});
mountDouble.addEventListener("change", () => {
  state.settings.mount.double = mountDouble.checked;
  updateVisibility();
  changed();
});
mountCustom.addEventListener("input", () => {
  state.settings.mount.color = normalizeHex(mountCustom.value);
  markSwatches();
  changed();
});
innerCustom.addEventListener("input", () => {
  state.settings.mount.innerColor = normalizeHex(innerCustom.value);
  markSwatches();
  changed();
});
wallCustom.addEventListener("input", () => {
  state.settings.wall.color = normalizeHex(wallCustom.value);
  markSwatches();
  changed();
});
frameCustom.addEventListener("input", () => {
  state.settings.frame.color = normalizeHex(frameCustom.value);
  markSwatches();
  changed();
});

document.getElementById("panel").addEventListener("click", onPanelClick);

handles.forEach((handle, index) => {
  handle.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    handle.setPointerCapture(event.pointerId);
    dragging = index;
    handle.classList.add("active");
    moveHandle(event, index);
  });
  handle.addEventListener("pointermove", (event) => {
    if (dragging === index) moveHandle(event, index);
  });
  handle.addEventListener("pointerup", () => endDrag(index));
  handle.addEventListener("pointercancel", () => endDrag(index));
});

new ResizeObserver(() => requestRender()).observe(stage);
buildFrameList();
renderFavourites();
writeForm();
setMode("empty");

if ("serviceWorker" in navigator && location.protocol !== "file:") {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}

function defaultSettings() {
  return {
    art: { widthCm: 40, heightCm: 50 },
    fitMode: "photo",
    mount: {
      enabled: true,
      color: "#F3EFE6",
      widthCm: 6,
      extraBottomCm: 0,
      double: false,
      innerColor: "#FFFFFF",
      revealCm: 0.5,
    },
    frame: { styleId: "thin-black", widthCm: 1.2, finish: "black", color: "" },
    wall: { color: "#F4F2EE" },
    exportEdge: "1600",
  };
}

function mergeSettings(saved) {
  const base = defaultSettings();
  const incoming = saved || {};
  const settings = {
    art: { ...base.art, ...(incoming.art || {}) },
    fitMode: incoming.fitMode === "typed" ? "typed" : "photo",
    mount: { ...base.mount, ...(incoming.mount || {}) },
    frame: { ...base.frame, ...(incoming.frame || {}) },
    wall: { ...base.wall, ...(incoming.wall || {}) },
    exportEdge: ["1600", "3000", "full"].includes(String(incoming.exportEdge))
      ? String(incoming.exportEdge)
      : base.exportEdge,
  };
  const frame = getFrame(settings.frame.styleId);
  settings.frame.styleId = frame.id;
  if (!frame.finishes.some((item) => item.id === settings.frame.finish)) {
    settings.frame.finish = frame.finishes[0] ? frame.finishes[0].id : "";
  }
  settings.art.widthCm = clamp(round1(Number(settings.art.widthCm) || 40), 1, 500);
  settings.art.heightCm = clamp(round1(Number(settings.art.heightCm) || 50), 1, 500);
  settings.mount.widthCm = clamp(round1(Number(settings.mount.widthCm) || 0), 0, 15);
  settings.mount.extraBottomCm = clamp(round1(Number(settings.mount.extraBottomCm) || 0), 0, 10);
  settings.mount.revealCm = clamp(round1(Number(settings.mount.revealCm) || 0.5), 0.3, 1.5);
  settings.frame.widthCm = frame.frameless
    ? 0
    : clamp(round1(Number(settings.frame.widthCm) || frame.defaultWidthCm), 1, 10);
  settings.mount.color = normalizeHex(settings.mount.color);
  settings.mount.innerColor = normalizeHex(settings.mount.innerColor);
  settings.wall.color = normalizeHex(settings.wall.color);
  settings.frame.color = settings.frame.color ? normalizeHex(settings.frame.color) : "";
  settings.mount.enabled = !!settings.mount.enabled;
  settings.mount.double = !!settings.mount.double;
  return settings;
}

function normalizeHex(value) {
  if (typeof value !== "string") return "#888888";
  const raw = value.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(raw)) return raw.toLowerCase();
  if (/^#[0-9a-fA-F]{3}$/.test(raw)) {
    return ("#" + raw[1] + raw[1] + raw[2] + raw[2] + raw[3] + raw[3]).toLowerCase();
  }
  return "#888888";
}

function sameHex(a, b) {
  return normalizeHex(a) === normalizeHex(b);
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function loadStore() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || data.version !== 1 || !data.settings) return null;
    return data;
  } catch {
    return null;
  }
}

function cleanFavourites(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((item) => item && typeof item.name === "string" && item.settings)
    .slice(0, 8)
    .map((item) => ({
      id: String(item.id || Date.now()),
      name: item.name.slice(0, 40),
      settings: mergeSettings(item.settings),
    }));
}

function persist() {
  localStorage.setItem(KEY, JSON.stringify({
    version: 1,
    settings: state.settings,
    favourites: state.favourites,
  }));
}

function schedulePersist() {
  clearTimeout(persistTimer);
  persistTimer = setTimeout(persist, 200);
}

async function onPhoto() {
  const file = photoInput.files && photoInput.files[0];
  if (!file) return;
  status.textContent = "Opening photo…";
  try {
    const canvas = await loadWorkingCopy(file);
    photoInput.value = "";
    state.source = canvas;
    state.art = null;
    state.corners = fullCorners(canvas);
    straightenMsg.textContent = "";
    setMode("straighten");
    status.textContent = "";
  } catch {
    photoInput.value = "";
    status.textContent = "That file could not be opened as a photo.";
  }
}

async function loadWorkingCopy(file) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    bitmap = await createImageBitmap(file);
  }
  const scale = Math.min(1, 3000 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  if (bitmap.close) bitmap.close();
  return canvas;
}

function fullCorners(canvas) {
  return [
    { x: 0, y: 0 },
    { x: canvas.width, y: 0 },
    { x: canvas.width, y: canvas.height },
    { x: 0, y: canvas.height },
  ];
}

async function onDone() {
  const problem = quadProblem(state.corners);
  if (problem) {
    straightenMsg.textContent = problem;
    return;
  }
  straightenMsg.textContent = "";
  doneBtn.disabled = true;
  doneBtn.textContent = "Straightening…";
  await new Promise((resolve) => setTimeout(resolve, 40));
  try {
    const warped = warpQuad(state.source, state.corners);
    useArt(warped);
  } catch (err) {
    straightenMsg.textContent = err.message || "Those corners could not be straightened.";
  } finally {
    doneBtn.disabled = false;
    doneBtn.textContent = "Done";
  }
}

function onSkip() {
  useArt(state.source);
}

function useArt(canvas) {
  state.art = canvas;
  if (!state.hadStoredSettings) {
    applyLongEdge(50);
    state.settings.fitMode = "photo";
    state.hadStoredSettings = true;
  } else if (state.settings.fitMode === "photo") {
    syncPhotoHeight();
  }
  setMode("preview");
  writeForm();
  schedulePersist();
}

function applyLongEdge(cm) {
  const img = state.art;
  if (!img) return;
  if (img.width >= img.height) {
    state.settings.art.widthCm = cm;
    state.settings.art.heightCm = round1((cm * img.height) / img.width);
  } else {
    state.settings.art.heightCm = cm;
    state.settings.art.widthCm = round1((cm * img.width) / img.height);
  }
}

function syncPhotoHeight() {
  const img = state.art;
  if (!img || !img.width) return;
  state.settings.art.heightCm = round1((state.settings.art.widthCm * img.height) / img.width);
}

function syncPhotoWidth() {
  const img = state.art;
  if (!img || !img.height) return;
  state.settings.art.widthCm = round1((state.settings.art.heightCm * img.width) / img.height);
}

function resetCorners() {
  if (!state.source) return;
  state.corners = fullCorners(state.source);
  straightenMsg.textContent = "";
  paint();
}

function clearImage() {
  state.source = null;
  state.art = null;
  state.corners = [];
  dragging = -1;
  photoInput.value = "";
  straightenMsg.textContent = "";
  state.pinned = null;
  state.compareOn = false;
  updatePinButtons();
  status.textContent = "";
  setMode("empty");
  const ctx = view.getContext("2d");
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, view.width, view.height);
}

function setMode(mode) {
  state.mode = mode;
  app.classList.toggle("mode-empty", mode === "empty");
  app.classList.toggle("mode-straighten", mode === "straighten");
  app.classList.toggle("mode-preview", mode === "preview");
  empty.hidden = mode !== "empty";
  handlesEl.hidden = mode !== "straighten";
  intro.hidden = mode !== "empty";
  straightenTools.hidden = mode !== "straighten";
  previewTools.hidden = mode !== "preview";
  hideBtn.hidden = mode !== "preview";
  clearBtn.hidden = mode === "empty";
  const ready = mode === "preview";
  saveBtn.disabled = !ready;
  stageSave.disabled = !ready;
  if (mode !== "straighten") loupe.hidden = true;
  if (mode !== "preview") document.body.classList.remove("controls-hidden");
  view.setAttribute(
    "aria-label",
    mode === "straighten" ? "Photo with corner handles" : "Preview of the framed painting",
  );
  requestRender();
}

function onArtInput(which) {
  const input = which === "width" ? artW : artH;
  const n = Number(input.value);
  if (!Number.isFinite(n)) return;
  if (which === "width") state.settings.art.widthCm = clamp(round1(n), 1, 500);
  else state.settings.art.heightCm = clamp(round1(n), 1, 500);
  if (state.settings.fitMode === "photo") {
    if (which === "width") {
      syncPhotoHeight();
      artH.value = formatCm(state.settings.art.heightCm);
    } else {
      syncPhotoWidth();
      artW.value = formatCm(state.settings.art.widthCm);
    }
  }
  changed();
}

function bindPair(range, number, min, max, assign) {
  const apply = (raw, source) => {
    if (!Number.isFinite(raw)) return;
    const value = clamp(round1(raw), min, max);
    assign(value);
    if (source !== range) range.value = String(value);
    if (source !== number) number.value = formatCm(value);
    changed();
  };
  range.addEventListener("input", () => apply(Number(range.value), range));
  number.addEventListener("input", () => apply(Number(number.value), number));
  number.addEventListener("blur", () => {
    if (!number.disabled) number.value = formatCm(Number(range.value));
  });
}

function onPanelClick(event) {
  const preset = event.target.closest("[data-preset]");
  if (preset) {
    const [w, h] = preset.dataset.preset.split(",").map(Number);
    state.settings.fitMode = "typed";
    state.settings.art.widthCm = w;
    state.settings.art.heightCm = h;
    writeForm();
    changed();
    return;
  }
  if (event.target.closest("#swap")) {
    const width = state.settings.art.widthCm;
    state.settings.art.widthCm = state.settings.art.heightCm;
    state.settings.art.heightCm = width;
    state.settings.fitMode = "typed";
    writeForm();
    changed();
    return;
  }
  const fit = event.target.closest("[data-fit]");
  if (fit) {
    state.settings.fitMode = fit.dataset.fit === "typed" ? "typed" : "photo";
    if (state.settings.fitMode === "photo") syncPhotoHeight();
    writeForm();
    changed();
    return;
  }
  const mount = event.target.closest("[data-mount]");
  if (mount) {
    state.settings.mount.color = normalizeHex(mount.dataset.mount);
    mountCustom.value = state.settings.mount.color;
    markSwatches();
    changed();
    return;
  }
  const inner = event.target.closest("[data-inner]");
  if (inner) {
    state.settings.mount.innerColor = normalizeHex(inner.dataset.inner);
    innerCustom.value = state.settings.mount.innerColor;
    markSwatches();
    changed();
    return;
  }
  const wall = event.target.closest("[data-wall]");
  if (wall) {
    state.settings.wall.color = normalizeHex(wall.dataset.wall);
    wallCustom.value = state.settings.wall.color;
    markSwatches();
    changed();
    return;
  }
  const frameColour = event.target.closest("[data-frame-colour]");
  if (frameColour) {
    state.settings.frame.color = normalizeHex(frameColour.dataset.frameColour);
    frameCustom.value = state.settings.frame.color;
    markSwatches();
    changed();
  }
}

function writeForm() {
  const settings = state.settings;
  const frame = getFrame(settings.frame.styleId);
  artW.value = formatCm(settings.art.widthCm);
  artH.value = formatCm(settings.art.heightCm);
  markFit();
  mountOn.checked = settings.mount.enabled;
  mountW.value = String(settings.mount.widthCm);
  mountWNum.value = formatCm(settings.mount.widthCm);
  extra.value = String(settings.mount.extraBottomCm);
  extraNum.value = formatCm(settings.mount.extraBottomCm);
  mountDouble.checked = settings.mount.double;
  reveal.value = String(settings.mount.revealCm);
  revealNum.value = formatCm(settings.mount.revealCm);
  mountCustom.value = settings.mount.color;
  innerCustom.value = settings.mount.innerColor;
  wallCustom.value = settings.wall.color;
  if (settings.frame.color) frameCustom.value = settings.frame.color;
  const frameless = !!frame.frameless;
  frameColourWrap.hidden = frameless;
  finishLabel.hidden = frameless;
  frameW.disabled = frameless;
  frameWNum.disabled = frameless;
  frameWidthWrap.classList.toggle("is-off", frameless);
  if (frameless) {
    frameWNum.value = "";
    frameWNum.placeholder = "—";
  } else {
    frameW.value = String(settings.frame.widthCm);
    frameWNum.value = formatCm(settings.frame.widthCm);
    frameWNum.placeholder = "";
  }
  exportEdge.value = String(settings.exportEdge);
  markSwatches();
  updateVisibility();
  updatePinButtons();
  updateOutside();
}

function markFit() {
  document.querySelectorAll("[data-fit]").forEach((button) => {
    const on = button.dataset.fit === state.settings.fitMode;
    button.setAttribute("aria-pressed", on ? "true" : "false");
    button.classList.toggle("selected", on);
  });
}

function markSwatches() {
  markGroup("[data-mount]", "data-mount", state.settings.mount.color);
  markGroup("[data-inner]", "data-inner", state.settings.mount.innerColor);
  markGroup("[data-wall]", "data-wall", state.settings.wall.color);
  markGroup("[data-frame-colour]", "data-frame-colour", state.settings.frame.color);
  const swatchOn = !!document.querySelector('[data-frame-colour][aria-pressed="true"]');
  frameCustom.closest(".custom-colour").classList.toggle("is-on", !!state.settings.frame.color && !swatchOn);
  markFinishChips();
}

function markGroup(selector, attr, color) {
  document.querySelectorAll(selector).forEach((button) => {
    const on = sameHex(button.getAttribute(attr), color);
    button.setAttribute("aria-pressed", on ? "true" : "false");
  });
}

function updateVisibility() {
  const on = !!state.settings.mount.enabled;
  mountFields.hidden = !on;
  doubleFields.hidden = !on || !state.settings.mount.double;
}

function updateOutside() {
  const current = formatOutside(state.settings);
  if (state.compareOn && state.pinned) {
    outside.textContent = `A ${formatOutside(state.pinned)}\nB ${current}`;
  } else {
    outside.textContent = current;
  }
  if (state.art) {
    aspectNoteEl.textContent = aspectNote(
      state.art.width,
      state.art.height,
      state.settings.art.widthCm,
      state.settings.art.heightCm,
      state.settings.fitMode,
    );
  } else {
    aspectNoteEl.textContent = "";
  }
}

function formatOutside(settings) {
  const layout = layoutPieces(settings, getFrame(settings.frame.styleId));
  return `${formatCm(layout.outerW)} × ${formatCm(layout.outerH)} cm`;
}

function changed() {
  updateOutside();
  requestRender();
  schedulePersist();
}

function buildFrameList() {
  frameList.replaceChildren();
  let group = "";
  for (const frame of listFrames()) {
    if (frame.group !== group) {
      group = frame.group;
      const heading = document.createElement("h3");
      heading.className = "group-label";
      heading.textContent = group;
      frameList.append(heading);
    }
    const button = document.createElement("button");
    button.type = "button";
    button.className = "frame-option";
    button.dataset.id = frame.id;
    const canvas = document.createElement("canvas");
    canvas.className = "thumb";
    const name = document.createElement("span");
    name.className = "frame-name";
    name.textContent = frame.name;
    button.append(canvas, name);
    button.addEventListener("click", () => selectFrame(frame.id));
    frameList.append(button);
    drawThumb(canvas, frame);
  }
  markFrameSelected();
}

function selectFrame(id) {
  const frame = getFrame(id);
  state.settings.frame.styleId = frame.id;
  if (!frame.finishes.some((item) => item.id === state.settings.frame.finish)) {
    state.settings.frame.finish = frame.finishes[0] ? frame.finishes[0].id : "";
  }
  state.settings.frame.widthCm = frame.frameless ? 0 : frame.defaultWidthCm;
  markFrameSelected();
  writeForm();
  changed();
}

function markFrameSelected() {
  const id = state.settings.frame.styleId;
  document.querySelectorAll(".frame-option").forEach((button) => {
    const on = button.dataset.id === id;
    button.classList.toggle("selected", on);
    button.setAttribute("aria-pressed", on ? "true" : "false");
  });
  const frame = getFrame(id);
  frameEra.textContent = frame.era;
  buildFinishes(frame);
}

function buildFinishes(frame) {
  finishes.replaceChildren();
  if (!frame.finishes.length) {
    const note = document.createElement("p");
    note.className = "help";
    note.textContent = "No moulding on this look.";
    finishes.append(note);
    return;
  }
  for (const finish of frame.finishes) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "chip";
    button.dataset.finish = finish.id;
    button.textContent = finish.name;
    button.addEventListener("click", () => {
      state.settings.frame.finish = finish.id;
      state.settings.frame.color = "";
      markSwatches();
      changed();
    });
    finishes.append(button);
  }
  markFinishChips();
}

function markFinishChips() {
  const colourOn = !!state.settings.frame.color;
  finishes.querySelectorAll("[data-finish]").forEach((button) => {
    const on = !colourOn && button.dataset.finish === state.settings.frame.finish;
    button.setAttribute("aria-pressed", on ? "true" : "false");
    button.classList.toggle("selected", on);
  });
}

function drawThumb(canvas, frame) {
  const settings = defaultSettings();
  settings.art = { widthCm: 24, heightCm: 18 };
  settings.fitMode = "typed";
  settings.mount.enabled = !!frame.frameless;
  settings.mount.widthCm = 3.5;
  settings.mount.color = "#F7F4EF";
  settings.frame.styleId = frame.id;
  settings.frame.finish = frame.finishes[0] ? frame.finishes[0].id : "";
  settings.frame.widthCm = frame.frameless ? 0 : frame.defaultWidthCm;
  settings.wall.color = "#E7E1D8";
  const width = 88;
  const height = 64;
  const dpr = 2;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawScene(ctx, { x: 0, y: 0, w: width, h: height }, thumbImage(), settings, null);
}

function thumbImage() {
  if (thumbArtCanvas) return thumbArtCanvas;
  const canvas = document.createElement("canvas");
  canvas.width = 16;
  canvas.height = 12;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#C4785A";
  ctx.fillRect(0, 0, 16, 12);
  ctx.fillStyle = "#E8C99B";
  ctx.fillRect(2, 2, 12, 6);
  ctx.fillStyle = "#7E8C74";
  ctx.fillRect(2, 8, 12, 2);
  thumbArtCanvas = canvas;
  return canvas;
}

function pinA() {
  state.pinned = clone(state.settings);
  status.textContent = "Pinned as A.";
  updatePinButtons();
}

function toggleCompare() {
  if (!state.pinned) return;
  state.compareOn = !state.compareOn;
  updatePinButtons();
  changed();
}

function clearPin() {
  state.pinned = null;
  state.compareOn = false;
  status.textContent = "";
  updatePinButtons();
  requestRender();
}

function updatePinButtons() {
  const pinned = !!state.pinned;
  pinBtn.textContent = pinned ? "Update A" : "Pin as A";
  compareBtn.disabled = !pinned;
  clearPinBtn.hidden = !pinned;
  if (!pinned) state.compareOn = false;
  compareBtn.setAttribute("aria-pressed", state.compareOn ? "true" : "false");
  compareNote.textContent = state.compareOn
    ? "Left is A, the pinned look. Right is B, the one you are changing. Saving includes both."
    : "Pin this look, then compare it with another.";
}

function renderFavourites() {
  favList.replaceChildren();
  if (!state.favourites.length) {
    const item = document.createElement("li");
    item.className = "help";
    item.textContent = "None saved yet.";
    favList.append(item);
    return;
  }
  state.favourites.forEach((fav, index) => {
    const item = document.createElement("li");
    const apply = document.createElement("button");
    apply.type = "button";
    apply.className = "button fav-apply";
    apply.textContent = fav.name;
    apply.addEventListener("click", () => applyFavourite(fav));
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "button ghost";
    remove.textContent = "Delete";
    remove.setAttribute("aria-label", `Delete ${fav.name}`);
    remove.addEventListener("click", () => {
      state.favourites.splice(index, 1);
      renderFavourites();
      persist();
    });
    item.append(apply, remove);
    favList.append(item);
  });
}

function addFavourite() {
  const name = favName.value.trim();
  if (!name) {
    status.textContent = "Name the look first.";
    favName.focus();
    return;
  }
  if (state.favourites.length >= 8) {
    status.textContent = "Eight looks are saved. Delete one to save another.";
    return;
  }
  state.favourites.push({
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    name: name.slice(0, 40),
    settings: clone(state.settings),
  });
  favName.value = "";
  renderFavourites();
  persist();
  status.textContent = `Saved “${name}”.`;
}

function applyFavourite(fav) {
  state.settings = mergeSettings(clone(fav.settings));
  if (state.art && state.settings.fitMode === "photo") syncPhotoHeight();
  markFrameSelected();
  writeForm();
  changed();
  status.textContent = `Applied “${fav.name}”.`;
}

async function onSave() {
  if (!state.art || state.mode !== "preview") return;
  saveBtn.disabled = true;
  stageSave.disabled = true;
  status.textContent = "Preparing the JPEG…";
  await new Promise((resolve) => setTimeout(resolve, 30));
  try {
    const blob = await renderJpeg({
      image: state.art,
      settings: state.settings,
      pinned: state.pinned,
      compareOn: state.compareOn && !!state.pinned,
    });
    const name = fileName();
    const result = await shareOrDownload(blob, name);
    if (result === "shared") status.textContent = "Choose Save Image to put it in Photos.";
    else if (result === "downloaded") status.textContent = `Downloaded ${name}.`;
    else status.textContent = "";
  } catch {
    status.textContent = "The JPEG could not be saved.";
  } finally {
    const ready = state.mode === "preview";
    saveBtn.disabled = !ready;
    stageSave.disabled = !ready;
  }
}

function requestRender() {
  if (raf) return;
  raf = requestAnimationFrame(() => {
    raf = 0;
    paint();
  });
}

function paint() {
  const width = stage.clientWidth;
  const height = stage.clientHeight;
  if (width < 2 || height < 2) return;
  const ctx = resizeCanvas(view, width, height);
  if (state.mode === "straighten" && state.source) {
    paintStraighten(ctx, width, height);
    layoutHandles();
  } else if (state.mode === "preview" && state.art) {
    drawPreview(ctx, width, height, {
      image: state.art,
      settings: state.settings,
      pinned: state.pinned,
      compareOn: state.compareOn && !!state.pinned,
    });
  }
}

function resizeCanvas(canvas, cssW, cssH) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const bitmapW = Math.max(1, Math.round(cssW * dpr));
  const bitmapH = Math.max(1, Math.round(cssH * dpr));
  if (canvas.width !== bitmapW || canvas.height !== bitmapH) {
    canvas.width = bitmapW;
    canvas.height = bitmapH;
  }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

function currentFit() {
  const img = state.source;
  const width = stage.clientWidth;
  const height = stage.clientHeight;
  const margin = 56;
  const innerW = Math.max(40, width - margin * 2);
  const innerH = Math.max(40, height - margin * 2);
  const scale = Math.min(innerW / img.width, innerH / img.height);
  const drawnW = img.width * scale;
  const drawnH = img.height * scale;
  return { scale, x: (width - drawnW) / 2, y: (height - drawnH) / 2, drawnW, drawnH };
}

function paintStraighten(ctx, width, height) {
  const img = state.source;
  const fit = currentFit();
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = "#241f1b";
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, fit.x, fit.y, fit.drawnW, fit.drawnH);
  const pts = state.corners.map((point) => [fit.x + point.x * fit.scale, fit.y + point.y * fit.scale]);
  ctx.beginPath();
  ctx.rect(fit.x, fit.y, fit.drawnW, fit.drawnH);
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < 4; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.fillStyle = "rgba(20, 16, 12, 0.45)";
  ctx.fill("evenodd");
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < 4; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.strokeStyle = "rgba(0,0,0,0.55)";
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function layoutHandles() {
  if (!state.source) return;
  const fit = currentFit();
  state.corners.forEach((point, index) => {
    handles[index].style.left = `${fit.x + point.x * fit.scale}px`;
    handles[index].style.top = `${fit.y + point.y * fit.scale}px`;
  });
}

function moveHandle(event, index) {
  const bounds = stage.getBoundingClientRect();
  const fit = currentFit();
  let x = (event.clientX - bounds.left - stage.clientLeft) - fit.x;
  let y = (event.clientY - bounds.top - stage.clientTop) - fit.y;
  x = clamp(x / fit.scale, 0, state.source.width);
  y = clamp(y / fit.scale, 0, state.source.height);
  state.corners[index] = { x, y };
  paint();
  showLoupe(event.clientX, event.clientY, state.corners[index]);
}

function endDrag(index) {
  if (dragging !== index) return;
  dragging = -1;
  handles[index].classList.remove("active");
  loupe.hidden = true;
}

function showLoupe(clientX, clientY, imagePoint) {
  const size = 140;
  const zoom = 3;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  loupe.hidden = false;
  loupe.width = Math.round(size * dpr);
  loupe.height = Math.round(size * dpr);
  loupe.style.width = `${size}px`;
  loupe.style.height = `${size}px`;
  const ctx = loupe.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = "#111";
  ctx.fillRect(0, 0, size, size);
  const source = size / zoom;
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(
    state.source,
    imagePoint.x - source / 2,
    imagePoint.y - source / 2,
    source,
    source,
    0,
    0,
    size,
    size,
  );
  ctx.strokeStyle = "rgba(255,255,255,0.9)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(size / 2, size / 2 - 12);
  ctx.lineTo(size / 2, size / 2 + 12);
  ctx.moveTo(size / 2 - 12, size / 2);
  ctx.lineTo(size / 2 + 12, size / 2);
  ctx.stroke();
  let left = clientX - size / 2;
  let top = clientY - size - 28;
  if (top < 8) top = clientY + 36;
  left = Math.max(8, Math.min(left, window.innerWidth - size - 8));
  loupe.style.left = `${left}px`;
  loupe.style.top = `${top}px`;
}
