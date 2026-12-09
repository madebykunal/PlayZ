const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const scoreDisplay = document.getElementById('score');
const bestScoreDisplay = document.getElementById('best-score');
const finalScoreDisplay = document.getElementById('final-score');
const finalBestDisplay = document.getElementById('final-best');
const startScreen = document.getElementById('start-screen');
const pauseScreen = document.getElementById('pause-screen');
const gameOverDisplay = document.getElementById('game-over');
const startButton = document.getElementById('start-button');
const resumeButton = document.getElementById('resume-button');
const pauseRestartButton = document.getElementById('pause-restart-button');
const restartButton = document.getElementById('restart-button');
const gameContainer = document.getElementById('game-container');

const STORAGE_KEY = 'playzRunnerBest';

let gameState = 'start';
let gameSpeed = 6;
let baseGameSpeed = 6;
let speedIncreaseRate = 0.0025;
let score = 0;
let highScore = Number(localStorage.getItem(STORAGE_KEY)) || 0;
let isJumping = false;
let gravity = 0.7;
let jumpVelocity = -12;
let obstacleTimer = 0;
let obstacleInterval = 90;
const minObstacleInterval = 46;
const obstacleIntervalDecreaseRate = 0.4;
let obstacles = [];
let groundParticles = [];
let stars = [];
let pixelSize = 6;
let frameTick = 0;
let rafId = null;
let lastTimestamp = 0;

const COLORS = {
  background: '#0d1017',
  ground: '#1a202c',
  character: '#e8f046',
  characterEye: '#101218',
  obstacle: '#ff4d5a',
  obstacleHighlight: '#ff8a93',
  particles: ['#2d3748', '#3e4c63', '#52637d']
};

const character = {
  x: 64,
  y: 0,
  width: 24,
  height: 36,
  velocityY: 0
};

function formatScore(value) {
  return value.toString().padStart(4, '0');
}

bestScoreDisplay.textContent = formatScore(highScore);

function initStars() {
  stars = [];
  for (let i = 0; i < 36; i++) {
    stars.push({
      rx: Math.random(),
      ry: Math.random() * 0.74,
      size: Math.random() > 0.7 ? 3 : 2,
      speed: 0.00014 + Math.random() * 0.00022
    });
  }
}

function getGroundHeight() {
  return Math.max(72, Math.floor(canvas.height * 0.22));
}

function getObstacleTypes() {
  return [
    { width: pixelSize * 3, height: pixelSize * 6 },
    { width: pixelSize * 5, height: pixelSize * 3 },
    { width: pixelSize * 4, height: pixelSize * 5 }
  ];
}

function setInitialPosition() {
  const groundHeight = getGroundHeight();
  character.y = canvas.height - groundHeight - character.height;
}

function resizeCanvas() {
  const w = gameContainer.clientWidth;
  const h = gameContainer.clientHeight;
  if (w <= 0 || h <= 0) return;

  canvas.width = w;
  canvas.height = h;
  pixelSize = Math.max(5, Math.min(11, Math.round(Math.min(w, h * 1.3) / 88)));
  gravity = pixelSize * 0.11;
  jumpVelocity = -pixelSize * 1.82;
  baseGameSpeed = Math.max(5.5, w * 0.0062);
  speedIncreaseRate = baseGameSpeed * 0.00042;
  if (gameState !== 'playing' && gameState !== 'paused') {
    gameSpeed = baseGameSpeed;
  }

  character.x = Math.max(36, Math.floor(w * 0.1));
  character.width = pixelSize * 4;
  character.height = pixelSize * 6;

  const groundHeight = getGroundHeight();
  for (const obs of obstacles) {
    obs.y = canvas.height - groundHeight - obs.height;
  }

  if (!isJumping) {
    setInitialPosition();
  }
  drawScene();
}

function drawCharacter() {
  ctx.fillStyle = COLORS.character;
  if (isJumping) {
    ctx.fillRect(character.x, character.y + pixelSize, pixelSize * 4, pixelSize * 5);
    ctx.fillStyle = COLORS.characterEye;
    ctx.fillRect(character.x + pixelSize * 2.5, character.y + pixelSize * 2, pixelSize, pixelSize);
  } else if (Math.floor(frameTick / 7) % 2 === 0) {
    ctx.fillRect(character.x, character.y, pixelSize * 4, pixelSize * 4);
    ctx.fillRect(character.x + pixelSize * 0.6, character.y + pixelSize * 4, pixelSize * 1.2, pixelSize * 2);
    ctx.fillRect(character.x + pixelSize * 2.4, character.y + pixelSize * 4, pixelSize * 1.2, pixelSize);
    ctx.fillStyle = COLORS.characterEye;
    ctx.fillRect(character.x + pixelSize * 2.5, character.y + pixelSize, pixelSize, pixelSize);
  } else {
    ctx.fillRect(character.x, character.y + pixelSize * 0.5, pixelSize * 4, pixelSize * 4);
    ctx.fillRect(character.x + pixelSize * 0.6, character.y + pixelSize * 4.5, pixelSize * 1.2, pixelSize);
    ctx.fillRect(character.x + pixelSize * 2.4, character.y + pixelSize * 4.5, pixelSize * 1.2, pixelSize * 1.5);
    ctx.fillStyle = COLORS.characterEye;
    ctx.fillRect(character.x + pixelSize * 2.5, character.y + pixelSize * 1.5, pixelSize, pixelSize);
  }
}

