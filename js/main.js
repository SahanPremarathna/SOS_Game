import { bindThemeToggle, initTheme } from "./theme.js";
import { SOSGame } from "./game.js";

function byId(id) {
  return document.getElementById(id);
}

const dom = {
  humanScoreEl: byId("humanScore"),
  pcScoreEl: byId("pcScore"),
  turnWhoEl: byId("turnWho"),
  turnMsgEl: byId("turnMsg"),
  logEl: byId("log"),
  boardEl: byId("board"),
  sizeEl: byId("size"),
  sizeDownBtn: byId("sizeDown"),
  sizeUpBtn: byId("sizeUp"),
  difficultyBadgeEl: byId("difficultyBadge"),
  newGameBtn: byId("newGameBtn"),
  hintBtn: byId("hintBtn"),
  resetLogBtn: byId("resetLogBtn"),
  undoBtn: byId("undoBtn"),
  themeToggle: byId("themeToggle"),

  gameOverModal: byId("gameOverModal"),
  gameOverContent: byId("gameOverContent"),
  resultIcon: byId("resultIcon"),
  gameOverTitle: byId("gameOverTitle"),
  gameOverSubtitle: byId("gameOverSubtitle"),
  humanFinalScore: byId("humanFinalScore"),
  pcFinalScore: byId("pcFinalScore"),
  humanScoreBox: byId("humanScoreBox"),
  pcScoreBox: byId("pcScoreBox"),
  playAgainBtn: byId("playAgainBtn"),
  closeModalBtn: byId("closeModalBtn")
};

initTheme();
bindThemeToggle(dom.themeToggle);

const game = new SOSGame(dom);
game.init();
