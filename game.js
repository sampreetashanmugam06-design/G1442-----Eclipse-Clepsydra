"use strict";

const canvas = document.querySelector("#game-canvas");
const context = canvas.getContext("2d");
const introModal = document.querySelector("#intro-modal");
const palette = getComputedStyle(document.documentElement);

function draw() {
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

introModal.showModal();
draw();
