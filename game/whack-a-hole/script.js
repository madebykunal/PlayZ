const gameBoard = document.getElementById('gameBoard');
const scoreDisplay = document.getElementById('score');
const bestScoreDisplay = document.getElementById('bestScore');
const timeDisplay = document.getElementById('time');
const levelLabel = document.getElementById('levelLabel');
const startScreen = document.getElementById('start-screen');
const pauseScreen = document.getElementById('pause-screen');
const gameOverScreen = document.getElementById('game-over');
const startButton = document.getElementById('startButton');
const resumeBtn = document.getElementById('resumeBtn');
const pauseRestartBtn = document.getElementById('pauseRestartBtn');
const playAgainBtn = document.getElementById('playAgainBtn');
const changeLevelBtn = document.getElementById('changeLevelBtn');
const finalScoreEl = document.getElementById('finalScore');
const finalBestEl = document.getElementById('finalBest');
const diffPills = document.querySelectorAll('.diff-pill');

let audioCtx = null;
let score = 0;
let bestScore = localStorage.getItem('playzWhackBest') ? parseInt(localStorage.getItem('playzWhackBest'), 10) : 0;
let time = 30;
let selectedDifficulty = 'medium';
let gameInterval = null;
let moleTimeout = null;
let lastHole = null;
let gameRunning = false;
let isPaused = false;
let holes = [];

const moleSpeed = {
  easy: [700, 1600],
  medium: [500, 1200],
  hard: [320, 820]
};
const gameDuration = { easy: 45, medium: 30, hard: 20 };
const difficultyNames = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };

bestScoreDisplay.textContent = bestScore;

const moleSVG = `
  <svg viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid meet">
    <rect x="4" y="10" width="8" height="6" fill="#8b5a3c"/>
    <rect x="5" y="9" width="6" height="1" fill="#8b5a3c"/>
    <rect x="6" y="8" width="4" height="1" fill="#8b5a3c"/>
    <rect x="7" y="7" width="2" height="1" fill="#d97757"/>
    <rect x="6" y="5" width="1" height="2" fill="#000000"/>
    <rect x="9" y="5" width="1" height="2" fill="#000000"/>
    <rect x="5" y="3" width="6" height="2" fill="#8b5a3c"/>
    <rect x="4" y="4" width="1" height="1" fill="#8b5a3c"/>
    <rect x="11" y="4" width="1" height="1" fill="#8b5a3c"/>
  </svg>
`;

function playTone(type) {
  try {
    if (!audioCtx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      audioCtx = new AudioContext();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    const now = audioCtx.currentTime;

    if (type === 'hit') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.08);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.1);
    } else {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(90, now + 0.09);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.1);
    }
  } catch (e) {}
}

function createBoard() {
  gameBoard.innerHTML = '';
  holes = [];
  for (let i = 0; i < 9; i++) {
    const hole = document.createElement('div');
    hole.classList.add('hole');
    hole.dataset.index = i;
    const mole = document.createElement('div');
    mole.classList.add('mole');
    mole.innerHTML = moleSVG;
    hole.appendChild(mole);
    hole.addEventListener('pointerdown', whack);
    gameBoard.appendChild(hole);
    holes.push(hole);
  }
}

function randomTime(difficulty) {
  const [min, max] = moleSpeed[difficulty];
  return Math.round(Math.random() * (max - min) + min);
}

function randomHole() {
  const idx = Math.floor(Math.random() * holes.length);
  const hole = holes[idx];
  if (hole === lastHole) {
    return randomHole();
  }
  lastHole = hole;
  return hole;
}

function peek() {
  if (!gameRunning || isPaused) return;
  const duration = randomTime(selectedDifficulty);
  const hole = randomHole();
  hole.classList.add('active');

  moleTimeout = setTimeout(() => {
    hole.classList.remove('active');
    if (gameRunning && !isPaused) {
      peek();
    }
  }, duration);
}

