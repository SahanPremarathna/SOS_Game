import { AXES, DIFFICULTY_BADGES, DIFFICULTY_TIPS, LETTERS } from "./constants.js";
import { choosePcMove } from "./ai.js";

const TROPHY = String.fromCodePoint(0x1F3C6);
const SKULL = String.fromCodePoint(0x1F480);
const HANDSHAKE = String.fromCodePoint(0x1F91D);
const PC_ICON = String.fromCodePoint(0x1F5A5);

function deepCloneBoard(board) {
  return board.map((row) => row.slice());
}

function deepCloneSequences(sequences) {
  return sequences.map((s) => ({ ...s, cells: s.cells.map((c) => [...c]) }));
}

export class SOSGame {
  constructor(dom) {
    this.dom = dom;
    this.N = 10;
    this.board = [];
    this.humanScore = 0;
    this.pcScore = 0;
    this.turn = "H";
    this.gameOver = false;
    this.difficulty = "medium";
    this.completedSOS = [];
    this.kbRow = 0;
    this.kbCol = 0;
    this.undoState = null;
    this.lastPcMove = null;

    this.bindEvents();
  }

  init() {
    this.newGame();
  }

  bindEvents() {
    this.dom.sizeDownBtn.addEventListener("click", () => {
      this.dom.sizeEl.value = String(Math.max(5, parseInt(this.dom.sizeEl.value, 10) - 1));
    });
    this.dom.sizeUpBtn.addEventListener("click", () => {
      this.dom.sizeEl.value = String(Math.min(18, parseInt(this.dom.sizeEl.value, 10) + 1));
    });

    this.dom.hintBtn.addEventListener("click", () => {
      this.log("<b>Controls:</b> S/O selects letter, arrows move, Enter places.");
      this.log(`<b>${this.difficulty.toUpperCase()}:</b> ${DIFFICULTY_TIPS[this.difficulty]}`);
    });

    this.dom.resetLogBtn.addEventListener("click", () => this.clearLog());
    this.dom.newGameBtn.addEventListener("click", () => this.newGame());
    this.dom.undoBtn.addEventListener("click", () => this.undoOnce());
    this.dom.playAgainBtn.addEventListener("click", () => this.newGame());
    this.dom.closeModalBtn.addEventListener("click", () => this.hideGameOverModal());

    document.addEventListener("keydown", (e) => this.handleModalKeys(e));
    document.addEventListener("keydown", (e) => this.handleGameKeys(e));
  }

  handleModalKeys(e) {
    if (e.key === "Escape" && this.dom.gameOverModal.classList.contains("show")) {
      this.hideGameOverModal();
    }
  }

  handleGameKeys(e) {
    if (this.turn !== "H" || this.gameOver) return;

    const tag = document.activeElement?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

    const key = e.key;

    if (key === "ArrowUp") {
      this.kbRow = Math.max(0, this.kbRow - 1);
      this.renderBoard();
      return;
    }
    if (key === "ArrowDown") {
      this.kbRow = Math.min(this.N - 1, this.kbRow + 1);
      this.renderBoard();
      return;
    }
    if (key === "ArrowLeft") {
      this.kbCol = Math.max(0, this.kbCol - 1);
      this.renderBoard();
      return;
    }
    if (key === "ArrowRight") {
      this.kbCol = Math.min(this.N - 1, this.kbCol + 1);
      this.renderBoard();
      return;
    }

    if (key === "Enter") {
      e.preventDefault();
      if (this.board[this.kbRow][this.kbCol] === "") {
        this.humanMove(this.kbRow, this.kbCol);
      }
      return;
    }

    if (key === "s" || key === "S") {
      this.setHumanLetter("S");
      return;
    }
    if (key === "o" || key === "O") {
      this.setHumanLetter("O");
      return;
    }
    if (key === " ") {
      e.preventDefault();
      this.setHumanLetter(this.selectedHumanLetter() === "S" ? "O" : "S");
    }
  }

  clamp(value, low, high) {
    return Math.max(low, Math.min(high, value));
  }

  log(msg) {
    const div = document.createElement("div");
    div.className = "evt";
    div.innerHTML = msg;
    this.dom.logEl.prepend(div);
  }

  clearLog() {
    this.dom.logEl.innerHTML = "";
  }

  initBoard(size) {
    this.board = Array.from({ length: size }, () => Array(size).fill(""));
    this.completedSOS = [];
  }

  emptyCells() {
    const cells = [];
    for (let r = 0; r < this.N; r++) {
      for (let c = 0; c < this.N; c++) {
        if (this.board[r][c] === "") cells.push([r, c]);
      }
    }
    return cells;
  }

  inBounds(r, c) {
    return r >= 0 && r < this.N && c >= 0 && c < this.N;
  }

