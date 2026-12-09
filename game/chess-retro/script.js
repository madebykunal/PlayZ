const startScreen = document.getElementById('start-screen');
const gameScreen = document.getElementById('game-screen');
const pauseScreen = document.getElementById('pause-screen');
const vsPlayerBtn = document.getElementById('vs-player-btn');
const vsComputerBtn = document.getElementById('vs-computer-btn');
const chessboardDiv = document.getElementById('chessboard');
const statusBar = document.getElementById('status-bar');
const modeVal = document.getElementById('mode-val');
const movesVal = document.getElementById('moves-val');
const capturedByWhiteEl = document.getElementById('captured-by-white');
const capturedByBlackEl = document.getElementById('captured-by-black');
const resetGameBtn = document.getElementById('reset-game-btn');
const mainMenuBtn = document.getElementById('main-menu-btn');
const resumeBtn = document.getElementById('resume-btn');
const pauseRestartBtn = document.getElementById('pause-restart-btn');
const pauseModeBtn = document.getElementById('pause-mode-btn');

const promotionModal = document.getElementById('promotion-modal');
const promotionOptions = promotionModal.querySelector('.promotion-options');

const messageBox = document.getElementById('message-box');
const messageTitle = document.getElementById('message-title');
const messageText = document.getElementById('message-text');
const messagePlayAgainBtn = document.getElementById('message-play-again-btn');
const messageOkBtn = document.getElementById('message-ok-btn');

let board = [];
let squareElements = [];
let currentPlayer = 'white';
let gameMode = 'pvp';
let inSession = false;
let isPaused = false;
let selectedPiece = null;
let gameOver = false;
let moveCount = 0;
let capturedByWhite = [];
let capturedByBlack = [];
let whiteKingPosition = { row: 7, col: 4 };
let blackKingPosition = { row: 0, col: 4 };
let enPassantTarget = null;
let fiftyMoveRuleCounter = 0;
let whiteCastlingRights = [true, true];
let blackCastlingRights = [true, true];
let aiTimeoutId = null;

const pieces = {
  K: { white: '♔', black: '♚', type: 'king' },
  Q: { white: '♕', black: '♛', type: 'queen' },
  R: { white: '♖', black: '♜', type: 'rook' },
  B: { white: '♗', black: '♝', type: 'bishop' },
  N: { white: '♘', black: '♞', type: 'knight' },
  P: { white: '♙', black: '♟', type: 'pawn' }
};

function clearAiTimer() {
  if (aiTimeoutId) {
    clearTimeout(aiTimeoutId);
    aiTimeoutId = null;
  }
}

function initializeBoard() {
  board = [
    [{ piece: 'R', color: 'black' }, { piece: 'N', color: 'black' }, { piece: 'B', color: 'black' }, { piece: 'Q', color: 'black' }, { piece: 'K', color: 'black' }, { piece: 'B', color: 'black' }, { piece: 'N', color: 'black' }, { piece: 'R', color: 'black' }],
    [{ piece: 'P', color: 'black' }, { piece: 'P', color: 'black' }, { piece: 'P', color: 'black' }, { piece: 'P', color: 'black' }, { piece: 'P', color: 'black' }, { piece: 'P', color: 'black' }, { piece: 'P', color: 'black' }, { piece: 'P', color: 'black' }],
    [null, null, null, null, null, null, null, null],
    [null, null, null, null, null, null, null, null],
    [null, null, null, null, null, null, null, null],
    [null, null, null, null, null, null, null, null],
    [{ piece: 'P', color: 'white' }, { piece: 'P', color: 'white' }, { piece: 'P', color: 'white' }, { piece: 'P', color: 'white' }, { piece: 'P', color: 'white' }, { piece: 'P', color: 'white' }, { piece: 'P', color: 'white' }, { piece: 'P', color: 'white' }],
    [{ piece: 'R', color: 'white' }, { piece: 'N', color: 'white' }, { piece: 'B', color: 'white' }, { piece: 'Q', color: 'white' }, { piece: 'K', color: 'white' }, { piece: 'B', color: 'white' }, { piece: 'N', color: 'white' }, { piece: 'R', color: 'white' }]
  ];
  whiteKingPosition = { row: 7, col: 4 };
  blackKingPosition = { row: 0, col: 4 };
  whiteCastlingRights = [true, true];
  blackCastlingRights = [true, true];
  enPassantTarget = null;
  fiftyMoveRuleCounter = 0;
  moveCount = 0;
  capturedByWhite = [];
  capturedByBlack = [];
  updateCapturedUI();
  movesVal.textContent = '0';
}