function whack(event) {
  event.preventDefault();
  const holeElement = event.currentTarget;
  if (!gameRunning || isPaused || !holeElement) return;

  if (holeElement.classList.contains('active')) {
    score++;
    scoreDisplay.textContent = score;
    if (score > bestScore) {
      bestScore = score;
      bestScoreDisplay.textContent = bestScore;
      localStorage.setItem('playzWhackBest', bestScore);
    }
    holeElement.classList.remove('active');
    holeElement.classList.add('hit');
    setTimeout(() => {
      holeElement.classList.remove('hit');
    }, 130);

    playTone('hit');
    clearTimeout(moleTimeout);
    if (gameRunning && !isPaused) {
      peek();
    }
  } else {
    holeElement.classList.add('miss');
    setTimeout(() => {
      holeElement.classList.remove('miss');
    }, 130);
    playTone('miss');
  }
}

function startTimer() {
  clearInterval(gameInterval);
  gameInterval = setInterval(() => {
    if (!gameRunning || isPaused) return;
    time--;
    timeDisplay.textContent = time;
    if (time <= 0) {
      endGame();
    }
  }, 1000);
}

function setPausedState(nextPaused) {
  if (!gameRunning) return;
  isPaused = !!nextPaused;
  pauseScreen.style.display = isPaused ? 'flex' : 'none';
  if (window.PlayZShell) {
    window.PlayZShell.setPaused(isPaused);
  }
  if (isPaused) {
    clearInterval(gameInterval);
    clearTimeout(moleTimeout);
    holes.forEach((h) => h.classList.remove('active'));
  } else {
    startTimer();
    peek();
  }
}

function togglePause() {
  if (!gameRunning) return;
  setPausedState(!isPaused);
}

function startGame() {
  clearInterval(gameInterval);
  clearTimeout(moleTimeout);

  score = 0;
  time = gameDuration[selectedDifficulty];
  scoreDisplay.textContent = score;
  timeDisplay.textContent = time;
  levelLabel.textContent = difficultyNames[selectedDifficulty];

  gameRunning = true;
  isPaused = false;

  startScreen.style.display = 'none';
  pauseScreen.style.display = 'none';
  gameOverScreen.style.display = 'none';

  if (window.PlayZShell) {
    window.PlayZShell.setPaused(false);
  }

  holes.forEach((h) => h.classList.remove('active', 'hit', 'miss'));

  startTimer();
  peek();
}

function endGame() {
  gameRunning = false;
  isPaused = false;
  clearInterval(gameInterval);
  clearTimeout(moleTimeout);

  holes.forEach((hole) => hole.classList.remove('active', 'hit', 'miss'));
  pauseScreen.style.display = 'none';
  if (window.PlayZShell) {
    window.PlayZShell.setPaused(false);
  }

  finalScoreEl.textContent = score;
  finalBestEl.textContent = bestScore;
  gameOverScreen.style.display = 'flex';
}

function showDifficultyMenu() {
  gameOverScreen.style.display = 'none';
  pauseScreen.style.display = 'none';
  startScreen.style.display = 'flex';
  time = gameDuration[selectedDifficulty];
  timeDisplay.textContent = time;
}

diffPills.forEach((pill) => {
  pill.addEventListener('click', () => {
    diffPills.forEach((p) => p.classList.remove('active'));
    pill.classList.add('active');
    selectedDifficulty = pill.dataset.diff;
    levelLabel.textContent = difficultyNames[selectedDifficulty];
    timeDisplay.textContent = gameDuration[selectedDifficulty];
  });
});

startButton.addEventListener('click', startGame);
resumeBtn.addEventListener('click', () => setPausedState(false));
pauseRestartBtn.addEventListener('click', startGame);
playAgainBtn.addEventListener('click', startGame);
changeLevelBtn.addEventListener('click', showDifficultyMenu);

if (window.PlayZShell) {
  window.PlayZShell.setPauseHandler(togglePause);
}
document.addEventListener('playz:pause-toggle', togglePause);

document.addEventListener('visibilitychange', () => {
  if (document.hidden && gameRunning && !isPaused) {
    setPausedState(true);
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
    if (gameRunning) {
      e.preventDefault();
      togglePause();
    }
  } else if ((e.code === 'Space' || e.code === 'Enter') && !gameRunning) {
    e.preventDefault();
    startGame();
  }
});

createBoard();
