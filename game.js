"use strict";

const canvas = document.querySelector("#game-canvas");
if (!(canvas instanceof HTMLCanvasElement)) {
  throw new Error("The game canvas could not be found.");
}

const context = canvas.getContext("2d");
if (!context) {
  throw new Error("A 2D canvas context could not be initialized.");
}

const overlayDialog = document.querySelector("#overlay-modal");
if (!(overlayDialog instanceof HTMLDialogElement)) {
  throw new Error("The overlay dialog could not be found.");
}
const overlayEyebrow = document.querySelector("#overlay-eyebrow");
const overlayTitle = document.querySelector("#overlay-title");
const overlayDescription = document.querySelector("#overlay-description");
const overlayAction = document.querySelector("#overlay-action");
if (
  !(overlayEyebrow instanceof HTMLElement) ||
  !(overlayTitle instanceof HTMLElement) ||
  !(overlayDescription instanceof HTMLElement) ||
  !(overlayAction instanceof HTMLButtonElement)
) {
  throw new Error("The overlay content could not be found.");
}
const tideMetric = document.querySelector("#tide-value");
if (!(tideMetric instanceof HTMLElement)) {
  throw new Error("The tide status indicator could not be found.");
}
const chamberMetric = document.querySelector("#chamber-value");
if (!(chamberMetric instanceof HTMLElement)) {
  throw new Error("The chamber indicator could not be found.");
}
const scoreMetric = document.querySelector("#score-value");
if (!(scoreMetric instanceof HTMLElement)) {
  throw new Error("The score indicator could not be found.");
}
const timeMetric = document.querySelector("#time-value");
if (!(timeMetric instanceof HTMLElement)) {
  throw new Error("The time indicator could not be found.");
}
const stabilityValue = document.querySelector("#stability-value");
if (!(stabilityValue instanceof HTMLElement)) {
  throw new Error("The stability value could not be found.");
}
const stabilityMeter = document.querySelector("#stability-meter");
if (!(stabilityMeter instanceof HTMLMeterElement)) {
  throw new Error("The stability meter could not be found.");
}
const stabilityMeterWrap = document.querySelector("#stability-meter-wrap");
if (!(stabilityMeterWrap instanceof HTMLElement)) {
  throw new Error("The stability meter container could not be found.");
}
const restartButton = document.querySelector("#restart-button");
if (!(restartButton instanceof HTMLButtonElement)) {
  throw new Error("The restart button could not be found.");
}
const tutorialBanner = document.querySelector("#level1-tutorial");
if (!(tutorialBanner instanceof HTMLElement)) {
  throw new Error("The level tutorial banner could not be found.");
}

const palette = getComputedStyle(document.documentElement);
const colors = {
  darkPanel: palette.getPropertyValue("--color-dark-panel").trim(),
  darkRaised: palette.getPropertyValue("--color-dark-raised").trim(),
  ivory: palette.getPropertyValue("--color-ivory").trim(),
  gold: palette.getPropertyValue("--color-gold").trim(),
  cyan: palette.getPropertyValue("--color-cyan").trim(),
  coral: palette.getPropertyValue("--color-coral").trim(),
  stone: palette.getPropertyValue("--color-stone").trim(),
  stoneShadow: palette.getPropertyValue("--color-stone-shadow").trim(),
  brass: palette.getPropertyValue("--color-brass").trim(),
};
const MAX_DELTA_TIME_SECONDS = 0.05;
const STAR_COUNT = 95;
const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const TARGET_FILL_LEVEL = 0.44;
const LOCK_TOLERANCE = 0.055;
const LOCK_SCORE = 100;
const SHADOW_SWEEP_PERIOD_SECONDS = 24;
const DEFAULT_SHADOW_DELAY_SECONDS = 19;
const ECLIPSE_FLOW_MULTIPLIER = 0.34;
const LEVEL_CONFIGS = [
  {
    id: 1,
    name: "THE QUIET BALCONY",
    vesselCount: 3,
    durationSeconds: 105,
    shadowDelaySeconds: 19,
  },
  {
    id: 2,
    name: "THE ECLIPSE DOME",
    vesselCount: 4,
    durationSeconds: 92,
    tideSpeed: "fast",
  },
];
const VESSEL_POSITIONS = [0.28, 0.5, 0.72, 0.88];
const OVERLAY_CONTENT = {
  start: {
    eyebrow: "Observatory log · Entry 001",
    title: "A quiet beginning",
    description: "The instruments are still. The sky waits beyond the glass.",
    action: "Enter the observatory",
  },
  levelComplete: {
    eyebrow: "Chamber 01 · Synchronized",
    title: "The Quiet Balcony is aligned",
    description: "Every vessel is locked. The Eclipse Dome is ready.",
    action: "Continue to the Eclipse Dome",
  },
  win: {
    eyebrow: "Observatory log · Final entry",
    title: "The eclipse is in balance",
    description: "Both chambers are synchronized. The watch is complete.",
    action: "Begin another watch",
  },
  gameOver: {
    eyebrow: "Observatory log · Watch concluded",
    title: "The instruments fall silent",
    description: "Sync stability has reached 0%. Restart the watch to try again.",
    action: "Restart the watch",
  },
};
const state = {
  currentLevel: LEVEL_CONFIGS[0],
  overlayState: "start",
  deltaTime: 0,
  elapsedTime: 0,
  gameplayElapsedSeconds: 0,
  lastFrameTime: null,
  selectedVesselIndex: 1,
  score: 0,
  stability: 100,
  gameOver: false,
  tideElapsedSeconds: 0,
  tideLevel: 0,
  tideMode: "FLOOD",
  valveOpenings: VESSEL_POSITIONS.map(() => 50),
  vesselFillLevels: VESSEL_POSITIONS.map(() => TARGET_FILL_LEVEL),
  lockedVessels: VESSEL_POSITIONS.map(() => false),
  droplets: [],
  pulseRings: [],
  lockFeedback: "",
  lockFeedbackIsSuccess: false,
  lockFeedbackUntil: 0,
};
const stars = createStarfield(STAR_COUNT);

function createStarfield(count) {
  let seed = 0xc1e5d3;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  return Array.from({ length: count }, () => ({
    x: random(),
    y: 0.04 + random() * 0.66,
    radius: 0.7 + random() * 1.7,
    phase: random() * Math.PI * 2,
    twinkleSpeed: 1.2 + random() * 2.4,
  }));
}

function getEclipseShadow(width, height) {
  const delay = state.currentLevel.shadowDelaySeconds ?? DEFAULT_SHADOW_DELAY_SECONDS;
  if (state.gameplayElapsedSeconds < delay) {
    return null;
  }

  const sweepProgress = prefersReducedMotion.matches
    ? 0.25
    : ((state.gameplayElapsedSeconds - delay) % SHADOW_SWEEP_PERIOD_SECONDS) /
      SHADOW_SWEEP_PERIOD_SECONDS;

  return {
    centerX: width * (0.5 - 0.35 * Math.cos(sweepProgress * Math.PI * 2)),
    centerY: height * 0.5,
    umbraRadiusX: width * 0.11,
    umbraRadiusY: height * 0.23,
    penumbraRadiusX: width * 0.34,
    penumbraRadiusY: height * 0.72,
  };
}

