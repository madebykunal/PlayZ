const gameGrid = document.getElementById('game-grid');
const levelValue = document.getElementById('level-value');
const scoreValue = document.getElementById('score-value');
const clicksValue = document.getElementById('clicks-value');
const bestValue = document.getElementById('best-value');
const startScreen = document.getElementById('start-screen');
const startButton = document.getElementById('start-button');
const pauseScreen = document.getElementById('pause-screen');
const resumeButton = document.getElementById('resume-button');
const pauseRestartButton = document.getElementById('pause-restart-button');
const gameOverScreen = document.getElementById('game-over-screen');
const finalScoreValue = document.getElementById('final-score-value');
const finalBestValue = document.getElementById('final-best-value');
const nextLevelButton = document.getElementById('next-level-button');
const restartButton = document.getElementById('restart-button');
const gameOverTitle = document.getElementById('game-over-title');

const BLOOM_STAGES = 3;
const STORAGE_KEY = 'playzBloomBest';

let currentLevel = 1;
let score = 0;
let bestScore = Number(localStorage.getItem(STORAGE_KEY)) || 0;
let gridCols = 8;
let gridRows = 8;
let clicksLeft = 0;
let bloomDurationPerStage = 140;

let pixels = [];
let activeBlooms = [];
let isGameRunning = false;
let isPaused = false;
let rafId = null;
let lastTimestamp = 0;

bestValue.textContent = bestScore;

function computeGridDimensions(level) {
  const width = gameGrid.clientWidth || window.innerWidth;
  const height = gameGrid.clientHeight || window.innerHeight;
  const base = Math.min(10, 6 + Math.floor((level - 1) / 2));

  if (width >= height) {
    gridRows = base;
    gridCols = Math.min(18, Math.max(base, Math.round(base * (width / Math.max(1, height)))));
  } else {
    gridCols = base;
    gridRows = Math.min(18, Math.max(base, Math.round(base * (height / Math.max(1, width)))));
  }
}

function createGrid() {
  gameGrid.innerHTML = '';
  gameGrid.style.gridTemplateColumns = `repeat(${gridCols}, 1fr)`;
  gameGrid.style.gridTemplateRows = `repeat(${gridRows}, 1fr)`;

  pixels = [];
  const total = gridCols * gridRows;
  for (let i = 0; i < total; i++) {
    const pixel = document.createElement('div');
    pixel.className = 'pixel';
    pixel.dataset.index = i;
    pixel.dataset.row = Math.floor(i / gridCols);
    pixel.dataset.col = i % gridCols;
    pixel.dataset.state = 'idle';
    pixel.addEventListener('pointerdown', handlePixelClick);
    gameGrid.appendChild(pixel);
    pixels.push(pixel);
  }
}

function stopLoop() {
  if (rafId) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
}

function ensureLoop() {
  if (!rafId && isGameRunning && !isPaused && activeBlooms.length > 0) {
    lastTimestamp = performance.now();
    rafId = requestAnimationFrame(bloomLoop);
  }
}

function startGame(level = 1) {
  stopLoop();
  activeBlooms = [];
  currentLevel = level;
  isPaused = false;
  isGameRunning = true;
  levelValue.textContent = currentLevel;

  if (level === 1) {
    score = 0;
  }
  scoreValue.textContent = score;

  computeGridDimensions(currentLevel);
  const totalCells = gridCols * gridRows;
  clicksLeft = Math.max(3, Math.ceil(totalCells * 0.04 + (currentLevel - 1) * 0.25));
  clicksValue.textContent = clicksLeft;

  bloomDurationPerStage = Math.max(55, 135 - (currentLevel - 1) * 8);

  createGrid();
  startScreen.classList.add('hidden');
  pauseScreen.classList.add('hidden');
  gameOverScreen.classList.add('hidden');

  if (window.PlayZShell) {
    window.PlayZShell.setPaused(false);
    window.PlayZShell.setPauseVisible(true);
  }
}

function endGame(isGameOver = false) {
  stopLoop();
  isGameRunning = false;
  isPaused = false;

  if (score > bestScore) {
    bestScore = score;
    localStorage.setItem(STORAGE_KEY, String(bestScore));
    bestValue.textContent = bestScore;
  }

  finalScoreValue.textContent = score;
  finalBestValue.textContent = bestScore;
  gameOverScreen.classList.remove('hidden');

  if (isGameOver) {
    gameOverTitle.textContent = 'GAME OVER!';
    nextLevelButton.classList.add('hidden');
    restartButton.classList.remove('hidden');
  } else {
    gameOverTitle.textContent = 'LEVEL COMPLETE!';
    nextLevelButton.classList.remove('hidden');
    restartButton.classList.add('hidden');
  }

  if (window.PlayZShell) {
    window.PlayZShell.setPaused(false);
    window.PlayZShell.setPauseVisible(false);
  }
}

