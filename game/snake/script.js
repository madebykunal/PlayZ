const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const snakeBox = document.getElementById('snake-box');
const scoreDisplay = document.getElementById('score-display');
const scoreValueEl = scoreDisplay.querySelector('span');
const bestValueEl = document.getElementById('best-score');
const startScreen = document.getElementById('start-screen');
const pauseScreen = document.getElementById('pause-screen');
const gameOverScreen = document.getElementById('game-over-screen');
const startButton = document.getElementById('startButton');
const resumeButton = document.getElementById('resumeButton');
const pauseRestartButton = document.getElementById('pauseRestartButton');
const restartButton = document.getElementById('restartButton');
const finalScoreDisplay = document.getElementById('final-score');
const touchControlsContainer = document.getElementById('touch-controls');

let actualSnakeHeadColor = '#e8f046';
const snakeBodyColor = '#2ecc71';

let gridSize = 28;
let tileCountX = 20;
let tileCountY = 20;

let snake = [];
let food = null;
let score = 0;
let bestScore = localStorage.getItem('playzSnakeBest') ? parseInt(localStorage.getItem('playzSnakeBest'), 10) : 0;
let direction = 'RIGHT';
let nextDirection = 'RIGHT';
let gameSpeed = 125;
let gameLoopTimeoutId = null;
let gameRunning = false;
let isPaused = false;
let isGameOver = false;

const INITIAL_SPEED = 125;
const SPEED_INCREMENT = 2;

bestValueEl.textContent = bestScore;

function isTouchDevice() {
  return window.matchMedia('(hover: none) and (pointer: coarse)').matches || window.innerWidth <= 768;
}

function updateColorsFromCSS() {
  try {
    const rootStyle = getComputedStyle(document.documentElement);
    const colorValue = rootStyle.getPropertyValue('--primary-color').trim();
    if (colorValue) actualSnakeHeadColor = colorValue;
  } catch (e) {}
}

function calculateGrid() {
  const gameContainer = document.getElementById('game-container');
  const boxStyle = getComputedStyle(snakeBox);
  const padX = parseFloat(boxStyle.paddingLeft) + parseFloat(boxStyle.paddingRight);
  const padY = parseFloat(boxStyle.paddingTop) + parseFloat(boxStyle.paddingBottom);
  const innerW = Math.max(200, snakeBox.clientWidth - padX);
  const innerH = Math.max(200, snakeBox.clientHeight - padY);

  const showTouch = isTouchDevice() && gameRunning;
  const touchReserve = showTouch ? 106 : 0;

  const availW = Math.max(180, innerW - 4);
  const availH = Math.max(180, innerH - touchReserve - 4);

  const vw = window.innerWidth;
  if (vw <= 480) gridSize = 20;
  else if (vw <= 768) gridSize = 22;
  else gridSize = 28;

  canvas.width = Math.max(gridSize * 8, Math.floor(availW / gridSize) * gridSize);
  canvas.height = Math.max(gridSize * 8, Math.floor(availH / gridSize) * gridSize);

  gameContainer.style.width = `${canvas.width}px`;
  gameContainer.style.height = `${canvas.height}px`;

  tileCountX = Math.max(8, Math.floor(canvas.width / gridSize));
  tileCountY = Math.max(8, Math.floor(canvas.height / gridSize));
}

function initGame() {
  updateColorsFromCSS();
  snake = [{ x: Math.floor(tileCountX / 2), y: Math.floor(tileCountY / 2) }];
  placeFood();
  score = 0;
  direction = 'RIGHT';
  nextDirection = 'RIGHT';
  gameSpeed = INITIAL_SPEED;
  updateScoreDisplay();
  if (gameLoopTimeoutId) {
    clearTimeout(gameLoopTimeoutId);
    gameLoopTimeoutId = null;
  }
}

function placeFood() {
  if (tileCountX <= 0 || tileCountY <= 0) return;
  const occupied = new Set(snake.map((seg) => `${seg.x},${seg.y}`));
  const freeCells = [];
  for (let x = 0; x < tileCountX; x++) {
    for (let y = 0; y < tileCountY; y++) {
      if (!occupied.has(`${x},${y}`)) {
        freeCells.push({ x, y });
      }
    }
  }
  if (freeCells.length === 0) {
    gameOver();
    return;
  }
  food = freeCells[Math.floor(Math.random() * freeCells.length)];
}

