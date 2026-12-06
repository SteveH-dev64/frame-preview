/** Four-corner homography. Maps a photographed quad onto a flat rectangle. */

export function quadProblem(corners) {
  if (!corners || corners.length !== 4) return "Place all four corners.";
  const area = Math.abs(shoelace(corners));
  if (area < 800) return "The corners are too close together.";
  let sign = 0;
  for (let i = 0; i < 4; i++) {
    const a = corners[i];
    const b = corners[(i + 1) % 4];
    const c = corners[(i + 2) % 4];
    const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
    if (Math.abs(cross) < 1) {
      return "The corners need to form a four-sided shape.";
    }
    const s = Math.sign(cross);
    if (sign === 0) sign = s;
    else if (s !== sign) {
      return "The corners cross. Keep them in order: top left, top right, bottom right, bottom left.";
    }
  }
  return null;
}

export function warpQuad(source, corners) {
  const problem = quadProblem(corners);
  if (problem) throw new Error(problem);
  const [tl, tr, br, bl] = corners;
  let dw = (dist(tl, tr) + dist(bl, br)) / 2;
  let dh = (dist(tl, bl) + dist(tr, br)) / 2;
  const long = Math.max(dw, dh);
  if (long > 3000) {
    const s = 3000 / long;
    dw *= s;
    dh *= s;
  }
  dw = Math.max(2, Math.round(dw));
  dh = Math.max(2, Math.round(dh));
  const dest = [
    { x: 0, y: 0 },
    { x: dw, y: 0 },
    { x: dw, y: dh },
    { x: 0, y: dh },
  ];
  const H = homography(dest, corners);
  if (!H) throw new Error("Those corners could not be straightened.");
  const srcCtx = source.getContext("2d", { willReadFrequently: true });
  const srcData = srcCtx.getImageData(0, 0, source.width, source.height);
  const out = document.createElement("canvas");
  out.width = dw;
  out.height = dh;
  const outCtx = out.getContext("2d");
  const image = outCtx.createImageData(dw, dh);
  resample(srcData, source.width, source.height, image, dw, dh, H);
  outCtx.putImageData(image, 0, 0);
  return out;
}

function dist(a, b) {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function shoelace(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % pts.length];
    a += p.x * q.y - q.x * p.y;
  }
  return a / 2;
}

/** Homography that maps destination pixels onto the source quad. h8 is 1. */
function homography(dest, src) {
  const A = [];
  const b = [];
  for (let i = 0; i < 4; i++) {
    const u = dest[i].x;
    const v = dest[i].y;
    const x = src[i].x;
    const y = src[i].y;
    A.push([u, v, 1, 0, 0, 0, -u * x, -v * x]);
    b.push(x);
    A.push([0, 0, 0, u, v, 1, -u * y, -v * y]);
    b.push(y);
  }
  return solve8(A, b);
}

function solve8(A, b) {
  const n = 8;
  const M = A.map((row, i) => row.concat(b[i]));
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(M[r][col]) > Math.abs(M[pivot][col])) pivot = r;
    }
    if (Math.abs(M[pivot][col]) < 1e-10) return null;
    if (pivot !== col) {
      const swap = M[col];
      M[col] = M[pivot];
      M[pivot] = swap;
    }
    const div = M[col][col];
    for (let c = col; c <= n; c++) M[col][c] /= div;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = M[r][col];
      if (f === 0) continue;
      for (let c = col; c <= n; c++) M[r][c] -= f * M[col][c];
    }
  }
  return M.map((row) => row[n]);
}

function resample(src, sw, sh, dest, dw, dh, H) {
  const s = src.data;
  const d = dest.data;
  const h0 = H[0];
  const h1 = H[1];
  const h2 = H[2];
  const h3 = H[3];
  const h4 = H[4];
  const h5 = H[5];
  const h6 = H[6];
  const h7 = H[7];
  const sMaxX = sw - 1;
  const sMaxY = sh - 1;
  for (let y = 0; y < dh; y++) {
    const yy = y + 0.5;
    let xNum = h0 * 0.5 + h1 * yy + h2;
    let yNum = h3 * 0.5 + h4 * yy + h5;
    let den = h6 * 0.5 + h7 * yy + 1;
    const row = y * dw;
    for (let x = 0; x < dw; x++) {
      const inv = den === 0 ? 0 : 1 / den;
      let sx = xNum * inv;
      let sy = yNum * inv;
      if (sx < 0) sx = 0;
      else if (sx > sMaxX) sx = sMaxX;
      if (sy < 0) sy = 0;
      else if (sy > sMaxY) sy = sMaxY;
      const x0 = sx | 0;
      const y0 = sy | 0;
      const x1 = x0 < sMaxX ? x0 + 1 : x0;
      const y1 = y0 < sMaxY ? y0 + 1 : y0;
      const tx = sx - x0;
      const ty = sy - y0;
      const w00 = (1 - tx) * (1 - ty);
      const w10 = tx * (1 - ty);
      const w01 = (1 - tx) * ty;
      const w11 = tx * ty;
      const i00 = (y0 * sw + x0) * 4;
      const i10 = (y0 * sw + x1) * 4;
      const i01 = (y1 * sw + x0) * 4;
      const i11 = (y1 * sw + x1) * 4;
      const di = (row + x) * 4;
      d[di] = s[i00] * w00 + s[i10] * w10 + s[i01] * w01 + s[i11] * w11;
      d[di + 1] = s[i00 + 1] * w00 + s[i10 + 1] * w10 + s[i01 + 1] * w01 + s[i11 + 1] * w11;
      d[di + 2] = s[i00 + 2] * w00 + s[i10 + 2] * w10 + s[i01 + 2] * w01 + s[i11 + 2] * w11;
      d[di + 3] = 255;
      xNum += h0;
      yNum += h3;
      den += h6;
    }
  }
}