  countNewSOS(r, c) {
    const letter = this.board[r][c];
    let count = 0;
    const sequences = [];

    if (letter === "O") {
      for (const [dr, dc] of AXES) {
        const r1 = r - dr;
        const c1 = c - dc;
        const r3 = r + dr;
        const c3 = c + dc;

        if (this.inBounds(r1, c1) && this.inBounds(r3, c3)) {
          if (this.board[r1][c1] === "S" && this.board[r3][c3] === "S") {
            count++;
            sequences.push([[r1, c1], [r, c], [r3, c3]]);
          }
        }
      }
    } else if (letter === "S") {
      for (const [dr, dc] of AXES) {
        const r2 = r + dr;
        const c2 = c + dc;
        const r3 = r + 2 * dr;
        const c3 = c + 2 * dc;

        if (this.inBounds(r2, c2) && this.inBounds(r3, c3)) {
          if (this.board[r2][c2] === "O" && this.board[r3][c3] === "S") {
            count++;
            sequences.push([[r, c], [r2, c2], [r3, c3]]);
          }
        }

        const rb2 = r - dr;
        const cb2 = c - dc;
        const rb3 = r - 2 * dr;
        const cb3 = c - 2 * dc;

        if (this.inBounds(rb2, cb2) && this.inBounds(rb3, cb3)) {
          if (this.board[rb2][cb2] === "O" && this.board[rb3][cb3] === "S") {
            count++;
            sequences.push([[rb3, cb3], [rb2, cb2], [r, c]]);
          }
        }
      }
    }

    return { count, sequences };
  }

  selectedHumanLetter() {
    const value = document.querySelector('input[name="letter"]:checked')?.value;
    return value === "O" ? "O" : "S";
  }

  setHumanLetter(letter) {
    const target = letter === "O" ? "O" : "S";
    const radio = document.querySelector(`input[name="letter"][value="${target}"]`);
    if (!radio) return;

    radio.checked = true;
    this.dom.turnMsgEl.textContent = `Selected: ${target}`;
  }

  saveUndo() {
    this.undoState = {
      board: deepCloneBoard(this.board),
      humanScore: this.humanScore,
      pcScore: this.pcScore,
      turn: this.turn,
      gameOver: this.gameOver,
      kbRow: this.kbRow,
      kbCol: this.kbCol,
      completedSOS: deepCloneSequences(this.completedSOS),
      lastPcMove: this.lastPcMove ? { ...this.lastPcMove } : null
    };

    this.dom.undoBtn.disabled = false;
  }

  undoOnce() {
    if (!this.undoState) return;

    this.board = deepCloneBoard(this.undoState.board);
    this.humanScore = this.undoState.humanScore;
    this.pcScore = this.undoState.pcScore;
    this.turn = this.undoState.turn;
    this.gameOver = this.undoState.gameOver;
    this.kbRow = this.undoState.kbRow;
    this.kbCol = this.undoState.kbCol;
    this.completedSOS = deepCloneSequences(this.undoState.completedSOS);
    this.lastPcMove = this.undoState.lastPcMove ? { ...this.undoState.lastPcMove } : null;

    this.undoState = null;
    this.dom.undoBtn.disabled = true;
    this.dom.turnMsgEl.textContent = "Undone. Your move.";
    this.renderBoard();
  }

  getCellCenter(r, c, table) {
    const td = table.rows[r]?.cells[c];
    if (!td) return null;

    const rect = td.getBoundingClientRect();
    const containerRect = table.parentElement.getBoundingClientRect();
    return {
      x: rect.left + rect.width / 2 - containerRect.left,
      y: rect.top + rect.height / 2 - containerRect.top
    };
  }

  drawLines(table, canvas) {
    const ctx = canvas.getContext("2d");
    const containerRect = table.parentElement.getBoundingClientRect();

    canvas.width = containerRect.width;
    canvas.height = containerRect.height;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (const seq of this.completedSOS) {
      const [cell1, , cell3] = seq.cells;
      const c1 = this.getCellCenter(cell1[0], cell1[1], table);
      const c3 = this.getCellCenter(cell3[0], cell3[1], table);
      if (!c1 || !c3) continue;

      ctx.strokeStyle = seq.player === "H" ? "rgba(96, 165, 250, 0.85)" : "rgba(248, 113, 113, 0.85)";
      ctx.lineWidth = 4;
      ctx.lineCap = "round";

      ctx.beginPath();
      ctx.moveTo(c1.x, c1.y);
      ctx.lineTo(c3.x, c3.y);
      ctx.stroke();
    }
  }