function createBoardDOM() {
  chessboardDiv.innerHTML = '';
  squareElements = [];
  for (let r = 0; r < 8; r++) {
    const rowArr = [];
    for (let c = 0; c < 8; c++) {
      const square = document.createElement('div');
      square.classList.add('square', (r + c) % 2 === 0 ? 'light' : 'dark');
      square.dataset.row = r;
      square.dataset.col = c;
      chessboardDiv.appendChild(square);
      rowArr.push(square);
    }
    squareElements.push(rowArr);
  }
}

chessboardDiv.addEventListener('click', (e) => {
  const square = e.target.closest('.square');
  if (!square) return;
  const r = parseInt(square.dataset.row, 10);
  const c = parseInt(square.dataset.col, 10);
  handleSquareClick(r, c);
});

function renderBoard() {
  if (squareElements.length === 0) {
    createBoardDOM();
  }
  const whiteChecked = isKingInCheck('white');
  const blackChecked = isKingInCheck('black');

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const square = squareElements[r][c];
      square.innerHTML = '';
      square.classList.remove('in-check');

      if (whiteChecked && whiteKingPosition.row === r && whiteKingPosition.col === c) {
        square.classList.add('in-check');
      } else if (blackChecked && blackKingPosition.row === r && blackKingPosition.col === c) {
        square.classList.add('in-check');
      }

      const pieceData = board[r][c];
      if (pieceData) {
        const pieceSpan = document.createElement('span');
        pieceSpan.classList.add('piece', pieceData.color);
        pieceSpan.textContent = pieces[pieceData.piece][pieceData.color];
        square.appendChild(pieceSpan);
      }
    }
  }
}

function updateCapturedUI() {
  capturedByWhiteEl.textContent = capturedByWhite.map((p) => pieces[p].black).join('');
  capturedByBlackEl.textContent = capturedByBlack.map((p) => pieces[p].white).join('');
}

function showMessage(title, msg) {
  messageTitle.textContent = title;
  messageText.textContent = msg;
  messageBox.classList.remove('hidden');
}

function returnToModeMenu() {
  clearAiTimer();
  inSession = false;
  isPaused = false;
  gameOver = true;
  gameScreen.classList.add('hidden');
  pauseScreen.classList.add('hidden');
  promotionModal.classList.add('hidden');
  messageBox.classList.add('hidden');
  startScreen.classList.remove('hidden');

  if (window.PlayZShell) {
    window.PlayZShell.setPaused(false);
    window.PlayZShell.setPauseVisible(false);
  }
}

function startGame(mode) {
  clearAiTimer();
  gameMode = mode;
  inSession = true;
  isPaused = false;
  currentPlayer = 'white';
  gameOver = false;
  selectedPiece = null;
  modeVal.textContent = gameMode === 'pvc' ? 'vs AI' : '2P';

  initializeBoard();
  deselectPiece();
  renderBoard();

  startScreen.classList.add('hidden');
  pauseScreen.classList.add('hidden');
  promotionModal.classList.add('hidden');
  messageBox.classList.add('hidden');
  gameScreen.classList.remove('hidden');

  updateStatus();

  if (window.PlayZShell) {
    window.PlayZShell.setPaused(false);
    window.PlayZShell.setPauseVisible(true);
  }
}