function getVesselTargetY(height) {
  const deckY = height * 0.82;
  const pedestalTopY = deckY - height * 0.13;
  const vesselHeight = height * 0.15;
  const vesselTopY = pedestalTopY + 10 - vesselHeight;

  return vesselTopY + vesselHeight * (1 - TARGET_FILL_LEVEL);
}

function isGateInUmbra(index, shadow, width, height) {
  if (!shadow) {
    return false;
  }

  const deltaX = (width * VESSEL_POSITIONS[index] - shadow.centerX) / shadow.umbraRadiusX;
  const deltaY = (getVesselTargetY(height) - shadow.centerY) / shadow.umbraRadiusY;

  return deltaX * deltaX + deltaY * deltaY <= 1;
}

function update(deltaTime) {
  if (prefersReducedMotion.matches) {
    state.pulseRings = [];
    state.droplets = [];
  } else {
    state.pulseRings = state.pulseRings.filter((pulse) => {
      pulse.age += deltaTime;
      return pulse.age < pulse.lifetime;
    });
  }

  if (state.overlayState !== null || state.gameOver) {
    return;
  }

  state.gameplayElapsedSeconds += deltaTime;
  state.elapsedTime += deltaTime;
  state.tideElapsedSeconds += deltaTime;

  const phaseDuration = state.currentLevel.tideSpeed === "fast" ? 8 : 12;
  const cyclePosition = state.tideElapsedSeconds % (phaseDuration * 2);
  const tideMode = cyclePosition < phaseDuration ? "FLOOD" : "EBB";

  state.tideLevel =
    tideMode === "FLOOD"
      ? cyclePosition / phaseDuration
      : 1 - (cyclePosition - phaseDuration) / phaseDuration;

  if (tideMode !== state.tideMode) {
    state.tideMode = tideMode;
    const pulseY = canvas.height * 0.62;

    spawnPulseRings(
      canvas.width / 2,
      pulseY,
      tideMode === "FLOOD" ? colors.cyan : colors.gold,
      {
        count: 2,
        maxRadius: canvas.width * 0.42,
        lifetime: 1.25,
        stagger: 0.25,
      }
    );
    spawnWaterDroplets(canvas.width / 2, pulseY, 14);
  }

  const direction = tideMode === "FLOOD" ? 1 : -1;
  const speedMultiplier = state.currentLevel.tideSpeed === "fast" ? 1.6 : 1;
  const unlockedCount = Math.min(state.currentLevel.vesselCount, VESSEL_POSITIONS.length);
  const eclipseShadow = getEclipseShadow(canvas.width, canvas.height);

  for (let index = 0; index < unlockedCount; index += 1) {
    if (state.lockedVessels[index]) {
      continue;
    }

    const opening = state.valveOpenings[index] / 100;
    const shadowMultiplier = isGateInUmbra(
      index,
      eclipseShadow,
      canvas.width,
      canvas.height
    )
      ? ECLIPSE_FLOW_MULTIPLIER
      : 1;
    const levelChange =
      direction * opening * 0.035 * speedMultiplier * shadowMultiplier * deltaTime;

    state.vesselFillLevels[index] = Math.max(
      0.08,
      Math.min(0.86, state.vesselFillLevels[index] + levelChange)
    );
  }

  state.droplets = state.droplets.filter((droplet) => {
    droplet.age += deltaTime;
    droplet.x += droplet.velocityX * deltaTime;
    droplet.y += droplet.velocityY * deltaTime;
    droplet.velocityX *= 1 - deltaTime * 0.35;
    droplet.velocityY += 180 * deltaTime;
    return droplet.age < droplet.lifetime;
  });
  updateHud();
}

function drawRadialGlow(width, height) {
  const centerX = width * 0.5;
  const centerY = height * 0.38;
  const glow = context.createRadialGradient(
    centerX,
    centerY,
    0,
    centerX,
    centerY,
    width * 0.58
  );

  glow.addColorStop(0, colors.cyan);
  glow.addColorStop(0.45, colors.cyan);
  glow.addColorStop(1, "rgba(117, 220, 232, 0)");

  context.save();
  context.globalAlpha = 0.22;
  context.fillStyle = glow;
  context.fillRect(0, 0, width, height);
  context.restore();
}

function drawEclipseShadow(width, height) {
  const shadow = getEclipseShadow(width, height);
  if (!shadow) {
    return;
  }

  context.save();
  context.translate(shadow.centerX, shadow.centerY);
  context.scale(1, shadow.penumbraRadiusY / shadow.penumbraRadiusX);

  const gradient = context.createRadialGradient(
    0,
    0,
    0,
    0,
    0,
    shadow.penumbraRadiusX
  );
  const umbraStop = shadow.umbraRadiusX / shadow.penumbraRadiusX;
  gradient.addColorStop(0, "rgba(5, 8, 15, 0.62)");
  gradient.addColorStop(umbraStop, "rgba(5, 8, 15, 0.58)");
  gradient.addColorStop(0.58, "rgba(5, 8, 15, 0.38)");
  gradient.addColorStop(0.82, "rgba(9, 13, 24, 0.2)");
  gradient.addColorStop(0.95, "rgba(117, 220, 232, 0.1)");
  gradient.addColorStop(1, "rgba(117, 220, 232, 0)");

  context.fillStyle = gradient;
  context.fillRect(
    -shadow.penumbraRadiusX,
    -shadow.penumbraRadiusX,
    shadow.penumbraRadiusX * 2,
    shadow.penumbraRadiusX * 2
  );
  context.restore();

  context.save();
  context.globalAlpha = 0.38;
  context.strokeStyle = colors.cyan;
  context.lineWidth = 1.5;
  context.shadowColor = colors.cyan;
  context.shadowBlur = 14;
  context.beginPath();
  context.ellipse(
    shadow.centerX,
    shadow.centerY,
    shadow.penumbraRadiusX * 0.94,
    shadow.penumbraRadiusY * 0.94,
    0,
    0,
    Math.PI * 2
  );
  context.stroke();
  context.restore();
}

function drawStarfield(width, height) {
  context.save();
  context.fillStyle = colors.ivory;

  for (const star of stars) {
    const twinkle = prefersReducedMotion.matches
      ? 0.5
      : (Math.sin(state.elapsedTime * star.twinkleSpeed + star.phase) + 1) / 2;

    context.globalAlpha = 0.35 + twinkle * 0.65;
    context.beginPath();
    context.arc(star.x * width, star.y * height, star.radius, 0, Math.PI * 2);
    context.fill();
  }

  context.restore();
}

