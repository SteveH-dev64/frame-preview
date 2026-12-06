/**
 * Frame styles drawn as mitred mouldings.
 * Each side is clipped to a trapezoid so the corners meet at 45 degrees.
 * A solid under-fill stops hairline gaps where two mitres meet.
 */

const FRAMES = [];

export function listFrames() {
  return FRAMES;
}

export function getFrame(id) {
  return FRAMES.find((frame) => frame.id === id) || FRAMES[0];
}

/**
 * Draw a frame. A hex colour tints the moulding and keeps its light and shade.
 * An empty colour uses the finish’s own colours.
 */
export function drawFrame(ctx, outer, widthPx, frame, finish, color) {
  const hex = typeof color === "string" && /^#[0-9a-fA-F]{6}$/.test(color) ? color : "";
  if (!hex) {
    frame.draw(ctx, outer, widthPx, finish);
    return;
  }
  const hsl = hexToHsl(hex);
  tint = { h: hsl.h, s: hsl.s, l: hsl.l, faceL: null };
  try {
    frame.draw(ctx, outer, widthPx, finish);
  } finally {
    tint = null;
  }
}

let tint = null;

function noteFace(hex) {
  if (!tint || typeof hex !== "string") return;
  tint.faceL = hexToHsl(hex).l;
}

function widestStop(stops) {
  let best = stops[0][1];
  let bestSpan = -1;
  for (let i = 0; i < stops.length; i++) {
    const end = i + 1 < stops.length ? stops[i + 1][0] : stops[i][0];
    const span = end - stops[i][0];
    if (span > bestSpan) {
      bestSpan = span;
      best = stops[i][1];
    }
  }
  return best;
}

function widestBand(bands) {
  let best = bands[0].color;
  let bestSpan = -1;
  for (const band of bands) {
    const span = band.to - band.from;
    if (span > bestSpan) {
      bestSpan = span;
      best = band.color;
    }
  }
  return best;
}

function remapHex(hex) {
  if (!tint || tint.faceL == null) return hex;
  const src = hexToHsl(hex);
  const l = Math.min(0.98, Math.max(0.02, tint.l + (src.l - tint.faceL)));
  return hslToHex(tint.h, tint.s, l);
}

function tintedRgba(hex, alpha, fallback) {
  if (!tint || tint.faceL == null) return fallback;
  const rgb = hexToRgb(remapHex(hex));
  return `rgba(${rgb.r},${rgb.g},${rgb.b},${alpha})`;
}

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function hexToHsl(hex) {
  const { r, g, b } = hexToRgb(hex);
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  const d = max - min;
  if (d < 1e-6) return { h: 0, s: 0, l };
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
  else if (max === gn) h = ((bn - rn) / d + 2) / 6;
  else h = ((rn - gn) / d + 4) / 6;
  return { h, s, l };
}

function hslToHex(h, s, l) {
  const hue = (p, q, t) => {
    let x = t;
    if (x < 0) x += 1;
    if (x > 1) x -= 1;
    if (x < 1 / 6) return p + (q - p) * 6 * x;
    if (x < 1 / 2) return q;
    if (x < 2 / 3) return p + (q - p) * (2 / 3 - x) * 6;
    return p;
  };
  let r;
  let g;
  let b;
  if (s < 1e-6) {
    r = g = b = l;
  } else {
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    r = hue(p, q, h + 1 / 3);
    g = hue(p, q, h);
    b = hue(p, q, h - 1 / 3);
  }
  const byte = (v) => Math.round(Math.min(1, Math.max(0, v)) * 255);
  return `#${byte(r).toString(16).padStart(2, "0")}${byte(g).toString(16).padStart(2, "0")}${byte(b).toString(16).padStart(2, "0")}`;
}

