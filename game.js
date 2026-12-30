"use strict";

const canvas = document.querySelector("#game-canvas");
const context = canvas.getContext("2d");
const introModal = document.querySelector("#intro-modal");

function draw() {
  const { width, height } = canvas;

  context.clearRect(0, 0, width, height);
  context.fillStyle = "#11182a";
  context.fillRect(0, 0, width, height);

  context.fillStyle = "#c7d2fe";
  context.font = "24px Segoe UI, sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText("Your adventure begins soon", width / 2, height / 2);
}

introModal.showModal();
draw();
