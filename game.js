import {
  ROUND_COUNT,
  buildGame,
  dailySeed,
  normalizeSeed,
  scoreRound,
  shareLine,
  rankFor,
  totalScore,
  worldPolygon,
} from "./inlay.js";

const BEST_KEY = "inlay-best";
const THEME_KEY = "inlay-theme";

const els = {
  play: document.getElementById("play"),
  proof: document.getElementById("proof"),
  panel: document.getElementById("panel"),
  tray: document.getElementById("tray"),
  roundIndex: document.getElementById("round-index"),
  motifName: document.getElementById("motif-name"),
  motifDek: document.getElementById("motif-dek"),
  stepNote: document.getElementById("step-note"),
  verdict: document.getElementById("verdict"),
  verdictScore: document.getElementById("verdict-score"),
  verdictNote: document.getElementById("verdict-note"),
  soFar: document.getElementById("so-far"),
  pieceLabel: document.getElementById("piece-label"),
  turnLeft: document.getElementById("turn-left"),
  turnRight: document.getElementById("turn-right"),
  flip: document.getElementById("flip-piece"),
  setPanel: document.getElementById("set-panel"),
  nextPanel: document.getElementById("next-panel"),
  seed: document.getElementById("seed"),
  theme: document.getElementById("theme-toggle"),
  rank: document.getElementById("rank"),
  total: document.getElementById("total-score"),
  share: document.getElementById("share-line"),
  copy: document.getElementById("copy-result"),
  bestLine: document.getElementById("best-line"),
  bestFoot: document.getElementById("best-foot"),
  proofList: document.getElementById("proof-list"),
  again: document.getElementById("again"),
  live: document.getElementById("live"),
};

const state = {
  seed: dailySeed(),
  game: null,
  roundIndex: 0,
  poses: [],
  selected: 0,
  locked: false,
  scores: [],
  notes: [],
  names: [],
  drag: null,
};

function readBest() {
  try {
    const raw = localStorage.getItem(BEST_KEY);
    if (raw == null || raw === "") return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  } catch (e) {
    return null;
  }
}

function writeBest(score) {
  const prev = readBest();
  if (prev == null || score > prev) {
    try {
      localStorage.setItem(BEST_KEY, String(score));
    } catch (e) {}
  }
}

function bestText() {
  const best = readBest();
  return best == null ? "Best · none yet" : `Best · ${best}`;
}

function currentTheme() {
  return document.documentElement.getAttribute("data-theme") === "night" ? "night" : "light";
}

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  document.documentElement.style.colorScheme = theme === "night" ? "dark" : "light";
  const meta = document.getElementById("themeColor");
  if (meta) meta.setAttribute("content", theme === "night" ? "#2B1A12" : "#F7E7C1");
  els.theme.setAttribute("aria-pressed", theme === "night" ? "true" : "false");
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch (e) {}
  render();
}

function veneerFill(piece) {
  return currentTheme() === "night" ? piece.veneer.night : piece.veneer.light;
}

function pointsAttr(pts) {
  return pts.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(" ");
}

function svgPoint(svg, clientX, clientY) {
  const pt = svg.createSVGPoint();
  pt.x = clientX;
  pt.y = clientY;
  const ctm = svg.getScreenCTM();
  if (!ctm) return { x: 0, y: 0 };
  return pt.matrixTransform(ctm.inverse());
}

function hitSvg(svg, clientX, clientY) {
  const r = svg.getBoundingClientRect();
  return clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom;
}

function grainLines(piece) {
  const ang = ((piece.grain || 0) * Math.PI) / 180;
  const dx = Math.cos(ang);
  const dy = Math.sin(ang);
  const px = -dy;
  const py = dx;
  const lines = [];
  for (let i = -3; i <= 3; i++) {
    const ox = px * i * 1.7;
    const oy = py * i * 1.7;
    lines.push({
      x1: ox - dx * 18,
      y1: oy - dy * 18,
      x2: ox + dx * 18,
      y2: oy + dy * 18,
    });
  }
  return lines;
}

function trayFit(piece, count) {
  let radius = 1;
  for (const p of piece.local) radius = Math.max(radius, Math.hypot(p.x, p.y));
  const limit = count === 1 ? 24 : count <= 4 ? 14.5 : 11.5;
  return Math.min(1, limit / radius);
}

