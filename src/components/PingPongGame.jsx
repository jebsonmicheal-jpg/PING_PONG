import { useEffect, useRef } from 'react';
import {
  updateBallPosition,
  checkWallCollision,
  checkPaddleCollision,
  handlePaddleCollision,
  checkScore,
  resetBall,
  increaseBallSpeedOverTime,
  applySpinCurve,
  checkPowerupCollision,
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
const MAX_BALL_SPEED = 14;

/**
 * Draws a rounded rectangle path (paddles, table border) without relying on
 * the newer CanvasRenderingContext2D.roundRect, which some engines lack.
 */
function traceRoundedRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

export default function PingPongGame({ onScoreChange, isPaused, playerScore, aiScore, gameStarted, difficulty = 'normal' }) {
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
      spin: 0, // left over from the last paddle hit; curves the flight path, then decays
      spinAngle: 0, // purely visual, drives the rotating highlight on the ball
    },
    playerPaddle: {
      x: 20,
      y: CANVAS_HEIGHT / 2 - PADDLE_HEIGHT / 2,
      width: PADDLE_WIDTH,
      height: PADDLE_HEIGHT,
      glowIntensity: 0, // 0 to 1, fades over time
      vy: 0, // px/ms, used to impart spin on contact
    },
    aiPaddle: {
      x: CANVAS_WIDTH - 20 - PADDLE_WIDTH,
      y: CANVAS_HEIGHT / 2 - PADDLE_HEIGHT / 2,
      width: PADDLE_WIDTH,
      height: PADDLE_HEIGHT,
      glowIntensity: 0, // 0 to 1, fades over time
      vy: 0,
    },
    keys: {
      up: false,
      down: false,
    },
    mouseY: null,
    scoring: false, // true while a point is being awarded and the ball waits to reset
    shake: 0, // screen-shake intensity, decays each frame
    powerups: [], // currently spawned powerups on table
    powerupSpawnTimer: 0, // time until next powerup spawn
    activeEffects: {
      player: { expandTimer: 0, frostbiteTimer: 0 },
      ai: { expandTimer: 0, frostbiteTimer: 0 },
      hyperStrike: false, // active until next hit
    }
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
        gameStateRef.current.keys.up = true;
      }
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        gameStateRef.current.keys.down = true;
      }
    };

    const handleKeyUp = (e) => {
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        gameStateRef.current.keys.up = false;
      }
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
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

  // Handle mouse and touch input for paddle control
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Maps a client-space Y coordinate to the canvas's internal coordinate
    // space, accounting for CSS scaling (the canvas is rendered smaller than
    // its internal resolution on narrow/mobile screens).
    const toCanvasY = (clientY) => {
      const rect = canvas.getBoundingClientRect();
      const scaleY = canvas.height / rect.height;
      return (clientY - rect.top) * scaleY;
    };

    const handleMouseMove = (e) => {
      gameStateRef.current.mouseY = toCanvasY(e.clientY);
    };

    const handleMouseLeave = () => {
      // Release pointer control so keyboard input can take back over
      gameStateRef.current.mouseY = null;
    };

    const handleTouchMove = (e) => {
      if (e.touches.length === 0) return;
      e.preventDefault(); // prevent the page from scrolling while dragging
      gameStateRef.current.mouseY = toCanvasY(e.touches[0].clientY);
    };

    const handleTouchEnd = () => {
      gameStateRef.current.mouseY = null;
    };

    canvas.addEventListener('mousemove', handleMouseMove);
    canvas.addEventListener('mouseleave', handleMouseLeave);
    canvas.addEventListener('touchstart', handleTouchMove, { passive: false });
    canvas.addEventListener('touchmove', handleTouchMove, { passive: false });
    canvas.addEventListener('touchend', handleTouchEnd);
    canvas.addEventListener('touchcancel', handleTouchEnd);

    return () => {
      canvas.removeEventListener('mousemove', handleMouseMove);
      canvas.removeEventListener('mouseleave', handleMouseLeave);
      canvas.removeEventListener('touchstart', handleTouchMove);
      canvas.removeEventListener('touchmove', handleTouchMove);
      canvas.removeEventListener('touchend', handleTouchEnd);
      canvas.removeEventListener('touchcancel', handleTouchEnd);
    };
  }, []);

  // Game loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    lastTimeRef.current = performance.now();

    const gameLoop = (currentTime) => {
      if (isPaused) {
        // Keep the clock moving while paused so the next active frame
        // doesn't see a deltaTime spanning the whole paused duration
        // (which would otherwise make the ball/AI jump on resume).
        lastTimeRef.current = currentTime;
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
      const playerPrevY = playerPaddle.y;
      
      // Determine player speed (Frostbite effect)
      const isPlayerFrostbitten = state.activeEffects.player.frostbiteTimer > 0;
      const currentPlayerSpeed = isPlayerFrostbitten ? PADDLE_SPEED * 0.4 : PADDLE_SPEED;

      if (state.mouseY !== null) {
        // Mouse control (preferred)
        const targetY = state.mouseY - playerPaddle.height / 2;
        const clampedTarget = Math.max(0, Math.min(CANVAS_HEIGHT - playerPaddle.height, targetY));
        
        if (isPlayerFrostbitten) {
          // Cap mouse movement speed if frostbitten
          const distance = clampedTarget - playerPaddle.y;
          const maxMove = currentPlayerSpeed * deltaTime;
          if (Math.abs(distance) > maxMove) {
            playerPaddle.y += Math.sign(distance) * maxMove;
          } else {
            playerPaddle.y = clampedTarget;
          }
        } else {
          playerPaddle.y = clampedTarget;
        }
      } else {
        // Keyboard control
        if (state.keys.up) {
          playerPaddle.y = Math.max(0, playerPaddle.y - currentPlayerSpeed * deltaTime);
        }
        if (state.keys.down) {
          playerPaddle.y = Math.min(
            CANVAS_HEIGHT - playerPaddle.height,
            playerPaddle.y + currentPlayerSpeed * deltaTime
          );
        }
      }
      // Track velocity so a fast paddle swing can impart spin on contact
      playerPaddle.vy = deltaTime > 0 ? (playerPaddle.y - playerPrevY) / deltaTime : 0;

      // Only update game physics if game has started
      if (gameStarted) {
        const difficultySettings = getDifficultySettings(difficulty);
        const adaptiveDifficulty = calculateDifficulty(aiScore || 0, playerScore || 0);
        // Combine mode difficulty with adaptive difficulty (average them)
        const reactionDelay = (difficultySettings.reactionDelay + adaptiveDifficulty) / 2;
        
        // Frostbite effect for AI
        const isAIFrostbitten = state.activeEffects.ai.frostbiteTimer > 0;
        const currentAIPaddleSpeed = isAIFrostbitten ? difficultySettings.paddleSpeed * 0.4 : difficultySettings.paddleSpeed;

        const aiPrevY = aiPaddle.y;
        updateAIPaddle(
          aiPaddle,
          ball,
          CANVAS_WIDTH,
          CANVAS_HEIGHT,
          deltaTime,
          currentAIPaddleSpeed,
          reactionDelay,
          difficultySettings.errorMargin
        );
        aiPaddle.vy = deltaTime > 0 ? (aiPaddle.y - aiPrevY) / deltaTime : 0;

        // Freeze ball physics while a point is being awarded, so the ball
        // doesn't keep flying past the goal line and re-triggering a score
        // multiple times before it gets reset.
        if (!state.scoring) {
          const normalizedDelta = deltaTime / 16.67; // Normalize to ~60fps timing

          // Gradually increase ball speed over time (max 1.6x speed after ~30 seconds)
          // This makes the game progressively faster but still playable
          increaseBallSpeedOverTime(ball, deltaTime, 1.6, 0.02);

          // Curve the ball based on spin left over from the last hit, and
          // spin the visual highlight to match
          applySpinCurve(ball, normalizedDelta, MAX_BALL_SPEED);
          ball.spinAngle = (ball.spinAngle || 0) + (ball.spin || 0) * normalizedDelta * 0.3;

          // Update ball position
          updateBallPosition(ball, normalizedDelta);

          // Process Powerups
          state.powerupSpawnTimer -= deltaTime;
          if (state.powerupSpawnTimer <= 0 && state.powerups.length < 1) {
            const types = ['expand', 'frostbite', 'hyperStrike'];
            const type = types[Math.floor(Math.random() * types.length)];
            state.powerups.push({
              x: CANVAS_WIDTH / 4 + Math.random() * (CANVAS_WIDTH / 2),
              y: 50 + Math.random() * (CANVAS_HEIGHT - 100),
              radius: 18,
              type,
            });
            state.powerupSpawnTimer = 10000 + Math.random() * 15000; // 10-25 seconds
          }

          if (ball.lastHitter) {
            for (let i = state.powerups.length - 1; i >= 0; i--) {
              const p = state.powerups[i];
              if (checkPowerupCollision(ball, p)) {
                const hitter = ball.lastHitter;
                const opponent = hitter === 'player' ? 'ai' : 'player';
                let particleColor = '#ffffff';

                if (p.type === 'expand') {
                  state.activeEffects[hitter].expandTimer = 10000;
                  particleColor = '#00ffaa';
                } else if (p.type === 'frostbite') {
                  state.activeEffects[opponent].frostbiteTimer = 5000;
                  particleColor = '#00aaff';
                } else if (p.type === 'hyperStrike') {
                  state.activeEffects.hyperStrike = true;
                  particleColor = '#ff2200';
                  // Instantly boost ball speed
                  const speedBoost = 1.6;
                  ball.vx *= speedBoost;
                  ball.vy *= speedBoost;
                }
                
                particlesRef.current.createParticles(p.x, p.y, particleColor, 30);
                state.powerups.splice(i, 1);
              }
            }
          }

          // Apply active effects sizes
          playerPaddle.height = state.activeEffects.player.expandTimer > 0 ? PADDLE_HEIGHT * 2 : PADDLE_HEIGHT;
          aiPaddle.height = state.activeEffects.ai.expandTimer > 0 ? PADDLE_HEIGHT * 2 : PADDLE_HEIGHT;

          // Update effect timers
          if (state.activeEffects.player.expandTimer > 0) state.activeEffects.player.expandTimer -= deltaTime;
          if (state.activeEffects.ai.expandTimer > 0) state.activeEffects.ai.expandTimer -= deltaTime;
          if (state.activeEffects.player.frostbiteTimer > 0) state.activeEffects.player.frostbiteTimer -= deltaTime;
          if (state.activeEffects.ai.frostbiteTimer > 0) state.activeEffects.ai.frostbiteTimer -= deltaTime;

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
            handlePaddleCollision(ball, playerPaddle, false, MAX_BALL_SPEED, playerPaddle.vy);
            state.activeEffects.hyperStrike = false; // Reset hyper strike on hit
            const newSpeed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);

            // Trigger paddle glow
            playerPaddle.glowIntensity = 1.0;
            // A hard-hit shot rattles the table
            state.shake = Math.max(state.shake, (newSpeed / MAX_BALL_SPEED) * 5);

            // Create particle effect at collision point
            particlesRef.current.createParticles(ball.x, ball.y, '#ff00ff', 10);

            // Play sound based on speed
            playPaddleHit(newSpeed);
          }
          if (checkPaddleCollision(ball, aiPaddle)) {
            handlePaddleCollision(ball, aiPaddle, true, MAX_BALL_SPEED, aiPaddle.vy);
            state.activeEffects.hyperStrike = false; // Reset hyper strike on hit
            const newSpeed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);

            // Trigger paddle glow
            aiPaddle.glowIntensity = 1.0;
            state.shake = Math.max(state.shake, (newSpeed / MAX_BALL_SPEED) * 5);

            // Create particle effect at collision point
            particlesRef.current.createParticles(ball.x, ball.y, '#0080ff', 10);

            // Play sound based on speed
            playPaddleHit(newSpeed);
          }

          // Check for scoring
          const scoreResult = checkScore(ball, CANVAS_WIDTH, BALL_RADIUS);
          if (scoreResult) {
            state.scoring = true;
            if (onScoreChange) {
              onScoreChange(scoreResult === 'left' ? 'player' : 'ai');
            }
            // Clear effects on score
            trailRef.current.clear();
            particlesRef.current.clear();
            // Serve toward whoever just conceded the point, same as a real
            // table-tennis serve going to the receiver. The delay just needs
            // to outlast the brief window before the parent's isPaused prop
            // (set in response to onScoreChange) actually takes hold — the
            // reset itself stays invisible either way since nothing renders
            // while paused.
            const serveDirection = scoreResult === 'left' ? 'right' : 'left';
            setTimeout(() => {
              resetBall(ball, CANVAS_WIDTH, CANVAS_HEIGHT, 6, serveDirection);
              state.scoring = false;
            }, 300);
          }
        }

        // Fade out paddle glow over time
        if (playerPaddle.glowIntensity > 0) {
          playerPaddle.glowIntensity = Math.max(0, playerPaddle.glowIntensity - deltaTime * 0.003); // Fades over ~333ms
        }
        if (aiPaddle.glowIntensity > 0) {
          aiPaddle.glowIntensity = Math.max(0, aiPaddle.glowIntensity - deltaTime * 0.003); // Fades over ~333ms
        }

        // Decay screen shake
        if (state.shake > 0) {
          state.shake *= 0.85;
          if (state.shake < 0.1) state.shake = 0;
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
  }, [isPaused, onScoreChange, playerScore, aiScore, gameStarted, difficulty]);

  // Render function
  const render = (ctx, state) => {
    ctx.save();

    // Screen shake: nudge the whole scene for a couple frames after a hard hit
    if (state.shake > 0) {
      const s = state.shake;
      ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
    }

    // Table surface with a deep neon glow
    ctx.fillStyle = '#050b14';
    ctx.fillRect(-10, -10, CANVAS_WIDTH + 20, CANVAS_HEIGHT + 20);
    const spotlight = ctx.createRadialGradient(
      CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2, 0,
      CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2, CANVAS_WIDTH * 0.7
    );
    spotlight.addColorStop(0, 'rgba(16, 42, 67, 0.8)');
    spotlight.addColorStop(1, 'rgba(5, 11, 20, 0)');
    ctx.fillStyle = spotlight;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Subtle Glowing Grid
    ctx.beginPath();
    ctx.strokeStyle = 'rgba(100, 255, 218, 0.05)';
    ctx.lineWidth = 1;
    for(let x = 0; x <= CANVAS_WIDTH; x += 40) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, CANVAS_HEIGHT);
    }
    for(let y = 0; y <= CANVAS_HEIGHT; y += 40) {
      ctx.moveTo(0, y);
      ctx.lineTo(CANVAS_WIDTH, y);
    }
    ctx.stroke();

    // Table boundary line (Neon Edge)
    ctx.strokeStyle = 'rgba(100, 255, 218, 0.4)';
    ctx.shadowBlur = 10;
    ctx.shadowColor = 'rgba(100, 255, 218, 0.6)';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, CANVAS_WIDTH - 4, CANVAS_HEIGHT - 4);
    ctx.shadowBlur = 0;

    // Draw center line (net)
    ctx.strokeStyle = 'rgba(230, 241, 255, 0.8)';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 10]);
    ctx.beginPath();
    ctx.moveTo(CANVAS_WIDTH / 2, 0);
    ctx.lineTo(CANVAS_WIDTH / 2, CANVAS_HEIGHT);
    ctx.stroke();
    ctx.setLineDash([]);

    // Vignette to focus attention toward the center of play
    const vignette = ctx.createRadialGradient(
      CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2, CANVAS_HEIGHT * 0.35,
      CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2, CANVAS_WIDTH * 0.62
    );
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.35)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Draw powerups
    if (gameStarted) {
      state.powerups.forEach(p => drawPowerup(ctx, p));
    }

    // Draw ball trail (behind ball)
    if (gameStarted) {
      trailRef.current.render(ctx);
    }

    drawPaddle(ctx, state.playerPaddle, '#ff00ff', '#ff8cff', '255, 0, 255');
    drawPaddle(ctx, state.aiPaddle, '#0080ff', '#7ec4ff', '0, 128, 255');

    // Draw particles (behind ball)
    if (gameStarted) {
      particlesRef.current.render(ctx);
    }

    drawBall(ctx, state.ball, state.activeEffects.hyperStrike);

    ctx.restore();
  };

  const drawPowerup = (ctx, powerup) => {
    let color, glowColor, icon;
    if (powerup.type === 'expand') {
      color = '#00ffaa';
      glowColor = 'rgba(0, 255, 170, 0.6)';
      icon = '↕️';
    } else if (powerup.type === 'frostbite') {
      color = '#00aaff';
      glowColor = 'rgba(0, 170, 255, 0.6)';
      icon = '❄️';
    } else if (powerup.type === 'hyperStrike') {
      color = '#ff2200';
      glowColor = 'rgba(255, 34, 0, 0.6)';
      icon = '🔥';
    }

    ctx.save();
    ctx.shadowBlur = 15;
    ctx.shadowColor = color;
    
    // Outer pulse ring
    const pulseScale = 1 + Math.sin(performance.now() * 0.005) * 0.2;
    ctx.beginPath();
    ctx.arc(powerup.x, powerup.y, powerup.radius * pulseScale, 0, Math.PI * 2);
    ctx.strokeStyle = glowColor;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Inner orb
    ctx.beginPath();
    ctx.arc(powerup.x, powerup.y, powerup.radius, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.shadowBlur = 0;

    // Icon (emoji)
    ctx.font = '16px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(icon, powerup.x, powerup.y + 1);
    ctx.restore();
  };

  // Draws a paddle as a rounded, gradient-shaded bar (reads as a solid
  // paddle/racket rather than a flat rectangle) plus its hit-glow aura.
  const drawPaddle = (ctx, paddle, color, highlightColor, glowRgb) => {
    if (paddle.glowIntensity > 0) {
      ctx.shadowBlur = 30 * paddle.glowIntensity;
      ctx.shadowColor = color;
      ctx.fillStyle = `rgba(${glowRgb}, ${0.3 * paddle.glowIntensity})`;
      traceRoundedRect(ctx, paddle.x - 5, paddle.y - 5, paddle.width + 10, paddle.height + 10, 8);
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    const gradient = ctx.createLinearGradient(paddle.x, 0, paddle.x + paddle.width, 0);
    gradient.addColorStop(0, highlightColor);
    gradient.addColorStop(0.5, color);
    gradient.addColorStop(1, color);
    ctx.fillStyle = gradient;
    traceRoundedRect(ctx, paddle.x, paddle.y, paddle.width, paddle.height, paddle.width / 2);
    ctx.fill();
  };

  // Draws the ball as a shaded sphere with a rotating highlight that hints
  // at its current spin, plus a speed-scaled glow.
  const drawBall = (ctx, ball, isHyperStrike) => {
    const ballSpeed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
    const speedRatio = Math.min(ballSpeed / MAX_BALL_SPEED, 1);
    const glowIntensity = isHyperStrike ? 30 : 15 + speedRatio * 25;

    const baseColor = isHyperStrike ? '#ff2200' : '#00ff00';
    const glowColor = isHyperStrike ? `rgba(255, 34, 0, ${0.7 + speedRatio * 0.3})` : `rgba(0, 255, 0, ${0.5 + speedRatio * 0.5})`;

    // Glow (drawn first, behind the ball body — a canvas shadow's opacity
    // tracks its source shape's alpha, so this fill needs to be fully
    // opaque or the glow washes out along with it)
    ctx.shadowBlur = glowIntensity;
    ctx.shadowColor = glowColor;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.radius + 2, 0, Math.PI * 2);
    ctx.fillStyle = baseColor;
    ctx.fill();
    ctx.shadowBlur = 0;

    // Sphere shading: light source top-left, darker toward the rim
    const sphereGradient = ctx.createRadialGradient(
      ball.x - ball.radius * 0.4, ball.y - ball.radius * 0.4, 0.5,
      ball.x, ball.y, ball.radius
    );
    if (isHyperStrike) {
      sphereGradient.addColorStop(0, '#ffaa88');
      sphereGradient.addColorStop(0.4, '#ff4400');
      sphereGradient.addColorStop(1, '#881100');
    } else {
      sphereGradient.addColorStop(0, '#d6ffe0');
      sphereGradient.addColorStop(0.4, '#3dff6e');
      sphereGradient.addColorStop(1, '#0d8c2e');
    }
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
    ctx.fillStyle = sphereGradient;
    ctx.fill();

    // Rotating highlight, indicating spin imparted by the last paddle hit
    if (ball.spin) {
      const angle = ball.spinAngle || 0;
      const hx = ball.x + Math.cos(angle) * ball.radius * 0.5;
      const hy = ball.y + Math.sin(angle) * ball.radius * 0.5;
      ctx.beginPath();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
      ctx.arc(hx, hy, ball.radius * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Outer glow ring for high speed
    if (speedRatio > 0.7) {
      ctx.strokeStyle = `rgba(0, 255, 0, ${(speedRatio - 0.7) * 2})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.radius + 4, 0, Math.PI * 2);
      ctx.stroke();
    }
  };

  return (
    <canvas
      ref={canvasRef}
      className="game-canvas"
      width={CANVAS_WIDTH}
      height={CANVAS_HEIGHT}
    />
  );
}

