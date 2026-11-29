// Deterministic scenes for the entry's screenshots, reached with ?shot=<name> in the URL. Each
// scene arranges the real match — real fighters, real poses, real effects — at a photogenic
// instant and holds it there: the clash a frame after the roundhouse lands, the crescent a
// moment before it is blocked, the winner over the fallen. main.js keeps the scene alive
// (flames, particles, breathing) without advancing the duel, so a screenshot taken at any
// moment shows the game exactly as it plays.

import { PHASE_FIGHT, PHASE_MATCH_END, PHASE_TITLE } from './match.js';
import { STATE_ATTACK, STATE_HITSTUN, STATE_KO, STATE_WIN } from './fighter.js';

function setHealth(match, kaelHealth, brunaHealth) {
  match.kael.health = kaelHealth;
  match.bruna.health = brunaHealth;
  match.ghostKael = kaelHealth + 9;
  match.ghostBruna = brunaHealth + 6;
}

/** The cover: round two, Kael's Tempest Roundhouse landing flush on Bruna. */
function stageClash(match, effects) {
  match.phase = PHASE_FIGHT;
  match.phaseSteps = 200;
  match.round = 2;
  match.kael.wins = 1;
  match.timeLeft = 41.6;
  const kael = match.kael;
  const bruna = match.bruna;
  kael.x = 556;
  kael.state = STATE_ATTACK;
  kael.attackKind = 'heavy';
  kael.stateTime = kael.moves.heavy.startup; // the first live frame: full extension, swoosh up
  bruna.x = 676;
  bruna.state = STATE_HITSTUN;
  bruna.stateTime = 2;
  bruna.stunSteps = 40;
  setHealth(match, 78, 57);
  kael.meter = 64;
  bruna.meter = 38;
  effects.hitSpark(bruna.x - 26, bruna.feetY - 128, true);
  effects.shake(7, 0.16);
  return { impactX: bruna.x - 26, impactY: bruna.feetY - 128 };
}

/** Kael's Gale Crescent in flight, Bruna's guard already up to meet it. */
function stageSpecial(match, effects) {
  match.phase = PHASE_FIGHT;
  match.phaseSteps = 200;
  match.round = 1;
  match.timeLeft = 47.2;
  const kael = match.kael;
  const bruna = match.bruna;
  kael.x = 500;
  kael.state = STATE_ATTACK;
  kael.attackKind = 'special';
  kael.stateTime = kael.moves.special.startup + 1; // palms still extended from the cast
  kael.meter = 12;
  bruna.x = 884;
  bruna.blocking = true;
  bruna.meter = 82;
  setHealth(match, 84, 66);
  match.projectiles = [{
    x: 706, y: bruna.feetY - 118, vx: 640, owner: kael, move: kael.moves.special, age: 0.4,
  }];
  effects.blockSpark(bruna.x - 44, bruna.feetY - 116);
  return { impactX: bruna.x - 44, impactY: bruna.feetY - 116 };
}

/** The end of the match: Bruna down, Kael's fist to the dusk sky. */
function stageWinner(match, effects) {
  match.phase = PHASE_MATCH_END;
  match.phaseSteps = 200;
  match.round = 2;
  match.kael.wins = 2;
  match.winner = match.kael;
  match.roundWinner = match.kael;
  const kael = match.kael;
  const bruna = match.bruna;
  kael.x = 520;
  kael.state = STATE_WIN;
  bruna.x = 772;
  bruna.state = STATE_KO;
  setHealth(match, 43, 0);
  kael.meter = 88;
  effects.burst(bruna.x, bruna.feetY - 30, { count: 16, speed: 240, size: 4, life: 0.8 });
  return null;
}

/**
 * Arrange `match` as the named scene ('clash', 'special', 'winner'; anything else is the
 * title). Returns a spark anchor for scenes with a live impact, or null.
 */
export function stageShot(name, match, effects) {
  match.kael.resetForRound(430, 1);
  match.bruna.resetForRound(850, -1);
  if (name === 'clash') return stageClash(match, effects);
  if (name === 'special') return stageSpecial(match, effects);
  if (name === 'winner') return stageWinner(match, effects);
  match.phase = PHASE_TITLE;
  match.kael.x = 468;
  match.bruna.x = 812;
  return null;
}

/**
 * Keep a staged scene alive while it waits for its screenshot: re-light the impact spark every
 * so often so the frame always carries the hit, and let the crescent's trail keep shimmering.
 */
export function maintainShotScene(name, anchor, match, effects, frame) {
  if (anchor === null) return;
  if (frame % 20 === 8) {
    if (name === 'clash') effects.hitSpark(anchor.impactX, anchor.impactY, true);
    if (name === 'special') effects.blockSpark(anchor.impactX, anchor.impactY);
  }
  if (name === 'special' && frame % 4 === 0 && match.projectiles.length > 0) {
    const p = match.projectiles[0];
    effects.particles.push({
      x: p.x - 16, y: p.y + (Math.random() - 0.5) * 22,
      vx: -40, vy: (Math.random() - 0.5) * 40,
      life: 0.3, age: 0, size: 3.6, color: '#7df0e2', gravity: 0, drag: 1, glow: true,
    });
  }
}
