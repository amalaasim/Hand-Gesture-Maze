import { HandTrackerController } from "./handTracking.js";
import { generateMaze } from "./maze.js";
import { findShortestPath, mapPointerToGridCell } from "./pathfinding.js";

const GRID_ROWS = 9;
const GRID_COLS = 18;
const TARGET_REFRESH_MS = 1000 / 60;
const PLAYER_STEP_MS = 80;

const canvas = document.querySelector("#maze-canvas");
const context = canvas.getContext("2d");
const video = document.querySelector("#camera");
const stage = document.querySelector(".stage");

const toggleGameButton = document.querySelector("#toggle-game");
const startCameraButton = document.querySelector("#start-camera");
const stopCameraButton = document.querySelector("#stop-camera");
const regenerateMazeButton = document.querySelector("#regen-maze");
const smoothingSlider = document.querySelector("#smoothing");
const deadZoneSlider = document.querySelector("#dead-zone");
const overlayToggle = document.querySelector("#show-overlay");
const trackingStatus = document.querySelector("#tracking-status");
const routeStatus = document.querySelector("#route-status");

let maze = generateMaze(GRID_ROWS, GRID_COLS);
let player = { ...maze.start };
let targetCell = { ...maze.exit };
let fingerInput = { x: 0.5, y: 0.5, present: false, confidence: 0 };
let routeToTarget = findShortestPath(maze, player, targetCell);
let lastTargetUpdate = 0;
let lastPlayerStep = 0;
let keyboardMode = false;
let gameRunning = false;
let cameraActive = false;

function updateRouteStatus() {
  if (routeToTarget.length === 0) {
    routeStatus.textContent = "No route found to the current target.";
    return;
  }

  routeStatus.textContent = `Path length: ${Math.max(0, routeToTarget.length - 1)} steps. Target cell (${targetCell.row + 1}, ${targetCell.col + 1}).`;
}

function reroute() {
  routeToTarget = findShortestPath(maze, player, targetCell);
  updateRouteStatus();
}

function regenerateMaze() {
  maze = generateMaze(GRID_ROWS, GRID_COLS);
  player = { ...maze.start };
  targetCell = { ...maze.exit };
  reroute();
}

function updateTargetFromInput() {
  const nextTarget = mapPointerToGridCell(fingerInput, maze, targetCell);
  if (nextTarget.row === targetCell.row && nextTarget.col === targetCell.col) {
    return;
  }

  targetCell = nextTarget;
  reroute();
}

function stepPlayerTowardTarget() {
  if (routeToTarget.length <= 1) {
    return;
  }

  player = routeToTarget[1];
  reroute();
}

const tracker = new HandTrackerController(video, (state) => {
  fingerInput = state;

  if (!gameRunning) {
    return;
  }

  if (!state.present) {
    trackingStatus.textContent = keyboardMode
      ? "Hand lost. Mouse and arrow keys remain active."
      : "Tracking paused. Use the camera, mouse, or arrow keys.";
    return;
  }

  keyboardMode = false;
  trackingStatus.textContent = `Tracking fingertip. Confidence ${(state.confidence * 100).toFixed(0)}%.`;
});

function syncControlStates() {
  toggleGameButton.textContent = gameRunning ? "Stop game" : "Start game";
  regenerateMazeButton.disabled = !gameRunning;
  startCameraButton.disabled = !gameRunning || cameraActive;
  stopCameraButton.disabled = !gameRunning || !cameraActive;
}

async function startCameraTracking() {
  trackingStatus.textContent = "Requesting camera permission…";

  try {
    await tracker.start();
    cameraActive = true;
    trackingStatus.textContent = "Camera active. Point to move the live target through the maze.";
  } catch (error) {
    cameraActive = false;
    trackingStatus.textContent = `Camera unavailable: ${error.message}. Mouse and keyboard fallback remain active.`;
  }

  syncControlStates();
}

function stopCameraTracking(statusMessage) {
  if (cameraActive) {
    tracker.stop();
  }

  cameraActive = false;
  if (statusMessage) {
    trackingStatus.textContent = statusMessage;
  }
  syncControlStates();
}

async function startGame() {
  gameRunning = true;
  lastTargetUpdate = performance.now();
  lastPlayerStep = performance.now();
  trackingStatus.textContent = "Game running. Starting camera if available…";
  syncControlStates();
  await startCameraTracking();
}

function stopGame() {
  gameRunning = false;
  fingerInput = { x: fingerInput.x, y: fingerInput.y, present: false, confidence: 0 };
  stopCameraTracking("Game paused. Press Start game to resume everything.");
}

function cellSize() {
  return Math.min(canvas.width / maze.cols, canvas.height / maze.rows);
}