function drawObstacle(obstacle) {
  ctx.fillStyle = COLORS.obstacle;
  ctx.fillRect(obstacle.x, obstacle.y, obstacle.width, obstacle.height);
  ctx.fillStyle = COLORS.obstacleHighlight;
  ctx.fillRect(obstacle.x, obstacle.y, obstacle.width, Math.max(2, Math.floor(pixelSize * 0.5)));
}

function createGroundParticles() {
  const groundHeight = getGroundHeight();
  const groundY = canvas.height - groundHeight;
  for (let i = 0; i < 3; i++) {
    groundParticles.push({
      x: canvas.width,
      y: groundY + pixelSize + Math.random() * Math.max(8, groundHeight - pixelSize * 2),
      size: (Math.floor(Math.random() * 2) + 1) * Math.max(2, Math.floor(pixelSize / 2)),
      speed: gameSpeed * (0.4 + Math.random() * 0.4),
      color: COLORS.particles[Math.floor(Math.random() * COLORS.particles.length)]
    });
  }
}

function updateGroundParticles(dt) {
  for (let i = groundParticles.length - 1; i >= 0; i--) {
    const particle = groundParticles[i];
    particle.x -= particle.speed * dt;
    ctx.fillStyle = particle.color;
    ctx.fillRect(particle.x, particle.y, particle.size, particle.size);
    if (particle.x + particle.size < 0) {
      groundParticles.splice(i, 1);
    }
  }
  if (Math.floor(frameTick) % 12 === 0 && groundParticles.length < 48) {
    createGroundParticles();
  }
}

function drawBackground(dt) {
  ctx.fillStyle = COLORS.background;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
  for (const star of stars) {
    star.rx -= star.speed * dt;
    if (star.rx < 0) star.rx = 1;
    ctx.fillRect(star.rx * canvas.width, star.ry * canvas.height, star.size, star.size);
  }

  const groundHeight = getGroundHeight();
  ctx.fillStyle = COLORS.ground;
  ctx.fillRect(0, canvas.height - groundHeight, canvas.width, groundHeight);

  ctx.fillStyle = 'rgba(232, 240, 70, 0.72)';
  ctx.fillRect(0, canvas.height - groundHeight, canvas.width, Math.max(3, Math.floor(pixelSize * 0.5)));
}

function update(dt) {
  frameTick += dt;
  gameSpeed += speedIncreaseRate * dt;

  character.velocityY += gravity * dt;
  character.y += character.velocityY * dt;

  const groundHeight = getGroundHeight();
  const groundLevel = canvas.height - groundHeight - character.height;
  if (character.y >= groundLevel) {
    character.y = groundLevel;
    character.velocityY = 0;
    isJumping = false;
  }

  for (let i = obstacles.length - 1; i >= 0; i--) {
    const obs = obstacles[i];
    obs.x -= gameSpeed * dt;
    if (obs.x + obs.width <= 0) {
      obstacles.splice(i, 1);
    }
  }

  obstacleTimer += dt;
  if (obstacleTimer >= obstacleInterval) {
    const types = getObstacleTypes();
    const obsType = types[Math.floor(Math.random() * types.length)];
    const groundObstacleY = canvas.height - groundHeight - obsType.height;
    obstacles.push({
      x: canvas.width,
      y: groundObstacleY,
      width: obsType.width,
      height: obsType.height
    });
    obstacleTimer = 0;
    obstacleInterval = Math.max(minObstacleInterval, obstacleInterval - obstacleIntervalDecreaseRate);
  }

  const pad = Math.max(2, Math.floor(pixelSize * 0.35));
  for (const obstacle of obstacles) {
    if (
      character.x + pad < obstacle.x + obstacle.width &&
      character.x + character.width - pad > obstacle.x &&
      character.y + pad < obstacle.y + obstacle.height &&
      character.y + character.height - pad > obstacle.y
    ) {
      triggerGameOver();
      return;
    }
  }

  score += dt;
  const currentScore = Math.floor(score / 6);
  scoreDisplay.textContent = formatScore(currentScore);
  if (currentScore > highScore) {
    highScore = currentScore;
    bestScoreDisplay.textContent = formatScore(highScore);
  }
}