function drawGame() {
  if (canvas.width <= 0 || canvas.height <= 0 || tileCountX <= 0 || tileCountY <= 0) {
    return;
  }

  ctx.fillStyle = '#080a0e';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)';
  ctx.lineWidth = 1;
  for (let x = gridSize; x < canvas.width; x += gridSize) {
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, canvas.height);
    ctx.stroke();
  }
  for (let y = gridSize; y < canvas.height; y += gridSize) {
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(canvas.width, y + 0.5);
    ctx.stroke();
  }

  if (gameRunning && snake && snake.length > 0) {
    snake.forEach((segment, index) => {
      ctx.fillStyle = index === 0 ? actualSnakeHeadColor : snakeBodyColor;
      ctx.fillRect(segment.x * gridSize + 1, segment.y * gridSize + 1, gridSize - 2, gridSize - 2);

      if (index === 0) {
        ctx.fillStyle = '#080a0e';
        const eyeSize = Math.max(2, Math.floor(gridSize / 6));
        const eyeOffset = gridSize / 3.5;
        let eye1X;
        let eye1Y;
        let eye2X;
        let eye2Y;
        const segX = segment.x * gridSize;
        const segY = segment.y * gridSize;

        if (direction === 'UP') {
          eye1X = segX + eyeOffset;
          eye1Y = segY + eyeOffset;
          eye2X = segX + gridSize - eyeOffset - eyeSize;
          eye2Y = segY + eyeOffset;
        } else if (direction === 'DOWN') {
          eye1X = segX + eyeOffset;
          eye1Y = segY + gridSize - eyeOffset - eyeSize;
          eye2X = segX + gridSize - eyeOffset - eyeSize;
          eye2Y = segY + gridSize - eyeOffset - eyeSize;
        } else if (direction === 'LEFT') {
          eye1X = segX + eyeOffset;
          eye1Y = segY + eyeOffset;
          eye2X = segX + eyeOffset;
          eye2Y = segY + gridSize - eyeOffset - eyeSize;
        } else {
          eye1X = segX + gridSize - eyeOffset - eyeSize;
          eye1Y = segY + eyeOffset;
          eye2X = segX + gridSize - eyeOffset - eyeSize;
          eye2Y = segY + gridSize - eyeOffset - eyeSize;
        }
        ctx.fillRect(eye1X, eye1Y, eyeSize, eyeSize);
        ctx.fillRect(eye2X, eye2Y, eyeSize, eyeSize);
      }
    });
  }

  if (gameRunning && food) {
    const fx = food.x * gridSize;
    const fy = food.y * gridSize;
    const pad = Math.max(2, Math.floor(gridSize * 0.16));
    const size = gridSize - pad * 2;
    ctx.fillStyle = '#ff4d5a';
    ctx.fillRect(fx + pad, fy + pad + 1, size, size - 1);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(fx + pad + 2, fy + pad + 3, Math.max(2, Math.floor(size * 0.25)), Math.max(2, Math.floor(size * 0.25)));
    ctx.fillStyle = '#2ecc71';
    ctx.fillRect(fx + Math.floor(gridSize * 0.45), fy + Math.max(1, pad - 2), Math.max(3, Math.floor(gridSize * 0.25)), Math.max(2, Math.floor(gridSize * 0.16)));
  }
}

function updateGame() {
  if (!gameRunning || isPaused) return;

  direction = nextDirection;
  let headX = snake[0].x;
  let headY = snake[0].y;

  if (direction === 'UP') headY--;
  if (direction === 'DOWN') headY++;
  if (direction === 'LEFT') headX--;
  if (direction === 'RIGHT') headX++;

  if (headX < 0 || headX >= tileCountX || headY < 0 || headY >= tileCountY) {
    gameOver();
    return;
  }

  for (let i = 1; i < snake.length; i++) {
    if (headX === snake[i].x && headY === snake[i].y) {
      gameOver();
      return;
    }
  }

  snake.unshift({ x: headX, y: headY });

  if (food && headX === food.x && headY === food.y) {
    score++;
    updateScoreDisplay();
    placeFood();
    if (gameSpeed > 60) {
      gameSpeed -= SPEED_INCREMENT;
    }
  } else {
    snake.pop();
  }

  drawGame();
  if (gameRunning && !isPaused) {
    gameLoopTimeoutId = setTimeout(updateGame, gameSpeed);
  }
}

function updateScoreDisplay() {
  scoreValueEl.textContent = score;
  if (score > bestScore) {
    bestScore = score;
    bestValueEl.textContent = bestScore;
    localStorage.setItem('playzSnakeBest', bestScore);
  }
}

function updateTouchControlsVisibility() {
  if (isTouchDevice() && gameRunning) {
    touchControlsContainer.style.display = 'grid';
  } else {
    touchControlsContainer.style.display = 'none';
  }
}

function setPausedState(nextPaused) {
  if (!gameRunning || isGameOver) return;
  isPaused = !!nextPaused;
  pauseScreen.style.display = isPaused ? 'flex' : 'none';
  if (window.PlayZShell) {
    window.PlayZShell.setPaused(isPaused);
  }
  if (isPaused) {
    if (gameLoopTimeoutId) {
      clearTimeout(gameLoopTimeoutId);
      gameLoopTimeoutId = null;
    }
  } else {
    gameLoopTimeoutId = setTimeout(updateGame, gameSpeed);
  }
}

function togglePause() {
  if (!gameRunning || isGameOver) return;
  setPausedState(!isPaused);
}