function togglePause(forcePause) {
  if (!isGameRunning) return;
  const nextPaused = typeof forcePause === 'boolean' ? forcePause : !isPaused;
  if (nextPaused === isPaused) return;

  isPaused = nextPaused;
  pauseScreen.classList.toggle('hidden', !isPaused);

  if (window.PlayZShell) {
    window.PlayZShell.setPaused(isPaused);
  }

  if (isPaused) {
    stopLoop();
  } else {
    ensureLoop();
  }
}

function handlePixelClick(event) {
  event.preventDefault();
  if (!isGameRunning || isPaused) return;
  const pixel = event.currentTarget;

  if (pixel.dataset.state === 'idle' && clicksLeft > 0) {
    startBloom(pixel);
    updateScore(10);
    clicksLeft--;
    clicksValue.textContent = clicksLeft;
    ensureLoop();
  }
}

function startBloom(pixel) {
  if (!pixel || pixel.dataset.state !== 'idle') return;
  pixel.dataset.state = 'blooming-1';
  pixel.classList.remove('cleared');
  pixel.classList.add('blooming-1');
  activeBlooms.push({ pixel, stage: 1, elapsed: 0 });
}

function triggerNeighbors(pixel) {
  const row = parseInt(pixel.dataset.row, 10);
  const col = parseInt(pixel.dataset.col, 10);

  const neighbors = [
    { r: row - 1, c: col },
    { r: row + 1, c: col },
    { r: row, c: col - 1 },
    { r: row, c: col + 1 }
  ];

  neighbors.forEach((pos) => {
    if (pos.r >= 0 && pos.r < gridRows && pos.c >= 0 && pos.c < gridCols) {
      const neighborPixel = pixels[pos.r * gridCols + pos.c];
      if (neighborPixel && neighborPixel.dataset.state === 'idle') {
        startBloom(neighborPixel);
        updateScore(5);
      }
    }
  });
}

function updateScore(points) {
  score += points;
  scoreValue.textContent = score;
  if (score > bestScore) {
    bestScore = score;
    localStorage.setItem(STORAGE_KEY, String(bestScore));
    bestValue.textContent = bestScore;
  }
}

function checkWinCondition() {
  if (!isGameRunning || activeBlooms.length > 0) return;

  const allCleared = pixels.every((pixel) => pixel.dataset.state === 'cleared');
  if (allCleared) {
    endGame(false);
  } else if (clicksLeft <= 0) {
    endGame(true);
  }
}

function bloomLoop(timestamp) {
  if (!isGameRunning || isPaused) {
    rafId = null;
    return;
  }

  const dt = Math.min(timestamp - lastTimestamp, 60);
  lastTimestamp = timestamp;

  const currentCount = activeBlooms.length;
  for (let i = currentCount - 1; i >= 0; i--) {
    const entry = activeBlooms[i];
    entry.elapsed += dt;

    while (entry.elapsed >= bloomDurationPerStage) {
      entry.elapsed -= bloomDurationPerStage;
      entry.stage++;

      if (entry.stage <= BLOOM_STAGES) {
        entry.pixel.dataset.state = `blooming-${entry.stage}`;
        entry.pixel.classList.remove('blooming-1', 'blooming-2', 'blooming-3');
        entry.pixel.classList.add(`blooming-${entry.stage}`);
      } else {
        entry.pixel.dataset.state = 'cleared';
        entry.pixel.classList.remove('blooming-1', 'blooming-2', 'blooming-3');
        entry.pixel.classList.add('cleared');
        activeBlooms.splice(i, 1);
        triggerNeighbors(entry.pixel);
        break;
      }
    }
  }

  if (activeBlooms.length > 0) {
    rafId = requestAnimationFrame(bloomLoop);
  } else {
    rafId = null;
    checkWinCondition();
  }
}

startButton.addEventListener('click', () => startGame(1));
resumeButton.addEventListener('click', () => togglePause(false));
pauseRestartButton.addEventListener('click', () => startGame(1));
nextLevelButton.addEventListener('click', () => startGame(currentLevel + 1));
restartButton.addEventListener('click', () => startGame(1));

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
    if (isGameRunning) {
      e.preventDefault();
      togglePause();
    }
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && isGameRunning && !isPaused) {
    togglePause(true);
  }
});

window.addEventListener('DOMContentLoaded', () => {
  computeGridDimensions(1);
  createGrid();
  if (window.PlayZShell) {
    window.PlayZShell.setPauseHandler(() => togglePause());
    window.PlayZShell.setPauseVisible(false);
  }
});
