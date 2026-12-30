"use strict";

const canvas = document.querySelector("#game-canvas");
if (!(canvas instanceof HTMLCanvasElement)) {
  throw new Error("The game canvas could not be found.");
}

const context = canvas.getContext("2d");
if (!context) {
  throw new Error("A 2D canvas context could not be initialized.");
}

const introModal = document.querySelector("#intro-modal");
const palette = getComputedStyle(document.documentElement);
const MAX_DELTA_TIME_SECONDS = 0.05;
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
const state = {
  deltaTime: 0,
  elapsedTime: 0,
  lastFrameTime: null,
};

function update(deltaTime) {
  state.elapsedTime += deltaTime;
}

function render() {
  const { width, height } = canvas;

  context.clearRect(0, 0, width, height);
  context.fillStyle = palette.getPropertyValue("--color-dark-panel").trim();
  context.fillRect(0, 0, width, height);

  context.fillStyle = palette.getPropertyValue("--color-ivory").trim();
  context.font = "24px Segoe UI, sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText("Your adventure begins soon", width / 2, height / 2);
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

introModal.showModal();
requestAnimationFrame(gameLoop);
