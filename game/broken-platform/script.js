const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const startScreen = document.getElementById('start-screen');
const pauseScreen = document.getElementById('pause-screen');
const gameOverScreen = document.getElementById('game-over-screen');
const hudBar = document.getElementById('hud-bar');
const modeLabel = document.getElementById('mode-label');
const gameInfo = document.getElementById('game-info');
const p1WinsEl = document.getElementById('p1-wins');
const p2WinsEl = document.getElementById('p2-wins');
const p2LabelEl = document.getElementById('p2-label');
const winnerInfo = document.getElementById('winner-info');
const singlePlayerBtn = document.getElementById('single-player-btn');
const twoPlayerBtn = document.getElementById('two-player-btn');
const resumeButton = document.getElementById('resume-button');
const pauseRestartButton = document.getElementById('pause-restart-button');
const pauseMenuButton = document.getElementById('pause-menu-button');
const playAgainButton = document.getElementById('play-again-button');
const gameOverMainMenuButton = document.getElementById('game-over-main-menu-button');
const mobileControlsContainer = document.getElementById('mobile-controls-container');
const player1MobileControls = document.getElementById('player1-mobile-controls');
const player2MobileControls = document.getElementById('player2-mobile-controls');
const controlButtons = mobileControlsContainer.querySelectorAll('.control-button');

let gameMode = null;
let inSession = false;
let gameRunning = false;
let isPaused = false;
let rafId = null;
let lastFrameTime = 0;
let gameTime = 0;
let gameOverTimeout = null;
let pendingWinner = null;
let scores = { p1: 0, p2: 0 };

const GRID_SIZE = 8;
const BLOCK_SIZE = 100;
const BLOCK_GAP = 10;
const BREAK_TIME = 2000;

const COLORS = {
  BLOCK_SOLID: '#2d3548',
  BLOCK_SOLID_BORDER: 'rgba(255, 255, 255, 0.1)',
  BLOCK_WARNING: '#373041',
  BLOCK_BROKEN: '#0f131c',
  PLAYER1: '#38bdf8',
  PLAYER2: '#e8f046',
  BACKGROUND: '#0b0e14'
};

let grid = [];
let players = [];
const playerSize = BLOCK_SIZE * 0.6;

let moveSynth = null;
let breakSynth = null;
let audioInitialized = false;

function ensureAudio() {
  if (audioInitialized || typeof Tone === 'undefined') return;
  try {
    if (Tone.context.state !== 'running') {
      Tone.context.resume();
    }
    moveSynth = new Tone.Synth().toDestination();
    breakSynth = new Tone.NoiseSynth().toDestination();
    audioInitialized = true;
  } catch (e) {}
}

class Player {
  constructor(id, x, y, color, controls, label) {
    this.id = id;
    this.gridX = x;
    this.gridY = y;
    this.color = color;
    this.controls = controls;
    this.isAlive = true;
    this.moveTimer = -200;
    this.moveDelay = 140;
    this.label = label;
  }

  draw() {
    if (!this.isAlive) return;
    const centerX = this.gridX * (BLOCK_SIZE + BLOCK_GAP) + BLOCK_SIZE / 2 + BLOCK_GAP;
    const centerY = this.gridY * (BLOCK_SIZE + BLOCK_GAP) + BLOCK_SIZE / 2 + BLOCK_GAP;

    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.roundRect(centerX - playerSize / 2, centerY - playerSize / 2, playerSize, playerSize, 12);
    ctx.fill();

    ctx.fillStyle = '#0e1118';
    ctx.fillRect(centerX - playerSize / 4, centerY - playerSize / 8, playerSize / 8, playerSize / 8);
    ctx.fillRect(centerX + playerSize / 8, centerY - playerSize / 8, playerSize / 8, playerSize / 8);
  }

