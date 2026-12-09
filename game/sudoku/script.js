class SudokuGame {
  constructor() {
    this.currentLevel = 1;
    this.puzzle = [];
    this.solution = [];
    this.currentGrid = [];
    this.cells = [];
    this.selectedCell = null;
    this.timer = 0;
    this.timerInterval = null;
    this.timerStarted = false;
    this.hintsLeft = 3;
    this.isPaused = false;
    this.isCompleted = false;
    this.nextLevelTimeout = null;
    this.init();
  }

  init() {
    this.createGrid();
    this.generatePuzzle();
    this.bindEvents();
    this.updateDisplay();
    this.updateHintsDisplay();
    this.updateLevelDisplay();
  }

  shuffleArray(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  generatePuzzle() {
    const baseSolved = [
      [5, 3, 4, 6, 7, 8, 9, 1, 2],
      [6, 7, 2, 1, 9, 5, 3, 4, 8],
      [1, 9, 8, 3, 4, 2, 5, 6, 7],
      [8, 5, 9, 7, 6, 1, 4, 2, 3],
      [4, 2, 6, 8, 5, 3, 7, 9, 1],
      [7, 1, 3, 9, 2, 4, 8, 5, 6],
      [9, 6, 1, 5, 3, 7, 2, 8, 4],
      [2, 8, 7, 4, 1, 9, 6, 3, 5],
      [3, 4, 5, 2, 8, 6, 1, 7, 9]
    ];

    const digits = this.shuffleArray([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    let grid = baseSolved.map((row) => row.map((val) => digits[val - 1]));

    for (let band = 0; band < 3; band++) {
      const rows = this.shuffleArray([0, 1, 2]).map((r) => band * 3 + r);
      const copy = grid.map((r) => [...r]);
      for (let i = 0; i < 3; i++) {
        grid[band * 3 + i] = copy[rows[i]];
      }
    }

    for (let stack = 0; stack < 3; stack++) {
      const cols = this.shuffleArray([0, 1, 2]).map((c) => stack * 3 + c);
      const copy = grid.map((r) => [...r]);
      for (let r = 0; r < 9; r++) {
        for (let i = 0; i < 3; i++) {
          grid[r][stack * 3 + i] = copy[r][cols[i]];
        }
      }
    }

    this.solution = grid.map((row) => [...row]);
    this.puzzle = grid.map((row) => [...row]);

    const blanks = Math.min(54, 34 + (this.currentLevel - 1) * 3);
    const positions = this.shuffleArray(Array.from({ length: 81 }, (_, i) => i));
    for (let i = 0; i < blanks; i++) {
      const pos = positions[i];
      const r = Math.floor(pos / 9);
      const c = pos % 9;
      this.puzzle[r][c] = 0;
    }

    this.currentGrid = this.puzzle.map((row) => [...row]);
    this.hintsLeft = Math.max(2, 5 - Math.floor(this.currentLevel / 3));
  }

  createGrid() {
    const gridContainer = document.getElementById('sudokuGrid');
    gridContainer.innerHTML = '';
    const subgrids = [];
    for (let b = 0; b < 9; b++) {
      const subgrid = document.createElement('div');
      subgrid.className = 'subgrid';
      gridContainer.appendChild(subgrid);
      subgrids.push(subgrid);
    }

    this.cells = new Array(81);
    for (let i = 0; i < 81; i++) {
      const row = Math.floor(i / 9);
      const col = i % 9;
      const boxIndex = Math.floor(row / 3) * 3 + Math.floor(col / 3);
      const cell = document.createElement('div');
      cell.className = 'cell';
      cell.dataset.index = i;
      cell.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.selectCell(i);
      });
      subgrids[boxIndex].appendChild(cell);
      this.cells[i] = cell;
    }
  }

  bindEvents() {
    document.querySelectorAll('.num-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (this.isPaused || this.isCompleted) return;
        const num = parseInt(btn.dataset.num, 10);
        this.inputNumber(num);
      });
    });

    document.getElementById('newGameBtn').addEventListener('click', () => this.newGame());
    document.getElementById('checkBtn').addEventListener('click', () => {
      if (!this.isPaused && !this.isCompleted) this.checkSolution();
    });
    document.getElementById('hintBtn').addEventListener('click', () => {
      if (!this.isPaused && !this.isCompleted) this.useHint();
    });

    document.getElementById('resumeBtn').addEventListener('click', () => this.setPausedState(false));
    document.getElementById('pauseRestartBtn').addEventListener('click', () => this.newGame());

    if (window.PlayZShell) {
      window.PlayZShell.setPauseHandler(() => this.togglePause());
    }
    document.addEventListener('playz:pause-toggle', () => this.togglePause());

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        this.togglePause();
        return;
      }

      if (this.isPaused || this.isCompleted) return;

      if (e.key.startsWith('Arrow')) {
        e.preventDefault();
        if (this.selectedCell === null) {
          this.selectedCell = { row: 0, col: 0, index: 0 };
        } else {
          let { row, col } = this.selectedCell;
          if (e.key === 'ArrowUp') row = (row + 8) % 9;
          if (e.key === 'ArrowDown') row = (row + 1) % 9;
          if (e.key === 'ArrowLeft') col = (col + 8) % 9;
          if (e.key === 'ArrowRight') col = (col + 1) % 9;
          this.selectedCell = { row, col, index: row * 9 + col };
        }
        this.updateCellHighlights();
        return;
      }

      if (this.selectedCell === null) return;

      const num = parseInt(e.key, 10);
      if (num >= 1 && num <= 9) {
        this.inputNumber(num);
      } else if (e.key === 'Delete' || e.key === 'Backspace' || e.key === '0') {
        this.inputNumber(0);
      }
    });
  }

  setPausedState(nextPaused) {
    if (this.isCompleted) return;
    this.isPaused = !!nextPaused;
    const pauseScreen = document.getElementById('pause-screen');
    pauseScreen.style.display = this.isPaused ? 'flex' : 'none';
    if (window.PlayZShell) {
      window.PlayZShell.setPaused(this.isPaused);
    }
    if (this.isPaused) {
      this.stopTimer();
    } else if (this.timerStarted) {
      this.resumeTimer();
    }
  }

  togglePause() {
    if (this.isCompleted) return;
    this.setPausedState(!this.isPaused);
  }

  selectCell(index) {
    if (this.isPaused || this.isCompleted) return;
    const row = Math.floor(index / 9);
    const col = index % 9;
    this.selectedCell = { row, col, index };
    this.updateCellHighlights();
  }

  updateCellHighlights() {
    const sel = this.selectedCell;
    const selBoxRow = sel ? Math.floor(sel.row / 3) : -1;
    const selBoxCol = sel ? Math.floor(sel.col / 3) : -1;
    const selVal = sel ? this.currentGrid[sel.row][sel.col] : 0;

    this.cells.forEach((cell, index) => {
      const row = Math.floor(index / 9);
      const col = index % 9;
      const val = this.currentGrid[row][col];
      const isSelected = !!(sel && index === sel.index);
      const isSameNum = !!(selVal !== 0 && val === selVal && !isSelected);
      const isRelated = !!(
        sel &&
        !isSelected &&
        (row === sel.row ||
          col === sel.col ||
          (Math.floor(row / 3) === selBoxRow && Math.floor(col / 3) === selBoxCol))
      );
      cell.classList.toggle('selected', isSelected);
      cell.classList.toggle('same-num', isSameNum);
      cell.classList.toggle('related', isRelated);
    });
  }

  inputNumber(num) {
    if (this.selectedCell === null || this.isPaused || this.isCompleted) return;

    const { row, col } = this.selectedCell;
    if (this.puzzle[row][col] !== 0) return;

    if (!this.timerStarted) {
      this.startTimer();
      this.timerStarted = true;
    }

    this.clearCellStates();

    if (num === 0) {
      this.currentGrid[row][col] = 0;
    } else {
      this.currentGrid[row][col] = num;
      this.applyCellColorCoding(row, col, num);
    }

    this.updateDisplay();
    this.updateCellHighlights();

    if (this.isPuzzleComplete()) {
      this.puzzleComplete();
    }
  }

  applyCellColorCoding(row, col, num) {
    const cell = this.cells[row * 9 + col];
    cell.classList.remove('wrong', 'partial', 'correct');

    if (num === this.solution[row][col]) {
      cell.classList.add('correct');
    } else {
      const isInRow = this.solution[row].includes(num);
      const isInCol = this.solution.some((r) => r[col] === num);
      const boxRow = Math.floor(row / 3) * 3;
      const boxCol = Math.floor(col / 3) * 3;
      let isInBox = false;

      for (let r = boxRow; r < boxRow + 3; r++) {
        for (let c = boxCol; c < boxCol + 3; c++) {
          if (this.solution[r][c] === num) {
            isInBox = true;
            break;
          }
        }
        if (isInBox) break;
      }

      if (isInRow || isInCol || isInBox) {
        cell.classList.add('partial');
      } else {
        cell.classList.add('wrong');
      }
    }
  }

  useHint() {
    if (this.hintsLeft <= 0 || this.isPaused || this.isCompleted) return;

    if (!this.timerStarted) {
      this.startTimer();
      this.timerStarted = true;
    }

    const emptyCells = [];
    for (let row = 0; row < 9; row++) {
      for (let col = 0; col < 9; col++) {
        if (this.currentGrid[row][col] === 0) {
          emptyCells.push({ row, col });
        }
      }
    }

    if (emptyCells.length === 0) return;

    const randomCell = emptyCells[Math.floor(Math.random() * emptyCells.length)];
    const { row, col } = randomCell;

    this.currentGrid[row][col] = this.solution[row][col];
    this.hintsLeft--;

    const cell = this.cells[row * 9 + col];
    cell.classList.remove('wrong', 'partial');
    cell.classList.add('correct');

    this.updateDisplay();
    this.updateCellHighlights();
    this.updateHintsDisplay();

    if (this.isPuzzleComplete()) {
      this.puzzleComplete();
    }
  }

  updateHintsDisplay() {
    document.getElementById('hintsLeft').textContent = this.hintsLeft;
  }

  updateLevelDisplay() {
    document.getElementById('levelValue').textContent = this.currentLevel;
  }

  updateDisplay() {
    this.cells.forEach((cell, index) => {
      const row = Math.floor(index / 9);
      const col = index % 9;
      const value = this.currentGrid[row][col];
      cell.textContent = value === 0 ? '' : value;
      cell.classList.toggle('fixed', this.puzzle[row][col] !== 0);
    });
  }

  clearCellStates() {
    this.cells.forEach((cell) => {
      cell.classList.remove('wrong', 'partial', 'correct');
    });
  }

  isPuzzleComplete() {
    for (let row = 0; row < 9; row++) {
      for (let col = 0; col < 9; col++) {
        if (this.currentGrid[row][col] !== this.solution[row][col]) {
          return false;
        }
      }
    }
    return true;
  }

  checkSolution() {
    for (let row = 0; row < 9; row++) {
      for (let col = 0; col < 9; col++) {
        if (this.puzzle[row][col] === 0 && this.currentGrid[row][col] !== 0) {
          this.applyCellColorCoding(row, col, this.currentGrid[row][col]);
        }
      }
    }
  }

  newGame() {
    if (this.nextLevelTimeout) {
      clearTimeout(this.nextLevelTimeout);
      this.nextLevelTimeout = null;
    }
    document.getElementById('win-banner').classList.remove('visible');
    this.isCompleted = false;
    this.isPaused = false;
    document.getElementById('pause-screen').style.display = 'none';
    if (window.PlayZShell) {
      window.PlayZShell.setPaused(false);
    }
    this.generatePuzzle();
    this.selectedCell = null;
    this.clearCellStates();
    this.updateCellHighlights();
    this.updateDisplay();
    this.updateHintsDisplay();
    this.updateLevelDisplay();
    this.resetTimer();
  }

  puzzleComplete() {
    this.isCompleted = true;
    this.stopTimer();
    this.currentLevel++;
    const winBanner = document.getElementById('win-banner');
    winBanner.classList.add('visible');
    if (this.nextLevelTimeout) clearTimeout(this.nextLevelTimeout);
    this.nextLevelTimeout = setTimeout(() => {
      winBanner.classList.remove('visible');
      this.newGame();
    }, 1400);
  }

  startTimer() {
    this.stopTimer();
    this.timer = 0;
    this.resumeTimer();
  }

  resumeTimer() {
    this.stopTimer();
    this.timerInterval = setInterval(() => {
      this.timer++;
      document.getElementById('timer').textContent = this.formatTime(this.timer);
    }, 1000);
  }

  stopTimer() {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
  }

  resetTimer() {
    this.stopTimer();
    this.timer = 0;
    this.timerStarted = false;
    document.getElementById('timer').textContent = '00:00';
  }

  formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  new SudokuGame();
});
