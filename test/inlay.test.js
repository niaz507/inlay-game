import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  ROUND_COUNT,
  ROUND_POINTS,
  MAX_SCORE,
  polygonArea,
  iou,
  intersectionArea,
  worldPolygon,
  rotatePoint,
  pointsFromIou,
  rankFor,
  shareLine,
  dailySeed,
  normalizeSeed,
  hashSeed,
  buildRound,
  buildGame,
  scoreRound,
  perfectPoses,
  targetPolygon,
  posePolygon,
  smallestAngleDelta,
  nextRoundIndex,
  clipPolygon,
  ensureCCW,
} from "../inlay.js";

const square = [
  { x: 0, y: 0 },
  { x: 2, y: 0 },
  { x: 2, y: 2 },
  { x: 0, y: 2 },
];

describe("geometry", () => {
  it("measures a square", () => {
    assert.equal(polygonArea(square), 4);
  });

  it("gives IoU 1 for identical polygons", () => {
    assert.equal(iou(square, square), 1);
  });

  it("gives IoU 0 for disjoint polygons", () => {
    const other = square.map((p) => ({ x: p.x + 10, y: p.y }));
    assert.equal(iou(square, other), 0);
    assert.equal(intersectionArea(square, other), 0);
  });

  it("clips a half-overlap to area 2", () => {
    const shifted = square.map((p) => ({ x: p.x + 1, y: p.y }));
    const area = intersectionArea(square, shifted);
    assert.ok(Math.abs(area - 2) < 1e-6, `overlap ${area}`);
    const clipped = clipPolygon(square, shifted);
    assert.ok(clipped.length >= 4);
  });

  it("keeps a square on itself after a quarter turn around its centre", () => {
    const local = [
      { x: -1, y: -1 },
      { x: 1, y: -1 },
      { x: 1, y: 1 },
      { x: -1, y: 1 },
    ];
    const turned = worldPolygon(local, { x: 0, y: 0, rot: 90, flip: false });
    assert.ok(iou(local, turned) > 0.999);
  });

  it("drops IoU when a triangle is rotated off its seat", () => {
    const tri = ensureCCW([
      { x: 0, y: 0 },
      { x: 4, y: 0 },
      { x: 0.4, y: 2.2 },
    ]);
    const c = { x: 1.466, y: 0.733 };
    const local = tri.map((p) => ({ x: p.x - c.x, y: p.y - c.y }));
    const seated = worldPolygon(local, { x: c.x, y: c.y, rot: 0, flip: false });
    const twisted = worldPolygon(local, { x: c.x, y: c.y, rot: 15, flip: false });
    assert.ok(iou(seated, tri) > 0.999);
    assert.ok(iou(twisted, tri) < 0.9);
  });

  it("treats a flip as a different pose for a scalene triangle", () => {
    const local = ensureCCW([
      { x: -1.2, y: -0.6 },
      { x: 1.6, y: -0.4 },
      { x: -0.2, y: 1.4 },
    ]);
    const plain = worldPolygon(local, { x: 0, y: 0, rot: 0, flip: false });
    const flipped = worldPolygon(local, { x: 0, y: 0, rot: 0, flip: true });
    assert.ok(iou(plain, flipped) < 0.85);
  });

  it("rotates a point a quarter turn", () => {
    const p = rotatePoint({ x: 1, y: 0 }, 90);
    assert.ok(Math.abs(p.x) < 1e-9);
    assert.ok(Math.abs(p.y - 1) < 1e-9);
  });
});