  move(dx, dy) {
    if (!this.isAlive || isPaused || !gameRunning || gameTime - this.moveTimer < this.moveDelay) return;

    const newGridX = this.gridX + dx;
    const newGridY = this.gridY + dy;

    if (newGridX >= 0 && newGridX < GRID_SIZE && newGridY >= 0 && newGridY < GRID_SIZE) {
      const oldGridX = this.gridX;
      const oldGridY = this.gridY;

      this.gridX = newGridX;
      this.gridY = newGridY;
      this.moveTimer = gameTime;

      if (moveSynth) {
        try {
          moveSynth.triggerAttackRelease('C4', '16n');
        } catch (e) {}
      }

      const prevBlockIndex = oldGridY * GRID_SIZE + oldGridX;
      if (prevBlockIndex >= 0 && prevBlockIndex < grid.length) {
        const prevBlock = grid[prevBlockIndex];
        if (prevBlock.state !== 'broken') {
          const otherPlayerPresent = players.some(
            (p) => p.isAlive && p !== this && p.gridX === oldGridX && p.gridY === oldGridY
          );
          if (!otherPlayerPresent && prevBlock.state === 'solid') {
            prevBlock.state = 'warning';
            prevBlock.breakTime = gameTime + BREAK_TIME;
          }
        }
      }

      const currentBlockIndex = this.gridY * GRID_SIZE + this.gridX;
      if (currentBlockIndex >= 0 && currentBlockIndex < grid.length) {
        const currentBlock = grid[currentBlockIndex];
        if (currentBlock.state === 'solid') {
          currentBlock.state = 'warning';
          currentBlock.breakTime = gameTime + BREAK_TIME;
        }
      }
    }
  }
}

class Block {
  constructor(x, y) {
    this.gridX = x;
    this.gridY = y;
    this.state = 'solid';
    this.breakTime = null;
  }

  draw() {
    let color = COLORS.BLOCK_SOLID;
    if (this.state === 'warning') color = COLORS.BLOCK_WARNING;
    else if (this.state === 'broken') color = COLORS.BLOCK_BROKEN;

    const px = this.gridX * (BLOCK_SIZE + BLOCK_GAP) + BLOCK_GAP;
    const py = this.gridY * (BLOCK_GAP + BLOCK_SIZE) + BLOCK_GAP;

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(px, py, BLOCK_SIZE, BLOCK_SIZE, 10);
    ctx.fill();

    if (this.state === 'solid') {
      ctx.strokeStyle = COLORS.BLOCK_SOLID_BORDER;
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (this.state === 'warning') {
      const elapsed = gameTime - (this.breakTime - BREAK_TIME);
      const progress = Math.min(1, Math.max(0, elapsed / BREAK_TIME));
      const alpha = 0.25 + 0.55 * Math.sin(progress * Math.PI);
      ctx.fillStyle = `rgba(255, 77, 90, ${alpha})`;
      ctx.beginPath();
      ctx.roundRect(px, py, BLOCK_SIZE, BLOCK_SIZE, 10);
      ctx.fill();
    }
  }

  update() {
    if (this.state === 'broken') return;
    if (this.state === 'warning' && this.breakTime !== null && gameTime >= this.breakTime) {
      this.state = 'broken';
      this.breakTime = null;
      if (breakSynth) {
        try {
          breakSynth.triggerAttackRelease('16n');
        } catch (e) {}
      }
    }
  }
}

function updateHUD() {
  modeLabel.textContent = gameMode === 'two' ? '2P' : '1P';
  p2LabelEl.textContent = gameMode === 'two' ? 'P2' : 'AI';
  p1WinsEl.textContent = scores.p1;
  p2WinsEl.textContent = scores.p2;
  gameInfo.textContent = gameMode === 'two' ? 'P1 ↑↓←→ · P2 WASD' : '↑↓←→ Move';
  player1MobileControls.classList.remove('hidden');
  player2MobileControls.classList.toggle('hidden', gameMode !== 'two');
}

function initGame(mode, keepScores = false) {
  if (rafId) cancelAnimationFrame(rafId);
  if (gameOverTimeout) clearTimeout(gameOverTimeout);

  ensureAudio();
  if (!keepScores || mode !== gameMode) {
    scores = { p1: 0, p2: 0 };
  }
  gameMode = mode;
  inSession = true;
  gameRunning = true;
  isPaused = false;
  gameTime = 0;
  pendingWinner = null;

  startScreen.classList.add('hidden');
  pauseScreen.classList.add('hidden');
  gameOverScreen.classList.add('hidden');
  hudBar.classList.remove('hidden');
  canvas.classList.remove('hidden');
  mobileControlsContainer.classList.remove('hidden');

  grid = [];
  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      grid.push(new Block(x, y));
    }
  }

  players = [];
  players.push(
    new Player(
      1,
      0,
      0,
      COLORS.PLAYER1,
      { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' },
      'Player 1 (Cyan)'
    )
  );

  if (gameMode === 'two') {
    players.push(
      new Player(
        2,
        GRID_SIZE - 1,
        GRID_SIZE - 1,
        COLORS.PLAYER2,
        { up: 'w', down: 's', left: 'a', right: 'd' },
        'Player 2 (Yellow)'
      )
    );
  } else {
    players.push(
      new Player(2, GRID_SIZE - 1, GRID_SIZE - 1, COLORS.PLAYER2, null, 'AI (Yellow)')
    );
  }

  canvas.width = GRID_SIZE * (BLOCK_SIZE + BLOCK_GAP) + BLOCK_GAP;
  canvas.height = GRID_SIZE * (BLOCK_SIZE + BLOCK_GAP) + BLOCK_GAP;

  updateHUD();
  draw();

  if (window.PlayZShell) {
    window.PlayZShell.setPaused(false);
    window.PlayZShell.setPauseVisible(true);
  }

  lastFrameTime = performance.now();
  rafId = requestAnimationFrame(gameLoop);
}