function pieceMarkup(piece, pose, index, zone) {
  const selected = state.selected === index;
  const locked = state.locked;
  const count = state.game.rounds[state.roundIndex].pieceCount;
  const fit = zone === "tray" ? trayFit(piece, count) : 1;
  const scaleX = (pose.flip ? -1 : 1) * fit;
  const clipId = `${zone}-clip-${index}`;
  const grains = grainLines(piece)
    .map(
      (g) =>
        `<line class="grain-line" x1="${g.x1}" y1="${g.y1}" x2="${g.x2}" y2="${g.y2}"></line>`,
    )
    .join("");
  return `
    <g class="piece${selected ? " is-selected" : ""}${locked ? " is-locked" : ""}${
      state.drag && state.drag.index === index ? " is-held" : ""
    }"
       data-piece="${index}"
       tabindex="${locked ? "-1" : "0"}"
       role="button"
       aria-pressed="${selected ? "true" : "false"}"
       aria-label="${piece.name}, ${Math.round(pose.rot)} degrees${pose.flip ? ", reversed" : ""}"
       transform="translate(${pose.x} ${pose.y}) rotate(${pose.rot}) scale(${scaleX} ${fit})">
      <clipPath id="${clipId}"><polygon points="${pointsAttr(piece.local)}"></polygon></clipPath>
      <polygon class="face" points="${pointsAttr(piece.local)}" fill="${veneerFill(piece)}"></polygon>
      <g clip-path="url(#${clipId})">${grains}</g>
    </g>
  `;
}

function woodGrain() {
  const lines = [];
  for (let i = 0; i < 14; i++) {
    const y = 4 + i * 7.1;
    const wobble = (i % 3) - 1;
    lines.push(`<path class="wood-grain" d="M0 ${y} C 28 ${y + wobble}, 62 ${y - wobble}, 100 ${y + 0.4}"></path>`);
  }
  return lines.join("");
}

function renderPanel(round) {
  const seams = round.pieces
    .map((piece) => {
      const pts = worldPolygon(piece.local, piece.target);
      return `<polygon class="recess-seam" points="${pointsAttr(pts)}"></polygon>`;
    })
    .join("");
  const ghosts = state.locked
    ? round.pieces
        .map((piece) => `<polygon class="target-ghost" points="${pointsAttr(worldPolygon(piece.local, piece.target))}"></polygon>`)
        .join("")
    : "";
  const placed = round.pieces
    .map((piece, i) => (state.poses[i].placed ? pieceMarkup(piece, state.poses[i], i, "panel") : ""))
    .join("");
  els.panel.innerHTML = `
    ${woodGrain()}
    <polygon class="recess" points="${pointsAttr(round.recess)}"></polygon>
    ${seams}
    ${placed}
    ${ghosts}
  `;
}

function trayView(round) {
  const n = round.pieceCount;
  const cols = n === 1 ? 1 : 2;
  const rows = Math.ceil(n / cols);
  const height = Math.max(58, rows * 40 + 12);
  els.tray.setAttribute("viewBox", `0 0 80 ${height}`);
  return { cols, rows, height };
}

function renderTray(round) {
  trayView(round);
  const loose = round.pieces
    .map((piece, i) => (!state.poses[i].placed ? pieceMarkup(piece, state.poses[i], i, "tray") : ""))
    .join("");
  els.tray.innerHTML = loose;
}

function renderChrome(round) {
  const n = state.roundIndex + 1;
  els.roundIndex.textContent = `${String(n).padStart(2, "0")} / 08`;
  els.motifName.textContent = round.name;
  els.motifDek.textContent = round.dek;
  const flipNote = round.allowFlip ? " Flip is in play." : "";
  els.stepNote.textContent = `The knife turns in ${round.step}° steps.${flipNote}`;
  els.soFar.textContent = String(totalScore(state.scores));
  const piece = round.pieces[state.selected];
  els.pieceLabel.textContent = piece ? `Holding ${piece.name}` : "No piece held";
  els.flip.disabled = state.locked || !round.allowFlip;
  els.turnLeft.disabled = state.locked;
  els.turnRight.disabled = state.locked;
  els.setPanel.hidden = state.locked;
  els.nextPanel.hidden = !state.locked;
  els.nextPanel.textContent = state.roundIndex === ROUND_COUNT - 1 ? "See the proof" : "Next panel";
  els.bestFoot.textContent = bestText();
}