function drawMaze() {
  const size = cellSize();
  context.clearRect(0, 0, canvas.width, canvas.height);

  context.fillStyle = "rgba(7, 17, 31, 0.72)";
  context.fillRect(0, 0, canvas.width, canvas.height);

  context.strokeStyle = "rgba(160, 210, 255, 0.75)";
  context.lineWidth = 4;
  context.lineCap = "round";

  for (let row = 0; row < maze.rows; row += 1) {
    for (let col = 0; col < maze.cols; col += 1) {
      const x = col * size;
      const y = row * size;
      const walls = maze.cells[row][col].walls;

      if (walls.top) {
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(x + size, y);
        context.stroke();
      }
      if (walls.right) {
        context.beginPath();
        context.moveTo(x + size, y);
        context.lineTo(x + size, y + size);
        context.stroke();
      }
      if (walls.bottom) {
        context.beginPath();
        context.moveTo(x, y + size);
        context.lineTo(x + size, y + size);
        context.stroke();
      }
      if (walls.left) {
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(x, y + size);
        context.stroke();
      }
    }
  }

  if (routeToTarget.length > 1) {
    context.beginPath();
    routeToTarget.forEach((step, index) => {
      const px = step.col * size + size / 2;
      const py = step.row * size + size / 2;
      if (index === 0) {
        context.moveTo(px, py);
      } else {
        context.lineTo(px, py);
      }
    });
    context.strokeStyle = "#5ca6ff";
    context.lineWidth = Math.max(5, size * 0.18);
    context.stroke();
  }

  drawMarker(targetCell, size, "#3ce0b6", 0.28);
  drawMarker(player, size, "#ff8a3d", 0.24);
  drawFingerIndicator(size);
}

function drawMarker(pos, size, color, insetFactor) {
  context.fillStyle = color;
  context.beginPath();
  context.roundRect(
    pos.col * size + size * insetFactor,
    pos.row * size + size * insetFactor,
    size * (1 - insetFactor * 2),
    size * (1 - insetFactor * 2),
    size * 0.16
  );
  context.fill();
}

function drawFingerIndicator(size) {
  const clampedX = Math.min(1, Math.max(0, fingerInput.x));
  const clampedY = Math.min(1, Math.max(0, fingerInput.y));
  const x = clampedX * canvas.width;
  const y = clampedY * canvas.height;

  context.save();
  context.strokeStyle = "#ff5f79";
  context.lineWidth = 2;
  context.beginPath();
  context.arc(x, y, Math.max(8, size * 0.18), 0, Math.PI * 2);
  context.stroke();
  context.restore();
}

function animate(now) {
  if (gameRunning && now - lastTargetUpdate >= TARGET_REFRESH_MS) {
    updateTargetFromInput();
    lastTargetUpdate = now;
  }

  if (gameRunning && now - lastPlayerStep >= PLAYER_STEP_MS) {
    stepPlayerTowardTarget();
    lastPlayerStep = now;
  }

  drawMaze();
  requestAnimationFrame(animate);
}

function moveByKeyboard(dr, dc) {
  keyboardMode = true;
  trackingStatus.textContent = "Keyboard target control active. Camera tracking can resume at any time.";

  fingerInput.present = false;
  targetCell = {
    row: Math.max(0, Math.min(maze.rows - 1, targetCell.row + dr)),
    col: Math.max(0, Math.min(maze.cols - 1, targetCell.col + dc))
  };
  reroute();
}

function pointerToNormalized(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)),
    y: Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height))
  };
}

canvas.addEventListener("pointermove", (event) => {
  if (!gameRunning) {
    return;
  }

  if (event.buttons === 0 && event.pointerType !== "mouse") {
    return;
  }

  keyboardMode = true;
  const normalized = pointerToNormalized(event);
  fingerInput = {
    ...normalized,
    present: true,
    confidence: 1
  };
  trackingStatus.textContent = "Mouse fallback active. Move the target and the player will chase it.";
});

window.addEventListener("keydown", (event) => {
  if (!gameRunning) {
    return;
  }

  if (event.key === "ArrowUp") {
    moveByKeyboard(-1, 0);
  } else if (event.key === "ArrowRight") {
    moveByKeyboard(0, 1);
  } else if (event.key === "ArrowDown") {
    moveByKeyboard(1, 0);
  } else if (event.key === "ArrowLeft") {
    moveByKeyboard(0, -1);
  }
});

toggleGameButton.addEventListener("click", async () => {
  if (gameRunning) {
    stopGame();
  } else {
    await startGame();
  }
});

startCameraButton.addEventListener("click", async () => {
  await startCameraTracking();
});

stopCameraButton.addEventListener("click", () => {
  stopCameraTracking("Camera stopped. Mouse and arrow keys can still move the target.");
});

regenerateMazeButton.addEventListener("click", () => {
  regenerateMaze();
});

smoothingSlider.addEventListener("input", (event) => {
  tracker.setSmoothing(event.target.value);
});

deadZoneSlider.addEventListener("input", (event) => {
  tracker.setDeadZone(event.target.value);
});

overlayToggle.addEventListener("change", (event) => {
  stage.classList.toggle("no-overlay", !event.target.checked);
});

regenerateMaze();
updateRouteStatus();
syncControlStates();
requestAnimationFrame(animate);