function update(dtMs) {
  if (!gameRunning || isPaused) return;
  gameTime += dtMs;

  grid.forEach((block) => block.update());

  players.forEach((player) => {
    if (!player.isAlive) return;
    const blockIndex = player.gridY * GRID_SIZE + player.gridX;
    if (grid[blockIndex] && grid[blockIndex].state === 'broken') {
      player.isAlive = false;
    }
  });

  if (gameMode === 'single' && players[1].isAlive) {
    const aiPlayer = players[1];
    if (gameTime - aiPlayer.moveTimer >= aiPlayer.moveDelay * 1.45) {
      const solidMoves = [];
      const warningMoves = [];
      const moves = [[0, -1], [0, 1], [-1, 0], [1, 0]];

      moves.forEach((move) => {
        const newX = aiPlayer.gridX + move[0];
        const newY = aiPlayer.gridY + move[1];
        if (newX >= 0 && newX < GRID_SIZE && newY >= 0 && newY < GRID_SIZE) {
          const block = grid[newY * GRID_SIZE + newX];
          if (block?.state === 'solid') solidMoves.push(move);
          else if (block?.state === 'warning') warningMoves.push(move);
        }
      });

      const candidates = solidMoves.length > 0 ? solidMoves : warningMoves;
      if (candidates.length > 0) {
        const chosen = candidates[Math.floor(Math.random() * candidates.length)];
        aiPlayer.move(chosen[0], chosen[1]);
      }
    }
  }

  const alivePlayers = players.filter((player) => player.isAlive);
  if (alivePlayers.length <= 1) {
    gameRunning = false;
    pendingWinner = alivePlayers.length === 1 ? alivePlayers[0] : null;
    gameOverTimeout = setTimeout(() => {
      if (!isPaused && inSession) {
        showGameOver(pendingWinner);
      }
    }, 450);
  }
}

function draw() {
  ctx.fillStyle = COLORS.BACKGROUND;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  grid.forEach((block) => block.draw());
  players.forEach((player) => player.draw());
}

function gameLoop(timestamp) {
  if (!gameRunning || isPaused) {
    rafId = null;
    return;
  }
  const dtMs = Math.min(timestamp - lastFrameTime, 50);
  lastFrameTime = timestamp;

  update(dtMs);
  draw();

  if (gameRunning && !isPaused) {
    rafId = requestAnimationFrame(gameLoop);
  }
}

