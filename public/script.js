(() => {
  "use strict";

  const HUMAN = "X";
  const COMPUTER = "O";
  const EMPTY = " ";
  const AI_BEAT_MS = 240;

  const API_BASE = "";

  const state = {
    board: createEmptyBoard(),
    status: "in_progress", // in_progress | human_win | computer_win | draw
    winner: null,
    winningLine: null,
    lastMove: null,
    isProcessing: false,
    round: 1,
    scores: {
      human: 0,
      computer: 0,
      draws: 0,
    },
    apiOnline: true,
  };

  // DOM references
  const boardEl = document.getElementById("game-board");
  const statusHeadingEl = document.getElementById("status-heading");
  const statusMessageEl = document.getElementById("status-message");
  const statusEyebrowEl = document.getElementById("status-eyebrow");
  const errorBannerEl = document.getElementById("error-banner");
  const errorTextEl = document.getElementById("error-text");
  const openCellsLabelEl = document.getElementById("open-cells-label");
  const moveCountLabelEl = document.getElementById("move-count-label");
  const playerHumanEl = document.getElementById("player-human");
  const playerComputerEl = document.getElementById("player-computer");
  const engineIndicatorEl = document.getElementById("engine-indicator");
  const engineLabelEl = document.getElementById("engine-label");
  const scoreHumanEl = document.getElementById("score-human");
  const scoreComputerEl = document.getElementById("score-computer");
  const scoreDrawsEl = document.getElementById("score-draws");
  const newGameBtn = document.getElementById("new-game-btn");
  const restartBtn = document.getElementById("restart-btn");

  const cellButtons = [];

  function createEmptyBoard() {
    return [
      [EMPTY, EMPTY, EMPTY],
      [EMPTY, EMPTY, EMPTY],
      [EMPTY, EMPTY, EMPTY],
    ];
  }

  function cloneBoard(board) {
    return board.map((row) => row.slice());
  }

  function createSvgElement(tag, attrs = {}) {
    const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
    Object.entries(attrs).forEach(([key, value]) => el.setAttribute(key, String(value)));
    return el;
  }

  function createMarkSvg(symbol) {
    const svg = createSvgElement("svg", {
      viewBox: "0 0 80 80",
      class: `cell-symbol ${symbol === HUMAN ? "symbol-x" : "symbol-o"}`,
      "aria-hidden": "true",
    });

    if (symbol === HUMAN) {
      svg.appendChild(createSvgElement("line", { x1: 14, y1: 14, x2: 66, y2: 66 }));
      svg.appendChild(createSvgElement("line", { x1: 66, y1: 14, x2: 14, y2: 66 }));
    } else {
      svg.appendChild(createSvgElement("circle", { cx: 40, cy: 40, r: 26.5 }));
    }
    return svg;
  }

  function createGhostXSvg() {
    const svg = createSvgElement("svg", {
      viewBox: "0 0 80 80",
      class: "cell-ghost",
      "aria-hidden": "true",
    });
    svg.appendChild(createSvgElement("line", { x1: 14, y1: 14, x2: 66, y2: 66 }));
    svg.appendChild(createSvgElement("line", { x1: 66, y1: 14, x2: 14, y2: 66 }));
    return svg;
  }

  function buildBoardDom() {
    boardEl.innerHTML = "";
    cellButtons.length = 0;

    for (let r = 0; r < 3; r += 1) {
      for (let c = 0; c < 3; c += 1) {
        const cellNumber = r * 3 + c + 1;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "cell";
        btn.id = `cell-${r}-${c}`;
        btn.dataset.row = String(r);
        btn.dataset.col = String(c);
        btn.setAttribute("role", "gridcell");
        btn.setAttribute("aria-label", `Cell ${cellNumber}, empty`);

        const indexLabel = document.createElement("span");
        indexLabel.className = "cell-index";
        indexLabel.textContent = String(cellNumber);
        indexLabel.setAttribute("aria-hidden", "true");

        btn.appendChild(indexLabel);
        btn.appendChild(createGhostXSvg());
        btn.addEventListener("click", () => handleCellClick(r, c));

        boardEl.appendChild(btn);
        cellButtons.push({ button: btn, row: r, col: c, symbol: EMPTY });
      }
    }
  }

  function countOpenCells(board) {
    let count = 0;
    for (let r = 0; r < 3; r += 1) {
      for (let c = 0; c < 3; c += 1) {
        if (board[r][c] === EMPTY) count += 1;
      }
    }
    return count;
  }

  function isWinningCoord(row, col) {
    if (!state.winningLine) return false;
    return state.winningLine.some(([wr, wc]) => wr === row && wc === col);
  }

  function renderBoard() {
    const gameOver = state.status !== "in_progress";
    boardEl.classList.toggle("is-thinking", state.isProcessing);

    for (const entry of cellButtons) {
      const { button, row, col } = entry;
      const value = state.board[row][col];
      const cellNumber = row * 3 + col + 1;
      const occupied = value !== EMPTY;

      // Only append/replace symbol SVG when value actually changes so draw animation plays once.
      if (entry.symbol !== value) {
        const existingSymbol = button.querySelector(".cell-symbol");
        if (existingSymbol) {
          existingSymbol.remove();
        }
        if (occupied) {
          button.appendChild(createMarkSvg(value));
        }
        entry.symbol = value;
      }

      button.classList.toggle("is-occupied", occupied);
      button.classList.toggle("is-winning", isWinningCoord(row, col));
      button.classList.toggle(
        "is-last-move",
        Boolean(state.lastMove && state.lastMove.row === row && state.lastMove.col === col)
      );

      button.disabled = occupied || gameOver || state.isProcessing;

      const labelSuffix =
        value === HUMAN ? "X (Human)" : value === COMPUTER ? "O (Computer)" : "empty";
      button.setAttribute("aria-label", `Cell ${cellNumber}, ${labelSuffix}`);
    }

    const openCells = countOpenCells(state.board);
    openCellsLabelEl.textContent = `${openCells} ${openCells === 1 ? "open cell" : "open cells"}`;
    moveCountLabelEl.textContent = `Round ${state.round}`;
  }

  function updateScoresDisplay(updatedKey = null) {
    scoreHumanEl.textContent = String(state.scores.human);
    scoreComputerEl.textContent = String(state.scores.computer);
    scoreDrawsEl.textContent = String(state.scores.draws);

    const targetMap = {
      human: scoreHumanEl,
      computer: scoreComputerEl,
      draws: scoreDrawsEl,
    };

    Object.values(targetMap).forEach((el) => el.classList.remove("is-updated"));
    if (updatedKey && targetMap[updatedKey]) {
      // Force reflow so the subtle pop animation restarts on repeated wins/draws.
      void targetMap[updatedKey].offsetWidth;
      targetMap[updatedKey].classList.add("is-updated");
    }
  }

  function setStatus(eyebrow, heading, message) {
    statusEyebrowEl.textContent = eyebrow;
    statusHeadingEl.textContent = heading;
    statusMessageEl.textContent = message;
  }

  function updateTurnIndicators() {
    const inProgress = state.status === "in_progress";
    playerHumanEl.classList.toggle("is-active", inProgress && !state.isProcessing);
    playerComputerEl.classList.toggle("is-active", inProgress && state.isProcessing);
    engineIndicatorEl.classList.toggle("is-thinking", state.isProcessing);
    engineIndicatorEl.classList.toggle("is-offline", !state.apiOnline);

    if (!state.apiOnline) {
      engineLabelEl.textContent = "Backend Offline";
    } else if (state.isProcessing) {
      engineLabelEl.textContent = "AI · Computing Move";
    } else {
      engineLabelEl.textContent = "AI · Python Minimax";
    }
  }

  function showError(message) {
    errorTextEl.textContent = message;
    errorBannerEl.hidden = false;
    boardEl.classList.remove("is-shake");
    void boardEl.offsetWidth;
    boardEl.classList.add("is-shake");
  }

  function clearError() {
    errorBannerEl.hidden = true;
    errorTextEl.textContent = "";
  }

  function setControlsDisabled(disabled) {
    newGameBtn.disabled = disabled;
    restartBtn.disabled = disabled;
  }

  function delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  async function checkBackendHealth() {
    try {
      const response = await fetch(`${API_BASE}/api/health`, {
        headers: { Accept: "application/json" },
      });
      state.apiOnline = response.ok;
    } catch {
      state.apiOnline = false;
    }
    updateTurnIndicators();
  }

  async function handleCellClick(row, col) {
    if (state.isProcessing || state.status !== "in_progress") {
      return;
    }

    if (state.board[row][col] !== EMPTY) {
      showError("That cell is already occupied. Choose an empty cell.");
      return;
    }

    clearError();
    const boardBeforeMove = cloneBoard(state.board);
    const cellNumber = row * 3 + col + 1;

    // Show human move immediately while locking the board for the AI response.
    state.isProcessing = true;
    state.board[row][col] = HUMAN;
    state.lastMove = { row, col };
    setStatus("Computer Turn", "Computer is thinking…", `You placed X on cell ${cellNumber}.`);
    setControlsDisabled(true);
    updateTurnIndicators();
    renderBoard();

    const startTime = Date.now();

    try {
      const response = await fetch(`${API_BASE}/api/move`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          board: boardBeforeMove,
          row,
          col,
        }),
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        // Restore authoritative board state if the backend rejected the move.
        state.board = boardBeforeMove;
        state.lastMove = null;
        state.isProcessing = false;
        state.apiOnline = response.status < 500;
        const message =
          (data && data.message) || "Invalid move. Please select an available empty cell.";
        setStatus("Your Turn", "Invalid move", message);
        showError(message);
        setControlsDisabled(false);
        updateTurnIndicators();
        renderBoard();
        return;
      }

      state.apiOnline = true;

      // Ensure a crisp visual beat so the human X animation lands before the AI O draws in.
      const elapsed = Date.now() - startTime;
      if (data.computerMove && elapsed < AI_BEAT_MS) {
        await delay(AI_BEAT_MS - elapsed);
      }

      state.board = data.board;
      state.status = data.status;
      state.winner = data.winner;
      state.winningLine = data.winningLine;
      state.lastMove = data.computerMove || data.humanMove || null;
      state.isProcessing = false;

      if (data.status === "human_win") {
        state.scores.human += 1;
        updateScoresDisplay("human");
        setStatus("Game Over", "You win", data.message || "Congratulations! You win.");
      } else if (data.status === "computer_win") {
        state.scores.computer += 1;
        updateScoresDisplay("computer");
        setStatus("Game Over", "Computer wins", data.message || "Computer wins. Better luck next time!");
      } else if (data.status === "draw") {
        state.scores.draws += 1;
        updateScoresDisplay("draws");
        setStatus("Game Over", "Draw", data.message || "The game is a draw.");
      } else {
        setStatus("Your Turn", "Your turn", data.message || "Select any empty cell to place X.");
      }
    } catch {
      state.board = boardBeforeMove;
      state.lastMove = null;
      state.isProcessing = false;
      state.apiOnline = false;
      const errorMsg =
        "Unable to reach the Python backend. Verify the Flask server is running and try again.";
      setStatus("Connection Error", "Backend unavailable", errorMsg);
      showError(errorMsg);
    } finally {
      setControlsDisabled(false);
      updateTurnIndicators();
      renderBoard();
    }
  }

  async function resetRound({ resetScores }) {
    if (state.isProcessing) return;

    clearError();
    setControlsDisabled(true);

    if (resetScores) {
      state.scores = { human: 0, computer: 0, draws: 0 };
      state.round = 1;
      updateScoresDisplay();
    } else if (countOpenCells(state.board) < 9 || state.status !== "in_progress") {
      state.round += 1;
    }

    try {
      const response = await fetch(`${API_BASE}/api/new-game`, {
        method: "POST",
        headers: { Accept: "application/json" },
      });
      if (!response.ok) throw new Error("Failed to reset game");
      const data = await response.json();
      state.board = data.board;
      state.status = data.status;
      state.winner = null;
      state.winningLine = null;
      state.lastMove = null;
      state.apiOnline = true;
      setStatus(
        resetScores ? "New Game" : "Round Restarted",
        "Your turn",
        resetScores
          ? "New game started. Scores cleared — place X to begin."
          : "Board cleared. Place X to start this round."
      );
    } catch {
      state.board = createEmptyBoard();
      state.status = "in_progress";
      state.winner = null;
      state.winningLine = null;
      state.lastMove = null;
      state.apiOnline = false;
      showError("Could not reach /api/new-game. Check that the Python backend is running.");
      setStatus("Connection Error", "Backend unavailable", "Start the Flask server to play.");
    } finally {
      state.isProcessing = false;
      setControlsDisabled(false);
      updateTurnIndicators();
      renderBoard();
    }
  }

  function init() {
    buildBoardDom();
    updateScoresDisplay();
    updateTurnIndicators();
    renderBoard();

    newGameBtn.addEventListener("click", () => resetRound({ resetScores: true }));
    restartBtn.addEventListener("click", () => resetRound({ resetScores: false }));

    checkBackendHealth();
  }

  init();
})();