function togglePause(forcePause) {
  if (!inSession || gameOver) return;
  const nextPaused = typeof forcePause === 'boolean' ? forcePause : !isPaused;
  if (nextPaused === isPaused) return;

  isPaused = nextPaused;
  pauseScreen.classList.toggle('hidden', !isPaused);

  if (window.PlayZShell) {
    window.PlayZShell.setPaused(isPaused);
  }

  if (isPaused) {
    clearAiTimer();
  } else if (gameMode === 'pvc' && currentPlayer === 'black' && !gameOver) {
    statusBar.textContent = 'AI Thinking...';
    statusBar.classList.remove('check');
    aiTimeoutId = setTimeout(computerMove, 380);
  }
}

function updateStatus() {
  if (gameOver) return;
  let statusText = `${currentPlayer.charAt(0).toUpperCase() + currentPlayer.slice(1)}'s Turn`;
  const inCheck = isKingInCheck(currentPlayer);
  if (inCheck) {
    statusText += ' - Check!';
  }
  statusBar.textContent = statusText;
  statusBar.classList.toggle('check', inCheck);
}

function handleSquareClick(row, col) {
  if (!inSession || isPaused || gameOver) return;
  if (!promotionModal.classList.contains('hidden')) return;
  if (gameMode === 'pvc' && currentPlayer === 'black') return;

  const clickedSquarePiece = board[row][col];

  if (selectedPiece) {
    const { piece, sRow, sCol } = selectedPiece;
    const validMoves = getValidMoves(piece.piece, piece.color, sRow, sCol, true);
    const isMoveValid = validMoves.some((move) => move.row === row && move.col === col);

    if (isMoveValid) {
      makeMove(sRow, sCol, row, col, piece);
    } else if (clickedSquarePiece && clickedSquarePiece.color === currentPlayer) {
      selectPiece(clickedSquarePiece, row, col);
    } else {
      deselectPiece();
    }
  } else if (clickedSquarePiece && clickedSquarePiece.color === currentPlayer) {
    selectPiece(clickedSquarePiece, row, col);
  }
}

function selectPiece(pieceData, row, col) {
  deselectPiece();
  selectedPiece = { piece: pieceData, sRow: row, sCol: col };
  const squareDiv = squareElements[row]?.[col];
  if (squareDiv) squareDiv.classList.add('selected');
  highlightValidMoves(pieceData.piece, pieceData.color, row, col, true);
}

function deselectPiece() {
  if (selectedPiece) {
    const { sRow, sCol } = selectedPiece;
    const squareDiv = squareElements[sRow]?.[sCol];
    if (squareDiv) squareDiv.classList.remove('selected');
  }
  selectedPiece = null;
  document.querySelectorAll('.square.valid-move, .square.capture-move').forEach((sq) => {
    sq.classList.remove('valid-move', 'capture-move');
  });
}

function highlightValidMoves(pieceType, color, r, c, checkSelfCheck = true) {
  const moves = getValidMoves(pieceType, color, r, c, checkSelfCheck);
  moves.forEach((move) => {
    const squareDiv = squareElements[move.row]?.[move.col];
    if (squareDiv) {
      if (board[move.row][move.col] || move.enPassant) {
        squareDiv.classList.add('capture-move');
      } else {
        squareDiv.classList.add('valid-move');
      }
    }
  });
}

function recordCapture(capturedPieceType, capturerColor) {
  if (capturerColor === 'white') {
    capturedByWhite.push(capturedPieceType);
  } else {
    capturedByBlack.push(capturedPieceType);
  }
  updateCapturedUI();
}