function showGameOver(winner) {
  inSession = false;
  isPaused = false;
  if (winner) {
    if (winner.id === 1) scores.p1++;
    else scores.p2++;
    updateHUD();
    winnerInfo.textContent = `${winner.label} Wins!`;
    winnerInfo.style.color = winner.color;
  } else {
    winnerInfo.textContent = "It's a Draw!";
    winnerInfo.style.color = '#ffffff';
  }

  gameOverScreen.classList.remove('hidden');

  if (window.PlayZShell) {
    window.PlayZShell.setPaused(false);
    window.PlayZShell.setPauseVisible(false);
  }
}

function togglePause(forcePause) {
  if (!inSession) return;
  const nextPaused = typeof forcePause === 'boolean' ? forcePause : !isPaused;
  if (nextPaused === isPaused) return;

  isPaused = nextPaused;
  pauseScreen.classList.toggle('hidden', !isPaused);

  if (window.PlayZShell) {
    window.PlayZShell.setPaused(isPaused);
  }

  if (isPaused) {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (gameOverTimeout) {
      clearTimeout(gameOverTimeout);
      gameOverTimeout = null;
    }
  } else if (gameRunning) {
    lastFrameTime = performance.now();
    rafId = requestAnimationFrame(gameLoop);
  } else {
    showGameOver(pendingWinner);
  }
}

function returnToModeMenu() {
  if (rafId) cancelAnimationFrame(rafId);
  if (gameOverTimeout) clearTimeout(gameOverTimeout);
  rafId = null;
  gameMode = null;
  inSession = false;
  gameRunning = false;
  isPaused = false;
  grid = [];
  players = [];
  canvas.classList.add('hidden');
  hudBar.classList.add('hidden');
  mobileControlsContainer.classList.add('hidden');
  pauseScreen.classList.add('hidden');
  gameOverScreen.classList.add('hidden');
  startScreen.classList.remove('hidden');

  if (window.PlayZShell) {
    window.PlayZShell.setPaused(false);
    window.PlayZShell.setPauseVisible(false);
  }
}

singlePlayerBtn.addEventListener('click', () => initGame('single', false));
twoPlayerBtn.addEventListener('click', () => initGame('two', false));
resumeButton.addEventListener('click', () => togglePause(false));
pauseRestartButton.addEventListener('click', () => initGame(gameMode, true));
pauseMenuButton.addEventListener('click', returnToModeMenu);
playAgainButton.addEventListener('click', () => initGame(gameMode, true));
gameOverMainMenuButton.addEventListener('click', returnToModeMenu);

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' || event.key === 'p' || event.key === 'P') {
    if (inSession) {
      event.preventDefault();
      togglePause();
    }
    return;
  }

  if (!gameRunning || isPaused) return;
  if (event.key.startsWith('Arrow')) event.preventDefault();

  players.forEach((player) => {
    if (player.isAlive && player.controls) {
      const k = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      if (k === player.controls.up) player.move(0, -1);
      else if (k === player.controls.down) player.move(0, 1);
      else if (k === player.controls.left) player.move(-1, 0);
      else if (k === player.controls.right) player.move(1, 0);
    }
  });
});

controlButtons.forEach((button) => {
  button.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    if (!gameRunning || isPaused) return;
    const playerNumber = parseInt(button.dataset.player, 10);
    const direction = button.dataset.direction;
    const controlledPlayer = players.find((p) => p.id === playerNumber);

    if (controlledPlayer && controlledPlayer.isAlive) {
      if (direction === 'up') controlledPlayer.move(0, -1);
      else if (direction === 'down') controlledPlayer.move(0, 1);
      else if (direction === 'left') controlledPlayer.move(-1, 0);
      else if (direction === 'right') controlledPlayer.move(1, 0);
    }
  });
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && inSession && !isPaused) {
    togglePause(true);
  }
});

window.addEventListener('DOMContentLoaded', () => {
  if (window.PlayZShell) {
    window.PlayZShell.setPauseHandler(() => togglePause());
    window.PlayZShell.setPauseVisible(false);
  }
});