function drawScene() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawBackground(0);
  for (const p of groundParticles) {
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x, p.y, p.size, p.size);
  }
  drawCharacter();
  obstacles.forEach(drawObstacle);
}

function triggerGameOver() {
  gameState = 'gameOver';
  if (rafId) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
  const finalScore = Math.floor(score / 6);
  if (finalScore >= highScore) {
    highScore = finalScore;
    localStorage.setItem(STORAGE_KEY, String(highScore));
    bestScoreDisplay.textContent = formatScore(highScore);
  }
  finalScoreDisplay.textContent = formatScore(finalScore);
  finalBestDisplay.textContent = formatScore(highScore);
  gameOverDisplay.classList.remove('hidden');

  if (window.PlayZShell) {
    window.PlayZShell.setPaused(false);
    window.PlayZShell.setPauseVisible(false);
  }
}

function togglePause(forcePause) {
  if (gameState !== 'playing' && gameState !== 'paused') return;
  const nextPaused = typeof forcePause === 'boolean' ? forcePause : gameState === 'playing';
  if (nextPaused && gameState === 'paused') return;
  if (!nextPaused && gameState === 'playing') return;

  if (nextPaused) {
    gameState = 'paused';
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    pauseScreen.classList.remove('hidden');
  } else {
    gameState = 'playing';
    pauseScreen.classList.add('hidden');
    lastTimestamp = performance.now();
    rafId = requestAnimationFrame(gameLoop);
  }

  if (window.PlayZShell) {
    window.PlayZShell.setPaused(nextPaused);
  }
}

function startOrRestartGame() {
  if (rafId) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
  startScreen.classList.add('hidden');
  pauseScreen.classList.add('hidden');
  gameOverDisplay.classList.add('hidden');
  resizeCanvas();
  gameSpeed = baseGameSpeed;
  score = 0;
  frameTick = 0;
  isJumping = false;
  character.velocityY = 0;
  obstacles = [];
  obstacleTimer = 0;
  obstacleInterval = 85;
  groundParticles = [];
  scoreDisplay.textContent = formatScore(0);
  setInitialPosition();
  createGroundParticles();
  gameState = 'playing';
  lastTimestamp = performance.now();
  rafId = requestAnimationFrame(gameLoop);

  if (window.PlayZShell) {
    window.PlayZShell.setPaused(false);
    window.PlayZShell.setPauseVisible(true);
  }
}

function gameLoop(timestamp) {
  if (gameState !== 'playing') return;
  const dt = Math.min(timestamp - lastTimestamp, 50) / 16.667;
  lastTimestamp = timestamp;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawBackground(dt);
  updateGroundParticles(dt);
  update(dt);
  drawCharacter();
  obstacles.forEach(drawObstacle);

  if (gameState === 'playing') {
    rafId = requestAnimationFrame(gameLoop);
  }
}

function handleJump() {
  if (!isJumping && gameState === 'playing') {
    character.velocityY = jumpVelocity;
    isJumping = true;
  }
}

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
    if (gameState === 'playing' || gameState === 'paused') {
      e.preventDefault();
      togglePause();
    }
    return;
  }

  if (e.code === 'Space' || e.key === ' ' || e.key === 'ArrowUp' || e.key === 'Enter') {
    if (gameState === 'playing') {
      e.preventDefault();
      handleJump();
    } else if ((gameState === 'start' || gameState === 'gameOver') && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      startOrRestartGame();
    } else if (gameState === 'paused' && e.key === 'Enter') {
      e.preventDefault();
      togglePause(false);
    }
  }
});

gameContainer.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button')) return;
  if (gameState === 'playing') {
    e.preventDefault();
    handleJump();
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && gameState === 'playing') {
    togglePause(true);
  }
});

startButton.addEventListener('click', startOrRestartGame);
resumeButton.addEventListener('click', () => togglePause(false));
pauseRestartButton.addEventListener('click', startOrRestartGame);
restartButton.addEventListener('click', startOrRestartGame);
window.addEventListener('resize', resizeCanvas);

window.addEventListener('DOMContentLoaded', () => {
  initStars();
  resizeCanvas();
  if (window.PlayZShell) {
    window.PlayZShell.setPauseHandler(() => togglePause());
    window.PlayZShell.setPauseVisible(false);
  }
});
