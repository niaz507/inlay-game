/* Inlay. Geometry, scoring, seeding, and ranks.
   No DOM. The page and the tests share this file. */

export const ROUND_COUNT = 8;
export const ROUND_POINTS = 125;
export const MAX_SCORE = ROUND_COUNT * ROUND_POINTS;
export const PANEL = 100;

const MOTIFS = [
  {
    name: "Lozenge",
    dek: "One cut. Seat the veneer so the grain runs with the long diagonal.",
    sides: 4,
    split: false,
    step: 15,
    allowFlip: false,
  },
  {
    name: "Split tile",
    dek: "The square is cut on the diagonal. Two triangles, one seam.",
    sides: 4,
    split: true,
    step: 15,
    allowFlip: false,
  },
  {
    name: "Fan",
    dek: "Three scalene leaves from one centre. The short edge tells you the turn.",
    sides: 3,
    split: true,
    step: 15,
    allowFlip: false,
  },
  {
    name: "Cross tile",
    dek: "Four pieces. One of them is cut the other way, so the face matters.",
    sides: 4,
    split: true,
    step: 15,
    allowFlip: true,
  },
  {
    name: "Compass",
    dek: "Five leaves. The step is still fifteen degrees, and a mirror is in the tray.",
    sides: 5,
    split: true,
    step: 15,
    allowFlip: true,
  },
  {
    name: "Hex",
    dek: "Six pieces, and the knife now turns in ten-degree steps.",
    sides: 6,
    split: true,
    step: 10,
    allowFlip: true,
  },
  {
    name: "Rosette",
    dek: "Seven leaves. Five-degree steps. Read the grain before you flip.",
    sides: 7,
    split: true,
    step: 5,
    allowFlip: true,
  },
  {
    name: "Cabinet",
    dek: "Eight pieces for the last panel. Fine steps, and more than one mirror.",
    sides: 8,
    split: true,
    step: 5,
    allowFlip: true,
  },
];

const VENEERS = [
  { id: "maple", light: "#D7B57A", night: "#C4A06A" },
  { id: "cherry", light: "#A35A3C", night: "#B56A4A" },
  { id: "walnut", light: "#6E432C", night: "#8A5640" },
  { id: "sycamore", light: "#E2C99A", night: "#D2B888" },
  { id: "padauk", light: "#8C4030", night: "#A05040" },
  { id: "olive", light: "#8A7040", night: "#A08850" },
  { id: "ebony", light: "#3F2A20", night: "#5A3C30" },
  { id: "pear", light: "#C49262", night: "#D0A070" },
];

export function hashSeed(text) {
  const s = String(text ?? "");
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function dailySeed(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function normalizeSeed(text) {
  const s = String(text ?? "").trim();
  return s || dailySeed();
}

export function clonePoints(pts) {
  return pts.map((p) => ({ x: p.x, y: p.y }));
}

export function signedArea(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % pts.length];
    a += p.x * q.y - q.x * p.y;
  }
  return a / 2;
}

export function polygonArea(pts) {
  return Math.abs(signedArea(pts));
}

export function ensureCCW(pts) {
  const out = clonePoints(pts);
  if (signedArea(out) < 0) out.reverse();
  return out;
}

export function centroid(pts) {
  const a = signedArea(pts);
  if (Math.abs(a) < 1e-12) {
    const n = pts.length || 1;
    return {
      x: pts.reduce((s, p) => s + p.x, 0) / n,
      y: pts.reduce((s, p) => s + p.y, 0) / n,
    };
  }
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % pts.length];
    const cross = p.x * q.y - q.x * p.y;
    cx += (p.x + q.x) * cross;
    cy += (p.y + q.y) * cross;
  }
  return { x: cx / (6 * a), y: cy / (6 * a) };
}

export function rotatePoint(p, deg) {
  const r = (deg * Math.PI) / 180;
  const c = Math.cos(r);
  const s = Math.sin(r);
  return { x: p.x * c - p.y * s, y: p.x * s + p.y * c };
}

export function transformPoint(p, pose) {
  const x = pose.flip ? -p.x : p.x;
  const y = p.y;
  const r = rotatePoint({ x, y }, pose.rot || 0);
  return { x: r.x + pose.x, y: r.y + pose.y };
}

export function worldPolygon(local, pose) {
  return local.map((p) => transformPoint(p, pose));
}

function almostEqual(a, b, eps = 1e-9) {
  return Math.abs(a - b) <= eps;
}