function render() {
  if (!state.game) return;
  if (state.roundIndex >= ROUND_COUNT) return;
  const round = state.game.rounds[state.roundIndex];
  renderChrome(round);
  renderPanel(round);
  renderTray(round);
}

function announce(text) {
  els.live.textContent = text;
}

function startGame(seedText) {
  state.seed = normalizeSeed(seedText);
  state.game = buildGame(state.seed);
  state.roundIndex = 0;
  state.scores = [];
  state.notes = [];
  state.names = [];
  els.seed.value = state.seed;
  els.play.hidden = false;
  els.proof.hidden = true;
  loadRound(0);
}

function traySlot(index, count) {
  const cols = count === 1 ? 1 : 2;
  const rows = Math.ceil(count / cols);
  const col = index % cols;
  const row = Math.floor(index / cols);
  const height = Math.max(58, rows * 40 + 12);
  return {
    x: cols === 1 ? 40 : 22 + col * 36,
    y: 22 + row * ((height - 20) / rows),
  };
}

function loadRound(index) {
  const round = state.game.rounds[index];
  state.roundIndex = index;
  state.poses = round.startPoses.map((p, i) => {
    const slot = traySlot(i, round.pieceCount);
    return { ...p, x: slot.x, y: slot.y, placed: false };
  });
  state.selected = 0;
  state.locked = false;
  els.verdict.hidden = true;
  render();
  announce(`Round ${index + 1} of 8. ${round.name}.`);
}

function selectPiece(index) {
  if (state.locked) return;
  state.selected = index;
  render();
}

function turn(dir) {
  if (state.locked) return;
  const round = state.game.rounds[state.roundIndex];
  const pose = state.poses[state.selected];
  pose.rot = (pose.rot + dir * round.step + 360) % 360;
  render();
}

function flipSelected() {
  if (state.locked) return;
  const round = state.game.rounds[state.roundIndex];
  if (!round.allowFlip) return;
  state.poses[state.selected].flip = !state.poses[state.selected].flip;
  render();
}

function nudge(dx, dy) {
  if (state.locked) return;
  const pose = state.poses[state.selected];
  pose.x += dx;
  pose.y += dy;
  if (pose.placed) {
    if (pose.x < -4 || pose.x > 104 || pose.y < -4 || pose.y > 104) {
      const round = state.game.rounds[state.roundIndex];
      const slot = traySlot(state.selected, round.pieceCount);
      pose.placed = false;
      pose.x = slot.x;
      pose.y = slot.y;
    }
  }
  render();
}

function setPanel() {
  if (state.locked) return;
  const round = state.game.rounds[state.roundIndex];
  const result = scoreRound(round, state.poses);
  state.locked = true;
  state.scores.push(result.points);
  state.notes.push(result.note);
  state.names.push(round.name);
  els.verdict.hidden = false;
  els.verdictScore.textContent = String(result.points);
  els.verdictNote.textContent = result.note;
  render();
  announce(`${result.points} points. ${result.note}`);
  if (window.matchMedia("(max-width: 860px)").matches) {
    els.verdict.scrollIntoView({ block: "nearest" });
  }
}

function showProof() {
  const total = totalScore(state.scores);
  writeBest(total);
  els.play.hidden = true;
  els.proof.hidden = false;
  els.rank.textContent = rankFor(total);
  els.total.textContent = String(total);
  els.share.value = shareLine(total);
  els.bestLine.textContent = bestText();
  els.bestFoot.textContent = bestText();
  els.proofList.innerHTML = state.scores
    .map((pts, i) => {
      const idx = String(i + 1).padStart(2, "0");
      return `<li>
        <span class="idx">${idx}</span>
        <span><span class="pname">${state.names[i]}</span><span class="pnote">${state.notes[i]}</span></span>
        <span class="pts">${pts}</span>
      </li>`;
    })
    .join("");
  announce(`${shareLine(total)}`);
}

function nextPanel() {
  if (!state.locked) return;
  if (state.roundIndex >= ROUND_COUNT - 1) {
    showProof();
    return;
  }
  loadRound(state.roundIndex + 1);
}

function pieceIndexFromEvent(event) {
  const node = event.target.closest("[data-piece]");
  if (!node) return null;
  return Number(node.getAttribute("data-piece"));
}

