import { useEffect, useRef, useState } from 'react';
import {
  updateBallPosition,
  checkWallCollision,
  checkPaddleCollision,
  handlePaddleCollision,
  checkScore,
  resetBall,
  increaseBallSpeedOverTime,
} from '../utils/physics';
import { updateAIPaddle, calculateDifficulty, getDifficultySettings } from '../utils/ai';
import { ParticleSystem, BallTrail } from '../utils/effects';
import { playPaddleHit, playWallHit } from '../utils/sounds';

const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 400;
const PADDLE_WIDTH = 10;
const PADDLE_HEIGHT = 80;
const BALL_RADIUS = 8;
const PADDLE_SPEED = 0.2; // pixels per millisecond

export default function PingPongGame({ onScoreChange, isPaused, onGameOver, playerScore, aiScore, gameStarted, difficulty = 'normal' }) {
  const canvasRef = useRef(null);
  const animationFrameRef = useRef(null);
  const lastTimeRef = useRef(null);
  const particlesRef = useRef(new ParticleSystem());
  const trailRef = useRef(new BallTrail());
  
  // Use refs for game state that needs to be accessed in render loop
  const gameStateRef = useRef({
    ball: {
      x: CANVAS_WIDTH / 2,
      y: CANVAS_HEIGHT / 2,
      vx: 6,
      vy: 0,
      radius: BALL_RADIUS,
    },
    playerPaddle: {
      x: 20,
      y: CANVAS_HEIGHT / 2 - PADDLE_HEIGHT / 2,
      width: PADDLE_WIDTH,
      height: PADDLE_HEIGHT,
      glowIntensity: 0, // 0 to 1, fades over time
    },
    aiPaddle: {
      x: CANVAS_WIDTH - 20 - PADDLE_WIDTH,
      y: CANVAS_HEIGHT / 2 - PADDLE_HEIGHT / 2,
      width: PADDLE_WIDTH,
      height: PADDLE_HEIGHT,
      glowIntensity: 0, // 0 to 1, fades over time
    },
    keys: {
      up: false,
      down: false,
    },
    mouseY: null,
  });

  // State for input controls (React state for event handlers)
  const [inputState, setInputState] = useState({
    keys: { up: false, down: false },
    mouseY: null,
  });

  // Initialize ball position - don't start moving until game starts
  useEffect(() => {
    const ball = gameStateRef.current.ball;
    ball.x = CANVAS_WIDTH / 2;
    ball.y = CANVAS_HEIGHT / 2;
    ball.vx = 0;
    ball.vy = 0;
  }, []);

  // Reset ball when game starts
  useEffect(() => {
    if (gameStarted) {
      resetBall(gameStateRef.current.ball, CANVAS_WIDTH, CANVAS_HEIGHT);
      trailRef.current.clear();
      particlesRef.current.clear();
    } else {
      // Clear effects when game stops
      trailRef.current.clear();
      particlesRef.current.clear();
    }
  }, [gameStarted]);

  // Handle keyboard input
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        setInputState((prev) => ({ ...prev, keys: { ...prev.keys, up: true } }));
        gameStateRef.current.keys.up = true;
      }
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        setInputState((prev) => ({ ...prev, keys: { ...prev.keys, down: true } }));
        gameStateRef.current.keys.down = true;
      }
    };

    const handleKeyUp = (e) => {
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        setInputState((prev) => ({ ...prev, keys: { ...prev.keys, up: false } }));
        gameStateRef.current.keys.up = false;
      }
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        setInputState((prev) => ({ ...prev, keys: { ...prev.keys, down: false } }));
        gameStateRef.current.keys.down = false;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  // Handle mouse movement for paddle control
  useEffect(() => {
    const handleMouseMove = (e) => {
      const canvas = canvasRef.current;
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        const mouseY = e.clientY - rect.top;
        setInputState((prev) => ({ ...prev, mouseY }));
        gameStateRef.current.mouseY = mouseY;
      }
    };

    const canvas = canvasRef.current;
    if (canvas) {
      canvas.addEventListener('mousemove', handleMouseMove);
      return () => canvas.removeEventListener('mousemove', handleMouseMove);
    }
  }, []);

  // Game loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    lastTimeRef.current = performance.now();

    const gameLoop = (currentTime) => {
      if (isPaused) {
        animationFrameRef.current = requestAnimationFrame(gameLoop);
        return;
      }

      const deltaTime = currentTime - lastTimeRef.current;
      lastTimeRef.current = currentTime;

      const state = gameStateRef.current;
      const ball = state.ball;
      const playerPaddle = state.playerPaddle;
      const aiPaddle = state.aiPaddle;

      // Update player paddle position
      if (state.mouseY !== null) {
        // Mouse control (preferred)
        const targetY = state.mouseY - playerPaddle.height / 2;
        playerPaddle.y = Math.max(
          0,
          Math.min(CANVAS_HEIGHT - playerPaddle.height, targetY)
        );
      } else {
        // Keyboard control
        if (state.keys.up) {
          playerPaddle.y = Math.max(0, playerPaddle.y - PADDLE_SPEED * deltaTime);
        }
        if (state.keys.down) {
          playerPaddle.y = Math.min(
            CANVAS_HEIGHT - playerPaddle.height,
            playerPaddle.y + PADDLE_SPEED * deltaTime
          );
        }
      }

      // Only update game physics if game has started
      if (gameStarted) {
        // Get difficulty settings based on mode
        const difficultySettings = getDifficultySettings(difficulty);
        const adaptiveDifficulty = calculateDifficulty(aiScore || 0, playerScore || 0);
        // Combine mode difficulty with adaptive difficulty (average them)
        const reactionDelay = (difficultySettings.reactionDelay + adaptiveDifficulty) / 2;
        updateAIPaddle(aiPaddle, ball, CANVAS_WIDTH, CANVAS_HEIGHT, deltaTime, difficultySettings.paddleSpeed, reactionDelay);

        // Gradually increase ball speed over time (max 1.6x speed after ~30 seconds)
        // This makes the game progressively faster but still playable
        increaseBallSpeedOverTime(ball, deltaTime, 1.6, 0.02);

        // Update ball position
        updateBallPosition(ball, deltaTime / 16.67); // Normalize to ~60fps timing

        // Calculate ball speed for trail effect
        const ballSpeed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
        trailRef.current.addPoint(ball.x, ball.y, ballSpeed);

        // Check wall collisions
        const wallHit = checkWallCollision(ball, CANVAS_HEIGHT, BALL_RADIUS);
        if (wallHit) {
          playWallHit();
        }

        // Check paddle collisions
        if (checkPaddleCollision(ball, playerPaddle)) {
          const oldSpeed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
          handlePaddleCollision(ball, playerPaddle, false, 14);
          const newSpeed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
          
          // Trigger paddle glow
          playerPaddle.glowIntensity = 1.0;
          
          // Create particle effect at collision point
          particlesRef.current.createParticles(ball.x, ball.y, '#ff00ff', 10);
          
          // Play sound based on speed
          playPaddleHit(newSpeed);
        }
        if (checkPaddleCollision(ball, aiPaddle)) {
          const oldSpeed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
          handlePaddleCollision(ball, aiPaddle, true, 14);
          const newSpeed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
          
          // Trigger paddle glow
          aiPaddle.glowIntensity = 1.0;
          
          // Create particle effect at collision point
          particlesRef.current.createParticles(ball.x, ball.y, '#0080ff', 10);
          
          // Play sound based on speed
          playPaddleHit(newSpeed);
        }

        // Fade out paddle glow over time
        if (playerPaddle.glowIntensity > 0) {
          playerPaddle.glowIntensity = Math.max(0, playerPaddle.glowIntensity - deltaTime * 0.003); // Fades over ~333ms
        }
        if (aiPaddle.glowIntensity > 0) {
          aiPaddle.glowIntensity = Math.max(0, aiPaddle.glowIntensity - deltaTime * 0.003); // Fades over ~333ms
        }

        // Check for scoring
        const scoreResult = checkScore(ball, CANVAS_WIDTH, BALL_RADIUS);
        if (scoreResult) {
          if (onScoreChange) {
            onScoreChange(scoreResult === 'left' ? 'player' : 'ai');
          }
          // Clear effects on score
          trailRef.current.clear();
          particlesRef.current.clear();
          // Reset ball
          setTimeout(() => {
            resetBall(ball, CANVAS_WIDTH, CANVAS_HEIGHT);
          }, 100);
        }

        // Update effects
        particlesRef.current.update();
        trailRef.current.update();
      }

      // Render with current state
      render(ctx, state);

      animationFrameRef.current = requestAnimationFrame(gameLoop);
    };

    animationFrameRef.current = requestAnimationFrame(gameLoop);

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [isPaused, onScoreChange, onGameOver, playerScore, aiScore, gameStarted, difficulty]);

  // Render function
  const render = (ctx, state) => {
    // Clear canvas
    ctx.fillStyle = '#0a1929';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Draw center line (net)
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 10]);
    ctx.beginPath();
    ctx.moveTo(CANVAS_WIDTH / 2, 0);
    ctx.lineTo(CANVAS_WIDTH / 2, CANVAS_HEIGHT);
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw ball trail (behind ball)
    if (gameStarted) {
      trailRef.current.render(ctx);
    }

    // Draw paddles with glow effect
    // Player paddle glow
    if (state.playerPaddle.glowIntensity > 0) {
      ctx.shadowBlur = 30 * state.playerPaddle.glowIntensity;
      ctx.shadowColor = '#ff00ff';
      ctx.fillStyle = `rgba(255, 0, 255, ${0.3 * state.playerPaddle.glowIntensity})`;
      ctx.fillRect(
        state.playerPaddle.x - 5,
        state.playerPaddle.y - 5,
        state.playerPaddle.width + 10,
        state.playerPaddle.height + 10
      );
      ctx.shadowBlur = 0;
    }

    // Player paddle
    ctx.fillStyle = '#ff00ff'; // Magenta for player paddle
    ctx.fillRect(
      state.playerPaddle.x,
      state.playerPaddle.y,
      state.playerPaddle.width,
      state.playerPaddle.height
    );

    // AI paddle glow
    if (state.aiPaddle.glowIntensity > 0) {
      ctx.shadowBlur = 30 * state.aiPaddle.glowIntensity;
      ctx.shadowColor = '#0080ff';
      ctx.fillStyle = `rgba(0, 128, 255, ${0.3 * state.aiPaddle.glowIntensity})`;
      ctx.fillRect(
        state.aiPaddle.x - 5,
        state.aiPaddle.y - 5,
        state.aiPaddle.width + 10,
        state.aiPaddle.height + 10
      );
      ctx.shadowBlur = 0;
    }

    // AI paddle
    ctx.fillStyle = '#0080ff'; // Blue for AI paddle
    ctx.fillRect(
      state.aiPaddle.x,
      state.aiPaddle.y,
      state.aiPaddle.width,
      state.aiPaddle.height
    );

    // Draw particles (behind ball)
    if (gameStarted) {
      particlesRef.current.render(ctx);
    }

    // Calculate ball speed for dynamic glow
    const ballSpeed = Math.sqrt(state.ball.vx * state.ball.vx + state.ball.vy * state.ball.vy);
    const speedRatio = Math.min(ballSpeed / 14, 1); // Normalize to 0-1
    const glowIntensity = 15 + speedRatio * 25; // More speed = more glow

    // Draw ball with dynamic glow based on speed
    ctx.fillStyle = '#00ff00';
    ctx.beginPath();
    ctx.arc(state.ball.x, state.ball.y, state.ball.radius, 0, Math.PI * 2);
    ctx.fill();

    // Draw glow effect on ball (intensity based on speed)
    ctx.shadowBlur = glowIntensity;
    ctx.shadowColor = `rgba(0, 255, 0, ${0.5 + speedRatio * 0.5})`;
    ctx.beginPath();
    ctx.arc(state.ball.x, state.ball.y, state.ball.radius + 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Draw outer glow ring for high speed
    if (speedRatio > 0.7) {
      ctx.strokeStyle = `rgba(0, 255, 0, ${(speedRatio - 0.7) * 2})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(state.ball.x, state.ball.y, state.ball.radius + 4, 0, Math.PI * 2);
      ctx.stroke();
    }
  };

  return (
    <canvas
      ref={canvasRef}
      width={CANVAS_WIDTH}
      height={CANVAS_HEIGHT}
      style={{ display: 'block', borderRadius: '8px' }}
    />
  );
}

