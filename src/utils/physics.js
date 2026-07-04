/**
 * Physics calculations for the ping pong game
 */

/**
 * Updates ball position based on velocity
 * @param {Object} ball - Ball object with x, y, vx, vy properties
 * @param {number} deltaTime - Time elapsed since last update in ms
 */
export function updateBallPosition(ball, deltaTime) {
  ball.x += ball.vx * deltaTime;
  ball.y += ball.vy * deltaTime;
}

/**
 * Gradually increases ball speed over time
 * @param {Object} ball - Ball object with speedMultiplier property
 * @param {number} deltaTime - Time elapsed since last update in ms
 * @param {number} maxMultiplier - Maximum speed multiplier (default 1.6 = 60% speed increase)
 * @param {number} accelerationRate - Speed increase rate per second (default 0.02 = 2% per second)
 */
export function increaseBallSpeedOverTime(ball, deltaTime, maxMultiplier = 1.6, accelerationRate = 0.02) {
  // Initialize speedMultiplier if it doesn't exist
  if (ball.speedMultiplier === undefined) {
    ball.speedMultiplier = 1.0;
  }
  
  // Calculate time in seconds
  const timeInSeconds = deltaTime / 1000;
  
  // Gradually increase multiplier (2% per second means it takes ~30 seconds to reach 1.6x speed)
  // This ensures smooth, gradual acceleration that remains playable
  if (ball.speedMultiplier < maxMultiplier) {
    const previousMultiplier = ball.speedMultiplier;
    const increase = accelerationRate * timeInSeconds;
    ball.speedMultiplier += increase;
    ball.speedMultiplier = Math.min(ball.speedMultiplier, maxMultiplier);
    
    // Apply the speed increase to current velocity while maintaining direction
    const currentSpeed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
    if (currentSpeed > 0 && increase > 0) {
      // Get direction
      const angle = Math.atan2(ball.vy, ball.vx);
      // Calculate speed increase factor
      const speedIncrease = ball.speedMultiplier / previousMultiplier;
      const newSpeed = currentSpeed * speedIncrease;
      ball.vx = Math.cos(angle) * newSpeed;
      ball.vy = Math.sin(angle) * newSpeed;
    }
  }
}

/**
 * Checks and handles collision with top and bottom walls
 * @param {Object} ball - Ball object
 * @param {number} canvasHeight - Height of the canvas
 * @param {number} ballRadius - Radius of the ball
 * @returns {boolean} - True if collision occurred
 */
export function checkWallCollision(ball, canvasHeight, ballRadius) {
  if (ball.y - ballRadius <= 0 || ball.y + ballRadius >= canvasHeight) {
    ball.vy = -ball.vy;
    // Clamp ball position to prevent it from going outside bounds
    ball.y = Math.max(ballRadius, Math.min(canvasHeight - ballRadius, ball.y));
    return true;
  }
  return false;
}

/**
 * Checks collision between ball and paddle
 * @param {Object} ball - Ball object with x, y, vx, vy, radius
 * @param {Object} paddle - Paddle object with x, y, width, height
 * @returns {boolean} - True if collision occurred
 */
export function checkPaddleCollision(ball, paddle) {
  const ballLeft = ball.x - ball.radius;
  const ballRight = ball.x + ball.radius;
  const ballTop = ball.y - ball.radius;
  const ballBottom = ball.y + ball.radius;

  const paddleLeft = paddle.x;
  const paddleRight = paddle.x + paddle.width;
  const paddleTop = paddle.y;
  const paddleBottom = paddle.y + paddle.height;

  // AABB collision detection
  if (
    ballRight >= paddleLeft &&
    ballLeft <= paddleRight &&
    ballBottom >= paddleTop &&
    ballTop <= paddleBottom
  ) {
    return true;
  }
  return false;
}

/**
 * Handles ball-paddle collision with angle-based reflection
 * @param {Object} ball - Ball object
 * @param {Object} paddle - Paddle object
 * @param {boolean} isRightPaddle - True if ball hit right paddle, false for left
 * @param {number} maxSpeed - Maximum ball speed
 */
export function handlePaddleCollision(ball, paddle, isRightPaddle, maxSpeed = 14) {
  // Calculate relative position on paddle (0 to 1, where 0.5 is center)
  const relativeIntersectY = (paddle.y + paddle.height / 2 - ball.y) / (paddle.height / 2);
  
  // Clamp relativeIntersectY to [-1, 1]
  const clampedRelativeY = Math.max(-1, Math.min(1, relativeIntersectY));
  
  // Calculate bounce angle (in radians)
  // Max bounce angle is about 60 degrees (1.047 radians)
  const maxBounceAngle = Math.PI / 3;
  const bounceAngle = clampedRelativeY * maxBounceAngle;
  
  // Determine direction based on which paddle was hit
  const direction = isRightPaddle ? -1 : 1;
  
  // Calculate new velocity based on bounce angle
  const speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
  const newSpeed = Math.min(speed * 1.05, maxSpeed); // Slight speed increase on hit, capped at max
  
  ball.vx = direction * newSpeed * Math.cos(bounceAngle);
  ball.vy = -newSpeed * Math.sin(bounceAngle);
  
  // Prevent ball from getting stuck in paddle
  if (isRightPaddle) {
    ball.x = paddle.x - ball.radius;
  } else {
    ball.x = paddle.x + paddle.width + ball.radius;
  }
}

/**
 * Checks if ball has scored (passed paddle)
 * @param {Object} ball - Ball object
 * @param {number} canvasWidth - Width of the canvas
 * @param {number} ballRadius - Radius of the ball
 * @returns {string|null} - 'left' if left scored, 'right' if right scored, null otherwise
 */
export function checkScore(ball, canvasWidth, ballRadius) {
  if (ball.x - ballRadius <= 0) {
    return 'right'; // Right player scored
  }
  if (ball.x + ballRadius >= canvasWidth) {
    return 'left'; // Left player scored
  }
  return null;
}

/**
 * Resets ball to center with random initial velocity
 * @param {Object} ball - Ball object
 * @param {number} canvasWidth - Width of the canvas
 * @param {number} canvasHeight - Height of the canvas
 * @param {number} initialSpeed - Initial ball speed
 */
export function resetBall(ball, canvasWidth, canvasHeight, initialSpeed = 6) {
  ball.x = canvasWidth / 2;
  ball.y = canvasHeight / 2;
  
  // Reset speed multiplier when ball resets
  ball.speedMultiplier = 1.0;
  
  // Random direction (left or right)
  const direction = Math.random() > 0.5 ? 1 : -1;
  
  // Random angle (between -0.5 and 0.5 radians for more horizontal movement)
  const angle = (Math.random() - 0.5) * 0.8;
  
  ball.vx = direction * initialSpeed * Math.cos(angle);
  ball.vy = initialSpeed * Math.sin(angle);
}