function onPointerDown(event) {
  if (state.locked) return;
  const index = pieceIndexFromEvent(event);
  if (index == null) return;
  event.preventDefault();
  state.selected = index;
  const pose = state.poses[index];
  const svg = pose.placed ? els.panel : els.tray;
  const pt = svgPoint(svg, event.clientX, event.clientY);
  state.drag = {
    index,
    dx: pose.x - pt.x,
    dy: pose.y - pt.y,
    pointer: event.pointerId,
  };
  event.currentTarget.setPointerCapture?.(event.pointerId);
  render();
}

function onPointerMove(event) {
  if (!state.drag || state.locked) return;
  const pose = state.poses[state.drag.index];
  const overPanel = hitSvg(els.panel, event.clientX, event.clientY);
  const svg = overPanel ? els.panel : els.tray;
  const pt = svgPoint(svg, event.clientX, event.clientY);
  pose.placed = overPanel;
  pose.x = pt.x + (overPanel ? 0 : state.drag.dx);
  pose.y = pt.y + (overPanel ? 0 : state.drag.dy);
  if (overPanel) {
    pose.x = pt.x;
    pose.y = pt.y;
  }
  render();
}

function onPointerUp() {
  if (!state.drag) return;
  state.drag = null;
  render();
}

function onKey(event) {
  const tag = event.target && event.target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA") {
    if (event.key === "Enter" && event.target === els.seed) {
      event.preventDefault();
      startGame(els.seed.value);
    }
    return;
  }
  if (!els.proof.hidden) return;
  const step = event.shiftKey ? 2.4 : 0.7;
  if (event.key === "ArrowLeft") {
    event.preventDefault();
    nudge(-step, 0);
  } else if (event.key === "ArrowRight") {
    event.preventDefault();
    nudge(step, 0);
  } else if (event.key === "ArrowUp") {
    event.preventDefault();
    nudge(0, -step);
  } else if (event.key === "ArrowDown") {
    event.preventDefault();
    nudge(0, step);
  } else if (event.key === "q" || event.key === "Q" || event.key === "[") {
    event.preventDefault();
    turn(-1);
  } else if (event.key === "e" || event.key === "E" || event.key === "]") {
    event.preventDefault();
    turn(1);
  } else if (event.key === "f" || event.key === "F") {
    event.preventDefault();
    flipSelected();
  } else if (event.key === "Enter") {
    event.preventDefault();
    if (state.locked) nextPanel();
    else setPanel();
  } else if (event.key >= "1" && event.key <= "8") {
    const i = Number(event.key) - 1;
    if (state.game && i < state.game.rounds[state.roundIndex].pieceCount) {
      event.preventDefault();
      selectPiece(i);
    }
  } else if (event.key === "Tab" && event.target && event.target.dataset && event.target.dataset.piece) {
    // native tab order among pieces is enough
  }
}

function bindPieceFocus(svg) {
  svg.addEventListener("focusin", (event) => {
    const index = pieceIndexFromEvent(event);
    if (index != null) selectPiece(index);
  });
}

els.turnLeft.addEventListener("click", () => turn(-1));
els.turnRight.addEventListener("click", () => turn(1));
els.flip.addEventListener("click", flipSelected);
els.setPanel.addEventListener("click", setPanel);
els.nextPanel.addEventListener("click", nextPanel);
els.again.addEventListener("click", () => startGame(els.seed.value));
els.theme.addEventListener("click", () => applyTheme(currentTheme() === "night" ? "light" : "night"));
els.copy.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(els.share.value);
    els.copy.textContent = "Copied";
    setTimeout(() => {
      els.copy.textContent = "Copy";
    }, 1200);
  } catch (e) {
    els.share.select();
  }
});
els.seed.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    startGame(els.seed.value);
  }
});

els.panel.addEventListener("pointerdown", onPointerDown);
els.tray.addEventListener("pointerdown", onPointerDown);
window.addEventListener("pointermove", onPointerMove);
window.addEventListener("pointerup", onPointerUp);
window.addEventListener("pointercancel", onPointerUp);
window.addEventListener("keydown", onKey);
bindPieceFocus(els.panel);
bindPieceFocus(els.tray);

applyTheme(currentTheme());

const params = new URLSearchParams(location.search);
startGame(params.get("seed") || dailySeed());