function edgeIntersect(p, q, a, b) {
  const rx = q.x - p.x;
  const ry = q.y - p.y;
  const sx = b.x - a.x;
  const sy = b.y - a.y;
  const denom = rx * sy - ry * sx;
  if (Math.abs(denom) < 1e-14) return { x: q.x, y: q.y };
  const t = ((a.x - p.x) * sy - (a.y - p.y) * sx) / denom;
  return { x: p.x + t * rx, y: p.y + t * ry };
}

function insideEdge(p, a, b) {
  return (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x) >= -1e-9;
}

export function clipPolygon(subject, clip) {
  const cutter = ensureCCW(clip);
  let output = clonePoints(subject);
  for (let i = 0; i < cutter.length; i++) {
    const a = cutter[i];
    const b = cutter[(i + 1) % cutter.length];
    const input = output;
    output = [];
    if (!input.length) break;
    let prev = input[input.length - 1];
    for (const cur of input) {
      const curIn = insideEdge(cur, a, b);
      const prevIn = insideEdge(prev, a, b);
      if (curIn) {
        if (!prevIn) output.push(edgeIntersect(prev, cur, a, b));
        output.push({ x: cur.x, y: cur.y });
      } else if (prevIn) {
        output.push(edgeIntersect(prev, cur, a, b));
      }
      prev = cur;
    }
  }
  return output;
}

export function intersectionArea(a, b) {
  if (!a.length || !b.length) return 0;
  const clipped = clipPolygon(a, b);
  return clipped.length < 3 ? 0 : polygonArea(clipped);
}

export function iou(a, b) {
  const inter = intersectionArea(a, b);
  const uni = polygonArea(a) + polygonArea(b) - inter;
  if (uni <= 1e-12) return 0;
  return Math.max(0, Math.min(1, inter / uni));
}

export function pointsFromIou(value) {
  const x = Math.max(0, Math.min(1, value));
  if (x >= 0.985) return ROUND_POINTS;
  return Math.round(ROUND_POINTS * Math.pow(x, 1.45));
}

export function rankFor(score) {
  if (score >= 920) return "Master marqueter";
  if (score >= 780) return "Bench hand";
  if (score >= 600) return "Veneer setter";
  if (score >= 400) return "Shop apprentice";
  return "Open grain";
}

export function shareLine(score) {
  return `Inlay ${score}/${MAX_SCORE} · ${rankFor(score)}`;
}

export function normalizeAngle(deg) {
  let a = deg % 360;
  if (a < 0) a += 360;
  return a;
}

export function smallestAngleDelta(from, to, symmetry = 360) {
  const period = symmetry > 0 ? symmetry : 360;
  let d = normalizeAngle(to - from);
  if (d > period / 2) d -= period;
  // Fold into the nearest equivalent of the piece's rotational symmetry,
  // then report the signed error against the target.
  let best = d;
  for (let k = -2; k <= 2; k++) {
    const cand = d + k * period;
    if (Math.abs(cand) < Math.abs(best)) best = cand;
  }
  if (almostEqual(best, 180) || almostEqual(best, -180)) return 180;
  return best;
}

function roundToStep(deg, step) {
  return normalizeAngle(Math.round(deg / step) * step);
}

function irregularPolygon(rng, sides, cx, cy, radius) {
  const pts = [];
  const spin = rng() * 360;
  for (let i = 0; i < sides; i++) {
    const jitter = (rng() - 0.5) * (18 / sides);
    const ang = ((spin + (i * 360) / sides + jitter) * Math.PI) / 180;
    const rad = radius * (0.78 + rng() * 0.28);
    pts.push({ x: cx + Math.cos(ang) * rad, y: cy + Math.sin(ang) * rad });
  }
  return ensureCCW(pts);
}

function interiorPoint(rng, outline) {
  const c = centroid(outline);
  return {
    x: c.x + (rng() - 0.5) * 6,
    y: c.y + (rng() - 0.5) * 6,
  };
}

function toLocal(world) {
  const c = centroid(world);
  return {
    local: world.map((p) => ({ x: p.x - c.x, y: p.y - c.y })),
    centre: c,
  };
}

function grainAngle(local) {
  let best = 0;
  let bestLen = -1;
  for (let i = 0; i < local.length; i++) {
    const a = local[i];
    const b = local[(i + 1) % local.length];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len > bestLen) {
      bestLen = len;
      best = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
    }
  }
  return best;
}