function makeMove(startRow, startCol, endRow, endCol, pieceToMove, promotionPieceType = null) {
  const capturedPiece = board[endRow][endCol];

  if (capturedPiece) {
    recordCapture(capturedPiece.piece, pieceToMove.color);
  }

  if (pieceToMove.piece === 'P' || capturedPiece) {
    fiftyMoveRuleCounter = 0;
  } else {
    fiftyMoveRuleCounter++;
  }

  if (
    pieceToMove.piece === 'P' &&
    enPassantTarget &&
    endRow === enPassantTarget.row &&
    endCol === enPassantTarget.col
  ) {
    const capturedPawnRow = currentPlayer === 'white' ? endRow + 1 : endRow - 1;
    const epPawn = board[capturedPawnRow][endCol];
    if (epPawn) recordCapture(epPawn.piece, pieceToMove.color);
    board[capturedPawnRow][endCol] = null;
  }

  enPassantTarget = null;
  if (pieceToMove.piece === 'P' && Math.abs(startRow - endRow) === 2) {
    enPassantTarget = {
      row: (startRow + endRow) / 2,
      col: startCol,
      forPlayer: currentPlayer === 'white' ? 'black' : 'white'
    };
  }

  board[endRow][endCol] = { ...pieceToMove };
  board[startRow][startCol] = null;

  if (pieceToMove.piece === 'K') {
    if (pieceToMove.color === 'white') {
      whiteKingPosition = { row: endRow, col: endCol };
      whiteCastlingRights = [false, false];
    } else {
      blackKingPosition = { row: endRow, col: endCol };
      blackCastlingRights = [false, false];
    }
    if (Math.abs(startCol - endCol) === 2) {
      const rookStartCol = endCol > startCol ? 7 : 0;
      const rookEndCol = endCol > startCol ? endCol - 1 : endCol + 1;
      const rook = board[endRow][rookStartCol];
      board[endRow][rookEndCol] = rook;
      board[endRow][rookStartCol] = null;
    }
  }

  if (pieceToMove.piece === 'R') {
    const rRow = pieceToMove.color === 'white' ? 7 : 0;
    if (startRow === rRow) {
      if (startCol === 0) {
        pieceToMove.color === 'white' ? (whiteCastlingRights[1] = false) : (blackCastlingRights[1] = false);
      }
      if (startCol === 7) {
        pieceToMove.color === 'white' ? (whiteCastlingRights[0] = false) : (blackCastlingRights[0] = false);
      }
    }
  }

  if (capturedPiece && capturedPiece.piece === 'R') {
    const rRow = capturedPiece.color === 'white' ? 7 : 0;
    if (endRow === rRow) {
      if (endCol === 0) {
        capturedPiece.color === 'white' ? (whiteCastlingRights[1] = false) : (blackCastlingRights[1] = false);
      }
      if (endCol === 7) {
        capturedPiece.color === 'white' ? (whiteCastlingRights[0] = false) : (blackCastlingRights[0] = false);
      }
    }
  }

  moveCount++;
  movesVal.textContent = String(moveCount);

  if (
    pieceToMove.piece === 'P' &&
    ((pieceToMove.color === 'white' && endRow === 0) || (pieceToMove.color === 'black' && endRow === 7))
  ) {
    deselectPiece();
    renderBoard();

    if (promotionPieceType) {
      board[endRow][endCol].piece = promotionPieceType;
      renderBoard();
      switchPlayerAndCheckEnd();
    } else if (gameMode === 'pvc' && currentPlayer === 'black') {
      board[endRow][endCol].piece = 'Q';
      renderBoard();
      switchPlayerAndCheckEnd();
    } else {
      showPromotionModal(endRow, endCol, pieceToMove.color);
    }
  } else {
    deselectPiece();
    renderBoard();
    switchPlayerAndCheckEnd();
  }
}

function switchPlayerAndCheckEnd() {
  currentPlayer = currentPlayer === 'white' ? 'black' : 'white';
  updateStatus();
  checkGameEndConditions();

  if (gameMode === 'pvc' && currentPlayer === 'black' && !gameOver && !isPaused) {
    statusBar.textContent = 'AI Thinking...';
    statusBar.classList.remove('check');
    clearAiTimer();
    aiTimeoutId = setTimeout(computerMove, 420);
  }
}

function showPromotionModal(row, col, color) {
  promotionModal.classList.remove('hidden');
  promotionOptions.innerHTML = '';

  ['Q', 'R', 'B', 'N'].forEach((pType) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.piece = pType;
    button.textContent = pieces[pType][color];
    button.addEventListener('click', () => {
      board[row][col].piece = pType;
      promotionModal.classList.add('hidden');
      renderBoard();
      switchPlayerAndCheckEnd();
    });
    promotionOptions.appendChild(button);
  });
}

