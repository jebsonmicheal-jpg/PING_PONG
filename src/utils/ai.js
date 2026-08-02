/**
 * AI opponent logic for the ping pong game
 */

/**
 * Calculates AI paddle target position based on ball trajectory
 * @param {Object} ball - Ball object with x, y, vx, vy
 * @param {Object} paddle - Paddle object with x, y, width, height
 * @param {number} canvasWidth - Width of the canvas
 * @param {number} canvasHeight - Height of the canvas
 * @param {number} errorMargin - Max pixels of prediction error (humanizes the AI; 0 = perfect read)
 * @returns {number} - Target Y position for the paddle center
 */
export function calculateAITarget(ball, paddle, canvasWidth, canvasHeight, errorMargin = 0) {
  // Only move if ball is moving towards the AI paddle (right side)
  if (ball.vx > 0) {
    // Predict where the ball will be when it reaches the paddle's X position
    const timeToReachPaddle = (paddle.x - ball.x) / ball.vx;

    if (timeToReachPaddle > 0) {
      // Calculate predicted Y position
      let predictedY = ball.y + ball.vy * timeToReachPaddle;

      // Account for wall bounces
      while (predictedY < 0 || predictedY > canvasHeight) {
        if (predictedY < 0) {
          predictedY = -predictedY;
        } else if (predictedY > canvasHeight) {
          predictedY = 2 * canvasHeight - predictedY;
        }
      }

      // A real player doesn't read the ball's trajectory perfectly. Nudge
      // the prediction with a smooth, position-correlated wobble (rather
      // than per-frame randomness, which would just make the paddle twitch)
      // so lower difficulties visibly misjudge fast or spinning shots.
      if (errorMargin > 0) {
        predictedY += Math.sin(ball.x * 0.05 + ball.y * 0.03) * errorMargin;
      }

      return predictedY;
    }
  }

  // If ball is moving away, move towards center
  return canvasHeight / 2;
}

/**
 * Updates AI paddle position with smooth movement and speed limit
 * @param {Object} paddle - Paddle object
 * @param {Object} ball - Ball object
 * @param {number} canvasWidth - Width of the canvas
 * @param {number} canvasHeight - Height of the canvas
 * @param {number} deltaTime - Time elapsed since last update in ms
 * @param {number} paddleSpeed - Maximum paddle speed (pixels per millisecond)
 * @param {number} reactionDelay - Optional delay to make AI less perfect (0-1)
 * @param {number} errorMargin - Max pixels of prediction error (humanizes the AI)
 */
export function updateAIPaddle(paddle, ball, canvasWidth, canvasHeight, deltaTime, paddleSpeed = 0.15, reactionDelay = 0.8, errorMargin = 0) {
  const targetY = calculateAITarget(ball, paddle, canvasWidth, canvasHeight, errorMargin);
  const targetPaddleY = targetY - paddle.height / 2;
  
  // Add slight delay to make AI less perfect (optional difficulty adjustment)
  const adjustedTarget = paddle.y + (targetPaddleY - paddle.y) * reactionDelay;
  
  const distance = adjustedTarget - paddle.y;
  const maxMove = paddleSpeed * deltaTime;
  
  // Move towards target with speed limit
  if (Math.abs(distance) > maxMove) {
    paddle.y += Math.sign(distance) * maxMove;
  } else {
    paddle.y = adjustedTarget;
  }
  
  // Keep paddle within bounds
  paddle.y = Math.max(0, Math.min(canvasHeight - paddle.height, paddle.y));
}

/**
 * Calculates AI difficulty based on game state
 * @param {number} aiScore - AI's current score
 * @param {number} playerScore - Player's current score
 * @returns {number} - Reaction delay multiplier (lower = harder)
 */
export function calculateDifficulty(aiScore, playerScore) {
  const scoreDiff = aiScore - playerScore;
  
  // Adjust difficulty based on score difference
  // If AI is winning, make it slightly easier
  // If player is winning, make AI slightly harder
  if (scoreDiff > 3) {
    return 0.6; // Easier
  } else if (scoreDiff < -3) {
    return 0.95; // Harder
  } else {
    return 0.8; // Normal
  }
}

/**
 * Gets AI difficulty settings based on game mode
 * @param {string} mode - 'easy', 'normal', or 'hard'
 * @returns {Object} - Object with reactionDelay and paddleSpeed
 */
export function getDifficultySettings(mode = 'normal') {
  switch (mode.toLowerCase()) {
    case 'easy':
      return {
        reactionDelay: 0.5, // Slower reaction
        paddleSpeed: 0.10, // Slower paddle movement
        errorMargin: 35, // Noticeably misjudges fast/spinning shots
      };
    case 'hard':
      return {
        reactionDelay: 0.95, // Almost instant reaction
        paddleSpeed: 0.22, // Faster paddle movement
        errorMargin: 4, // Reads the ball almost perfectly
      };
    case 'normal':
    default:
      return {
        reactionDelay: 0.8, // Normal reaction
        paddleSpeed: 0.15, // Normal paddle movement
        errorMargin: 15,
      };
  }
}

