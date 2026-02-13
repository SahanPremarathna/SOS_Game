import { LETTERS } from "./constants.js";

export function choosePcMove({ difficulty, N, emptyCells, evalMove, evalOpponentThreats }) {
  const empties = emptyCells();
  if (empties.length === 0) return null;

  if (difficulty === "easy") {
    if (Math.random() < 0.4) {
      let best = { gain: -1, r: null, c: null, letter: "S" };
      for (const [r, c] of empties) {
        for (const letter of LETTERS) {
          const gain = evalMove(r, c, letter);
          if (gain > best.gain) best = { gain, r, c, letter };
        }
      }
      if (best.gain > 0) return best;
    }
    const [r, c] = empties[Math.floor(Math.random() * empties.length)];
    const letter = Math.random() < 0.5 ? "S" : "O";
    return { gain: 0, r, c, letter };
  }

  if (difficulty === "medium") {
    let best = { gain: -1, r: null, c: null, letter: "S" };
    for (const [r, c] of empties) {
      for (const letter of LETTERS) {
        const gain = evalMove(r, c, letter);
        if (gain > best.gain) best = { gain, r, c, letter };
      }
    }
    if (best.gain > 0) return best;

    let humanBest = { gain: -1, r: null, c: null, letter: "S" };
    for (const [r, c] of empties) {
      for (const letter of LETTERS) {
        const gain = evalMove(r, c, letter);
        if (gain > humanBest.gain) humanBest = { gain, r, c, letter };
      }
    }

    if (humanBest.gain > 0) {
      return { gain: 0, r: humanBest.r, c: humanBest.c, letter: "S" };
    }

    const mid = (N - 1) / 2;
    let candidate = null;
    for (const [r, c] of empties) {
      const heuristic = -(Math.abs(r - mid) + Math.abs(c - mid));
      if (!candidate || heuristic > candidate.heuristic) {
        candidate = { heuristic, r, c };
      }
    }

    return { gain: 0, r: candidate.r, c: candidate.c, letter: "O" };
  }

  if (difficulty === "hard") {
    let best = { gain: -1, r: null, c: null, letter: "S" };
    for (const [r, c] of empties) {
      for (const letter of LETTERS) {
        const gain = evalMove(r, c, letter);
        if (gain > best.gain) best = { gain, r, c, letter };
      }
    }
    if (best.gain > 0) return best;

    let bestMove = null;
    let lowestThreat = Infinity;
    for (const [r, c] of empties) {
      for (const letter of LETTERS) {
        const threat = evalOpponentThreats(r, c, letter);
        if (threat < lowestThreat) {
          lowestThreat = threat;
          bestMove = { gain: 0, r, c, letter };
        }
      }
    }

    return bestMove || { gain: 0, r: empties[0][0], c: empties[0][1], letter: "O" };
  }

  if (difficulty === "expert") {
    const candidates = [];
    for (const [r, c] of empties) {
      for (const letter of LETTERS) {
        const gain = evalMove(r, c, letter);
        if (gain > 0) {
          const threat = evalOpponentThreats(r, c, letter);
          candidates.push({ r, c, letter, score: gain * 10 - threat });
        }
      }
    }

    if (candidates.length === 0) {
      for (const [r, c] of empties) {
        for (const letter of LETTERS) {
          const threat = evalOpponentThreats(r, c, letter);
          const oppGain = evalMove(r, c, letter);
          candidates.push({ r, c, letter, score: -threat + oppGain * 5 });
        }
      }
    }

    candidates.sort((a, b) => b.score - a.score);
    const best = candidates[0];
    return { gain: 0, r: best.r, c: best.c, letter: best.letter };
  }

  const [r, c] = empties[0];
  return { gain: 0, r, c, letter: "S" };
}