function drawColumns(width, height) {
  const columnWidth = width * 0.026;
  const top = height * 0.23;
  const bottom = height * 0.91;

  context.save();

  for (const position of [0.075, 0.26, 0.74, 0.925]) {
    const x = width * position - columnWidth / 2;
    const columnGradient = context.createLinearGradient(x, top, x + columnWidth, top);

    columnGradient.addColorStop(0, colors.darkPanel);
    columnGradient.addColorStop(0.5, colors.darkRaised);
    columnGradient.addColorStop(1, colors.darkPanel);

    context.globalAlpha = 0.88;
    context.fillStyle = columnGradient;
    context.fillRect(x, top, columnWidth, bottom - top);

    context.fillStyle = colors.darkRaised;
    context.fillRect(x - columnWidth * 0.3, top - 8, columnWidth * 1.6, 12);
    context.fillRect(x - columnWidth * 0.3, bottom - 4, columnWidth * 1.6, 12);

    context.globalAlpha = 0.28;
    context.strokeStyle = colors.gold;
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(x + columnWidth * 0.3, top + 14);
    context.lineTo(x + columnWidth * 0.3, bottom - 12);
    context.stroke();
  }

  context.restore();
}

function drawDomeRibs(width, height) {
  const centerX = width * 0.5;
  const baseY = height * 0.9;

  context.save();
  context.lineWidth = 1.5;

  for (let index = 0; index < 8; index += 1) {
    const span = width * (0.12 + index * 0.0543);
    const apexY = height * (0.56 - index * 0.06);

    context.globalAlpha = 0.14 + index * 0.022;
    context.strokeStyle = index === 3 || index === 7 ? colors.gold : colors.cyan;
    context.beginPath();
    context.ellipse(centerX, baseY, span, baseY - apexY, 0, Math.PI, Math.PI * 2);
    context.stroke();
  }

  context.restore();
}

function drawAqueductPipes(width, height) {
  const startX = width * 0.08;
  const endX = width * 0.92;
  const pipeLength = endX - startX;
  const arrowCount = 5;
  const arrowMargin = 24;
  const arrowTravel = pipeLength - arrowMargin * 2;
  const activeVessels = getUnlockedVesselIndices();
  const eclipseShadow = getEclipseShadow(width, height);
  const averageOpening =
    activeVessels.reduce((total, index) => {
      const shadowMultiplier = isGateInUmbra(index, eclipseShadow, width, height)
        ? ECLIPSE_FLOW_MULTIPLIER
        : 1;

      return total + (state.valveOpenings[index] / 100) * shadowMultiplier;
    }, 0) / Math.max(activeVessels.length, 1);
  const speedMultiplier = state.currentLevel.tideSpeed === "fast" ? 1.5 : 1;
  const flowSpeed = averageOpening * (80 + state.tideLevel * 80) * speedMultiplier;
  const animationTime = prefersReducedMotion.matches ? 0 : state.elapsedTime;
  const tideDirection = state.tideMode === "FLOOD" ? 1 : -1;
  const runs = [
    { y: height * 0.59, direction: tideDirection },
    { y: height * 0.65, direction: -tideDirection },
  ];

  context.save();
  context.lineCap = "round";

  for (const run of runs) {
    context.globalAlpha = 0.9;
    context.lineWidth = 17;
    context.strokeStyle = colors.darkPanel;
    context.beginPath();
    context.moveTo(startX, run.y);
    context.lineTo(endX, run.y);
    context.stroke();

    context.globalAlpha = 0.95;
    context.lineWidth = 13;
    context.strokeStyle = colors.brass;
    context.stroke();

    context.lineWidth = 8;
    context.strokeStyle = colors.darkRaised;
    context.stroke();

    context.globalAlpha = 0.8;
    context.lineWidth = 1.5;
    context.strokeStyle = colors.gold;
    context.beginPath();
    context.moveTo(startX + 8, run.y - 2);
    context.lineTo(endX - 8, run.y - 2);
    context.stroke();

    context.globalAlpha = 1;
    context.fillStyle = colors.brass;
    for (let coupling = 0; coupling < 5; coupling += 1) {
      const x = startX + (pipeLength * coupling) / 4;
      context.fillRect(x - 2, run.y - 8, 4, 16);
    }

    context.globalAlpha = 0.95;
    context.strokeStyle = colors.cyan;
    context.lineWidth = 3;
    context.shadowColor = colors.cyan;
    context.shadowBlur = 8;

    for (let arrow = 0; arrow < arrowCount; arrow += 1) {
      const offset =
        (animationTime * flowSpeed + (arrowTravel * arrow) / arrowCount) % arrowTravel;
      const x =
        run.direction > 0
          ? startX + arrowMargin + offset
          : endX - arrowMargin - offset;

      context.beginPath();
      context.moveTo(x - run.direction * 22, run.y);
      context.lineTo(x - run.direction * 8, run.y);
      context.stroke();

      context.fillStyle = colors.cyan;
      context.beginPath();
      context.moveTo(x, run.y);
      context.lineTo(x - run.direction * 11, run.y - 7);
      context.lineTo(x - run.direction * 11, run.y + 7);
      context.closePath();
      context.fill();

      context.beginPath();
      context.moveTo(x - run.direction * 11, run.y - 7);
      context.lineTo(x, run.y);
      context.lineTo(x - run.direction * 11, run.y + 7);
      context.stroke();
    }

    context.shadowBlur = 0;
  }

  context.restore();
}

function drawHorizon(width, height) {
  const floorY = height * 0.89;
  const floor = context.createLinearGradient(0, floorY, 0, height);

  floor.addColorStop(0, "rgba(9, 13, 24, 0)");
  floor.addColorStop(1, colors.darkPanel);

  context.fillStyle = floor;
  context.fillRect(0, floorY, width, height - floorY);
  context.strokeStyle = colors.gold;
  context.globalAlpha = 0.34;
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(0, floorY);
  context.lineTo(width, floorY);
  context.stroke();
  context.globalAlpha = 1;
}

function drawBalconyPlatform(width, height) {
  const deckY = height * 0.82;
  const fasciaY = deckY + height * 0.045;
  const stone = context.createLinearGradient(0, deckY, 0, height);

  stone.addColorStop(0, colors.stone);
  stone.addColorStop(0.22, colors.stoneShadow);
  stone.addColorStop(1, colors.darkRaised);

  context.fillStyle = stone;
  context.fillRect(0, deckY, width, height - deckY);

  context.save();
  context.globalAlpha = 0.25;
  context.strokeStyle = colors.ivory;
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(0, deckY + 2);
  context.lineTo(width, deckY + 2);
  context.stroke();

  context.globalAlpha = 0.82;
  context.strokeStyle = colors.brass;
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(0, fasciaY);
  context.lineTo(width, fasciaY);
  context.stroke();

  context.globalAlpha = 0.22;
  context.strokeStyle = colors.ivory;
  context.lineWidth = 1;
  for (let section = 1; section < 12; section += 1) {
    const x = (width * section) / 12;

    context.beginPath();
    context.moveTo(x, fasciaY + 8);
    context.lineTo(x, height - 8);
    context.stroke();
  }

  context.restore();
  return deckY;
}

