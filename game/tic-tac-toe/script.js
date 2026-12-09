document.addEventListener('DOMContentLoaded', () => {
  const menuScreen = document.getElementById('menu-screen');
  const gameScreen = document.getElementById('game-screen');
  const pauseScreen = document.getElementById('pause-screen');
  const hudBar = document.getElementById('hud-bar');
  const singlePlayerBtn = document.getElementById('single-player');
  const twoPlayerBtn = document.getElementById('two-player');
  const backBtn = document.getElementById('back-btn');
  const newRoundBtn = document.getElementById('new-round-btn');
  const resumeBtn = document.getElementById('resume-btn');
  const pauseRestartBtn = document.getElementById('pause-restart-btn');
  const pauseModeBtn = document.getElementById('pause-mode-btn');
  const statusDisplay = document.getElementById('status');
  const boardElement = document.getElementById('board');
  const scoreXEl = document.getElementById('score-x');
  const scoreTieEl = document.getElementById('score-tie');
  const scoreOEl = document.getElementById('score-o');
  const labelOEl = document.getElementById('label-o');

  let inSession = false;
  let isPaused = false;
  let gameActive = false;
  let currentPlayer = 'X';
  let gameMode = '';
  let gameState = ['', '', '', '', '', '', '', '', ''];
  let scores = { X: 0, O: 0, tie: 0 };
  let pendingTimeout = null;
  let pendingAction = null;
  let cells = [];

  const winningConditions = [
    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 8],
    [0, 3, 6],
    [1, 4, 7],
    [2, 5, 8],
    [0, 4, 8],
    [2, 4, 6]
  ];

  function clearPendingTimeout() {
    if (pendingTimeout) {
      clearTimeout(pendingTimeout);
      pendingTimeout = null;
    }
    pendingAction = null;
  }

  function scheduleAction(fn, delay) {
    clearPendingTimeout();
    pendingAction = fn;
    pendingTimeout = setTimeout(() => {
      pendingTimeout = null;
      const action = pendingAction;
      pendingAction = null;
      if (inSession && !isPaused && action) {
        action();
      }
    }, delay);
  }

  function updateScoreUI() {
    scoreXEl.textContent = scores.X;
    scoreTieEl.textContent = scores.tie;
    scoreOEl.textContent = scores.O;
    labelOEl.textContent = gameMode === 'single' ? 'AI' : 'O';
  }

  function initBoard() {
    boardElement.innerHTML = '';
    cells = [];
    for (let i = 0; i < 9; i++) {
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.classList.add('cell');
      cell.dataset.index = i;
      cell.setAttribute('aria-label', `Cell ${i + 1}`);
      cell.addEventListener('pointerdown', handleCellClick);
      boardElement.appendChild(cell);
      cells.push(cell);
    }
  }

  function handleCellClick(event) {
    event.preventDefault();
    if (!inSession || isPaused || !gameActive) return;
    const clickedCell = event.currentTarget;
    const clickedCellIndex = parseInt(clickedCell.dataset.index, 10);

    if (gameState[clickedCellIndex] !== '') return;
    if (gameMode === 'single' && currentPlayer === 'O') return;

    updateCell(clickedCell, clickedCellIndex);
    checkForWin();

    if (gameMode === 'single' && gameActive && currentPlayer === 'O') {
      scheduleAction(() => {
        if (!gameActive || isPaused) return;
        computerMove();
        checkForWin();
      }, 340);
    }
  }

  function computerMove() {
    for (let i = 0; i < 9; i++) {
      if (gameState[i] === '') {
        gameState[i] = 'O';
        if (checkWinCondition()) {
          updateCell(cells[i], i);
          return;
        }
        gameState[i] = '';
      }
    }

    for (let i = 0; i < 9; i++) {
      if (gameState[i] === '') {
        gameState[i] = 'X';
        if (checkWinCondition()) {
          gameState[i] = 'O';
          updateCell(cells[i], i);
          return;
        }
        gameState[i] = '';
      }
    }

    if (gameState[4] === '') {
      updateCell(cells[4], 4);
      return;
    }

    const corners = [0, 2, 6, 8];
    const availableCorners = corners.filter((corner) => gameState[corner] === '');
    if (availableCorners.length > 0) {
      const randomCorner = availableCorners[Math.floor(Math.random() * availableCorners.length)];
      updateCell(cells[randomCorner], randomCorner);
      return;
    }

    const availableCells = [];
    for (let i = 0; i < 9; i++) {
      if (gameState[i] === '') availableCells.push(i);
    }
    if (availableCells.length > 0) {
      const randomCell = availableCells[Math.floor(Math.random() * availableCells.length)];
      updateCell(cells[randomCell], randomCell);
    }
  }

  function updateCell(cell, index) {
    gameState[index] = currentPlayer;
    cell.classList.add('pixel-appear', `cell-${currentPlayer.toLowerCase()}`);
    currentPlayer = currentPlayer === 'X' ? 'O' : 'X';
    statusDisplay.textContent = `${currentPlayer === 'O' && gameMode === 'single' ? 'AI' : currentPlayer}'s Turn`;
  }

  function checkForWin() {
    const winInfo = getWinInfo();
    if (winInfo) {
      winInfo.combo.forEach((index) => cells[index].classList.add('win-cell'));
      const winner = currentPlayer === 'X' ? 'O' : 'X';
      scores[winner]++;
      updateScoreUI();
      statusDisplay.textContent = `${winner === 'O' && gameMode === 'single' ? 'AI' : winner} Wins!`;
      statusDisplay.classList.add('blink');
      gameActive = false;
      scheduleAction(resetGame, 1600);
      return;
    }

    if (!gameState.includes('')) {
      scores.tie++;
      updateScoreUI();
      statusDisplay.textContent = 'Draw!';
      statusDisplay.classList.add('blink');
      gameActive = false;
      scheduleAction(resetGame, 1600);
    }
  }

  function checkWinCondition() {
    for (let i = 0; i < winningConditions.length; i++) {
      const [a, b, c] = winningConditions[i];
      if (gameState[a] !== '' && gameState[a] === gameState[b] && gameState[b] === gameState[c]) {
        return true;
      }
    }
    return false;
  }

  function getWinInfo() {
    for (let i = 0; i < winningConditions.length; i++) {
      const [a, b, c] = winningConditions[i];
      if (gameState[a] !== '' && gameState[a] === gameState[b] && gameState[b] === gameState[c]) {
        return { combo: winningConditions[i] };
      }
    }
    return null;
  }

  function resetGame() {
    clearPendingTimeout();
    gameActive = true;
    currentPlayer = 'X';
    gameState = ['', '', '', '', '', '', '', '', ''];
    statusDisplay.textContent = "X's Turn";
    statusDisplay.classList.remove('blink');

    cells.forEach((cell) => {
      cell.classList.remove('cell-x', 'cell-o', 'pixel-appear', 'win-cell');
    });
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
      if (pendingTimeout) {
        clearTimeout(pendingTimeout);
        pendingTimeout = null;
      }
    } else {
      if (!gameActive) {
        resetGame();
      } else if (gameMode === 'single' && currentPlayer === 'O') {
        scheduleAction(() => {
          if (!gameActive || isPaused) return;
          computerMove();
          checkForWin();
        }, 340);
      }
    }
  }

  function startMode(mode) {
    gameMode = mode;
    inSession = true;
    isPaused = false;
    scores = { X: 0, O: 0, tie: 0 };
    updateScoreUI();

    menuScreen.classList.add('hidden');
    pauseScreen.classList.add('hidden');
    hudBar.classList.remove('hidden');
    gameScreen.classList.remove('hidden');

    initBoard();
    resetGame();

    if (window.PlayZShell) {
      window.PlayZShell.setPaused(false);
      window.PlayZShell.setPauseVisible(true);
    }
  }

  function returnToModeMenu() {
    clearPendingTimeout();
    inSession = false;
    isPaused = false;
    gameActive = false;

    hudBar.classList.add('hidden');
    gameScreen.classList.add('hidden');
    pauseScreen.classList.add('hidden');
    menuScreen.classList.remove('hidden');

    if (window.PlayZShell) {
      window.PlayZShell.setPaused(false);
      window.PlayZShell.setPauseVisible(false);
    }
  }

  singlePlayerBtn.addEventListener('click', () => startMode('single'));
  twoPlayerBtn.addEventListener('click', () => startMode('two'));
  newRoundBtn.addEventListener('click', resetGame);
  backBtn.addEventListener('click', returnToModeMenu);
  resumeBtn.addEventListener('click', () => togglePause(false));
  pauseRestartBtn.addEventListener('click', () => {
    togglePause(false);
    resetGame();
  });
  pauseModeBtn.addEventListener('click', returnToModeMenu);

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
      if (inSession) {
        e.preventDefault();
        togglePause();
      }
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && inSession && !isPaused) {
      togglePause(true);
    }
  });

  gameScreen.classList.add('hidden');

  if (window.PlayZShell) {
    window.PlayZShell.setPauseHandler(() => togglePause());
    window.PlayZShell.setPauseVisible(false);
  }
});
