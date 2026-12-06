import { drawScene } from "./render.js";
import { layoutPieces } from "./geometry.js";
import { getFrame } from "./frames.js";

export function fileName(date = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `frame-preview-${date.getFullYear()}${p(date.getMonth() + 1)}${p(date.getDate())}-${p(date.getHours())}${p(date.getMinutes())}.jpg`;
}

export async function renderJpeg(model) {
  const { image, settings, pinned, compareOn } = model;
  const longEdge = settings.exportEdge === "full" ? "full" : String(settings.exportEdge || "1600");
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (compareOn && pinned) {
    const a = sceneSize(image, pinned, longEdge);
    const b = sceneSize(image, settings, longEdge);
    const h = Math.max(a.h, b.h);
    const wa = Math.round(a.w * (h / a.h));
    const wb = Math.round(b.w * (h / b.h));
    const gap = Math.max(8, Math.round(h * 0.03));
    const fitted = limitSize(wa + gap + wb, h);
    canvas.width = fitted.w;
    canvas.height = fitted.h;
    const scale = fitted.w / (wa + gap + wb);
    ctx.fillStyle = "#E3DCD2";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.scale(scale, scale);
    drawScene(ctx, { x: 0, y: 0, w: wa, h }, image, pinned, "A");
    drawScene(ctx, { x: wa + gap, y: 0, w: wb, h }, image, settings, "B");
    ctx.restore();
  } else {
    const size = sceneSize(image, settings, longEdge);
    const fitted = limitSize(size.w, size.h);
    canvas.width = fitted.w;
    canvas.height = fitted.h;
    if (fitted.w === size.w && fitted.h === size.h) {
      drawScene(ctx, { x: 0, y: 0, w: size.w, h: size.h }, image, settings, null);
    } else {
      ctx.save();
      ctx.scale(fitted.w / size.w, fitted.h / size.h);
      drawScene(ctx, { x: 0, y: 0, w: size.w, h: size.h }, image, settings, null);
      ctx.restore();
    }
  }
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
  if (!blob) throw new Error("Could not create the JPEG.");
  return blob;
}

export async function shareOrDownload(blob, filename) {
  const file = new File([blob], filename, { type: "image/jpeg" });
  const touch = navigator.maxTouchPoints > 0;
  if (touch && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: "Frame Preview" });
      return "shared";
    } catch (err) {
      if (err && err.name === "AbortError") return "cancelled";
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return "downloaded";
}

function sceneSize(image, settings, longEdge) {
  const frame = getFrame(settings.frame.styleId);
  const layout = layoutPieces(settings, frame);
  const margin = 0.12;
  const cmW = layout.outerW * (1 + margin * 2);
  const cmH = layout.outerH * (1 + margin * 2);
  let longPx;
  if (longEdge === "full") {
    const artLongPx = Math.max(image.width, image.height);
    const artLongCm = Math.max(layout.artW, layout.artH);
    longPx = (Math.max(cmW, cmH) * artLongPx) / artLongCm;
  } else {
    longPx = Number(longEdge) || 1600;
  }
  longPx = Math.min(4096, Math.max(480, longPx));
  const scale = longPx / Math.max(cmW, cmH);
  return { w: Math.max(2, Math.round(cmW * scale)), h: Math.max(2, Math.round(cmH * scale)) };
}

function limitSize(w, h) {
  const maxEdge = 4096;
  const maxArea = 12000000;
  let s = 1;
  const long = Math.max(w, h);
  if (long > maxEdge) s = maxEdge / long;
  if (w * s * h * s > maxArea) s = Math.min(s, Math.sqrt(maxArea / (w * h)));
  return { w: Math.max(2, Math.round(w * s)), h: Math.max(2, Math.round(h * s)) };
}
