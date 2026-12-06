/** Centimetre layout for the framed piece. Mount and frame are true to these sizes. */

export function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n));
}

export function round1(n) {
  return Math.round(n * 10) / 10;
}

export function formatCm(n) {
  const r = round1(n);
  return Number.isInteger(r) ? String(r) : r.toFixed(1);
}

/**
 * Outside size includes the painting, the mount (with any deeper bottom),
 * a float gap if the style has one, and the frame on every side.
 * A double-mount reveal is cut from the mount, so it does not change the outside size.
 */
export function layoutPieces(settings, frame) {
  const frameless = !!frame.frameless;
  const frameW = frameless ? 0 : clamp(Number(settings.frame.widthCm) || 0, 0, 12);
  const gap = frameless ? 0 : Number(frame.gapCm) || 0;
  const mountOn = !!settings.mount.enabled;
  const m = mountOn ? clamp(Number(settings.mount.widthCm) || 0, 0, 15) : 0;
  const extra = mountOn ? clamp(Number(settings.mount.extraBottomCm) || 0, 0, 10) : 0;
  let reveal = 0;
  if (mountOn && settings.mount.double) {
    reveal = Math.min(m, clamp(Number(settings.mount.revealCm) || 0, 0, 1.5));
  }
  const artW = clamp(Number(settings.art.widthCm) || 1, 1, 500);
  const artH = clamp(Number(settings.art.heightCm) || 1, 1, 500);
  const side = frameW + gap + m;
  const top = frameW + gap + m;
  const bottom = frameW + gap + m + extra;
  return {
    artW,
    artH,
    frameW,
    gap,
    mount: m,
    extra,
    reveal,
    side,
    top,
    bottom,
    outerW: artW + side * 2,
    outerH: artH + top + bottom,
  };
}

/** How far the photo's shape is from the typed centimetres. */
export function aspectNote(imageWidth, imageHeight, widthCm, heightCm, fitMode) {
  if (!imageWidth || !imageHeight || !widthCm || !heightCm) return "";
  if (fitMode === "photo") {
    return "Width and height stay in the photo’s proportion.";
  }
  const photoR = imageWidth / imageHeight;
  const typedR = widthCm / heightCm;
  if (!typedR) return "";
  const delta = (photoR - typedR) / typedR;
  if (Math.abs(delta) <= 0.03) return "";
  const pct = Math.round(Math.abs(delta) * 100);
  const way = delta > 0 ? "wider" : "taller";
  return `This photo is ${pct}% ${way} than the size entered. Typed size will stretch it.`;
}