function getValidMoves(pieceType, color, r, c, checkSelfCheck = true) {
  let moves = [];
  const opponentColor = color === 'white' ? 'black' : 'white';

  switch (pieceType) {
    case 'P': {
      const direction = color === 'white' ? -1 : 1;
      const startRowPawn = color === 'white' ? 6 : 1;

      if (r + direction >= 0 && r + direction < 8 && !board[r + direction][c]) {
        moves.push({ row: r + direction, col: c });
        if (r === startRowPawn && !board[r + 2 * direction][c]) {
          moves.push({ row: r + 2 * direction, col: c });
        }
      }
      [-1, 1].forEach((dc) => {
        if (c + dc >= 0 && c + dc < 8 && r + direction >= 0 && r + direction < 8) {
          const target = board[r + direction][c + dc];
          if (target && target.color === opponentColor) {
            moves.push({ row: r + direction, col: c + dc });
          }
          if (
            enPassantTarget &&
            enPassantTarget.row === r + direction &&
            enPassantTarget.col === c + dc &&
            enPassantTarget.forPlayer === color
          ) {
            moves.push({ row: r + direction, col: c + dc, enPassant: true });
          }
        }
      });
      break;
    }
    case 'R':
    case 'Q': {
      const rookDirections = [[-1, 0], [1, 0], [0, -1], [0, 1]];
      rookDirections.forEach(([dr, dc]) => {
        for (let i = 1; i < 8; i++) {
          const nr = r + dr * i;
          const nc = c + dc * i;
          if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) break;
          if (board[nr][nc]) {
            if (board[nr][nc].color === opponentColor) moves.push({ row: nr, col: nc });
            break;
          }
          moves.push({ row: nr, col: nc });
        }
      });
      if (pieceType === 'R') break;
    }
    case 'B': {
      const bishopDirections = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
      bishopDirections.forEach(([dr, dc]) => {
        for (let i = 1; i < 8; i++) {
          const nr = r + dr * i;
          const nc = c + dc * i;
          if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) break;
          if (board[nr][nc]) {
            if (board[nr][nc].color === opponentColor) moves.push({ row: nr, col: nc });
            break;
          }
          moves.push({ row: nr, col: nc });
        }
      });
      break;
    }
    case 'N': {
      const knightMoves = [
        [-2, -1], [-2, 1], [-1, -2], [-1, 2],
        [1, -2], [1, 2], [2, -1], [2, 1]
      ];
      knightMoves.forEach(([dr, dc]) => {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
          if (!board[nr][nc] || board[nr][nc].color === opponentColor) {
            moves.push({ row: nr, col: nc });
          }
        }
      });
      break;
    }
    case 'K': {
      const kingMoves = [
        [-1, -1], [-1, 0], [-1, 1], [0, -1],
        [0, 1], [1, -1], [1, 0], [1, 1]
      ];
      kingMoves.forEach(([dr, dc]) => {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
          if (!board[nr][nc] || board[nr][nc].color === opponentColor) {
            moves.push({ row: nr, col: nc });
          }
        }
      });

      const castlingRts = color === 'white' ? whiteCastlingRights : blackCastlingRights;
      const kingR = color === 'white' ? 7 : 0;

      if (
        castlingRts[0] &&
        !board[kingR][c + 1] &&
        !board[kingR][c + 2] &&
        board[kingR][c + 3]?.piece === 'R' &&
        board[kingR][c + 3]?.color === color
      ) {
        if (
          !isSquareAttacked(kingR, c, opponentColor) &&
          !isSquareAttacked(kingR, c + 1, opponentColor) &&
          !isSquareAttacked(kingR, c + 2, opponentColor)
        ) {
          moves.push({ row: kingR, col: c + 2, castling: 'kingside' });
        }
      }
      if (
        castlingRts[1] &&
        !board[kingR][c - 1] &&
        !board[kingR][c - 2] &&
        !board[kingR][c - 3] &&
        board[kingR][c - 4]?.piece === 'R' &&
        board[kingR][c - 4]?.color === color
      ) {
        if (
          !isSquareAttacked(kingR, c, opponentColor) &&
          !isSquareAttacked(kingR, c - 1, opponentColor) &&
          !isSquareAttacked(kingR, c - 2, opponentColor)
        ) {
          moves.push({ row: kingR, col: c - 2, castling: 'queenside' });
        }
      }
      break;
    }
  }

  if (checkSelfCheck) {
    moves = moves.filter((move) => {
      const originalPieceAtTarget = board[move.row][move.col];
      const originalPieceAtSource = board[r][c];

      board[move.row][move.col] = { piece: pieceType, color: color };
      board[r][c] = null;

      const tempKingPos =
        pieceType === 'K'
          ? { row: move.row, col: move.col }
          : color === 'white'
            ? whiteKingPosition
            : blackKingPosition;

      const selfInCheck = isKingInCheck(color, tempKingPos.row, tempKingPos.col);

      board[r][c] = originalPieceAtSource;
      board[move.row][move.col] = originalPieceAtTarget;

      return !selfInCheck;
    });
  }
  return moves;
}