function isChiral(local) {
  const flipped = local.map((p) => ({ x: -p.x, y: p.y }));
  for (let rot = 0; rot < 360; rot += 5) {
    const turned = flipped.map((p) => rotatePoint(p, rot));
    if (iou(local, turned) > 0.97) return false;
  }
  return true;
}

function splitFromInterior(outline, inner) {
  const pieces = [];
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i];
    const b = outline[(i + 1) % outline.length];
    pieces.push(ensureCCW([inner, a, b]));
  }
  return pieces;
}

function veneerFor(index, rng) {
  const pick = Math.floor(rng() * VENEERS.length);
  return VENEERS[(pick + index) % VENEERS.length];
}

export function motifFor(index) {
  return MOTIFS[index];
}

export function buildRound(seedText, index) {
  if (index < 0 || index >= ROUND_COUNT) {
    throw new RangeError("Round index out of range");
  }
  const seed = normalizeSeed(seedText);
  const motif = MOTIFS[index];
  const rng = mulberry32(hashSeed(`${seed}::${index}::${motif.name}`));
  const radius = motif.sides === 3 ? 30 : motif.sides === 4 && !motif.split ? 26 : 28;
  let outline = irregularPolygon(rng, motif.sides, 50, 50, radius);

  // Keep the first panel readable: a quiet lozenge, still irregular enough
  // that a quarter-turn is obvious.
  if (index === 0) {
    outline = ensureCCW([
      { x: 50, y: 24 },
      { x: 73, y: 48 },
      { x: 54, y: 78 },
      { x: 27, y: 52 },
    ]);
  }

  const targetSpin = motif.step * Math.floor(rng() * (360 / motif.step));
  const spun = outline.map((p) => {
    const r = rotatePoint({ x: p.x - 50, y: p.y - 50 }, targetSpin);
    return { x: r.x + 50, y: r.y + 50 };
  });
  const recess = ensureCCW(spun);

  let worlds;
  if (!motif.split) {
    worlds = [recess];
  } else if (index === 1) {
    worlds = [
      ensureCCW([recess[0], recess[1], recess[2]]),
      ensureCCW([recess[0], recess[2], recess[3]]),
    ];
  } else {
    const inner = interiorPoint(rng, recess);
    worlds = splitFromInterior(recess, inner);
  }

  const pieces = worlds.map((world, i) => {
    const { local, centre } = toLocal(world);
    const localCCW = ensureCCW(local);
    const veneer = veneerFor(i, rng);
    const chiral = isChiral(localCCW);
    return {
      id: `p${i}`,
      name: motif.split ? `Piece ${i + 1}` : motif.name,
      local: localCCW,
      target: { x: centre.x, y: centre.y, rot: 0, flip: false },
      veneer,
      chiral,
      symmetry: 360,
      grain: grainAngle(localCCW),
      area: polygonArea(localCCW),
    };
  });

  const startPoses = pieces.map((piece, i) => scramblePose(piece, motif, rng, i, pieces.length));

  return {
    index,
    seed,
    name: motif.name,
    dek: motif.dek,
    step: motif.step,
    allowFlip: motif.allowFlip,
    pieceCount: pieces.length,
    recess,
    pieces,
    startPoses,
  };
}

function scramblePose(piece, motif, rng, i, n) {
  const steps = Math.max(1, Math.round(360 / motif.step));
  let rot = motif.step * (1 + Math.floor(rng() * (steps - 1)));
  if (normalizeAngle(rot) === 0) rot = motif.step;
  const flip = motif.allowFlip ? rng() > 0.45 : false;
  const col = i % 2;
  const row = Math.floor(i / 2);
  const rows = Math.ceil(n / 2);
  return {
    x: 22 + col * 36 + (rng() - 0.5) * 4,
    y: 16 + row * (68 / Math.max(rows, 1)) + (rng() - 0.5) * 3,
    rot: roundToStep(rot, motif.step),
    flip,
    placed: false,
  };
}

export function buildGame(seedText) {
  const seed = normalizeSeed(seedText);
  return {
    seed,
    rounds: Array.from({ length: ROUND_COUNT }, (_, i) => buildRound(seed, i)),
  };
}

export function posePolygon(piece, pose) {
  return worldPolygon(piece.local, pose);
}

export function targetPolygon(piece) {
  return worldPolygon(piece.local, piece.target);
}