function drawBalconyRailings(width, height, deckY) {
  const railInset = width * 0.045;
  const railStart = railInset;
  const railEnd = width - railInset;
  const topRailY = height * 0.7;
  const middleRailY = height * 0.76;
  const postCount = 15;

  context.save();
  context.lineCap = "round";
  context.strokeStyle = colors.brass;
  context.lineWidth = 3;

  for (let post = 0; post < postCount; post += 1) {
    const x = railStart + ((railEnd - railStart) * post) / (postCount - 1);

    context.globalAlpha = 0.9;
    context.beginPath();
    context.moveTo(x, topRailY + 5);
    context.lineTo(x, deckY);
    context.stroke();

    context.globalAlpha = 0.7;
    context.fillStyle = colors.brass;
    context.fillRect(x - 4, deckY - 1, 8, 3);

    context.globalAlpha = 1;
    context.fillStyle = colors.gold;
    context.beginPath();
    context.arc(x, topRailY, 4.5, 0, Math.PI * 2);
    context.fill();

    context.globalAlpha = 0.7;
    context.fillStyle = colors.ivory;
    context.beginPath();
    context.arc(x - 1.2, topRailY - 1.5, 1.1, 0, Math.PI * 2);
    context.fill();
  }

  context.globalAlpha = 1;
  context.strokeStyle = colors.brass;
  context.lineWidth = 5;
  context.beginPath();
  context.moveTo(railStart, topRailY);
  context.lineTo(railEnd, topRailY);
  context.stroke();

  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(railStart, middleRailY);
  context.lineTo(railEnd, middleRailY);
  context.stroke();
  context.restore();
}

function drawPedestalHalo(centerX, deckY, radiusX, active, locked, index) {
  const pulse = prefersReducedMotion.matches
    ? 1
    : 0.72 + ((Math.sin(state.elapsedTime * 2.2 + index) + 1) / 2) * 0.28;
  const color = locked ? colors.gold : colors.cyan;

  context.save();
  context.globalAlpha = locked ? 0.88 : active ? pulse : 0.2;
  context.strokeStyle = color;
  context.lineWidth = locked ? 2 : active ? 2.5 : 1.2;
  context.shadowColor = color;
  context.shadowBlur = locked ? 16 : active ? 24 : 7;
  context.beginPath();
  context.ellipse(centerX, deckY - 1, radiusX, 7, 0, 0, Math.PI * 2);
  context.stroke();
  context.restore();
}

function drawStonePedestal(centerX, deckY, height, width, active, locked) {
  const pedestalHeight = height * 0.13;
  const topY = deckY - pedestalHeight;
  const shaftTopY = topY + 21;
  const shaftBottomY = deckY - 17;
  const topHalfWidth = width * 0.29;
  const baseHalfWidth = width * 0.39;
  const baseGradient = context.createLinearGradient(
    centerX - width / 2,
    deckY - 14,
    centerX + width / 2,
    deckY - 14
  );

  baseGradient.addColorStop(0, colors.stoneShadow);
  baseGradient.addColorStop(0.5, colors.stone);
  baseGradient.addColorStop(1, colors.stoneShadow);

  context.save();
  context.fillStyle = baseGradient;

  context.beginPath();
  context.moveTo(centerX - width * 0.43, deckY - 15);
  context.lineTo(centerX + width * 0.43, deckY - 15);
  context.lineTo(centerX + width * 0.5, deckY);
  context.lineTo(centerX - width * 0.5, deckY);
  context.closePath();
  context.fill();

  context.globalAlpha = 0.85;
  context.fillStyle = colors.brass;
  context.fillRect(centerX - width * 0.44, deckY - 16, width * 0.88, 3);

  context.globalAlpha = 1;
  context.fillStyle = baseGradient;
  context.beginPath();
  context.moveTo(centerX - topHalfWidth, shaftTopY);
  context.lineTo(centerX + topHalfWidth, shaftTopY);
  context.lineTo(centerX + baseHalfWidth, shaftBottomY);
  context.lineTo(centerX - baseHalfWidth, shaftBottomY);
  context.closePath();
  context.fill();

  context.fillStyle = colors.stone;
  context.fillRect(centerX - width * 0.45, topY + 10, width * 0.9, 12);
  context.fillStyle = colors.brass;
  context.globalAlpha = 0.9;
  context.fillRect(centerX - width * 0.46, topY + 18, width * 0.92, 3);
  context.fillRect(centerX - width * 0.4, shaftBottomY - 2, width * 0.8, 3);

  context.globalAlpha = 0.58;
  context.strokeStyle = active || locked ? colors.gold : colors.brass;
  context.lineWidth = 1;
  context.strokeRect(centerX - width * 0.17, topY + 28, width * 0.34, height * 0.052);
  context.beginPath();
  context.moveTo(centerX, topY + 31);
  context.lineTo(centerX + 4, topY + 36);
  context.lineTo(centerX, topY + 41);
  context.lineTo(centerX - 4, topY + 36);
  context.closePath();
  context.stroke();

  context.globalAlpha = 1;
  context.strokeStyle = colors.gold;
  context.lineWidth = active || locked ? 2 : 1;
  context.beginPath();
  context.moveTo(centerX - width * 0.45, topY + 9);
  context.lineTo(centerX + width * 0.45, topY + 9);
  context.stroke();
  context.restore();
}

function traceVesselPath(centerX, topY, width, height) {
  const halfWidth = width / 2;
  const neckHalfWidth = width * 0.22;
  const bottomY = topY + height;

  context.beginPath();
  context.moveTo(centerX - neckHalfWidth, topY);
  context.lineTo(centerX + neckHalfWidth, topY);
  context.lineTo(centerX + neckHalfWidth, topY + height * 0.12);
  context.bezierCurveTo(
    centerX + neckHalfWidth,
    topY + height * 0.24,
    centerX + halfWidth,
    topY + height * 0.24,
    centerX + halfWidth,
    topY + height * 0.38
  );
  context.lineTo(centerX + halfWidth, bottomY - height * 0.18);
  context.bezierCurveTo(
    centerX + halfWidth,
    bottomY - height * 0.05,
    centerX + halfWidth * 0.72,
    bottomY,
    centerX,
    bottomY
  );
  context.bezierCurveTo(
    centerX - halfWidth * 0.72,
    bottomY,
    centerX - halfWidth,
    bottomY - height * 0.05,
    centerX - halfWidth,
    bottomY - height * 0.18
  );
  context.lineTo(centerX - halfWidth, topY + height * 0.38);
  context.bezierCurveTo(
    centerX - halfWidth,
    topY + height * 0.24,
    centerX - neckHalfWidth,
    topY + height * 0.24,
    centerX - neckHalfWidth,
    topY + height * 0.12
  );
  context.closePath();
}