describe("scoring", () => {
  it("awards a full round for a perfect IoU", () => {
    assert.equal(pointsFromIou(1), ROUND_POINTS);
    assert.equal(pointsFromIou(0.99), ROUND_POINTS);
  });

  it("falls as the fit loosens", () => {
    const samples = [1, 0.9, 0.7, 0.5, 0.2, 0].map(pointsFromIou);
    for (let i = 1; i < samples.length; i++) {
      assert.ok(samples[i] <= samples[i - 1], samples.join(","));
    }
    assert.equal(pointsFromIou(0), 0);
  });

  it("scores a perfect seating at 125", () => {
    const round = buildRound("bench", 0);
    const result = scoreRound(round, perfectPoses(round));
    assert.equal(result.points, ROUND_POINTS);
    assert.equal(result.perfect, true);
    assert.equal(result.note, "Set true.");
    assert.ok(result.meanIou > 0.999);
  });

  it("scores every authored round as perfect when seated", () => {
    for (let i = 0; i < ROUND_COUNT; i++) {
      const round = buildRound("cabinet-2026", i);
      const result = scoreRound(round, perfectPoses(round));
      assert.equal(result.points, ROUND_POINTS, `${round.name} scored ${result.points} iou ${result.meanIou}`);
      const recessArea = round.pieces.reduce((s, p) => s + p.area, 0);
      assert.ok(recessArea > 10, round.name);
    }
  });

  it("punishes a shift, a turn, and a reversed face", () => {
    const round = buildRound("misses", 3);
    const perfect = perfectPoses(round);
    const shifted = perfect.map((p, i) => (i === 0 ? { ...p, x: p.x - 8 } : p));
    const turned = perfect.map((p, i) => (i === 0 ? { ...p, rot: p.rot + round.step } : p));
    const flipped = perfect.map((p, i) => (i === 0 ? { ...p, flip: !p.flip } : p));
    const shiftScore = scoreRound(round, shifted);
    const turnScore = scoreRound(round, turned);
    const flipScore = scoreRound(round, flipped);
    assert.ok(shiftScore.points < ROUND_POINTS);
    assert.ok(turnScore.points < ROUND_POINTS);
    assert.match(shiftScore.fits[0].note, /Shifted left|Too big a gap|Almost set/);
    assert.match(turnScore.fits[0].note, /Rotated too far/);
    if (round.pieces[0].chiral) {
      assert.ok(flipScore.points < ROUND_POINTS);
      assert.match(flipScore.fits[0].note, /face is reversed|Too big a gap|Rotated/);
    }
  });

  it("names the ranks and the share line", () => {
    assert.equal(rankFor(1000), "Master marqueter");
    assert.equal(rankFor(920), "Master marqueter");
    assert.equal(rankFor(848), "Bench hand");
    assert.equal(rankFor(600), "Veneer setter");
    assert.equal(rankFor(400), "Shop apprentice");
    assert.equal(rankFor(12), "Open grain");
    assert.equal(shareLine(848), "Inlay 848/1000 · Bench hand");
    assert.equal(MAX_SCORE, 1000);
  });
});

describe("seeding and rounds", () => {
  it("plants the same panels from the same word", () => {
    const a = buildGame("orchard");
    const b = buildGame("orchard");
    assert.deepEqual(
      a.rounds.map((r) => r.pieces.map((p) => p.local)),
      b.rounds.map((r) => r.pieces.map((p) => p.local)),
    );
    assert.deepEqual(
      a.rounds.map((r) => r.startPoses),
      b.rounds.map((r) => r.startPoses),
    );
  });

  it("changes the cut when the word changes", () => {
    const a = buildRound("alpha", 4);
    const b = buildRound("beta", 4);
    const same = JSON.stringify(a.recess) === JSON.stringify(b.recess);
    assert.equal(same, false);
  });

  it("uses the date when the seed is blank", () => {
    const day = dailySeed(new Date("2026-12-23T12:00:00"));
    assert.equal(day, "2026-12-23");
    assert.equal(normalizeSeed("  "), dailySeed());
    assert.equal(normalizeSeed("fan"), "fan");
  });

  it("hashes stably", () => {
    assert.equal(hashSeed("inlay"), hashSeed("inlay"));
    assert.notEqual(hashSeed("inlay"), hashSeed("Inlay"));
  });

  it("raises piece count and tightens the step", () => {
    const game = buildGame("rise");
    const counts = game.rounds.map((r) => r.pieceCount);
    assert.deepEqual(counts, [1, 2, 3, 4, 5, 6, 7, 8]);
    assert.equal(game.rounds[0].step, 15);
    assert.equal(game.rounds[5].step, 10);
    assert.equal(game.rounds[7].step, 5);
    assert.equal(game.rounds[0].allowFlip, false);
    assert.equal(game.rounds[3].allowFlip, true);
    for (let i = 1; i < ROUND_COUNT; i++) {
      assert.ok(game.rounds[i].pieceCount > game.rounds[i - 1].pieceCount);
    }
  });

  it("starts each piece off its seat", () => {
    const round = buildRound("tray", 2);
    const start = scoreRound(round, round.startPoses);
    const seated = scoreRound(round, perfectPoses(round));
    assert.ok(start.meanIou < 0.5);
    assert.equal(start.points, 0);
    assert.equal(start.note, "Still on the tray.");
    assert.equal(seated.points, ROUND_POINTS);
  });

  it("advances through eight rounds", () => {
    let i = 0;
    const seen = [];
    while (i < ROUND_COUNT) {
      seen.push(i);
      i = nextRoundIndex(i);
    }
    assert.deepEqual(seen, [0, 1, 2, 3, 4, 5, 6, 7]);
    assert.equal(nextRoundIndex(7), 8);
  });

  it("reports a signed turn toward the seat", () => {
    assert.equal(smallestAngleDelta(15, 0, 360), -15);
    assert.equal(smallestAngleDelta(345, 0, 360), 15);
  });

  it("keeps target polygons on the recess", () => {
    const round = buildRound("seat", 6);
    for (const piece of round.pieces) {
      const poly = targetPolygon(piece);
      const cover = intersectionArea(poly, round.recess) / piece.area;
      assert.ok(cover > 0.98, `cover ${cover}`);
      assert.ok(iou(poly, posePolygon(piece, piece.target)) > 0.999);
    }
  });
});