function isSquareAttacked(r, c, attackerColor) {
  const pawnDir = attackerColor === 'white' ? 1 : -1;
  if (r - pawnDir >= 0 && r - pawnDir < 8) {
    if (c - 1 >= 0 && board[r - pawnDir][c - 1]?.piece === 'P' && board[r - pawnDir][c - 1]?.color === attackerColor)
      return true;
    if (c + 1 < 8 && board[r - pawnDir][c + 1]?.piece === 'P' && board[r - pawnDir][c + 1]?.color === attackerColor)
      return true;
  }

  const knightDeltas = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
  for (const [dr, dc] of knightDeltas) {
    const nr = r + dr;
    const nc = c + dc;
    if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && board[nr][nc]?.piece === 'N' && board[nr][nc]?.color === attackerColor)
      return true;
  }

  const slideDirs = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]];
  for (const [dr, dc] of slideDirs) {
    for (let i = 1; i < 8; i++) {
      const nr = r + dr * i;
      const nc = c + dc * i;
      if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) break;
      const pieceAtSq = board[nr][nc];
      if (pieceAtSq) {
        if (pieceAtSq.color === attackerColor) {
          if (pieceAtSq.piece === 'Q') return true;
          if (pieceAtSq.piece === 'R' && (dr === 0 || dc === 0)) return true;
          if (pieceAtSq.piece === 'B' && dr !== 0 && dc !== 0) return true;
        }
        break;
      }
    }
  }

  const kingDeltas = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
  for (const [dr, dc] of kingDeltas) {
    const nr = r + dr;
    const nc = c + dc;
    if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && board[nr][nc]?.piece === 'K' && board[nr][nc]?.color === attackerColor)
      return true;
  }
  return false;
}

function isKingInCheck(playerColor, kingR, kingC) {
  let r;
  let c;
  if (kingR !== undefined && kingC !== undefined) {
    r = kingR;
    c = kingC;
  } else {
    const kingPos = playerColor === 'white' ? whiteKingPosition : blackKingPosition;
    r = kingPos.row;
    c = kingPos.col;
  }
  const opponentColor = playerColor === 'white' ? 'black' : 'white';
  return isSquareAttacked(r, c, opponentColor);
}