function drawVesselLiquid(centerX, topY, width, height, index, active, locked) {
  const leftX = centerX - width * 0.47;
  const rightX = centerX + width * 0.47;
  const bottomY = topY + height;
  const reducedMotion = prefersReducedMotion.matches;
  const wavePhase = state.elapsedTime * 1.6 + index * 1.7;
  const levelY =
    topY +
    height * (1 - state.vesselFillLevels[index]) +
    (locked || reducedMotion ? 0 : Math.sin(wavePhase) * 2);
  const phase = state.elapsedTime * 2.5 + index;
  const liquid = context.createLinearGradient(0, levelY, 0, bottomY);

  liquid.addColorStop(
    0,
    locked ? "rgba(223, 186, 113, 0.62)" : "rgba(117, 220, 232, 0.56)"
  );
  liquid.addColorStop(0.22, locked ? colors.gold : colors.cyan);
  liquid.addColorStop(1, colors.darkRaised);

  context.fillStyle = liquid;
  context.beginPath();
  context.moveTo(leftX, levelY);
  for (let step = 0; step <= 24; step += 1) {
    const x = leftX + ((rightX - leftX) * step) / 24;
    const y =
      levelY +
      (locked || reducedMotion ? 0 : Math.sin((x - centerX) * 0.12 + phase) * 2.5);

    context.lineTo(x, y);
  }
  context.lineTo(rightX, bottomY);
  context.lineTo(leftX, bottomY);
  context.closePath();
  context.fill();

  context.globalAlpha = active ? 0.95 : 0.72;
  context.strokeStyle = locked ? colors.gold : colors.cyan;
  context.lineWidth = 1.7;
  context.beginPath();
  for (let step = 0; step <= 24; step += 1) {
    const x = leftX + ((rightX - leftX) * step) / 24;
    const y =
      levelY +
      (locked || reducedMotion ? 0 : Math.sin((x - centerX) * 0.12 + phase) * 2.5);

    if (step === 0) {
      context.moveTo(x, y);
    } else {
      context.lineTo(x, y);
    }
  }
  context.stroke();
  context.globalAlpha = 1;
}

function drawGlassVessel(centerX, bottomY, index, active, locked) {
  const vesselWidth = canvas.width * 0.065;
  const vesselHeight = canvas.height * 0.15;
  const topY = bottomY - vesselHeight;
  const halfWidth = vesselWidth / 2;
  const neckHalfWidth = vesselWidth * 0.22;
  const glass = context.createLinearGradient(
    centerX - halfWidth,
    topY,
    centerX + halfWidth,
    topY
  );

  glass.addColorStop(0, "rgba(117, 220, 232, 0.22)");
  glass.addColorStop(0.28, "rgba(241, 237, 220, 0.06)");
  glass.addColorStop(0.72, "rgba(117, 220, 232, 0.1)");
  glass.addColorStop(1, "rgba(117, 220, 232, 0.2)");

  context.save();
  traceVesselPath(centerX, topY, vesselWidth, vesselHeight);
  context.clip();
  context.fillStyle = glass;
  context.fillRect(centerX - halfWidth, topY, vesselWidth, vesselHeight);
  drawVesselLiquid(centerX, topY, vesselWidth, vesselHeight, index, active, locked);

  const targetY = topY + vesselHeight * (1 - TARGET_FILL_LEVEL);
  context.globalAlpha = 0.96;
  context.strokeStyle = colors.gold;
  context.lineWidth = 1.5;
  context.shadowColor = colors.gold;
  context.shadowBlur = 7;
  context.beginPath();
  context.moveTo(centerX - halfWidth * 0.88, targetY);
  context.lineTo(centerX + halfWidth * 0.88, targetY);
  context.stroke();

  context.shadowBlur = 0;
  context.globalAlpha = 0.78;
  context.strokeStyle = colors.ivory;
  context.lineWidth = active ? 2.6 : 1.8;
  context.beginPath();
  context.moveTo(centerX - halfWidth * 0.72, topY + vesselHeight * 0.34);
  context.bezierCurveTo(
    centerX - halfWidth * 0.8,
    topY + vesselHeight * 0.48,
    centerX - halfWidth * 0.64,
    topY + vesselHeight * 0.7,
    centerX - halfWidth * 0.58,
    bottomY - vesselHeight * 0.12
  );
  context.stroke();

  context.globalAlpha = 0.42;
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(centerX + halfWidth * 0.72, topY + vesselHeight * 0.38);
  context.lineTo(centerX + halfWidth * 0.72, bottomY - vesselHeight * 0.2);
  context.stroke();
  context.restore();

  context.save();
  traceVesselPath(centerX, topY, vesselWidth, vesselHeight);
  context.globalAlpha = 0.9;
  context.strokeStyle = locked ? colors.gold : colors.cyan;
  context.lineWidth = 1.8;
  context.shadowColor = locked ? colors.gold : colors.cyan;
  context.shadowBlur = locked ? 12 : active ? 9 : 4;
  context.stroke();

  context.shadowBlur = 0;
  context.strokeStyle = colors.gold;
  context.globalAlpha = 0.88;
  context.lineWidth = 2;
  context.beginPath();
  context.ellipse(centerX, topY + 1, neckHalfWidth, 2.5, 0, 0, Math.PI * 2);
  context.stroke();
  context.restore();
}

function drawGlassVessels(width, height, deckY) {
  const pedestalTopY = deckY - height * 0.13;
  const vesselBottomY = pedestalTopY + 10;

  VESSEL_POSITIONS.slice(0, state.currentLevel.vesselCount).forEach((position, index) => {
    const locked = state.lockedVessels[index];

    drawGlassVessel(
      width * position,
      vesselBottomY,
      index,
      index === state.selectedVesselIndex,
      locked
    );
  });
}

function getValveLayout(width, height, index) {
  const x = width * VESSEL_POSITIONS[index] - width * 0.08;
  const y = height * 0.59;
  const buttonY = y + height * 0.055;

  return {
    x,
    y,
    buttons: [
      { x: x - 18, y: buttonY, change: -10, label: "-" },
      { x: x + 18, y: buttonY, change: 10, label: "+" },
    ],
  };
}

