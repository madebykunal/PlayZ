const game = {
  score: 0,
  highScore: localStorage.getItem('highScore') ? parseInt(localStorage.getItem('highScore'), 10) : 0,
  level: 1,
  lives: 3,
  gameInterval: null,
  obstacleInterval: null,
  audioContext: null,
  isPlaying: false,
  isPaused: false,
  isGameOver: false,
  difficulty: 'medium',
  difficultyThresholds: {
    medium: 0,
    hard: 25
  },
  difficultySettings: {
    medium: {
      targetInterval: 1000,
      obstacleInterval: 2000,
      obstacleChance: 0.4,
      fadeOutTime: 2.5
    },
    hard: {
      targetInterval: 800,
      obstacleInterval: 1500,
      obstacleChance: 0.5,
      fadeOutTime: 2
    }
  },

  initAudio: function () {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (AudioContext) {
        this.audioContext = new AudioContext();
      }
    } catch (e) {}
  },

  playSound: function (type, frequency) {
    if (!this.audioContext) return;
    try {
      if (this.audioContext.state === 'suspended') {
        this.audioContext.resume();
      }
      const oscillator = this.audioContext.createOscillator();
      const gainNode = this.audioContext.createGain();
      const now = this.audioContext.currentTime;

      if (type === 'score') {
        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(frequency, now);
        gainNode.gain.setValueAtTime(0.22, now);
        gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.18);
      } else if (type === 'obstacle') {
        oscillator.type = 'sawtooth';
        oscillator.frequency.setValueAtTime(110, now);
        gainNode.gain.setValueAtTime(0.22, now);
        gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.18);
      } else if (type === 'levelUp') {
        oscillator.type = 'square';
        oscillator.frequency.setValueAtTime(440, now);
        oscillator.frequency.setValueAtTime(550, now + 0.1);
        gainNode.gain.setValueAtTime(0.2, now);
        gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.35);
      }

      oscillator.connect(gainNode);
      gainNode.connect(this.audioContext.destination);
      oscillator.start(now);
      oscillator.stop(now + (type === 'levelUp' ? 0.36 : 0.2));
    } catch (e) {}
  },

  getSpawnMetrics: function () {
    const gameContainer = document.getElementById('gameContainer');
    const hudBar = document.getElementById('hudBar');
    const vw = gameContainer.clientWidth || window.innerWidth;
    const vh = gameContainer.clientHeight || window.innerHeight;
    const baseDim = Math.min(vw, vh);
    const size = Math.max(36, Math.min(54, Math.round(baseDim * 0.075)));

    let topClearance = vw <= 768 ? 136 : 80;
    if (hudBar) {
      const containerRect = gameContainer.getBoundingClientRect();
      const hudRect = hudBar.getBoundingClientRect();
      topClearance = Math.max(topClearance, Math.round(hudRect.bottom - containerRect.top + 14));
    }

    const edgePad = 16;
    const minX = edgePad;
    const maxX = Math.max(minX, vw - size - edgePad);
    const minY = Math.min(topClearance, Math.max(edgePad, vh - size - 24));
    const maxY = Math.max(minY, vh - size - 20);

    return { size, minX, maxX, minY, maxY };
  },

  createTarget: function () {
    if (!this.isPlaying || this.isPaused) return;

    const colors = ['#e8f046', '#2ecc71', '#38bdf8', '#f472b6'];
    const target = document.createElement('div');
    const gameContainer = document.getElementById('gameContainer');
    const color = colors[Math.floor(Math.random() * colors.length)];
    const { size, minX, maxX, minY, maxY } = this.getSpawnMetrics();

    target.className = 'target';
    target.dataset.type = 'target';
    target.style.backgroundColor = color;
    target.style.width = `${size}px`;
    target.style.height = `${size}px`;
    target.style.left = `${minX + Math.random() * (maxX - minX)}px`;
    target.style.top = `${minY + Math.random() * (maxY - minY)}px`;

    const settings = this.difficultySettings[this.difficulty];
    const fadeOutTime = Math.max(0.8, settings.fadeOutTime - (this.level - 1) * 0.05);
    target.style.animationDuration = `${fadeOutTime}s`;
    target.style.setProperty('--target-fade-time', `${fadeOutTime}s`);

    target.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (this.isPaused || !this.isPlaying) return;

      this.score += 1;
      document.getElementById('scoreValue').textContent = this.score;

      const newLevel = Math.floor(this.score / 10) + 1;
      if (newLevel > this.level) {
        this.level = newLevel;
        document.getElementById('levelValue').textContent = this.level;
        this.playSound('levelUp', 440);
        this.updateGameSpeed();
      }

      if (this.score > this.highScore) {
        this.highScore = this.score;
        document.getElementById('highScore').textContent = this.highScore;
        localStorage.setItem('highScore', this.highScore);
      }

      this.updateDifficulty();

      if (target.parentElement) {
        gameContainer.removeChild(target);
      }
      this.playSound('score', 440 + this.score * 5);
    });

    target.addEventListener('animationend', () => {
      if (target.parentElement) {
        gameContainer.removeChild(target);
        if (this.isPlaying && !this.isPaused && target.dataset.type === 'target') {
          this.loseLife();
          this.playSound('obstacle', 110);
        }
      }
    });

    gameContainer.appendChild(target);
  },

  createObstacle: function () {
    if (!this.isPlaying || this.isPaused) return;

    const settings = this.difficultySettings[this.difficulty];
    const shouldCreateObstacle = Math.random() < settings.obstacleChance + (this.level - 1) * 0.05;
    if (!shouldCreateObstacle) return;

    const obstacle = document.createElement('div');
    const gameContainer = document.getElementById('gameContainer');
    const { size, minX, maxX, minY, maxY } = this.getSpawnMetrics();

    obstacle.className = 'target obstacle';
    obstacle.dataset.type = 'obstacle';
    obstacle.style.width = `${size}px`;
    obstacle.style.height = `${size}px`;
    obstacle.style.left = `${minX + Math.random() * (maxX - minX)}px`;
    obstacle.style.top = `${minY + Math.random() * (maxY - minY)}px`;

    const fadeOutTime = Math.max(1, settings.fadeOutTime + 0.5 - (this.level - 1) * 0.05);
    obstacle.style.animationDuration = `${fadeOutTime}s`;
    obstacle.style.setProperty('--target-fade-time', `${fadeOutTime}s`);

    obstacle.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (this.isPaused || !this.isPlaying) return;

      if (obstacle.parentElement) {
        gameContainer.removeChild(obstacle);
      }
      this.playSound('obstacle', 110);
      this.loseLife();
    });

    obstacle.addEventListener('animationend', () => {
      if (obstacle.parentElement) {
        gameContainer.removeChild(obstacle);
      }
    });

    gameContainer.appendChild(obstacle);
  },

  loseLife: function () {
    if (!this.isPlaying || this.isGameOver) return;
    this.lives -= 1;
    this.updateLivesDisplay();
    if (this.lives <= 0) {
      this.gameOver();
    }
  },

  updateLivesDisplay: function () {
    const livesContainer = document.getElementById('livesContainer');
    livesContainer.innerHTML = '';

    for (let i = 0; i < 3; i++) {
      const lifeElement = document.createElement('div');
      lifeElement.className = i < this.lives ? 'life' : 'life lost';
      livesContainer.appendChild(lifeElement);
    }
  },

  updateGameSpeed: function () {
    if (this.gameInterval) clearInterval(this.gameInterval);
    if (this.obstacleInterval) clearInterval(this.obstacleInterval);

    const settings = this.difficultySettings[this.difficulty];
    const targetSpeed = Math.max(240, settings.targetInterval - (this.level - 1) * 40);
    const obstacleSpeed = Math.max(420, settings.obstacleInterval - (this.level - 1) * 80);

    this.gameInterval = setInterval(() => this.createTarget(), targetSpeed);
    this.obstacleInterval = setInterval(() => this.createObstacle(), obstacleSpeed);
  },

  clearTargets: function () {
    const gameContainer = document.getElementById('gameContainer');
    gameContainer.querySelectorAll('.target').forEach((target) => target.remove());
  },

  startGame: function () {
    if (!this.audioContext) {
      this.initAudio();
    }

    if (this.gameInterval) clearInterval(this.gameInterval);
    if (this.obstacleInterval) clearInterval(this.obstacleInterval);
    this.clearTargets();

    this.isPlaying = true;
    this.isPaused = false;
    this.isGameOver = false;
    this.score = 0;
    this.level = 1;
    this.lives = 3;
    this.difficulty = 'medium';

    document.getElementById('scoreValue').textContent = this.score;
    document.getElementById('levelValue').textContent = this.level;
    document.getElementById('highScore').textContent = this.highScore;
    document.getElementById('difficultyDisplay').textContent = 'Medium';
    document.getElementById('progressBar').style.width = '0%';
    document.getElementById('gameContainer').classList.remove('is-paused');

    document.getElementById('start-screen').style.display = 'none';
    document.getElementById('pause-screen').style.display = 'none';
    document.getElementById('game-over').style.display = 'none';

    if (window.PlayZShell) {
      window.PlayZShell.setPaused(false);
    }

    this.updateLivesDisplay();
    this.updateGameSpeed();
  },

  setPausedState: function (nextPaused) {
    if (!this.isPlaying || this.isGameOver) return;
    this.isPaused = !!nextPaused;
    const gameContainer = document.getElementById('gameContainer');
    const pauseScreen = document.getElementById('pause-screen');

    gameContainer.classList.toggle('is-paused', this.isPaused);
    pauseScreen.style.display = this.isPaused ? 'flex' : 'none';

    if (window.PlayZShell) {
      window.PlayZShell.setPaused(this.isPaused);
    }

    if (this.isPaused) {
      if (this.gameInterval) clearInterval(this.gameInterval);
      if (this.obstacleInterval) clearInterval(this.obstacleInterval);
      this.gameInterval = null;
      this.obstacleInterval = null;
    } else {
      this.updateGameSpeed();
    }
  },

  togglePause: function () {
    if (!this.isPlaying || this.isGameOver) return;
    this.setPausedState(!this.isPaused);
  },

  gameOver: function () {
    if (this.gameInterval) clearInterval(this.gameInterval);
    if (this.obstacleInterval) clearInterval(this.obstacleInterval);
    this.gameInterval = null;
    this.obstacleInterval = null;
    this.clearTargets();

    this.isPlaying = false;
    this.isPaused = false;
    this.isGameOver = true;

    document.getElementById('gameContainer').classList.remove('is-paused');
    document.getElementById('pause-screen').style.display = 'none';
    if (window.PlayZShell) {
      window.PlayZShell.setPaused(false);
    }

    document.getElementById('finalScore').textContent = this.score;
    document.getElementById('finalLevel').textContent = this.level;
    document.getElementById('game-over').style.display = 'flex';
  },

  updateDifficulty: function () {
    let newDifficulty = 'medium';
    let progressPercent = 0;

    if (this.score >= this.difficultyThresholds.hard) {
      newDifficulty = 'hard';
      progressPercent = 100;
    } else {
      progressPercent = Math.min(100, (this.score / this.difficultyThresholds.hard) * 100);
    }

    document.getElementById('progressBar').style.width = `${progressPercent}%`;

    if (this.difficulty !== newDifficulty) {
      this.difficulty = newDifficulty;
      document.getElementById('difficultyDisplay').textContent =
        newDifficulty.charAt(0).toUpperCase() + newDifficulty.slice(1);

      if (this.isPlaying) {
        this.playSound('levelUp', 660);
        this.updateGameSpeed();
      }
    }
  }
};

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('highScore').textContent = game.highScore;
  game.updateLivesDisplay();

  document.getElementById('startButton').addEventListener('click', () => game.startGame());
  document.getElementById('playAgainBtn').addEventListener('click', () => game.startGame());
  document.getElementById('resumeBtn').addEventListener('click', () => game.setPausedState(false));
  document.getElementById('pauseRestartBtn').addEventListener('click', () => game.startGame());

  if (window.PlayZShell) {
    window.PlayZShell.setPauseHandler(() => game.togglePause());
  }
  document.addEventListener('playz:pause-toggle', () => game.togglePause());

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.isPlaying && !game.isPaused) {
      game.setPausedState(true);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
      if (game.isPlaying && !game.isGameOver) {
        e.preventDefault();
        game.togglePause();
      }
      return;
    }
    if ((e.code === 'Space' || e.code === 'Enter') && !game.isPlaying) {
      e.preventDefault();
      game.startGame();
    }
  });

  window.addEventListener('resize', () => {
    if (game.isPlaying && !game.isPaused) {
      const { minX, maxX, minY, maxY } = game.getSpawnMetrics();
      document.querySelectorAll('.target').forEach((target) => {
        const currentX = parseFloat(target.style.left) || 0;
        const currentY = parseFloat(target.style.top) || 0;
        target.style.left = `${Math.min(maxX, Math.max(minX, currentX))}px`;
        target.style.top = `${Math.min(maxY, Math.max(minY, currentY))}px`;
      });
    }
  });
});