function checkGameEndConditions() {
  const playerToMove = currentPlayer;
  const opponent = playerToMove === 'white' ? 'black' : 'white';
  let hasAnyValidMoves = false;

  for (let rIdx = 0; rIdx < 8; rIdx++) {
    for (let cIdx = 0; cIdx < 8; cIdx++) {
      const pieceData = board[rIdx][cIdx];
      if (pieceData && pieceData.color === playerToMove) {
        const validMoves = getValidMoves(pieceData.piece, pieceData.color, rIdx, cIdx, true);
        if (validMoves.length > 0) {
          hasAnyValidMoves = true;
          break;
        }
      }
    }
    if (hasAnyValidMoves) break;
  }

  const kingIsCurrentlyInCheck = isKingInCheck(playerToMove);

  if (!hasAnyValidMoves) {
    gameOver = true;
    if (window.PlayZShell) {
      window.PlayZShell.setPaused(false);
      window.PlayZShell.setPauseVisible(false);
    }
    if (kingIsCurrentlyInCheck) {
      const winnerLabel = opponent.charAt(0).toUpperCase() + opponent.slice(1);
      statusBar.textContent = `Checkmate! ${winnerLabel} Wins`;
      showMessage('CHECKMATE!', `${winnerLabel} wins in ${moveCount} moves.`);
    } else {
      statusBar.textContent = 'Stalemate! Draw';
      showMessage('STALEMATE', "It's a draw.");
    }
  } else if (fiftyMoveRuleCounter >= 100) {
    gameOver = true;
    if (window.PlayZShell) {
      window.PlayZShell.setPaused(false);
      window.PlayZShell.setPauseVisible(false);
    }
    statusBar.textContent = 'Draw (50-Move Rule)';
    showMessage('DRAW', 'Draw by 50-move rule.');
  }
}

function computerMove() {
  if (gameOver || isPaused || currentPlayer !== 'black' || gameMode !== 'pvc') return;

  const allPossibleMoves = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const pieceData = board[r][c];
      if (pieceData && pieceData.color === 'black') {
        const validMoves = getValidMoves(pieceData.piece, pieceData.color, r, c, true);
        validMoves.forEach((move) => {
          allPossibleMoves.push({
            startRow: r,
            startCol: c,
            endRow: move.row,
            endCol: move.col,
            piece: pieceData
          });
        });
      }
    }
  }

  if (allPossibleMoves.length === 0) return;

  const pieceValues = { P: 1, N: 3, B: 3, R: 5, Q: 9, K: 100 };

  allPossibleMoves.forEach((move) => {
    move.score = 0;
    const targetCell = board[move.endRow][move.endCol];
    if (targetCell && targetCell.color === 'white') {
      move.score += pieceValues[targetCell.piece] || 1;
    }
    if (move.endRow >= 3 && move.endRow <= 4 && move.endCol >= 3 && move.endCol <= 4) {
      move.score += 0.25;
    }
    move.score += Math.random() * 0.12;
  });

  allPossibleMoves.sort((a, b) => b.score - a.score);
  const bestMove = allPossibleMoves[0];

  if (bestMove) {
    let promotionChoiceAI = null;
    if (bestMove.piece.piece === 'P' && bestMove.endRow === 7) {
      promotionChoiceAI = 'Q';
    }
    makeMove(bestMove.startRow, bestMove.startCol, bestMove.endRow, bestMove.endCol, bestMove.piece, promotionChoiceAI);
  }
}

vsPlayerBtn.addEventListener('click', () => startGame('pvp'));
vsComputerBtn.addEventListener('click', () => startGame('pvc'));
resetGameBtn.addEventListener('click', () => startGame(gameMode));
mainMenuBtn.addEventListener('click', returnToModeMenu);
resumeBtn.addEventListener('click', () => togglePause(false));
pauseRestartBtn.addEventListener('click', () => startGame(gameMode));
pauseModeBtn.addEventListener('click', returnToModeMenu);
messagePlayAgainBtn.addEventListener('click', () => startGame(gameMode));
messageOkBtn.addEventListener('click', () => messageBox.classList.add('hidden'));

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
    if (inSession && !gameOver) {
      e.preventDefault();
      togglePause();
    }
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && inSession && !gameOver && !isPaused) {
    togglePause(true);
  }
});

window.addEventListener('DOMContentLoaded', () => {
  if (window.PlayZShell) {
    window.PlayZShell.setPauseHandler(() => togglePause());
    window.PlayZShell.setPauseVisible(false);
  }
});
