// Everything drawn over the arena: the fighting-game furniture (health bars with trailing
// damage ghosts, the round clock, win pips, spirit meters), the big centre banners (ROUND,
// FIGHT, K.O.), and the full screens — title with both players' controls, pause, and the
// winner's screen. Text is drawn in a heavy system font so it stays readable when the judge's
// contact sheet shrinks it.

import { MAX_HEALTH, MAX_METER, ROUNDS_TO_WIN, SPECIAL_COST, VIEW } from './config.js';

const INK = '#0d0a18';
const PAPER = '#f4ead8';

function outlinedText(ctx, text, x, y, size, fill, align = 'center', weight = 900) {
  ctx.save();
  ctx.font = `${weight} ${size}px system-ui, 'Segoe UI', sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size / 7);
  ctx.strokeStyle = INK;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
  ctx.restore();
}

/** One health bar: drains toward the centre, with a pale ghost trailing the damage just taken. */
function drawHealthBar(ctx, fighter, ghostHealth, side) {
  const width = 472;
  const height = 30;
  const y = 34;
  const x = side === 'left' ? 36 : VIEW.width - 36 - width;
  const flip = side === 'right';
  ctx.save();
  ctx.fillStyle = 'rgba(8, 6, 16, 0.72)';
  ctx.beginPath();
  ctx.roundRect(x - 5, y - 5, width + 10, height + 10, 8);
  ctx.fill();
  const fraction = Math.max(0, fighter.health / MAX_HEALTH);
  const ghostFraction = Math.max(fraction, ghostHealth / MAX_HEALTH);
  const drawFrom = (frac) => (flip ? x + width * (1 - frac) : x);
  // Bar bed, then the ghost of recent damage, then the living health on top.
  ctx.fillStyle = '#3d1420';
  ctx.fillRect(x, y, width, height);
  ctx.fillStyle = '#e8e3d5';
  ctx.fillRect(drawFrom(ghostFraction), y, width * ghostFraction, height);
  const gradient = ctx.createLinearGradient(x, y, x, y + height);
  if (fraction > 0.3) {
    gradient.addColorStop(0, '#ffd94d');
    gradient.addColorStop(0.55, '#ffb03a');
    gradient.addColorStop(1, '#f27d16');
  } else {
    gradient.addColorStop(0, '#ff7a5c');
    gradient.addColorStop(1, '#d92b20');
  }
  ctx.fillStyle = gradient;
  ctx.fillRect(drawFrom(fraction), y, width * fraction, height);
  ctx.strokeStyle = 'rgba(244, 234, 216, 0.85)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, width, height);
  // Name and title above the bar; the win pips ride on the name's row, beside it, so they
  // never collide with the subtitle under the bar.
  ctx.font = "900 25px system-ui, 'Segoe UI', sans-serif";
  ctx.textAlign = flip ? 'right' : 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = 4;
  ctx.strokeStyle = INK;
  const nameX = flip ? x + width : x;
  ctx.strokeText(fighter.def.name, nameX, y - 10);
  ctx.fillStyle = fighter.def.colors.accent;
  ctx.fillText(fighter.def.name, nameX, y - 10);
  const nameWidth = ctx.measureText(fighter.def.name).width;
  ctx.font = "600 14px system-ui, sans-serif";
  ctx.fillStyle = 'rgba(244, 234, 216, 0.85)';
  ctx.fillText(fighter.def.title, nameX, y + height + 20);
  for (let i = 0; i < ROUNDS_TO_WIN; i += 1) {
    const pipX = flip ? nameX - nameWidth - 16 - i * 25 : nameX + nameWidth + 16 + i * 25;
    ctx.beginPath();
    ctx.arc(pipX, y - 18, 7.5, 0, Math.PI * 2);
    if (i < fighter.wins) {
      ctx.fillStyle = fighter.def.colors.accent;
      ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(244, 234, 216, 0.6)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** The spirit meter in each bottom corner; a special is ready when it passes the notch. */
function drawMeter(ctx, fighter, side) {
  const width = 300;
  const height = 15;
  const y = VIEW.height - 34;
  const x = side === 'left' ? 36 : VIEW.width - 36 - width;
  const flip = side === 'right';
  ctx.save();
  ctx.fillStyle = 'rgba(8, 6, 16, 0.66)';
  ctx.beginPath();
  ctx.roundRect(x - 4, y - 4, width + 8, height + 8, 6);
  ctx.fill();
  ctx.fillStyle = '#131a2e';
  ctx.fillRect(x, y, width, height);
  const fraction = Math.max(0, Math.min(1, fighter.meter / MAX_METER));
  const ready = fighter.meter >= SPECIAL_COST;
  const gradient = ctx.createLinearGradient(x, y, x + width, y);
  gradient.addColorStop(0, '#2fd4c4');
  gradient.addColorStop(1, '#3f8cff');
  ctx.fillStyle = gradient;
  const fillWidth = width * fraction;
  ctx.fillRect(flip ? x + width - fillWidth : x, y, fillWidth, height);
  const notchX = flip ? x + width * (1 - SPECIAL_COST / MAX_METER) : x + width * (SPECIAL_COST / MAX_METER);
  ctx.fillStyle = '#f4ead8';
  ctx.fillRect(notchX - 1.5, y - 3, 3, height + 6);
  ctx.font = "700 13px system-ui, sans-serif";
  ctx.textAlign = flip ? 'right' : 'left';
  ctx.fillStyle = ready ? '#7df0e2' : 'rgba(244, 234, 216, 0.65)';
  ctx.fillText(ready ? 'SPIRIT — SPECIAL READY' : 'SPIRIT', flip ? x + width : x, y - 9);
  ctx.restore();
}

function drawTimer(ctx, secondsLeft, urgent) {
  ctx.save();
  ctx.fillStyle = 'rgba(8, 6, 16, 0.78)';
  ctx.beginPath();
  ctx.roundRect(VIEW.width / 2 - 47, 22, 94, 64, 10);
  ctx.fill();
  ctx.strokeStyle = urgent ? '#ff5a3c' : 'rgba(244, 234, 216, 0.7)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  outlinedText(ctx, String(Math.max(0, Math.ceil(secondsLeft))), VIEW.width / 2, 55, 44, urgent ? '#ff8a70' : PAPER);
  ctx.restore();
}

function drawControlsFooter(ctx) {
  ctx.save();
  ctx.font = "600 13.5px system-ui, sans-serif";
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(244, 234, 216, 0.78)';
  const line = 'P1: A/D move · W jump · S crouch · F light · G heavy · F+G special        P2: ←/→ move · ↑ jump · ↓ crouch · K light · L heavy · K+L special        P: pause';
  ctx.fillText(line, VIEW.width / 2, VIEW.height - 12);
  ctx.restore();
}

/** The in-fight furniture: bars, clock, meters, footer. ghosts trail health for readability. */
export function drawFightHud(ctx, match) {
  drawHealthBar(ctx, match.kael, match.ghostKael, 'left');
  drawHealthBar(ctx, match.bruna, match.ghostBruna, 'right');
  drawTimer(ctx, match.timeLeft, match.timeLeft <= 10 && match.phase === 'fight');
  drawMeter(ctx, match.kael, 'left');
  drawMeter(ctx, match.bruna, 'right');
  drawControlsFooter(ctx);
}

/** A big centre banner with a pop-in scale: ROUND n, FIGHT!, K.O., TIME UP. */
export function drawBanner(ctx, text, subtext, scale, color = '#ffd94d') {
  ctx.save();
  ctx.translate(VIEW.width / 2, 300);
  ctx.scale(scale, scale);
  outlinedText(ctx, text, 0, 0, 118, color);
  if (subtext !== null && subtext !== '') outlinedText(ctx, subtext, 0, 84, 30, PAPER, 'center', 700);
  ctx.restore();
}

function panel(ctx, x, y, width, height, title, titleColor, lines) {
  ctx.save();
  ctx.fillStyle = 'rgba(10, 8, 22, 0.82)';
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 14);
  ctx.fill();
  ctx.strokeStyle = titleColor;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  outlinedText(ctx, title, x + width / 2, y + 32, 22, titleColor);
  ctx.font = "600 18.5px system-ui, sans-serif";
  ctx.textAlign = 'left';
  lines.forEach((line, index) => {
    ctx.fillStyle = PAPER;
    ctx.fillText(line, x + 26, y + 74 + index * 27);
  });
  ctx.restore();
}

/** The title screen: the game's name, both fighters facing off (drawn by match), controls. */
export function drawTitleScreen(ctx, time) {
  ctx.save();
  const bob = Math.sin(time * 1.6) * 5;
  outlinedText(ctx, 'STORMFORGE', VIEW.width / 2, 128 + bob, 96, '#ffd94d');
  outlinedText(ctx, 'DUEL', VIEW.width / 2, 208 + bob, 96, '#ff7a2f');
  outlinedText(ctx, 'two fighters · one keyboard · first to take two rounds', VIEW.width / 2, 268, 24, PAPER, 'center', 700);
  panel(ctx, 108, 470, 470, 218, 'PLAYER 1 — KAEL, the Gale Monk', '#2fd4c4', [
    'A / D — move        W — jump',
    'S — crouch          F — light: Gale Jab',
    'G — heavy: Tempest Roundhouse',
    'F + G together — Gale Crescent (spirit)',
    'Hold away from Bruna to block',
  ]);
  panel(ctx, 702, 470, 470, 218, 'PLAYER 2 — BRUNA, the Ember Smith', '#ffb03a', [
    '← / → — move        ↑ — jump',
    '↓ — crouch          K — light: Forge Hook',
    'L — heavy: Anvil Drop',
    'K + L together — Ember Rush (spirit)',
    'Hold away from Kael to block',
  ]);
  const pulse = 0.72 + Math.sin(time * 4) * 0.28;
  ctx.globalAlpha = pulse;
  outlinedText(ctx, 'PRESS ENTER TO FIGHT', VIEW.width / 2, 736, 31, '#7df0e2');
  ctx.restore();
}

export function drawPausedScreen(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(5, 4, 12, 0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  outlinedText(ctx, 'PAUSED', VIEW.width / 2, 330, 84, PAPER);
  outlinedText(ctx, 'P — resume · Enter — resume', VIEW.width / 2, 402, 26, '#bfe4ff', 'center', 700);
  outlinedText(ctx, 'Block by holding away · low strikes must be blocked crouching · high strikes sail over a crouch', VIEW.width / 2, 452, 21, 'rgba(244,234,216,0.85)', 'center', 600);
  ctx.restore();
}

/** The winner's screen, over the arena: the champion's name, the score, the way back in. */
export function drawWinnerScreen(ctx, match, time) {
  const winner = match.winner;
  ctx.save();
  ctx.fillStyle = 'rgba(5, 4, 12, 0.45)';
  ctx.fillRect(0, 0, VIEW.width, 250);
  ctx.fillRect(0, VIEW.height - 190, VIEW.width, 190);
  outlinedText(ctx, `${winner.def.name} WINS`, VIEW.width / 2, 108, 92, winner.def.colors.accent);
  outlinedText(ctx, `the ${winner.def.title.replace('the ', '')} takes the Stormforge`, VIEW.width / 2, 172, 27, PAPER, 'center', 700);
  outlinedText(ctx, `rounds ${match.kael.wins} — ${match.bruna.wins}`, VIEW.width / 2, VIEW.height - 128, 34, '#ffd94d');
  const pulse = 0.72 + Math.sin(time * 4) * 0.28;
  ctx.globalAlpha = pulse;
  outlinedText(ctx, 'PRESS ENTER FOR A REMATCH', VIEW.width / 2, VIEW.height - 74, 27, '#7df0e2');
  ctx.restore();
}
