// The Stormforge arena: a rooftop forge-temple at dusk, drawn in layered bands so the stage has
// depth without ever fighting the fighters for attention — a hot amber sky and low sun behind
// silhouetted peaks, a mid band of broken pillars and hanging chains, the fighting floor of
// dark planks and glowing forge seams, and two braziers whose flames lick upward at the edges.
// Everything is drawn with canvas shapes; nothing is loaded.

const PEAKS = [0, 150, 320, 470, 610, 780, 930, 1090, 1280];
const PILLARS = [96, 316, 556, 796, 1036, 1216];

function drawSky(ctx, width, height) {
  const sky = ctx.createLinearGradient(0, 0, 0, height * 0.78);
  sky.addColorStop(0, '#1c1440');
  sky.addColorStop(0.45, '#5c2350');
  sky.addColorStop(0.78, '#b3472e');
  sky.addColorStop(1, '#e8862f');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
}

function drawSun(ctx, time) {
  const cx = 880;
  const cy = 392;
  const glow = ctx.createRadialGradient(cx, cy, 10, cx, cy, 210);
  glow.addColorStop(0, 'rgba(255, 190, 90, 0.75)');
  glow.addColorStop(0.35, 'rgba(255, 140, 60, 0.28)');
  glow.addColorStop(1, 'rgba(255, 120, 50, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - 220, cy - 220, 440, 440);
  ctx.fillStyle = '#ffd98c';
  ctx.beginPath();
  ctx.arc(cx, cy, 58 + Math.sin(time * 0.8) * 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 170, 80, 0.5)';
  ctx.beginPath();
  ctx.arc(cx, cy, 74, 0, Math.PI * 2);
  ctx.fill();
}

function drawPeaks(ctx, groundY, drift) {
  ctx.fillStyle = '#2a1a3e';
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  for (let i = 0; i < PEAKS.length; i += 1) {
    const x = PEAKS[i] + drift;
    const peakY = 268 + ((i * 53) % 90);
    ctx.lineTo(x, i % 2 === 0 ? peakY : peakY + 120);
  }
  ctx.lineTo(1280, groundY);
  ctx.closePath();
  ctx.fill();
  // Snow-fire rims: a thin ember line along the ridge so the band reads against the sky.
  ctx.strokeStyle = 'rgba(255, 150, 80, 0.25)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawPillars(ctx, groundY, time) {
  for (let i = 0; i < PILLARS.length; i += 1) {
    const x = PILLARS[i];
    const broken = (i * 37) % 130;
    const top = 300 + broken;
    ctx.fillStyle = '#17102a';
    ctx.fillRect(x - 21, top, 42, groundY - top);
    ctx.fillRect(x - 28, top - 12, 56, 14); // capital
    ctx.fillStyle = 'rgba(255, 170, 90, 0.10)';
    ctx.fillRect(x - 21, top, 7, groundY - top); // lit edge
    // A hanging chain from the capital, swaying gently.
    const sway = Math.sin(time * 0.9 + i * 1.7) * 6;
    ctx.strokeStyle = 'rgba(10, 6, 20, 0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + 14, top + 2);
    ctx.quadraticCurveTo(x + 14 + sway, top + 60, x + 14 + sway * 1.6, top + 116);
    ctx.stroke();
  }
  // The back wall band the pillars stand on.
  ctx.fillStyle = '#120b22';
  ctx.fillRect(0, groundY - 26, 1280, 26);
}

function drawBrazier(ctx, x, groundY, time, phase) {
  ctx.fillStyle = '#0d0918';
  ctx.beginPath();
  ctx.moveTo(x - 30, groundY);
  ctx.lineTo(x - 16, groundY - 44);
  ctx.lineTo(x + 16, groundY - 44);
  ctx.lineTo(x + 30, groundY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#241534';
  ctx.fillRect(x - 24, groundY - 52, 48, 10);
  const flicker = Math.sin(time * 11 + phase) * 3 + Math.sin(time * 23 + phase * 2) * 1.6;
  const flame = ctx.createRadialGradient(x, groundY - 62, 2, x, groundY - 62, 46 + flicker);
  flame.addColorStop(0, 'rgba(255, 230, 160, 0.95)');
  flame.addColorStop(0.4, 'rgba(255, 150, 60, 0.6)');
  flame.addColorStop(1, 'rgba(255, 90, 40, 0)');
  ctx.fillStyle = flame;
  ctx.beginPath();
  ctx.ellipse(x, groundY - 64, 16 + flicker * 0.5, 38 + flicker * 1.7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 240, 190, 0.9)';
  ctx.beginPath();
  ctx.ellipse(x, groundY - 58, 6.5, 15 + flicker, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawFloor(ctx, groundY, width, height) {
  const floor = ctx.createLinearGradient(0, groundY, 0, height);
  floor.addColorStop(0, '#2b1d33');
  floor.addColorStop(0.12, '#211529');
  floor.addColorStop(1, '#0d0916');
  ctx.fillStyle = floor;
  ctx.fillRect(0, groundY, width, height - groundY);
  // Plank seams running away from the viewer.
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 10; i += 1) {
    const x = i * 128;
    ctx.beginPath();
    ctx.moveTo(x, groundY);
    ctx.lineTo(x + (x - 640) * 0.24, height);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, groundY + 52);
  ctx.lineTo(width, groundY + 52);
  ctx.stroke();
  // The forge seam: a molten line under the fighting line, pulsing slowly.
  const pulse = 0.55 + Math.sin(performance.now() / 480) * 0.2;
  ctx.fillStyle = `rgba(255, 122, 47, ${pulse})`;
  ctx.fillRect(0, groundY - 3, width, 3);
  ctx.fillStyle = 'rgba(255, 200, 110, 0.85)';
  ctx.fillRect(0, groundY - 1.5, width, 1.2);
  // Centre mark: the duel circle.
  ctx.strokeStyle = 'rgba(232, 244, 242, 0.14)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(640, groundY + 66, 190, 26, 0, 0, Math.PI * 2);
  ctx.stroke();
}

/** Draw the whole arena. `time` is seconds; `parallax` is a slow drift for the far band. */
export function drawStage(ctx, time, groundY, width, height) {
  drawSky(ctx, width, height);
  drawSun(ctx, time);
  drawPeaks(ctx, groundY, Math.sin(time * 0.05) * 6);
  drawPillars(ctx, groundY, time);
  drawFloor(ctx, groundY, width, height);
  drawBrazier(ctx, 44, groundY, time, 0);
  drawBrazier(ctx, 1236, groundY, time, 2.4);
}

/** Soft contact shadow under a fighter, squashing as it leaves the ground. */
export function drawShadow(ctx, x, groundY, heightAboveGround, bodyWidth) {
  const lift = Math.min(1, heightAboveGround / 260);
  ctx.save();
  ctx.globalAlpha = 0.42 * (1 - lift * 0.65);
  ctx.fillStyle = '#05030c';
  ctx.beginPath();
  ctx.ellipse(x, groundY + 14, bodyWidth * (1 - lift * 0.35), 10 * (1 - lift * 0.4), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
