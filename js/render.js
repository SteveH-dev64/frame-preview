import { layoutPieces } from "./geometry.js";
import { drawFrame, getFrame } from "./frames.js";

/** On-screen preview. A is the pinned look on the left; B is the live one on the right. */
export function drawPreview(ctx, width, height, model) {
  const { image, settings, pinned, compareOn } = model;
  if (compareOn && pinned) {
    const gap = Math.max(8, Math.round(width * 0.028));
    const half = (width - gap) / 2;
    ctx.fillStyle = "#E3DCD2";
    ctx.fillRect(0, 0, width, height);
    drawScene(ctx, { x: 0, y: 0, w: half, h: height }, image, pinned, "A");
    drawScene(ctx, { x: half + gap, y: 0, w: half, h: height }, image, settings, "B");
    return;
  }
  drawScene(ctx, { x: 0, y: 0, w: width, h: height }, image, settings, null);
}

export function drawScene(ctx, view, image, settings, label) {
  if (!image || view.w < 2 || view.h < 2) return;
  const frame = getFrame(settings.frame.styleId);
  const layout = layoutPieces(settings, frame);
  ctx.save();
  ctx.beginPath();
  ctx.rect(view.x, view.y, view.w, view.h);
  ctx.clip();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = settings.wall.color;
  ctx.fillRect(view.x, view.y, view.w, view.h);

  const availW = view.w * 0.8;
  const availH = view.h * 0.8;
  const scale = Math.min(availW / layout.outerW, availH / layout.outerH);
  const outer = {
    x: view.x + (view.w - layout.outerW * scale) / 2,
    y: view.y + (view.h - layout.outerH * scale) / 2,
    w: layout.outerW * scale,
    h: layout.outerH * scale,
  };
  const framePx = layout.frameW * scale;
  const gapPx = layout.gap * scale;
  const revealPx = layout.reveal * scale;
  const afterFrame = inset(outer, framePx, framePx, framePx, framePx);
  const afterGap = inset(afterFrame, gapPx, gapPx, gapPx, gapPx);
  const artRect = {
    x: outer.x + layout.side * scale,
    y: outer.y + layout.top * scale,
    w: layout.artW * scale,
    h: layout.artH * scale,
  };

  dropShadow(ctx, outer, settings.wall.color);
  if (framePx > 0.4 && !frame.frameless) {
    drawFrame(ctx, outer, framePx, frame, settings.frame.finish, settings.frame.color);
  }
  if (gapPx > 0.4) {
    const shade = frame.gapShade == null ? 0.55 : frame.gapShade;
    fillBetween(ctx, expand(afterFrame, 1), afterGap, mixBlack(settings.wall.color, shade));
    ctx.save();
    ctx.strokeStyle = "rgba(0,0,0,0.35)";
    ctx.lineWidth = Math.max(2, gapPx * 0.35);
    ctx.strokeRect(afterGap.x, afterGap.y, afterGap.w, afterGap.h);
    ctx.restore();
  }
  if (layout.mount > 0 && artRect.w > 1 && artRect.h > 1) {
    if (revealPx > 0.4) {
      const revealRect = inset(artRect, -revealPx, -revealPx, -revealPx, -revealPx);
      fillBetween(ctx, expand(afterGap, 1), revealRect, settings.mount.color);
      fillBetween(ctx, revealRect, artRect, settings.mount.innerColor);
    } else {
      fillBetween(ctx, expand(afterGap, 1), artRect, settings.mount.color);
    }
  }
  if (artRect.w > 1 && artRect.h > 1) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(artRect.x, artRect.y, artRect.w, artRect.h);
    ctx.clip();
    ctx.drawImage(image, artRect.x, artRect.y, artRect.w, artRect.h);
    ctx.restore();
    innerShadow(ctx, artRect);
    if (layout.mount > 0) drawBevel(ctx, artRect);
  }
  if (label) drawLabel(ctx, label, view.x + 12, view.y + 12);
  ctx.restore();
}

function dropShadow(ctx, rect, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.shadowColor = "rgba(40, 28, 18, 0.28)";
  ctx.shadowBlur = Math.max(10, rect.w * 0.04);
  ctx.shadowOffsetX = rect.w * 0.008;
  ctx.shadowOffsetY = Math.max(8, rect.h * 0.02);
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
  ctx.restore();
}

function innerShadow(ctx, rect) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(rect.x, rect.y, rect.w, rect.h);
  ctx.clip();
  ctx.shadowColor = "rgba(0,0,0,0.22)";
  ctx.shadowBlur = 7;
  ctx.shadowOffsetY = 2;
  ctx.strokeStyle = "rgba(0,0,0,0.45)";
  ctx.lineWidth = 8;
  ctx.strokeRect(rect.x - 5, rect.y - 5, rect.w + 10, rect.h + 10);
  ctx.restore();
}

function drawBevel(ctx, rect) {
  const { x, y, w, h } = rect;
  ctx.save();
  ctx.lineWidth = 2;
  ctx.lineJoin = "miter";
  ctx.strokeStyle = "rgba(255,255,255,0.92)";
  ctx.beginPath();
  ctx.moveTo(x + 1, y + h - 1);
  ctx.lineTo(x + 1, y + 1);
  ctx.lineTo(x + w - 1, y + 1);
  ctx.stroke();
  ctx.strokeStyle = "rgba(40,30,20,0.28)";
  ctx.beginPath();
  ctx.moveTo(x + w - 1, y + 1);
  ctx.lineTo(x + w - 1, y + h - 1);
  ctx.lineTo(x + 1, y + h - 1);
  ctx.stroke();
  ctx.restore();
}

function drawLabel(ctx, text, x, y) {
  ctx.save();
  ctx.font = '600 15px Palatino, "Palatino Linotype", Georgia, serif';
  const w = ctx.measureText(text).width + 18;
  roundRect(ctx, x, y, w, 28, 8);
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.fill();
  ctx.fillStyle = "#2A2622";
  ctx.fillText(text, x + 9, y + 19);
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fillBetween(ctx, outer, inner, color) {
  if (inner.w < 1 || inner.h < 1 || outer.w < 1 || outer.h < 1) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(outer.x, outer.y, outer.w, outer.h);
  ctx.rect(inner.x, inner.y, inner.w, inner.h);
  ctx.fillStyle = color;
  ctx.fill("evenodd");
  ctx.restore();
}

function inset(rect, l, t, r, b) {
  return { x: rect.x + l, y: rect.y + t, w: rect.w - l - r, h: rect.h - t - b };
}

function expand(rect, p) {
  return inset(rect, -p, -p, -p, -p);
}

function mixBlack(hex, t) {
  const n = hexToInt(hex);
  if (!Number.isFinite(n)) return `rgba(0,0,0,${t})`;
  const k = 1 - t;
  return `rgb(${((n >> 16) & 255) * k | 0},${((n >> 8) & 255) * k | 0},${(n & 255) * k | 0})`;
}

function hexToInt(value) {
  if (typeof value !== "string") return NaN;
  let hex = value.trim().replace("#", "");
  if (hex.length === 3) hex = hex.split("").map((c) => c + c).join("");
  if (!/^[0-9a-fA-F]{6}$/.test(hex)) return NaN;
  return parseInt(hex, 16);
}