  renderBoard() {
    const container = document.createElement("div");
    container.className = "boardContainer";

    const table = document.createElement("table");
    for (let r = 0; r < this.N; r++) {
      const tr = document.createElement("tr");

      for (let c = 0; c < this.N; c++) {
        const td = document.createElement("td");
        const cell = document.createElement("div");
        const value = this.board[r][c];

        cell.className = "cell";
        cell.textContent = value || "";

        if (value) cell.classList.add("filled");
        if (!value && this.turn === "H" && !this.gameOver) cell.classList.add("clickable");
        if (r === this.kbRow && c === this.kbCol && this.turn === "H" && !this.gameOver) {
          cell.classList.add("kbFocus");
        }
        if (this.lastPcMove && r === this.lastPcMove.r && c === this.lastPcMove.c) {
          cell.classList.add("pcLastMove");
        }

        cell.addEventListener("click", () => {
          if (this.gameOver) return;
          if (this.turn !== "H") return;
          if (this.board[r][c] !== "") return;
          this.humanMove(r, c);
        });

        td.appendChild(cell);
        tr.appendChild(td);
      }

      table.appendChild(tr);
    }

    const canvas = document.createElement("canvas");
    canvas.className = "linesCanvas";

    container.appendChild(canvas);
    container.appendChild(table);

    this.dom.boardEl.innerHTML = "";
    this.dom.boardEl.appendChild(container);

    setTimeout(() => this.drawLines(table, canvas), 10);

    this.dom.humanScoreEl.textContent = String(this.humanScore);
    this.dom.pcScoreEl.textContent = String(this.pcScore);
    this.dom.turnWhoEl.textContent = this.gameOver ? "-" : this.turn === "H" ? "Human" : "PC";
  }

  createFloatingEmoji(emoji, x, y) {
    const el = document.createElement("div");
    el.className = "floatingEmoji";
    el.textContent = emoji;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    this.dom.gameOverContent.appendChild(el);

    setTimeout(() => el.remove(), 2000);
  }

  showGameOverModal() {
    this.dom.humanFinalScore.textContent = String(this.humanScore);
    this.dom.pcFinalScore.textContent = String(this.pcScore);

    this.dom.gameOverContent.className = "gameOverContent";
    this.dom.resultIcon.className = "resultIcon";
    this.dom.gameOverTitle.className = "gameOverTitle";
    this.dom.humanScoreBox.classList.remove("winner");
    this.dom.pcScoreBox.classList.remove("winner");

    let result;
    let icon;
    let title;
    let subtitle;

    if (this.humanScore > this.pcScore) {
      result = "win";
      icon = TROPHY;
      title = "Victory!";
      const messages = [
        "You dominated the game!",
        "Incredible performance!",
        "You are a SOS master!",
        "Absolutely brilliant!",
        "PC did not stand a chance!"
      ];
      subtitle = messages[Math.floor(Math.random() * messages.length)];
      this.dom.humanScoreBox.classList.add("winner");

      setTimeout(() => {
        for (let i = 0; i < 15; i++) {
          setTimeout(() => {
            const emojis = [
              String.fromCodePoint(0x1F389),
              String.fromCodePoint(0x2728),
              String.fromCodePoint(0x2B50),
              String.fromCodePoint(0x1F4AB),
              String.fromCodePoint(0x1F31F)
            ];
            const emoji = emojis[Math.floor(Math.random() * emojis.length)];
            const x = Math.random() * 400;
            const y = Math.random() * 300;
            this.createFloatingEmoji(emoji, x, y);
          }, i * 100);
        }
      }, 300);
    } else if (this.pcScore > this.humanScore) {
      result = "lose";
      icon = SKULL;
      title = "Defeated";
      const messages = [
        "The PC was too strong...",
        "Better luck next time!",
        "Do not give up!",
        "The PC outsmarted you!",
        "Keep practicing!"
      ];
      subtitle = messages[Math.floor(Math.random() * messages.length)];
      this.dom.pcScoreBox.classList.add("winner");
    } else {
      result = "draw";
      icon = HANDSHAKE;
      title = "Draw!";
      subtitle = "An evenly matched battle!";
    }

    this.dom.gameOverContent.classList.add(result);
    this.dom.resultIcon.classList.add(result);
    this.dom.gameOverTitle.classList.add(result);
    this.dom.resultIcon.textContent = icon;
    this.dom.gameOverTitle.textContent = title;
    this.dom.gameOverSubtitle.textContent = subtitle;

    this.dom.gameOverModal.classList.add("show");
  }

  hideGameOverModal() {
    this.dom.gameOverModal.classList.remove("show");
  }