function drawGateValve(x, y, opening) {
  const rotation = (opening / 100) * Math.PI * 2;

  context.save();
  context.fillStyle = colors.darkPanel;
  context.beginPath();
  context.arc(x, y, 16, 0, Math.PI * 2);
  context.fill();

  context.strokeStyle = colors.brass;
  context.lineWidth = 4;
  context.beginPath();
  context.arc(x, y, 14, 0, Math.PI * 2);
  context.stroke();

  context.strokeStyle = colors.gold;
  context.lineWidth = 1.5;
  context.beginPath();
  context.arc(x, y, 10, 0, Math.PI * 2);
  context.stroke();

  context.lineWidth = 2.5;
  for (let spoke = 0; spoke < 3; spoke += 1) {
    const angle = rotation + (spoke * Math.PI * 2) / 3;

    context.beginPath();
    context.moveTo(x + Math.cos(angle) * 3, y + Math.sin(angle) * 3);
    context.lineTo(x + Math.cos(angle) * 10, y + Math.sin(angle) * 10);
    context.stroke();
  }

  context.fillStyle = colors.gold;
  context.beginPath();
  context.arc(x, y, 3.5, 0, Math.PI * 2);
  context.fill();
  context.restore();
}

function drawValveOpeningBadge(x, y, opening) {
  const badgeWidth = 54;
  const badgeHeight = 20;

  context.save();
  context.fillStyle = colors.darkPanel;
  context.fillRect(x - badgeWidth / 2, y - badgeHeight / 2, badgeWidth, badgeHeight);
  context.strokeStyle = colors.brass;
  context.lineWidth = 1;
  context.strokeRect(x - badgeWidth / 2, y - badgeHeight / 2, badgeWidth, badgeHeight);

  context.fillStyle = colors.gold;
  context.font = "bold 12px Segoe UI, sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(`${opening}%`, x, y + 0.5);
  context.restore();
}

function drawValveControlButton(button) {
  context.save();
  context.fillStyle = colors.darkPanel;
  context.strokeStyle = colors.brass;
  context.lineWidth = 1.5;
  context.beginPath();
  context.arc(button.x, button.y, 12, 0, Math.PI * 2);
  context.fill();
  context.stroke();

  context.fillStyle = colors.ivory;
  context.font = "bold 16px Segoe UI, sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(button.label, button.x, button.y - 0.5);
  context.restore();
}

function drawValveControls(width, height) {
  state.valveOpenings.forEach((opening, index) => {
    if (index >= state.currentLevel.vesselCount) {
      return;
    }

    const layout = getValveLayout(width, height, index);

    drawGateValve(layout.x, layout.y, opening);
    drawValveOpeningBadge(layout.x, layout.y - 31, opening);
    if (!state.lockedVessels[index]) {
      layout.buttons.forEach(drawValveControlButton);
    }
  });
}

function spawnWaterDroplets(x, y, count) {
  if (prefersReducedMotion.matches) {
    return;
  }

  for (let droplet = 0; droplet < count; droplet += 1) {
    const lifetime = 0.45 + Math.random() * 0.35;

    state.droplets.push({
      age: 0,
      lifetime,
      radius: 3 + Math.random() * 2.5,
      velocityX: (Math.random() - 0.5) * 110,
      velocityY: -35 - Math.random() * 75,
      x: x + (Math.random() - 0.5) * 12,
      y,
    });
  }
}

function spawnDropletBurst(index) {
  const { x, y } = getValveLayout(canvas.width, canvas.height, index);
  spawnWaterDroplets(x, y - 8, 10);
}

function spawnPulseRings(x, y, color, options = {}) {
  if (prefersReducedMotion.matches) {
    return;
  }

  const { count = 3, maxRadius = 54, lifetime = 0.72, stagger = 0.14 } = options;

  for (let ring = 0; ring < count; ring += 1) {
    state.pulseRings.push({
      age: -ring * stagger,
      color,
      lifetime,
      maxRadius,
      x,
      y,
    });
  }
}

function adjustValve(index, change) {
  if (
    state.overlayState !== null ||
    state.gameOver ||
    index < 0 ||
    index >= state.currentLevel.vesselCount ||
    state.lockedVessels[index]
  ) {
    return false;
  }

  const opening = state.valveOpenings[index];
  const nextOpening = Math.max(0, Math.min(100, opening + change));

  if (nextOpening === opening) {
    return false;
  }

  state.valveOpenings[index] = nextOpening;
  spawnDropletBurst(index);
  return true;
}

function drawDroplets() {
  context.save();
  context.fillStyle = colors.cyan;
  context.shadowColor = colors.cyan;
  context.shadowBlur = 7;

  for (const droplet of state.droplets) {
    context.globalAlpha = 1 - droplet.age / droplet.lifetime;
    context.beginPath();
    context.moveTo(droplet.x, droplet.y - droplet.radius * 1.5);
    context.quadraticCurveTo(
      droplet.x + droplet.radius,
      droplet.y,
      droplet.x,
      droplet.y + droplet.radius
    );
    context.quadraticCurveTo(
      droplet.x - droplet.radius,
      droplet.y,
      droplet.x,
      droplet.y - droplet.radius * 1.5
    );
    context.fill();
  }

  context.restore();
}

function drawPulseRings() {
  context.save();

  for (const pulse of state.pulseRings) {
    if (pulse.age < 0) {
      continue;
    }

    const progress = pulse.age / pulse.lifetime;
    const radius = 12 + progress * (pulse.maxRadius - 12);

    context.globalAlpha = (1 - progress) * 0.9;
    context.lineWidth = 1.5 + (1 - progress) * 2;
    context.strokeStyle = pulse.color;
    context.shadowColor = pulse.color;
    context.shadowBlur = 14;
    context.beginPath();
    context.arc(pulse.x, pulse.y, radius, 0, Math.PI * 2);
    context.stroke();
  }

  context.restore();
}

function getValveControlHit(x, y) {
  for (const index of getUnlockedVesselIndices()) {
    const { buttons } = getValveLayout(canvas.width, canvas.height, index);

    for (const button of buttons) {
      if (Math.hypot(x - button.x, y - button.y) <= 15) {
        return { index, change: button.change };
      }
    }
  }

  return null;
}

function getCanvasPoint(event) {
  const bounds = canvas.getBoundingClientRect();
  if (bounds.width === 0 || bounds.height === 0) {
    return null;
  }

  return {
    x: (event.clientX - bounds.left) * (canvas.width / bounds.width),
    y: (event.clientY - bounds.top) * (canvas.height / bounds.height),
  };
}

function getUnlockedVesselIndices() {
  const unlockedCount = Math.min(state.currentLevel.vesselCount, VESSEL_POSITIONS.length);

  return Array.from({ length: unlockedCount }, (_, index) => index).filter(
    (index) => !state.lockedVessels[index]
  );
}

function selectAdjacentVessel(direction) {
  const unlockedVessels = getUnlockedVesselIndices();

  if (unlockedVessels.length === 0) {
    return;
  }

  const currentPosition = unlockedVessels.indexOf(state.selectedVesselIndex);
  const nextPosition =
    currentPosition === -1
      ? direction > 0
        ? 0
        : unlockedVessels.length - 1
      : (currentPosition + direction + unlockedVessels.length) % unlockedVessels.length;

  state.selectedVesselIndex = unlockedVessels[nextPosition];
}

