// The juice: hit sparks, dust, embers, floating damage text, screen shake and hitstop. Effects
// live outside the fighters so a blow can be felt after the fighters have already moved on —
// sparks burst where the strike landed, the whole stage shudders by the blow's weight, and
// hitstop freezes the simulation (not the particles) for a few frames so a hit reads as impact.

const SPARK_COLORS = ['#ffffff', '#ffe066', '#ffb03a', '#ff7a2f'];
const BLOCK_COLORS = ['#eaf6ff', '#9fd8ff', '#5fb2ff'];

export class Effects {
  constructor() {
    this.particles = [];
    this.texts = [];
    this.rings = [];
    this.shakeMagnitude = 0;
    this.shakeTime = 0;
    this.hitstopSteps = 0; // simulation steps still frozen by the last landed blow
    this.flashTime = 0; // brief white flash on a K.O.
  }

  /** Freeze the fighters for `steps` simulation steps; particles keep flying. */
  freeze(steps) {
    this.hitstopSteps = Math.max(this.hitstopSteps, steps);
  }

  /** Consume one frozen step: true while the simulation should stay frozen. */
  consumeFreeze() {
    if (this.hitstopSteps <= 0) return false;
    this.hitstopSteps -= 1;
    return true;
  }

  shake(magnitude, seconds) {
    this.shakeMagnitude = Math.max(this.shakeMagnitude, magnitude);
    this.shakeTime = Math.max(this.shakeTime, seconds);
  }

  /** Current camera offset: a decaying jitter, recomputed every frame. */
  shakeOffset(time) {
    if (this.shakeTime <= 0) return { x: 0, y: 0 };
    const m = this.shakeMagnitude * Math.min(1, this.shakeTime * 6);
    return {
      x: Math.sin(time * 91.7) * m + Math.sin(time * 47.3) * m * 0.6,
      y: Math.cos(time * 83.1) * m * 0.7,
    };
  }

  burst(x, y, { count = 14, colors = SPARK_COLORS, speed = 420, size = 4, gravity = 500, life = 0.45, spread = Math.PI * 2, baseAngle = 0 } = {}) {
    for (let i = 0; i < count; i += 1) {
      const angle = baseAngle + (Math.random() - 0.5) * spread;
      const velocity = speed * (0.35 + Math.random() * 0.85);
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity - 60,
        life: life * (0.6 + Math.random() * 0.7),
        age: 0,
        size: size * (0.6 + Math.random() * 0.9),
        color: colors[Math.floor(Math.random() * colors.length)],
        gravity,
        drag: 2.2,
        glow: true,
      });
    }
  }

  hitSpark(x, y, heavy) {
    this.burst(x, y, { count: heavy ? 26 : 15, speed: heavy ? 620 : 430, size: heavy ? 5 : 4, life: 0.4 });
    this.rings.push({ x, y, radius: 6, age: 0, life: 0.22, color: '#ffe9a8', width: 4 });
  }

  blockSpark(x, y) {
    this.burst(x, y, { count: 10, colors: BLOCK_COLORS, speed: 320, size: 3.4, life: 0.3, spread: Math.PI * 0.9 });
    this.rings.push({ x, y, radius: 8, age: 0, life: 0.18, color: '#bfe4ff', width: 3 });
  }

  dust(x, y, count = 6) {
    this.burst(x, y, {
      count, colors: ['#8a7a5f', '#6e604a', '#a08b64'], speed: 130, size: 5, gravity: -60, life: 0.6, spread: Math.PI, baseAngle: -Math.PI / 2,
    });
  }

  emberTrail(x, y) {
    this.particles.push({
      x: x + (Math.random() - 0.5) * 26, y: y + (Math.random() - 0.5) * 40,
      vx: (Math.random() - 0.5) * 60, vy: -60 - Math.random() * 90,
      life: 0.5, age: 0, size: 4 + Math.random() * 4,
      color: ['#ff7a2f', '#ffb03a', '#ff5a3c'][Math.floor(Math.random() * 3)],
      gravity: -140, drag: 0.6, glow: true,
    });
  }

  floatingText(x, y, text, color = '#ffffff', size = 26) {
    this.texts.push({ x, y, text, color, size, age: 0, life: 0.9 });
  }

  koFlash() {
    this.flashTime = 0.28;
  }

  update(dt) {
    if (this.shakeTime > 0) {
      this.shakeTime -= dt;
      if (this.shakeTime <= 0) this.shakeMagnitude = 0;
    }
    if (this.flashTime > 0) this.flashTime -= dt;
    for (const p of this.particles) {
      p.age += dt;
      p.vy += p.gravity * dt;
      const drag = Math.max(0, 1 - p.drag * dt);
      p.vx *= drag;
      p.vy *= drag;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.particles = this.particles.filter((p) => p.age < p.life);
    for (const r of this.rings) {
      r.age += dt;
      r.radius += 340 * dt;
    }
    this.rings = this.rings.filter((r) => r.age < r.life);
    for (const t of this.texts) {
      t.age += dt;
      t.y -= 46 * dt;
    }
    this.texts = this.texts.filter((t) => t.age < t.life);
  }

  draw(ctx) {
    for (const r of this.rings) {
      const fade = 1 - r.age / r.life;
      ctx.save();
      ctx.globalAlpha = fade * 0.85;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.width * fade + 0.5;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    for (const p of this.particles) {
      const fade = 1 - p.age / p.life;
      ctx.save();
      ctx.globalAlpha = fade;
      if (p.glow) {
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 10;
      }
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * fade + 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    for (const t of this.texts) {
      const fade = 1 - t.age / t.life;
      ctx.save();
      ctx.globalAlpha = Math.min(1, fade * 1.6);
      ctx.font = `800 ${t.size}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(10, 8, 20, 0.85)';
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
      ctx.restore();
    }
  }

  /** A white flash over the whole arena, used the instant a K.O. lands. */
  drawFlash(ctx, width, height) {
    if (this.flashTime <= 0) return;
    ctx.save();
    ctx.globalAlpha = Math.min(0.55, this.flashTime * 2.2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }
}