  checkGameOver() {
    if (this.emptyCells().length !== 0) return false;

    this.gameOver = true;
    let msg = "Game over. ";
    if (this.humanScore > this.pcScore) msg += `Human wins ${TROPHY}`;
    else if (this.pcScore > this.humanScore) msg += `PC wins ${PC_ICON}${TROPHY}`;
    else msg += `It is a draw ${HANDSHAKE}`;

    this.dom.turnMsgEl.textContent = msg;
    this.log(`<b>${msg}</b>`);
    setTimeout(() => this.showGameOverModal(), 800);
    return true;
  }

  placeAndScore(player, r, c, letter) {
    this.board[r][c] = letter;
    const { count, sequences } = this.countNewSOS(r, c);

    for (const seq of sequences) {
      this.completedSOS.push({ player, cells: seq });
    }

    if (player === "H") {
      this.humanScore += count;
      this.log(`Human placed <b>${letter}</b> at (${r + 1},${c + 1}) -> <b>+${count}</b>`);
    } else {
      this.pcScore += count;
      this.log(`PC placed <b>${letter}</b> at (${r + 1},${c + 1}) -> <b>+${count}</b>`);
    }

    return count;
  }

  humanMove(r, c) {
    this.saveUndo();
    const letter = this.selectedHumanLetter();
    const scored = this.placeAndScore("H", r, c, letter);

    this.renderBoard();
    if (this.checkGameOver()) {
      this.renderBoard();
      return;
    }

    if (scored > 0) {
      this.dom.turnMsgEl.textContent = `You scored +${scored}! Go again.`;
      this.renderBoard();
      return;
    }

    this.turn = "P";
    this.dom.turnMsgEl.textContent = "PC is thinking...";
    this.renderBoard();
    setTimeout(() => this.pcMove(), 240);
  }

  evalMove(r, c, letter) {
    this.board[r][c] = letter;
    const gained = this.countNewSOS(r, c).count;
    this.board[r][c] = "";
    return gained;
  }

  evalOpponentThreats(r, c, letter) {
    const current = this.board[r][c];
    this.board[r][c] = letter;

    let maxThreat = 0;
    const empties = this.emptyCells();
    for (const [rr, cc] of empties) {
      for (const oppLetter of LETTERS) {
        const threat = this.evalMove(rr, cc, oppLetter);
        if (threat > maxThreat) maxThreat = threat;
      }
    }

    this.board[r][c] = current;
    return maxThreat;
  }

  pcMove() {
    if (this.gameOver) return;

    const choice = choosePcMove({
      difficulty: this.difficulty,
      N: this.N,
      emptyCells: () => this.emptyCells(),
      evalMove: (r, c, letter) => this.evalMove(r, c, letter),
      evalOpponentThreats: (r, c, letter) => this.evalOpponentThreats(r, c, letter)
    });

    if (!choice) {
      this.checkGameOver();
      this.renderBoard();
      return;
    }

    this.lastPcMove = { r: choice.r, c: choice.c };
    const scored = this.placeAndScore("P", choice.r, choice.c, choice.letter);

    this.renderBoard();
    if (this.checkGameOver()) {
      this.renderBoard();
      return;
    }

    if (scored > 0) {
      this.dom.turnMsgEl.textContent = `PC scored +${scored}, plays again...`;
      this.renderBoard();
      setTimeout(() => this.pcMove(), 260);
      return;
    }

    this.turn = "H";
    this.dom.turnMsgEl.textContent = "Your turn";
    this.renderBoard();
  }

  updateDifficultyBadge() {
    this.dom.difficultyBadgeEl.innerHTML = DIFFICULTY_BADGES[this.difficulty] || "";
  }

  newGame() {
    this.N = this.clamp(parseInt(this.dom.sizeEl.value || "10", 10), 5, 18);
    this.dom.sizeEl.value = String(this.N);
    this.difficulty = document.querySelector('input[name="difficulty"]:checked')?.value || "medium";

    const pcFirst = document.querySelector('input[name="startingPlayer"]:checked')?.value === "pc";

    this.humanScore = 0;
    this.pcScore = 0;
    this.turn = pcFirst ? "P" : "H";
    this.gameOver = false;
    this.kbRow = 0;
    this.kbCol = 0;
    this.undoState = null;
    this.lastPcMove = null;

    this.dom.undoBtn.disabled = true;

    this.initBoard(this.N);
    this.clearLog();
    this.updateDifficultyBadge();
    this.hideGameOverModal();

    this.log(`<b>New game</b> - ${this.N}x${this.N}, <b>${this.difficulty.toUpperCase()}</b>`);

    if (pcFirst) {
      this.dom.turnMsgEl.textContent = "PC is thinking...";
      this.renderBoard();
      setTimeout(() => this.pcMove(), 400);
    } else {
      this.dom.turnMsgEl.textContent = "Your turn";
      this.renderBoard();
    }
  }
}