function assignPieces(round, poses) {
  const n = round.pieces.length;
  const matrix = [];
  for (let i = 0; i < n; i++) {
    matrix[i] = [];
    const placed = posePolygon(round.pieces[i], poses[i]);
    for (let j = 0; j < n; j++) {
      matrix[i][j] = iou(placed, targetPolygon(round.pieces[j]));
    }
  }
  const usedP = new Set();
  const usedT = new Set();
  const pairs = [];
  for (let k = 0; k < n; k++) {
    let best = -1;
    let bi = 0;
    let bj = 0;
    for (let i = 0; i < n; i++) {
      if (usedP.has(i)) continue;
      for (let j = 0; j < n; j++) {
        if (usedT.has(j)) continue;
        if (matrix[i][j] > best) {
          best = matrix[i][j];
          bi = i;
          bj = j;
        }
      }
    }
    usedP.add(bi);
    usedT.add(bj);
    pairs.push({ piece: bi, slot: bj, iou: Math.max(0, best) });
  }
  pairs.sort((a, b) => a.piece - b.piece);
  return pairs;
}

export function diagnoseFit(piece, pose, slot, iouValue, step) {
  if (!pose.placed) return "Still on the tray.";
  if (iouValue >= 0.985) return "Set true.";
  const notes = [];
  const dRot = smallestAngleDelta(pose.rot, slot.target.rot, piece.symmetry);
  if (Math.abs(dRot) >= step / 2 - 1e-6) {
    notes.push(dRot > 0 ? "Rotated too far clockwise." : "Rotated too far anticlockwise.");
  }
  if (piece.chiral && Boolean(pose.flip) !== Boolean(slot.target.flip)) {
    notes.push("The face is reversed.");
  }
  const dx = pose.x - slot.target.x;
  const dy = pose.y - slot.target.y;
  if (Math.hypot(dx, dy) > 1.4) {
    if (Math.abs(dx) >= Math.abs(dy)) {
      notes.push(dx < 0 ? "Shifted left." : "Shifted right.");
    } else {
      notes.push(dy < 0 ? "Shifted up." : "Shifted down.");
    }
  }
  const placed = posePolygon(piece, pose);
  const target = targetPolygon(slot);
  const cover = intersectionArea(placed, target) / Math.max(slot.area, 1e-9);
  if (cover < 0.9) notes.push("Too big a gap.");
  if (!notes.length) notes.push("Almost set. A thin gap remains.");
  return notes.join(" ");
}

export function scoreRound(round, poses) {
  if (!poses || poses.length !== round.pieces.length) {
    throw new Error("Each piece needs a pose");
  }
  const scoringPoses = poses.map((pose) =>
    pose.placed ? pose : { x: -400, y: -400, rot: pose.rot || 0, flip: Boolean(pose.flip), placed: false },
  );
  const pairs = assignPieces(round, scoringPoses);
  const fits = pairs.map((pair) => {
    const piece = round.pieces[pair.piece];
    const slot = round.pieces[pair.slot];
    const pose = poses[pair.piece];
    const placed = pose.placed ? posePolygon(piece, pose) : [];
    const target = targetPolygon(slot);
    const overlap = pose.placed ? intersectionArea(placed, target) : 0;
    const spill = pose.placed ? Math.max(0, polygonArea(placed) - overlap) : 0;
    const gap = Math.max(0, slot.area - overlap);
    const fitIou = pose.placed ? pair.iou : 0;
    const points = pointsFromIou(fitIou);
    return {
      piece: pair.piece,
      slot: pair.slot,
      iou: fitIou,
      overlap,
      spill,
      gap,
      points,
      note: diagnoseFit(piece, pose, slot, fitIou, round.step),
    };
  });
  const meanIou = fits.reduce((s, f) => s + f.iou, 0) / fits.length;
  const points = Math.round(fits.reduce((s, f) => s + f.points, 0) / fits.length);
  const worst = fits.slice().sort((a, b) => a.iou - b.iou)[0];
  return {
    fits,
    meanIou,
    points,
    note: worst.note,
    perfect: fits.every((f) => f.iou >= 0.985),
  };
}

export function perfectPoses(round) {
  return round.pieces.map((piece) => ({
    x: piece.target.x,
    y: piece.target.y,
    rot: piece.target.rot,
    flip: piece.target.flip,
    placed: true,
  }));
}

export function totalScore(roundScores) {
  return roundScores.reduce((s, n) => s + n, 0);
}

export function nextRoundIndex(index) {
  return Math.min(ROUND_COUNT, index + 1);
}
