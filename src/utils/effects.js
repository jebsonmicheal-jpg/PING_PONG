/**
 * Particle effect system for game visual effects
 */

export class ParticleSystem {
  constructor() {
    this.particles = [];
  }

  /**
   * Create particles at a position
   * @param {number} x - X position
   * @param {number} y - Y position
   * @param {string} color - Particle color
   * @param {number} count - Number of particles
   */
  createParticles(x, y, color, count = 8) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count;
      const speed = 1 + Math.random() * 2;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1.0,
        decay: 0.02 + Math.random() * 0.02,
        color,
        size: 2 + Math.random() * 3,
      });
    }
  }

  /**
   * Update all particles
   */
  update() {
    this.particles = this.particles.filter((particle) => {
      particle.x += particle.vx;
      particle.y += particle.vy;
      particle.life -= particle.decay;
      particle.vx *= 0.98; // Friction
      particle.vy *= 0.98;
      return particle.life > 0;
    });
  }

  /**
   * Render all particles
   * @param {CanvasRenderingContext2D} ctx - Canvas context
   */
  render(ctx) {
    this.particles.forEach((particle) => {
      ctx.save();
      ctx.globalAlpha = particle.life;
      ctx.fillStyle = particle.color;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  /**
   * Clear all particles
   */
  clear() {
    this.particles = [];
  }
}

/**
 * Ball trail effect for speed visualization
 */
export class BallTrail {
  constructor() {
    this.trail = [];
    this.maxTrailLength = 10;
  }

  /**
   * Add a point to the trail
   * @param {number} x - X position
   * @param {number} y - Y position
   * @param {number} speed - Ball speed
   */
  addPoint(x, y, speed) {
    this.trail.push({ x, y, speed, life: 1.0 });
    if (this.trail.length > this.maxTrailLength) {
      this.trail.shift();
    }
  }

  /**
   * Update trail (fade out old points)
   */
  update() {
    this.trail.forEach((point) => {
      point.life -= 0.1;
    });
    this.trail = this.trail.filter((point) => point.life > 0);
  }

  /**
   * Render the trail
   * @param {CanvasRenderingContext2D} ctx - Canvas context
   */
  render(ctx) {
    if (this.trail.length < 2) return;

    for (let i = 0; i < this.trail.length - 1; i++) {
      const point = this.trail[i];
      const nextPoint = this.trail[i + 1];

      const alpha = point.life * 0.5;
      const lineWidth = 2 + (point.speed / 5) * 2;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = '#00ff00';
      ctx.lineWidth = lineWidth;
      ctx.shadowBlur = 5;
      ctx.shadowColor = '#00ff00';
      ctx.beginPath();
      ctx.moveTo(point.x, point.y);
      ctx.lineTo(nextPoint.x, nextPoint.y);
      ctx.stroke();
      ctx.restore();
    }
  }

  /**
   * Clear the trail
   */
  clear() {
    this.trail = [];
  }
}