function startGameFlow() {
  gameRunning = true;
  isPaused = false;
  isGameOver = false;
  startScreen.style.display = 'none';
  pauseScreen.style.display = 'none';
  gameOverScreen.style.display = 'none';
  if (window.PlayZShell) {
    window.PlayZShell.setPaused(false);
  }
  updateTouchControlsVisibility();
  calculateGrid();
  initGame();
  drawGame();
  gameLoopTimeoutId = setTimeout(updateGame, gameSpeed);
}

function gameOver() {
  gameRunning = false;
  isPaused = false;
  isGameOver = true;
  if (gameLoopTimeoutId) {
    clearTimeout(gameLoopTimeoutId);
    gameLoopTimeoutId = null;
  }
  pauseScreen.style.display = 'none';
  if (window.PlayZShell) {
    window.PlayZShell.setPaused(false);
  }
  finalScoreDisplay.textContent = score;
  gameOverScreen.style.display = 'flex';
  updateTouchControlsVisibility();
}

function setDirection(dir) {
  if (!gameRunning || isPaused) return;
  if (dir === 'UP' && direction !== 'DOWN') nextDirection = 'UP';
  else if (dir === 'DOWN' && direction !== 'UP') nextDirection = 'DOWN';
  else if (dir === 'LEFT' && direction !== 'RIGHT') nextDirection = 'LEFT';
  else if (dir === 'RIGHT' && direction !== 'LEFT') nextDirection = 'RIGHT';
}

function handleKeyPress(e) {
  const key = e.key;
  if (key === 'Escape' || key === 'p' || key === 'P') {
    if (gameRunning && !isGameOver) {
      e.preventDefault();
      togglePause();
    }
    return;
  }

  if (!gameRunning && (startScreen.style.display !== 'none' || gameOverScreen.style.display === 'flex')) {
    if (key === 'Enter' || key === ' ') {
      e.preventDefault();
      startGameFlow();
    }
    return;
  }
  if (!gameRunning || isPaused) return;

  if (key.startsWith('Arrow')) e.preventDefault();
  if (key === 'ArrowUp') setDirection('UP');
  else if (key === 'ArrowDown') setDirection('DOWN');
  else if (key === 'ArrowLeft') setDirection('LEFT');
  else if (key === 'ArrowRight') setDirection('RIGHT');
}

startButton.addEventListener('click', startGameFlow);
restartButton.addEventListener('click', startGameFlow);
resumeButton.addEventListener('click', () => setPausedState(false));
pauseRestartButton.addEventListener('click', startGameFlow);
document.addEventListener('keydown', handleKeyPress);

if (window.PlayZShell) {
  window.PlayZShell.setPauseHandler(togglePause);
}
document.addEventListener('playz:pause-toggle', togglePause);

document.addEventListener('visibilitychange', () => {
  if (document.hidden && gameRunning && !isPaused) {
    setPausedState(true);
  }
});

document.getElementById('btn-up').addEventListener('pointerdown', (e) => {
  e.preventDefault();
  setDirection('UP');
});
document.getElementById('btn-down').addEventListener('pointerdown', (e) => {
  e.preventDefault();
  setDirection('DOWN');
});
document.getElementById('btn-left').addEventListener('pointerdown', (e) => {
  e.preventDefault();
  setDirection('LEFT');
});
document.getElementById('btn-right').addEventListener('pointerdown', (e) => {
  e.preventDefault();
  setDirection('RIGHT');
});

let touchStartX = 0;
let touchStartY = 0;
canvas.addEventListener(
  'touchstart',
  (e) => {
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
  },
  { passive: true }
);
canvas.addEventListener(
  'touchmove',
  (e) => {
    if (!gameRunning || isPaused) return;
    e.preventDefault();
    const dx = e.touches[0].clientX - touchStartX;
    const dy = e.touches[0].clientY - touchStartY;
    if (Math.abs(dx) < 18 && Math.abs(dy) < 18) return;
    if (Math.abs(dx) > Math.abs(dy)) {
      setDirection(dx > 0 ? 'RIGHT' : 'LEFT');
    } else {
      setDirection(dy > 0 ? 'DOWN' : 'UP');
    }
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
  },
  { passive: false }
);

let resizeTimeout;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimeout);
  resizeTimeout = setTimeout(() => {
    const oldTilesX = tileCountX;
    const oldTilesY = tileCountY;
    updateTouchControlsVisibility();
    calculateGrid();

    if (gameRunning && snake && snake.length > 0) {
      if (oldTilesX > 0 && oldTilesY > 0) {
        snake.forEach((segment) => {
          segment.x = Math.max(0, Math.min(Math.round(segment.x * (tileCountX / oldTilesX)), tileCountX - 1));
          segment.y = Math.max(0, Math.min(Math.round(segment.y * (tileCountY / oldTilesY)), tileCountY - 1));
        });
        if (food) {
          food.x = Math.max(0, Math.min(Math.round(food.x * (tileCountX / oldTilesX)), tileCountX - 1));
          food.y = Math.max(0, Math.min(Math.round(food.y * (tileCountY / oldTilesY)), tileCountY - 1));
        }
      }
    }
    drawGame();
  }, 100);
});

updateTouchControlsVisibility();
calculateGrid();
updateColorsFromCSS();
drawGame();
