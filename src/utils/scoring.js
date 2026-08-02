/**
 * Scoring rules: first to POINTS_TO_WIN wins. WIN_BY > 1 additionally
 * requires winning by that margin (deuce-style); WIN_BY = 1 means the
 * first side to reach POINTS_TO_WIN wins outright.
 */

export const POINTS_TO_WIN = 3;
export const WIN_BY = 1;

/**
 * Whether the given score already wins the match against the opponent's score.
 * @param {number} score
 * @param {number} opponentScore
 * @returns {boolean}
 */
export function checkGameOver(score, opponentScore) {
  return score >= POINTS_TO_WIN && score - opponentScore >= WIN_BY;
}

/**
 * Whether the match is currently in deuce (both at/above match point, tied within WIN_BY).
 * Not applicable when WIN_BY is 1 — there's no margin to be tied within.
 * @param {number} playerScore
 * @param {number} aiScore
 * @returns {boolean}
 */
export function isDeuce(playerScore, aiScore) {
  if (WIN_BY <= 1) return false;
  return (
    playerScore >= POINTS_TO_WIN - 1 &&
    aiScore >= POINTS_TO_WIN - 1 &&
    Math.abs(playerScore - aiScore) < WIN_BY
  );
}

/**
 * Whether `score` is one point away from winning against `opponentScore`.
 * @param {number} score
 * @param {number} opponentScore
 * @returns {boolean}
 */
export function isMatchPoint(score, opponentScore) {
  return checkGameOver(score + 1, opponentScore);
}