function updateHud() {
  const chamber = String(state.currentLevel.id).padStart(2, "0");
  const score = String(state.score).padStart(3, "0");
  const secondsRemaining = Math.ceil(
    Math.max(0, state.currentLevel.durationSeconds - state.gameplayElapsedSeconds)
  );
  const time = `${String(Math.floor(secondsRemaining / 60)).padStart(2, "0")}:${String(
    secondsRemaining % 60
  ).padStart(2, "0")}`;
  const stability = `${state.stability}%`;

  if (chamberMetric.textContent !== chamber) {
    chamberMetric.textContent = chamber;
  }
  if (scoreMetric.textContent !== score) {
    scoreMetric.textContent = score;
  }
  if (tideMetric.textContent !== state.tideMode) {
    tideMetric.textContent = state.tideMode;
  }
  if (timeMetric.textContent !== time) {
    timeMetric.textContent = time;
  }
  if (stabilityValue.textContent !== stability) {
    stabilityValue.textContent = stability;
  }
  if (stabilityMeter.value !== state.stability) {
    stabilityMeter.value = state.stability;
    stabilityMeter.textContent = stability;
  }

  tideMetric.classList.toggle("tide-flood", state.tideMode === "FLOOD");
  tideMetric.classList.toggle("tide-ebb", state.tideMode === "EBB");
  stabilityMeterWrap.classList.toggle("is-critical", state.stability <= 35);
}

function triggerGameOver() {
  if (state.gameOver) {
    return;
  }

  state.gameOver = true;
  setOverlayState("gameOver");
}

function setOverlayState(overlayState) {
  const content = OVERLAY_CONTENT[overlayState];
  if (!content) {
    throw new Error(`Unknown overlay state: ${overlayState}`);
  }

  state.overlayState = overlayState;
  overlayDialog.dataset.state = overlayState;
  overlayEyebrow.textContent = content.eyebrow;
  overlayTitle.textContent = content.title;
  overlayDescription.textContent = content.description;
  overlayAction.textContent = content.action;
  overlayDialog.setAttribute("aria-modal", "true");
  overlayDialog.setAttribute("aria-labelledby", overlayTitle.id);
  overlayDialog.setAttribute("aria-describedby", overlayDescription.id);

  if (!overlayDialog.open) {
    overlayDialog.showModal();
  }

  overlayAction.focus();
}

function closeOverlay() {
  state.overlayState = null;
  if (overlayDialog.open) {
    overlayDialog.close();
  }
}

function handleOverlayAction() {
  switch (state.overlayState) {
    case "start":
      closeOverlay();
      canvas.focus({ preventScroll: true });
      break;
    case "levelComplete":
      advanceLevel();
      break;
    case "win":
    case "gameOver":
      restartGame();
      break;
    default:
      return;
  }
}

function restartGame() {
  closeOverlay();
  state.currentLevel = LEVEL_CONFIGS[0];
  state.deltaTime = 0;
  state.elapsedTime = 0;
  state.gameplayElapsedSeconds = 0;
  state.lastFrameTime = null;
  state.selectedVesselIndex = 1;
  state.score = 0;
  state.stability = 100;
  state.gameOver = false;
  state.tideElapsedSeconds = 0;
  state.tideLevel = 0;
  state.tideMode = "FLOOD";
  state.valveOpenings = VESSEL_POSITIONS.map(() => 50);
  state.vesselFillLevels = VESSEL_POSITIONS.map(() => TARGET_FILL_LEVEL);
  state.lockedVessels = VESSEL_POSITIONS.map(() => false);
  state.droplets = [];
  state.pulseRings = [];
  state.lockFeedback = "";
  state.lockFeedbackIsSuccess = false;
  state.lockFeedbackUntil = 0;

  updateHud();
  canvas.focus({ preventScroll: true });
}

function advanceLevel() {
  const nextLevelIndex = LEVEL_CONFIGS.indexOf(state.currentLevel) + 1;
  const nextLevel = LEVEL_CONFIGS[nextLevelIndex];

  if (!nextLevel) {
    setOverlayState("win");
    return;
  }

  state.currentLevel = nextLevel;
  state.elapsedTime = 0;
  state.gameplayElapsedSeconds = 0;
  state.lastFrameTime = null;
  state.selectedVesselIndex = Math.min(1, nextLevel.vesselCount - 1);
  state.tideElapsedSeconds = 0;
  state.tideLevel = 0;
  state.tideMode = "FLOOD";
  state.valveOpenings = VESSEL_POSITIONS.map(() => 50);
  state.vesselFillLevels = VESSEL_POSITIONS.map(() => TARGET_FILL_LEVEL);
  state.lockedVessels = VESSEL_POSITIONS.map(() => false);
  state.droplets = [];
  state.pulseRings = [];
  state.lockFeedback = "";
  state.lockFeedbackIsSuccess = false;
  state.lockFeedbackUntil = 0;

  closeOverlay();
  updateHud();
  canvas.focus({ preventScroll: true });
}

function lockSelectedVessel() {
  const index = state.selectedVesselIndex;
  if (
    state.gameOver ||
    index >= state.currentLevel.vesselCount ||
    state.lockedVessels[index]
  ) {
    return false;
  }

  const difference = Math.abs(state.vesselFillLevels[index] - TARGET_FILL_LEVEL);
  const isSynchronized = difference <= LOCK_TOLERANCE;
  let completionOverlay = null;

  if (isSynchronized) {
    state.lockedVessels[index] = true;
    state.vesselFillLevels[index] = TARGET_FILL_LEVEL;
    state.score += LOCK_SCORE;

    const remainingVessels = getUnlockedVesselIndices();
    if (remainingVessels.length > 0) {
      state.selectedVesselIndex =
        remainingVessels.find((vesselIndex) => vesselIndex > index) ?? remainingVessels[0];
    } else {
      const isFinalLevel = LEVEL_CONFIGS.indexOf(state.currentLevel) === LEVEL_CONFIGS.length - 1;
      completionOverlay = isFinalLevel ? "win" : "levelComplete";
    }

    const targetX = canvas.width * VESSEL_POSITIONS[index];
    const targetY = getVesselTargetY(canvas.height);
    spawnPulseRings(targetX, targetY, colors.gold, {
      count: 3,
      maxRadius: 66,
      lifetime: 0.8,
      stagger: 0.12,
    });
    spawnWaterDroplets(targetX, targetY, 14);
    state.lockFeedback = `VESSEL SYNCHRONIZED +${LOCK_SCORE}`;
  } else {
    state.lockFeedback = `OUT OF SYNC - ${(difference * 100).toFixed(1)}% OFF TARGET`;
    state.stability = Math.max(0, state.stability - 12);
    spawnPulseRings(
      canvas.width * VESSEL_POSITIONS[index],
      getVesselTargetY(canvas.height),
      colors.coral
    );
  }

  state.lockFeedbackIsSuccess = isSynchronized;
  state.lockFeedbackUntil = state.elapsedTime + 1.8;
  updateHud();
  if (state.stability === 0) {
    triggerGameOver();
  } else if (completionOverlay) {
    setOverlayState(completionOverlay);
  }
  return isSynchronized;
}