function tone(hex, light) {
  hex = remapHex(hex);
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255;
  let g = (n >> 8) & 255;
  let b = n & 255;
  if (light >= 1) {
    const t = Math.min(0.82, light - 1);
    r += (255 - r) * t;
    g += (255 - g) * t;
    b += (255 - b) * t;
  } else {
    r *= light;
    g *= light;
    b *= light;
  }
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function underfill(ctx, outer, thickness, color) {
  const { x, y, w, h } = outer;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.rect(x + thickness, y + thickness, w - thickness * 2, h - thickness * 2);
  ctx.fillStyle = color;
  ctx.fill("evenodd");
  ctx.restore();
}

function eachSide(ctx, outer, thickness, painter) {
  const { x, y, w, h } = outer;
  const t = thickness;
  if (!(t > 0) || w <= t * 2 || h <= t * 2) return;
  const sides = [
    {
      name: "top",
      light: 1.16,
      length: w,
      poly: [
        [x, y],
        [x + w, y],
        [x + w - t, y + t],
        [x + t, y + t],
      ],
      place() {
        ctx.translate(x, y);
      },
    },
    {
      name: "right",
      light: 0.9,
      length: h,
      poly: [
        [x + w, y],
        [x + w, y + h],
        [x + w - t, y + h - t],
        [x + w - t, y + t],
      ],
      place() {
        ctx.translate(x + w, y);
        ctx.rotate(Math.PI / 2);
      },
    },
    {
      name: "bottom",
      light: 0.74,
      length: w,
      poly: [
        [x + w, y + h],
        [x, y + h],
        [x + t, y + h - t],
        [x + w - t, y + h - t],
      ],
      place() {
        ctx.translate(x + w, y + h);
        ctx.rotate(Math.PI);
      },
    },
    {
      name: "left",
      light: 1.05,
      length: h,
      poly: [
        [x, y + h],
        [x, y],
        [x + t, y + t],
        [x + t, y + h - t],
      ],
      place() {
        ctx.translate(x, y + h);
        ctx.rotate(-Math.PI / 2);
      },
    },
  ];
  for (const side of sides) {
    ctx.save();
    ctx.beginPath();
    side.poly.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
    ctx.closePath();
    ctx.clip();
    side.place();
    painter(ctx, side.length, t, side.light, side.name);
    ctx.restore();
  }
}

function paintProfile(ctx, outer, widthPx, stops, overlay) {
  noteFace(widestStop(stops));
  const mid = stops[Math.min(stops.length - 1, Math.floor(stops.length / 2))][1];
  underfill(ctx, outer, widthPx, tone(mid, 0.95));
  eachSide(ctx, outer, widthPx, (side, length, depth, light, name) => {
    const grad = side.createLinearGradient(0, 0, 0, depth);
    for (const [at, color] of stops) grad.addColorStop(at, tone(color, light));
    side.fillStyle = grad;
    side.fillRect(-4, -2, length + 8, depth + 3);
    if (overlay) overlay(side, length, depth, light, name);
  });
}

function paintBands(ctx, outer, widthPx, bands, overlay) {
  noteFace(widestBand(bands));
  underfill(ctx, outer, widthPx, tone(bands[0].color, 0.9));
  eachSide(ctx, outer, widthPx, (side, length, depth, light, name) => {
    for (const band of bands) {
      const y = depth * band.from;
      const h = depth * (band.to - band.from) + 0.6;
      side.fillStyle = tone(band.color, light);
      side.fillRect(-4, y, length + 8, h);
    }
    if (overlay) overlay(side, length, depth, light, name);
  });
}

function arris(ctx, length, depth, light) {
  ctx.save();
  if (light > 0.95) {
    ctx.strokeStyle = `rgba(255,255,255,${Math.min(0.55, 0.28 * light)})`;
    ctx.lineWidth = Math.max(1, depth * 0.045);
    const y = ctx.lineWidth * 0.7;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(length, y);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(0,0,0,0.32)";
  ctx.lineWidth = Math.max(1, depth * 0.03);
  ctx.beginPath();
  ctx.moveTo(0, depth - 1);
  ctx.lineTo(length, depth - 1);
  ctx.stroke();
  ctx.restore();
}

function grain(ctx, length, depth, hex, alpha, seed) {
  const rand = mulberry32(seed);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = hex;
  ctx.lineWidth = 1;
  for (let i = 0; i < 20; i++) {
    let y = rand() * depth;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let s = 1; s <= 4; s++) {
      const x = (length * s) / 4;
      const ny = Math.min(depth, Math.max(0, y + (rand() - 0.5) * depth * 0.1));
      ctx.quadraticCurveTo(x - length / 8, y + (rand() - 0.5) * depth * 0.16, x, ny);
      y = ny;
    }
    ctx.stroke();
  }
  ctx.restore();
}

function sideSeed(name) {
  return { top: 11, right: 29, bottom: 47, left: 71 }[name] || 13;
}

function reeds(ctx, length, depth, light) {
  if (depth < 6) return;
  const count = Math.max(4, Math.round(depth / 7));
  ctx.save();
  ctx.lineWidth = Math.max(1, depth * 0.04);
  for (let i = 0; i < count; i++) {
    const y = (depth * (i + 0.5)) / count;
    const darkAlpha = 0.28 + (light < 1 ? 0.12 : 0);
    const lightAlpha = 0.28 * Math.min(light, 1.15);
    ctx.strokeStyle = tintedRgba("#462D0F", darkAlpha, `rgba(70,45,15,${darkAlpha})`);
    ctx.beginPath();
    ctx.moveTo(0, y + 0.7);
    ctx.lineTo(length, y + 0.7);
    ctx.stroke();
    ctx.strokeStyle = tintedRgba("#FFF4D6", lightAlpha, `rgba(255,244,214,${lightAlpha})`);
    ctx.beginPath();
    ctx.moveTo(0, y - 0.8);
    ctx.lineTo(length, y - 0.8);
    ctx.stroke();
  }
  ctx.restore();
}

function ripples(ctx, length, depth) {
  if (depth < 6) return;
  const rows = Math.max(3, Math.round(depth / 9));
  const period = Math.max(12, depth * 0.62);
  ctx.save();
  ctx.lineWidth = Math.max(1.25, depth * 0.055);
  ctx.lineCap = "round";
  for (let i = 0; i < rows; i++) {
    const y0 = depth * (0.16 + (0.68 * i) / Math.max(1, rows - 1));
    const amp = depth * 0.06;
    ctx.strokeStyle = i % 2 === 0 ? "rgba(255,255,255,0.18)" : "rgba(255,255,255,0.08)";
    ctx.beginPath();
    for (let x = 0; x <= length; x += 3) {
      const y = y0 + Math.sin((x / period) * Math.PI * 2 + i * 0.8) * amp;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function punch(ctx, length, depth, name) {
  if (depth < 10) return;
  const step = Math.max(4, Math.round(depth / 7));
  const rand = mulberry32(sideSeed(name) + 3);
  const y0 = depth * 0.3;
  const y1 = depth * 0.7;
  const size = Math.max(1, step * 0.22);
  for (let y = y0; y < y1; y += step) {
    for (let x = depth; x < length - depth; x += step) {
      ctx.fillStyle = rand() > 0.45
        ? tintedRgba("#5A3712", 0.38, "rgba(90,55,18,0.38)")
        : tintedRgba("#FFECC8", 0.5, "rgba(255,236,200,0.5)");
      ctx.fillRect(x + (rand() - 0.5) * step * 0.35, y + (rand() - 0.5) * step * 0.35, size, size);
    }
  }
}

function beads(ctx, length, depth, light) {
  if (depth < 8) return;
  const r = Math.max(1.6, depth * 0.075);
  const y = depth * 0.8;
  const inset = depth * 0.9;
  for (let x = inset; x < length - inset; x += r * 2.7) {
    ctx.fillStyle = tone("#7A5A2C", light * 0.9);
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.78, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = tone("#F3E2B0", Math.min(1.35, light));
    ctx.beginPath();
    ctx.ellipse(x - r * 0.25, y - r * 0.28, r * 0.32, r * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function leaves(ctx, length, depth, light) {
  if (depth < 10) return;
  const inset = depth * 0.85;
  const step = Math.max(12, depth * 0.62);
  const s = depth * 0.2;
  ctx.fillStyle = tone("#8C6A32", light);
  for (let x = inset; x < length - inset; x += step) {
    const y = depth * 0.4;
    ctx.beginPath();
    ctx.moveTo(x, y - s);
    ctx.bezierCurveTo(x + s, y - s * 0.15, x + s * 0.35, y + s * 0.9, x, y + s * 0.25);
    ctx.bezierCurveTo(x - s * 0.35, y + s * 0.9, x - s, y - s * 0.15, x, y - s);
    ctx.fill();
  }
}

function scrolls(ctx, length, depth, light) {
  if (depth < 8) return;
  const inset = depth * 0.75;
  const step = Math.max(16, depth * 1.05);
  ctx.save();
  ctx.strokeStyle = tone("#6E5428", Math.min(1.2, light));
  ctx.lineWidth = Math.max(1.2, depth * 0.045);
  ctx.lineCap = "round";
  for (let x = inset; x < length - inset; x += step) {
    const edge = Math.min(x - inset, length - inset - x) < step * 1.2;
    const sc = edge ? 1.2 : 1;
    const y = depth * 0.48;
    const rx = depth * 0.16 * sc;
    const ry = depth * 0.2 * sc;
    ctx.beginPath();
    ctx.ellipse(x - rx * 0.15, y, rx, ry, -0.6, 0.15, Math.PI * 1.65);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(x + rx * 0.75, y + ry * 0.05, rx * 0.72, ry * 0.72, 0.7, 0.2, Math.PI * 1.7);
    ctx.stroke();
  }
  ctx.restore();
}

function brush(ctx, length, depth, name) {
  const rand = mulberry32(sideSeed(name) + 9);
  ctx.save();
  const lines = Math.max(8, Math.round(depth * 1.3));
  for (let i = 0; i < lines; i++) {
    const y = ((i + 0.5) * depth) / lines;
    ctx.strokeStyle = `rgba(255,255,255,${0.04 + rand() * 0.14})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(length, y);
    ctx.stroke();
  }
  ctx.restore();
}

function woodOverlay(hex, alpha) {
  return (ctx, length, depth, light, name) => {
    grain(ctx, length, depth, tone(hex, light * 0.85), alpha, sideSeed(name));
    arris(ctx, length, depth, light);
  };
}

function add(frame) {
  FRAMES.push(frame);
}

add({
  id: "thin-black",
  name: "Thin black metal",
  group: "Modern",
  era: "A slim metal section, the usual contemporary gallery frame.",
  defaultWidthCm: 1.2,
  gapCm: 0,
  finishes: [
    { id: "black", name: "Black" },
    { id: "white", name: "White" },
    { id: "silver", name: "Silver" },
    { id: "bronze", name: "Bronze" },
  ],
  draw(ctx, outer, widthPx, finish) {
    const palettes = {
      black: [
        [0, "#3A3A3A"],
        [0.18, "#141414"],
        [0.7, "#0C0C0C"],
        [1, "#000000"],
      ],
      white: [
        [0, "#FFFFFF"],
        [0.2, "#F4F4F4"],
        [0.8, "#E6E6E6"],
        [1, "#BDBDBD"],
      ],
      silver: [
        [0, "#F5F6F7"],
        [0.25, "#C5C8CC"],
        [0.6, "#9AA0A6"],
        [1, "#6E7378"],
      ],
      bronze: [
        [0, "#E0C2A0"],
        [0.3, "#8C6239"],
        [0.7, "#6A4528"],
        [1, "#3A2416"],
      ],
    };
    paintProfile(ctx, outer, widthPx, palettes[finish] || palettes.black, arris);
  },
});

add({
  id: "white-wood",
  name: "White wood",
  group: "Modern",
  era: "Painted wood, plain and light, common in modern framing.",
  defaultWidthCm: 3,
  gapCm: 0,
  finishes: [
    { id: "white", name: "White" },
    { id: "warm", name: "Warm white" },
    { id: "black", name: "Black" },
  ],
  draw(ctx, outer, widthPx, finish) {
    const palettes = {
      white: [
        [0, "#E4E0DA"],
        [0.2, "#FBF9F6"],
        [0.7, "#F3F0EA"],
        [1, "#CFC8BE"],
      ],
      warm: [
        [0, "#E6D9C8"],
        [0.25, "#F8F1E6"],
        [0.75, "#F3E6D4"],
        [1, "#D9C4AC"],
      ],
      black: [
        [0, "#4A4A4A"],
        [0.2, "#2A2A2A"],
        [0.75, "#1A1A1A"],
        [1, "#0A0A0A"],
      ],
    };
    const grainHex = finish === "black" ? "#000000" : "#D9D3CB";
    paintProfile(ctx, outer, widthPx, palettes[finish] || palettes.white, (g, length, depth, light, name) => {
      grain(g, length, depth, tone(grainHex, light), 0.18, sideSeed(name));
      arris(g, length, depth, light);
    });
  },
});

add({
  id: "natural-oak",
  name: "Natural oak",
  group: "Modern",
  era: "Pale oak with the grain left visible.",
  defaultWidthCm: 4,
  gapCm: 0,
  finishes: [
    { id: "natural", name: "Natural" },
    { id: "whitewash", name: "Whitewashed" },
  ],
  draw(ctx, outer, widthPx, finish) {
    const natural = [
      [0, "#6A5038"],
      [0.18, "#C4A36E"],
      [0.5, "#E2C99A"],
      [0.82, "#C4A36E"],
      [1, "#5C4632"],
    ];
    const whitewash = [
      [0, "#C8BEB0"],
      [0.2, "#F3EBDD"],
      [0.55, "#E7DCCB"],
      [1, "#B7A894"],
    ];
    paintProfile(
      ctx,
      outer,
      widthPx,
      finish === "whitewash" ? whitewash : natural,
      woodOverlay(finish === "whitewash" ? "#B7A894" : "#6A5038", finish === "whitewash" ? 0.14 : 0.22),
    );
  },
});

add({
  id: "walnut",
  name: "Walnut",
  group: "Modern",
  era: "Dark walnut, a quieter modern hardwood.",
  defaultWidthCm: 4,
  gapCm: 0,
  finishes: [{ id: "walnut", name: "Walnut" }],
  draw(ctx, outer, widthPx) {
    paintProfile(
      ctx,
      outer,
      widthPx,
      [
        [0, "#2A1C14"],
        [0.22, "#6B4630"],
        [0.5, "#8A5A3C"],
        [0.78, "#5C3A28"],
        [1, "#241810"],
      ],
      woodOverlay("#1A100C", 0.28),
    );
  },
});

add({
  id: "brushed-gold",
  name: "Brushed gold metal",
  group: "Modern",
  era: "A fine metal section with a brushed gilt face.",
  defaultWidthCm: 1.5,
  gapCm: 0,
  finishes: [
    { id: "gold", name: "Gold" },
    { id: "champagne", name: "Champagne" },
  ],
  draw(ctx, outer, widthPx, finish) {
    const gold = [
      [0, "#F3E2B0"],
      [0.35, "#D4B06A"],
      [0.7, "#C4A15A"],
      [1, "#8C6A32"],
    ];
    const champagne = [
      [0, "#F8F1E4"],
      [0.4, "#E4D2B4"],
      [0.75, "#D4C4A8"],
      [1, "#A89070"],
    ];
    paintProfile(ctx, outer, widthPx, finish === "champagne" ? champagne : gold, (g, length, depth, light, name) => {
      brush(g, length, depth, name);
      arris(g, length, depth, light);
    });
  },
});

add({
  id: "floating-box",
  name: "Floating box",
  group: "Modern",
  era: "A tray frame: the work sits inside with a gap around it.",
  defaultWidthCm: 2.2,
  gapCm: 0.55,
  gapShade: 0.5,
  finishes: [
    { id: "black", name: "Black" },
    { id: "white", name: "White" },
    { id: "oak", name: "Oak" },
    { id: "walnut", name: "Walnut" },
  ],
  draw(ctx, outer, widthPx, finish) {
    const faces = {
      black: [
        [0, "#2C2C2C"],
        [0.1, "#161616"],
        [0.82, "#101010"],
        [1, "#000000"],
      ],
      white: [
        [0, "#E7E2DA"],
        [0.1, "#F7F4EF"],
        [0.84, "#EFEAE3"],
        [1, "#C8C0B6"],
      ],
      oak: [
        [0, "#6A5038"],
        [0.12, "#E2C99A"],
        [0.8, "#C4A36E"],
        [1, "#5C4632"],
      ],
      walnut: [
        [0, "#3A261C"],
        [0.12, "#8A5A3C"],
        [0.8, "#6B4630"],
        [1, "#241810"],
      ],
    };
    paintProfile(ctx, outer, widthPx, faces[finish] || faces.black, (g, length, depth, light, name) => {
      if (finish === "oak" || finish === "walnut") {
        grain(g, length, depth, tone(finish === "oak" ? "#6A5038" : "#1A100C", light), 0.2, sideSeed(name));
      }
      arris(g, length, depth, light);
    });
  },
});

add({
  id: "canvas-float",
  name: "Canvas float",
  group: "Modern",
  era: "A shadow gap around a canvas, the way a gallery-wrapped canvas is framed.",
  defaultWidthCm: 1.6,
  gapCm: 0.9,
  gapShade: 0.72,
  finishes: [
    { id: "black", name: "Black" },
    { id: "oak", name: "Oak" },
    { id: "white", name: "White" },
  ],
  draw(ctx, outer, widthPx, finish) {
    const faces = {
      black: [
        [0, "#3A3A3A"],
        [0.15, "#141414"],
        [0.78, "#0E0E0E"],
        [1, "#000000"],
      ],
      oak: [
        [0, "#6A5038"],
        [0.2, "#E2C99A"],
        [0.75, "#C4A36E"],
        [1, "#4A3828"],
      ],
      white: [
        [0, "#E7E2DA"],
        [0.2, "#F7F4EF"],
        [0.8, "#E7E1D8"],
        [1, "#B7AFA4"],
      ],
    };
    paintProfile(ctx, outer, widthPx, faces[finish] || faces.black, (g, length, depth, light, name) => {
      if (finish === "oak") grain(g, length, depth, tone("#6A5038", light), 0.2, sideSeed(name));
      arris(g, length, depth, light);
    });
  },
});

add({
  id: "frameless",
  name: "Frameless",
  group: "Modern",
  era: "No moulding. The mount, if you use one, is the edge.",
  defaultWidthCm: 0,
  gapCm: 0,
  frameless: true,
  finishes: [],
  draw() {},
});

add({
  id: "cassetta",
  name: "Italian Renaissance cassetta",
  group: "Classic",
  era: "Florence and Venice, 15th–16th century: a flat frieze between raised outer and inner edges.",
  defaultWidthCm: 6,
  gapCm: 0,
  finishes: [
    { id: "gilt", name: "Gilt" },
    { id: "black-gold", name: "Black and gold" },
    { id: "walnut", name: "Walnut" },
  ],
  draw(ctx, outer, widthPx, finish) {
    const gilt = [
      { from: 0, to: 0.1, color: "#F0D7A0" },
      { from: 0.1, to: 0.17, color: "#6E5428" },
      { from: 0.17, to: 0.83, color: "#C4A15A" },
      { from: 0.83, to: 0.9, color: "#6E5428" },
      { from: 0.9, to: 1, color: "#F3E2B0" },
    ];
    const blackGold = [
      { from: 0, to: 0.1, color: "#F0D7A0" },
      { from: 0.1, to: 0.16, color: "#6E5428" },
      { from: 0.16, to: 0.84, color: "#161616" },
      { from: 0.84, to: 0.9, color: "#6E5428" },
      { from: 0.9, to: 1, color: "#F3E2B0" },
    ];
    const walnut = [
      { from: 0, to: 0.1, color: "#E4C98A" },
      { from: 0.1, to: 0.16, color: "#5C3A28" },
      { from: 0.16, to: 0.84, color: "#6B4630" },
      { from: 0.84, to: 0.9, color: "#5C3A28" },
      { from: 0.9, to: 1, color: "#F0D7A0" },
    ];
    const bands = finish === "black-gold" ? blackGold : finish === "walnut" ? walnut : gilt;
    paintBands(ctx, outer, widthPx, bands, (g, length, depth, light, name) => {
      if (finish === "walnut") grain(g, length, depth, tone("#3A2418", light), 0.2, sideSeed(name));
      arris(g, length, depth, light);
    });
  },
});

add({
  id: "florentine",
  name: "Florentine gilt",
  group: "Classic",
  era: "A richly gilded Tuscan moulding of the 16th and 17th centuries.",
  defaultWidthCm: 7,
  gapCm: 0,
  finishes: [
    { id: "gilt", name: "Gilt" },
    { id: "antique", name: "Antique gilt" },
  ],
  draw(ctx, outer, widthPx, finish) {
    const gilt = [
      [0, "#F7E7B8"],
      [0.12, "#E4C98A"],
      [0.28, "#8C6A32"],
      [0.48, "#F0D7A0"],
      [0.66, "#A68548"],
      [0.84, "#E8D0A0"],
      [1, "#5C4324"],
    ];
    const antique = [
      [0, "#C4A15A"],
      [0.15, "#A68548"],
      [0.32, "#6E5428"],
      [0.5, "#C4A15A"],
      [0.7, "#7A5C30"],
      [0.86, "#A68548"],
      [1, "#4A3418"],
    ];
    paintProfile(ctx, outer, widthPx, finish === "antique" ? antique : gilt, (g, length, depth, light, name) => {
      punch(g, length, depth, name);
      arris(g, length, depth, light);
    });
  },
});

add({
  id: "dutch-ebonised",
  name: "Dutch ebonised ripple",
  group: "Classic",
  era: "Holland in the 17th century: black ebonised wood with a ripple moulding.",
  defaultWidthCm: 5,
  gapCm: 0,
  finishes: [{ id: "black", name: "Ebonised" }],
  draw(ctx, outer, widthPx) {
    paintProfile(
      ctx,
      outer,
      widthPx,
      [
        [0, "#2A2A2A"],
        [0.18, "#0A0A0A"],
        [0.5, "#181818"],
        [0.82, "#0A0A0A"],
        [1, "#000000"],
      ],
      (g, length, depth, light) => {
        ripples(g, length, depth);
        arris(g, length, depth, light);
      },
    );
  },
});

add({
  id: "baroque",
  name: "Baroque carved gilt",
  group: "Classic",
  era: "Rome and Paris in the 17th century: deep carving under gold leaf.",
  defaultWidthCm: 8,
  gapCm: 0,
  finishes: [
    { id: "gilt", name: "Gilt" },
    { id: "antique", name: "Antique gilt" },
  ],
  draw(ctx, outer, widthPx, finish) {
    const gilt = [
      [0, "#F7E7B8"],
      [0.1, "#E4C98A"],
      [0.26, "#7A5C30"],
      [0.42, "#F0D7A0"],
      [0.58, "#A68548"],
      [0.74, "#F3E2B0"],
      [0.88, "#8C6A32"],
      [1, "#4A3418"],
    ];
    const antique = [
      [0, "#C4A15A"],
      [0.16, "#8C6A32"],
      [0.34, "#5C4324"],
      [0.5, "#A68548"],
      [0.68, "#6E5428"],
      [0.84, "#C4A15A"],
      [1, "#3A2814"],
    ];
    paintProfile(ctx, outer, widthPx, finish === "antique" ? antique : gilt, (g, length, depth, light) => {
      leaves(g, length, depth, light);
      beads(g, length, depth, light);
      arris(g, length, depth, light);
    });
  },
});

add({
  id: "rococo",
  name: "French Louis XV",
  group: "Classic",
  era: "France, mid-18th century: light, scrolling Rococo ornament.",
  defaultWidthCm: 7,
  gapCm: 0,
  finishes: [{ id: "gilt", name: "Gilt" }],
  draw(ctx, outer, widthPx) {
    paintProfile(
      ctx,
      outer,
      widthPx,
      [
        [0, "#F7E7B8"],
        [0.16, "#F0D7A0"],
        [0.34, "#C4A15A"],
        [0.52, "#F3E2B0"],
        [0.7, "#A68548"],
        [0.86, "#E8D0A0"],
        [1, "#6E5428"],
      ],
      (g, length, depth, light) => {
        scrolls(g, length, depth, light);
        arris(g, length, depth, light);
      },
    );
  },
});

add({
  id: "victorian",
  name: "Victorian swept gilt",
  group: "Classic",
  era: "Britain in the 19th century: a swept gilt profile, often around oil paintings.",
  defaultWidthCm: 7,
  gapCm: 0,
  finishes: [{ id: "gilt", name: "Gilt" }],
  draw(ctx, outer, widthPx) {
    paintProfile(
      ctx,
      outer,
      widthPx,
      [
        [0, "#F7E7B8"],
        [0.05, "#E4C98A"],
        [0.12, "#A68548"],
        [0.22, "#F0D7A0"],
        [0.4, "#C4A15A"],
        [0.62, "#7A5C30"],
        [0.78, "#E6CC8C"],
        [0.9, "#F7E7B8"],
        [1, "#6E5428"],
      ],
      arris,
    );
  },
});

add({
  id: "whistler",
  name: "Whistler reeded",
  group: "Classic",
  era: "The reeded gilt frame Whistler used in the late 19th century.",
  defaultWidthCm: 5,
  gapCm: 0,
  finishes: [
    { id: "gilt", name: "Gilt" },
    { id: "black-gold", name: "Black and gold" },
  ],
  draw(ctx, outer, widthPx, finish) {
    if (finish === "black-gold") {
      paintBands(
        ctx,
        outer,
        widthPx,
        [
          { from: 0, to: 0.62, color: "#E6CC8C" },
          { from: 0.62, to: 1, color: "#141414" },
        ],
        (g, length, depth, light) => {
          reeds(g, length, depth * 0.62, light);
          arris(g, length, depth, light);
        },
      );
      return;
    }
    paintProfile(
      ctx,
      outer,
      widthPx,
      [
        [0, "#E6CC8C"],
        [0.45, "#F3E2B0"],
        [1, "#C4A15A"],
      ],
      (g, length, depth, light) => {
        reeds(g, length, depth, light);
        arris(g, length, depth, light);
      },
    );
  },
});

add({
  id: "arts-crafts",
  name: "Arts & Crafts oak",
  group: "Classic",
  era: "Britain, about 1890–1910: plain oak with an honest, simple section.",
  defaultWidthCm: 5.5,
  gapCm: 0,
  finishes: [{ id: "oak", name: "Oak" }],
  draw(ctx, outer, widthPx) {
    paintProfile(
      ctx,
      outer,
      widthPx,
      [
        [0, "#5C4632"],
        [0.08, "#C4A36E"],
        [0.45, "#D7B98A"],
        [0.7, "#C4A36E"],
        [0.78, "#6A5038"],
        [0.86, "#E2C99A"],
        [1, "#5C4632"],
      ],
      (g, length, depth, light, name) => {
        grain(g, length, depth, tone("#5C4632", light * 0.8), 0.22, sideSeed(name));
        arris(g, length, depth, light);
      },
    );
  },
});

add({
  id: "art-deco",
  name: "Art Deco stepped",
  group: "Classic",
  era: "The 1920s and 1930s: geometric steps in black, silver or gilt.",
  defaultWidthCm: 5,
  gapCm: 0,
  finishes: [
    { id: "black-silver", name: "Black and silver" },
    { id: "gilt", name: "Gilt" },
    { id: "black", name: "Black" },
  ],
  draw(ctx, outer, widthPx, finish) {
    const sets = {
      "black-silver": ["#E4E6E8", "#9AA1A8", "#1C1C1C"],
      gilt: ["#F3E2B0", "#C4A15A", "#6E5428"],
      black: ["#3A3A3A", "#222222", "#0A0A0A"],
    };
    const cols = sets[finish] || sets["black-silver"];
    paintBands(
      ctx,
      outer,
      widthPx,
      [
        { from: 0, to: 0.34, color: cols[0] },
        { from: 0.34, to: 0.67, color: cols[1] },
        { from: 0.67, to: 1, color: cols[2] },
      ],
      (g, length, depth) => {
        g.strokeStyle = "rgba(0,0,0,0.35)";
        g.lineWidth = 1;
        for (const at of [0.34, 0.67]) {
          g.beginPath();
          g.moveTo(0, depth * at);
          g.lineTo(length, depth * at);
          g.stroke();
        }
      },
    );
  },
});

add({
  id: "shaker",
  name: "Shaker hardwood",
  group: "Classic",
  era: "A plain hardwood section in the spirit of Shaker work and later modernism.",
  defaultWidthCm: 3.5,
  gapCm: 0,
  finishes: [
    { id: "maple", name: "Maple" },
    { id: "cherry", name: "Cherry" },
    { id: "oak", name: "Oak" },
    { id: "black", name: "Painted black" },
  ],
  draw(ctx, outer, widthPx, finish) {
    const faces = {
      maple: [
        [0, "#E8D2B0"],
        [0.08, "#C49A6C"],
        [0.8, "#C49A6C"],
        [1, "#A67C52"],
      ],
      cherry: [
        [0, "#E0B090"],
        [0.1, "#A85A45"],
        [0.8, "#8E4636"],
        [1, "#6A3024"],
      ],
      oak: [
        [0, "#E2C99A"],
        [0.1, "#C4A36E"],
        [0.85, "#C4A36E"],
        [1, "#6A5038"],
      ],
      black: [
        [0, "#3A3A3A"],
        [0.08, "#1A1A1A"],
        [0.85, "#141414"],
        [1, "#000000"],
      ],
    };
    const grainHex = { maple: "#A67C52", cherry: "#6A3024", oak: "#6A5038", black: "#000000" };
    paintProfile(ctx, outer, widthPx, faces[finish] || faces.maple, (g, length, depth, light, name) => {
      if (finish !== "black") {
        grain(g, length, depth, tone(grainHex[finish] || "#A67C52", light), 0.16, sideSeed(name));
      }
      arris(g, length, depth, light);
    });
  },
});
