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
 * @param {number} paddleVy - Paddle's vertical velocity at the moment of impact (px/ms).
 *   A paddle moving while it strikes the ball imparts spin, like a real racket swing.
 */
export function handlePaddleCollision(ball, paddle, isRightPaddle, maxSpeed = 14, paddleVy = 0) {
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

  let vx = direction * newSpeed * Math.cos(bounceAngle);
  let vy = -newSpeed * Math.sin(bounceAngle);

  // Spin: a paddle moving up/down as it makes contact adds extra vertical
  // velocity and leaves the ball spinning, which curves its path afterward
  // (see applySpinCurve). Clamp the input so an instantaneous mouse jump
  // can't impart absurd amounts of spin.
  const clampedPaddleVy = Math.max(-1.2, Math.min(1.2, paddleVy));
  vy += clampedPaddleVy * 3.5;

  // Re-normalize so the added spin curves the shot without letting total
  // speed run away past what the game's speed cap intends.
  const finalSpeed = Math.sqrt(vx * vx + vy * vy);
  const maxAllowed = maxSpeed * 1.25;
  if (finalSpeed > maxAllowed) {
    const scale = maxAllowed / finalSpeed;
    vx *= scale;
    vy *= scale;
  }

  ball.vx = vx;
  ball.vy = vy;
  ball.spin = clampedPaddleVy * 0.6;
  ball.lastHitter = isRightPaddle ? 'ai' : 'player';

  // Prevent ball from getting stuck in paddle
  if (isRightPaddle) {
    ball.x = paddle.x - ball.radius;
  } else {
    ball.x = paddle.x + paddle.width + ball.radius;
  }
}

/**
 * Applies a decaying curve to the ball's trajectory based on spin left over
 * from the last paddle hit (topspin/backspin-style curve), then re-clamps
 * speed so the curve can't push the ball past the intended speed cap.
 * @param {Object} ball - Ball object (expects a `spin` property)
 * @param {number} normalizedDelta - Frame delta normalized to ~60fps (deltaTime / 16.67)
 * @param {number} maxSpeed - Maximum ball speed
 */
export function applySpinCurve(ball, normalizedDelta, maxSpeed = 14) {
  if (!ball.spin) return;

  ball.vy += ball.spin * normalizedDelta * 0.4;
  ball.spin *= 0.95;
  if (Math.abs(ball.spin) < 0.02) {
    ball.spin = 0;
  }

  const speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
  const maxAllowed = maxSpeed * 1.25;
  if (speed > maxAllowed) {
    const scale = maxAllowed / speed;
    ball.vx *= scale;
    ball.vy *= scale;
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
 * Resets ball to center with initial velocity
 * @param {Object} ball - Ball object
 * @param {number} canvasWidth - Width of the canvas
 * @param {number} canvasHeight - Height of the canvas
 * @param {number} initialSpeed - Initial ball speed
 * @param {'left'|'right'|null} serveDirection - Which side to serve toward.
 *   Mirrors real table tennis: the point's receiver gets served to, rather
 *   than a pure coin flip. Pass null for a random direction (e.g. match start).
 */
export function resetBall(ball, canvasWidth, canvasHeight, initialSpeed = 6, serveDirection = null) {
  ball.x = canvasWidth / 2;
  ball.y = canvasHeight / 2;

  // Reset speed multiplier and any leftover spin when the ball resets
  ball.speedMultiplier = 1.0;
  ball.spin = 0;

  const direction =
    serveDirection === 'left' ? -1 : serveDirection === 'right' ? 1 : Math.random() > 0.5 ? 1 : -1;

  // Random angle (between -0.5 and 0.5 radians for more horizontal movement)
  const angle = (Math.random() - 0.5) * 0.8;

  ball.vx = direction * initialSpeed * Math.cos(angle);
  ball.vy = initialSpeed * Math.sin(angle);
  ball.lastHitter = null;
}

/**
 * Checks if the ball collides with a powerup
 * @param {Object} ball - Ball object
 * @param {Object} powerup - Powerup object with x, y, radius
 * @returns {boolean} - True if collision occurred
 */
export function checkPowerupCollision(ball, powerup) {
  const dx = ball.x - powerup.x;
  const dy = ball.y - powerup.y;
  const distance = Math.sqrt(dx * dx + dy * dy);
  return distance < ball.radius + powerup.radius;
}