function getVesselHitIndex(x, y) {
  const deckY = canvas.height * 0.82;
  const pedestalTopY = deckY - canvas.height * 0.13;
  const vesselBottomY = pedestalTopY + 10;
  const vesselTopY = vesselBottomY - canvas.height * 0.15;
  const hitHalfWidth = (canvas.width * 0.105) / 2;

  for (const index of getUnlockedVesselIndices()) {
    const centerX = canvas.width * VESSEL_POSITIONS[index];

    if (
      Math.abs(x - centerX) <= hitHalfWidth &&
      y >= vesselTopY - 8 &&
      y <= deckY + 2
    ) {
      return index;
    }
  }

  return -1;
}

function handleCanvasClick(event) {
  if (state.overlayState !== null || state.gameOver) {
    return;
  }

  const point = getCanvasPoint(event);
  if (!point) {
    return;
  }

  const control = getValveControlHit(point.x, point.y);

  if (control) {
    adjustValve(control.index, control.change);
    canvas.focus({ preventScroll: true });
    return;
  }

  const vesselIndex = getVesselHitIndex(point.x, point.y);

  if (vesselIndex !== -1) {
    state.selectedVesselIndex = vesselIndex;
    canvas.focus({ preventScroll: true });
  }
}

function handleCanvasKeyDown(event) {
  if (state.overlayState !== null || state.gameOver) {
    return;
  }

  const key = event.key.toLowerCase();
  let direction = 0;

  if (key === " " || key === "enter") {
    event.preventDefault();
    lockSelectedVessel();
    return;
  }

  if (key === "arrowup" || key === "w") {
    event.preventDefault();
    adjustValve(state.selectedVesselIndex, 10);
    return;
  }

  if (key === "arrowdown" || key === "s") {
    event.preventDefault();
    adjustValve(state.selectedVesselIndex, -10);
    return;
  }

  if (key === "arrowleft" || key === "a") {
    direction = -1;
  } else if (key === "arrowright" || key === "d" || key === "tab") {
    direction = event.shiftKey ? -1 : 1;
  } else {
    return;
  }

  if (key === "tab") {
    const unlockedVessels = getUnlockedVesselIndices();
    const currentPosition = unlockedVessels.indexOf(state.selectedVesselIndex);
    const leavesCanvas =
      currentPosition >= 0 &&
      (direction > 0
        ? currentPosition === unlockedVessels.length - 1
        : currentPosition === 0);

    if (leavesCanvas) {
      return;
    }
  }

  event.preventDefault();
  selectAdjacentVessel(direction);
}

function handleRestartShortcut(event) {
  if (
    event.key.toLowerCase() !== "r" ||
    event.repeat ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey
  ) {
    return;
  }

  const target = event.target;
  if (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    (target instanceof HTMLElement && target.isContentEditable)
  ) {
    return;
  }

  event.preventDefault();
  restartGame();
}

function updateCanvasCursor(event) {
  const point = getCanvasPoint(event);
  if (!point) {
    canvas.style.cursor = "default";
    return;
  }

  const overValveControl = getValveControlHit(point.x, point.y);
  const overVessel = getVesselHitIndex(point.x, point.y) !== -1;

  canvas.style.cursor = overValveControl || overVessel ? "pointer" : "default";
}

function drawPedestals(width, height, deckY) {
  const pedestalWidth = width * 0.105;

  VESSEL_POSITIONS.slice(0, state.currentLevel.vesselCount).forEach((position, index) => {
    const centerX = width * position;
    const active = index === state.selectedVesselIndex;
    const locked = state.lockedVessels[index];

    drawPedestalHalo(
      centerX,
      deckY,
      pedestalWidth * (active ? 0.82 : 0.7),
      active,
      locked,
      index
    );
    drawStonePedestal(centerX, deckY, height, pedestalWidth, active, locked);
  });
}

function drawLockFeedback(width, height) {
  if (state.elapsedTime >= state.lockFeedbackUntil) {
    return;
  }

  context.save();
  context.globalAlpha = prefersReducedMotion.matches
    ? 1
    : Math.min(1, state.lockFeedbackUntil - state.elapsedTime);
  context.fillStyle = state.lockFeedbackIsSuccess ? colors.gold : colors.ivory;
  context.font = "bold 15px Segoe UI, sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(state.lockFeedback, width / 2, height * 0.18);
  context.restore();
}

function render() {
  const { width, height } = canvas;
  const hideTutorial = state.currentLevel.id !== 1;
  if (tutorialBanner.hidden !== hideTutorial) {
    tutorialBanner.hidden = hideTutorial;
  }

  context.clearRect(0, 0, width, height);
  context.fillStyle = colors.darkPanel;
  context.fillRect(0, 0, width, height);

  drawRadialGlow(width, height);
  drawStarfield(width, height);
  drawColumns(width, height);
  drawDomeRibs(width, height);
  drawAqueductPipes(width, height);
  drawHorizon(width, height);
  const deckY = drawBalconyPlatform(width, height);
  drawBalconyRailings(width, height, deckY);
  drawPedestals(width, height, deckY);
  drawGlassVessels(width, height, deckY);
  drawValveControls(width, height);
  drawEclipseShadow(width, height);
  drawDroplets();
  drawPulseRings();
  drawLockFeedback(width, height);

  context.fillStyle = colors.ivory;
  context.font = "24px Segoe UI, sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.globalAlpha = 0.78;
  context.fillText("Your adventure begins soon", width / 2, height / 2);
  context.globalAlpha = 1;
}

function gameLoop(timestamp) {
  const currentTime = timestamp / 1000;
  const rawDeltaTime =
    state.lastFrameTime === null ? 0 : currentTime - state.lastFrameTime;

  state.deltaTime = Math.min(Math.max(rawDeltaTime, 0), MAX_DELTA_TIME_SECONDS);
  state.lastFrameTime = currentTime;

  update(state.deltaTime);
  render();
  requestAnimationFrame(gameLoop);
}

canvas.addEventListener("click", handleCanvasClick);
canvas.addEventListener("keydown", handleCanvasKeyDown);
canvas.addEventListener("pointermove", updateCanvasCursor);
canvas.addEventListener("pointerleave", () => {
  canvas.style.cursor = "default";
});
document.addEventListener("keydown", handleRestartShortcut);

setOverlayState("start");
updateHud();
restartButton.addEventListener("click", restartGame);
overlayAction.addEventListener("click", handleOverlayAction);
overlayDialog.addEventListener("keydown", (event) => {
  if (event.key !== "Enter" && event.key !== " ") {
    return;
  }

  event.preventDefault();
  if (!event.repeat) {
    overlayAction.click();
  }
});
overlayDialog.addEventListener("cancel", (event) => event.preventDefault());
requestAnimationFrame(gameLoop);
