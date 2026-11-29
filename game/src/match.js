// The duel itself: two fighters, a clock, and the rules that turn strikes into rounds. Match
// owns the phases (title, round intro, fight, round end, match end, pause), spawns and flies
// the Gale Crescent projectile, resolves every strike — reach against body, height against
// stance, block against direction — and keeps score. Rendering furniture lives in hud.js; this
// file is the referee.

import { GROUND_Y, MAX_HEALTH, ROUND_SECONDS, ROUNDS_TO_WIN, STEP, VIEW } from './config.js';
import { FIGHTER_DEFS } from './config.js';
import { Fighter, STATE_IDLE, STATE_BLOCKSTUN, STATE_KO, STATE_WIN } from './fighter.js';
import { drawFighter } from './render.js';
import { drawShadow, drawStage } from './stage.js';
import { drawBanner, drawFightHud, drawPausedScreen, drawTitleScreen, drawWinnerScreen } from './hud.js';

export const PHASE_TITLE = 'title';
export const PHASE_INTRO = 'intro';
export const PHASE_FIGHT = 'fight';
export const PHASE_ROUND_END = 'roundEnd';
export const PHASE_MATCH_END = 'matchEnd';

const INTRO_STEPS = 78;
const FIGHT_BANNER_STEPS = 34;
const ROUND_END_STEPS = 132;
const NO_INPUT = { toward: false, away: false, up: false, down: false, jumpPressed: false, lightPressed: false, heavyPressed: false, specialPressed: false };

function boxesOverlap(a, b) {
  return a.x1 < b.x2 && a.x2 > b.x1 && a.top < b.bottom && a.bottom > b.top;
}

export class Match {
  constructor(sound, effects) {
    this.sound = sound;
    this.effects = effects;
    this.kael = new Fighter(FIGHTER_DEFS.kael, sound);
    this.bruna = new Fighter(FIGHTER_DEFS.bruna, sound);
    this.phase = PHASE_TITLE;
    this.phaseSteps = 0;
    this.round = 1;
    this.winner = null;
    this.roundWinner = null;
    this.timeLeft = ROUND_SECONDS;
    this.projectiles = [];
    this.paused = false;
    this.ghostKael = MAX_HEALTH;
    this.ghostBruna = MAX_HEALTH;
    this.ghostDelayKael = 0;
    this.ghostDelayBruna = 0;
    this.statusMessage = 'Stormforge Duel. Press Enter to fight.';
    this.placeFighters();
  }

  placeFighters() {
    // resetForRound leaves the win count alone; startMatch and startRound manage it.
    this.kael.resetForRound(430, 1);
    this.bruna.resetForRound(850, -1);
  }

  startMatch() {
    this.kael.wins = 0;
    this.bruna.wins = 0;
    this.round = 1;
    this.winner = null;
    this.startRound();
  }

  startRound() {
    const kaelWins = this.kael.wins;
    const brunaWins = this.bruna.wins;
    this.placeFighters();
    this.kael.wins = kaelWins;
    this.bruna.wins = brunaWins;
    this.projectiles = [];
    this.timeLeft = ROUND_SECONDS;
    this.ghostKael = MAX_HEALTH;
    this.ghostBruna = MAX_HEALTH;
    this.phase = PHASE_INTRO;
    this.phaseSteps = 0;
    this.roundWinner = null;
    this.statusMessage = `Round ${this.round}.`;
  }

  /** One fixed step. controls are the two players' snapshots for this step. */
  update(controlsOne, controlsTwo, keyboard) {
    if (keyboard.takePause() && (this.phase === PHASE_FIGHT || this.phase === PHASE_INTRO)) {
      this.paused = !this.paused;
      this.statusMessage = this.paused ? 'Paused.' : 'Fight.';
    }
    if (this.paused) {
      if (keyboard.takeConfirm()) this.paused = false;
      return;
    }
    this.phaseSteps += 1;
    this.effects.update(STEP);
    this.updateGhosts();

    if (this.phase === PHASE_TITLE) {
      this.kael.update(NO_INPUT, this.bruna);
      this.bruna.update(NO_INPUT, this.kael);
      if (keyboard.takeConfirm()) {
        this.sound.unlock();
        this.sound.uiConfirm();
        this.startMatch();
      }
      return;
    }

    if (this.phase === PHASE_INTRO) {
      this.kael.update(NO_INPUT, this.bruna);
      this.bruna.update(NO_INPUT, this.kael);
      if (this.phaseSteps === INTRO_STEPS - 22) this.sound.bell();
      if (this.phaseSteps >= INTRO_STEPS) {
        this.phase = PHASE_FIGHT;
        this.phaseSteps = 0;
        this.statusMessage = 'Fight!';
      }
      return;
    }

    if (this.phase === PHASE_FIGHT) {
      if (!this.effects.consumeFreeze()) {
        this.kael.update(controlsOne, this.bruna);
        this.bruna.update(controlsTwo, this.kael);
        this.spawnProjectiles();
        this.updateProjectiles();
        this.resolveStrike(this.kael, this.bruna);
        this.resolveStrike(this.bruna, this.kael);
        this.enforceSeparation();
        this.timeLeft -= STEP;
        if (this.kael.health <= 0 || this.bruna.health <= 0) this.endRoundByKo();
        else if (this.timeLeft <= 0) this.endRoundByTime();
      }
      return;
    }

    if (this.phase === PHASE_ROUND_END) {
      this.kael.update(NO_INPUT, this.bruna);
      this.bruna.update(NO_INPUT, this.kael);
      if (this.phaseSteps >= ROUND_END_STEPS) {
        if (this.winner !== null) {
          this.phase = PHASE_MATCH_END;
          this.phaseSteps = 0;
          this.statusMessage = `${this.winner.def.name} wins the match. Press Enter for a rematch.`;
        } else {
          this.round += 1;
          this.startRound();
        }
      }
      return;
    }

    if (this.phase === PHASE_MATCH_END) {
      this.kael.update(NO_INPUT, this.bruna);
      this.bruna.update(NO_INPUT, this.kael);
      if (keyboard.takeConfirm()) {
        this.sound.uiConfirm();
        this.startMatch();
      }
    }
  }

  updateGhosts() {
    // The pale ghost of recent damage drains a beat after the real bar does (the delay is
    // re-armed by applyStrike whenever damage lands).
    const easeGhost = (ghost, health, delay) => {
      if (health < ghost) {
        if (delay > 0) return [ghost, delay - STEP];
        return [Math.max(health, ghost - 26 * STEP), 0];
      }
      return [health, 0];
    };
    [this.ghostKael, this.ghostDelayKael] = easeGhost(this.ghostKael, this.kael.health, this.ghostDelayKael);
    [this.ghostBruna, this.ghostDelayBruna] = easeGhost(this.ghostBruna, this.bruna.health, this.ghostDelayBruna);
  }

  spawnProjectiles() {
    for (const fighter of [this.kael, this.bruna]) {
      if (fighter.consumeProjectileSpawn()) {
        const move = fighter.moves.special;
        this.projectiles.push({
          x: fighter.x + fighter.facing * 52,
          y: fighter.feetY - 118,
          vx: fighter.facing * (move.projectileSpeed ?? 620),
          owner: fighter,
          move,
          age: 0,
        });
        this.sound.projectileHum();
        this.effects.burst(fighter.x + fighter.facing * 52, fighter.feetY - 118, { count: 8, speed: 160, size: 3.4, life: 0.3 });
      }
    }
  }

  updateProjectiles() {
    const survivors = [];
    for (const p of this.projectiles) {
      p.x += p.vx * STEP;
      p.age += STEP;
      if (Math.random() < 0.5) {
        this.effects.particles.push({
          x: p.x - Math.sign(p.vx) * 16, y: p.y + (Math.random() - 0.5) * 22,
          vx: -Math.sign(p.vx) * 40, vy: (Math.random() - 0.5) * 40,
          life: 0.3, age: 0, size: 3.6, color: '#7df0e2', gravity: 0, drag: 1, glow: true,
        });
      }
      const target = p.owner === this.kael ? this.bruna : this.kael;
      const body = target.bodyBox();
      const hit = target.state !== STATE_KO && p.x > body.x1 - 6 && p.x < body.x2 + 6 && p.y > body.top && p.y < body.bottom;
      if (hit) {
        this.applyStrike(p.owner, target, p.move, 'special', p.x, p.y);
        continue;
      }
      if (p.x < 20 || p.x > VIEW.width - 20 || p.age > 2.4) {
        this.effects.burst(p.x, p.y, { count: 7, speed: 130, size: 3, life: 0.3 });
        continue;
      }
      survivors.push(p);
    }
    this.projectiles = survivors;
  }

  /** A melee strike: the attacker's live box against the defender's body. */
  resolveStrike(attacker, defender) {
    if (attacker.attackHasHit || defender.state === STATE_KO) return;
    const box = attacker.attackBox();
    if (box === null) return;
    if (!boxesOverlap(box, defender.bodyBox())) return;
    attacker.attackHasHit = true;
    const impactX = defender.x - attacker.facing * defender.def.shoulderWidth * 0.4;
    const impactY = Math.max(defender.bodyBox().top + 16, Math.min(defender.bodyBox().bottom - 10, (box.top + box.bottom) / 2));
    this.applyStrike(attacker, defender, box.move, box.kind, impactX, impactY);
  }

  /** The shared consequence of any strike landing, melee or crescent. */
  applyStrike(attacker, defender, move, kind, impactX, impactY) {
    const wantsBlock = move.height === 'low' ? defender.blockingLow : defender.blocking || defender.blockingLow;
    const canBlock = (defender.state === STATE_IDLE || defender.state === STATE_BLOCKSTUN) && defender.grounded;
    const blocked = canBlock && wantsBlock;
    const result = defender.receiveHit(move, attacker.facing, blocked);
    if (defender === this.kael) this.ghostDelayKael = 0.35;
    else this.ghostDelayBruna = 0.35;

    if (blocked) {
      attacker.meter = Math.min(100, attacker.meter + move.meterGain * 0.5);
      this.effects.blockSpark(impactX, impactY);
      this.effects.freeze(2);
      this.effects.floatingText(impactX, impactY - 34, 'BLOCK', '#bfe4ff', 19);
      this.sound.blocked();
      return;
    }
    attacker.meter = Math.min(100, attacker.meter + move.meterGain);
    const heavy = move.damage >= 11 || kind === 'special';
    this.effects.hitSpark(impactX, impactY, heavy);
    this.effects.freeze(move.hitstop);
    this.effects.shake(2 + move.damage * 0.55, 0.16 + move.damage * 0.008);
    this.effects.floatingText(impactX, impactY - 40, String(move.damage), heavy ? '#ffd94d' : '#ffffff', heavy ? 30 : 23);
    if (move.damage >= 11) this.sound.hitHeavy();
    else this.sound.hitLight();
    if (result === 'ko') this.onKnockout(attacker, defender);
  }

  onKnockout(winnerFighter, loser) {
    winnerFighter.wins += 1;
    this.roundWinner = winnerFighter;
    if (winnerFighter.wins >= ROUNDS_TO_WIN) this.winner = winnerFighter;
    this.effects.koFlash();
    this.effects.shake(17, 0.5);
    this.effects.burst(loser.x, loser.feetY - 90, { count: 42, speed: 640, size: 5, life: 0.7 });
    this.sound.koBoom();
    this.phase = PHASE_ROUND_END;
    this.phaseSteps = 0;
    this.statusMessage = `K.O. ${winnerFighter.def.name} takes the round.`;
  }

  endRoundByKo() {
    // receiveHit already routed the K.O. through onKnockout; nothing left to decide.
  }

  endRoundByTime() {
    this.timeLeft = 0;
    let roundWinner = null;
    if (this.kael.health > this.bruna.health) roundWinner = this.kael;
    else if (this.bruna.health > this.kael.health) roundWinner = this.bruna;
    if (roundWinner !== null) {
      roundWinner.wins += 1;
      this.roundWinner = roundWinner;
      if (roundWinner.wins >= ROUNDS_TO_WIN) this.winner = roundWinner;
      const loser = roundWinner === this.kael ? this.bruna : this.kael;
      loser.state = STATE_KO;
    }
    this.phase = PHASE_ROUND_END;
    this.phaseSteps = 0;
    this.statusMessage = roundWinner === null ? 'Time up. The round is a draw.' : `Time up. ${roundWinner.def.name} takes the round.`;
  }

  /** Bodies may not pass through each other; a cornered fighter pushes the attacker back. */
  enforceSeparation() {
    const a = this.kael;
    const b = this.bruna;
    if (a.state === STATE_KO || b.state === STATE_KO) return;
    const overlap = 54 - Math.abs(a.x - b.x);
    if (overlap <= 0) return;
    const direction = a.x < b.x ? 1 : -1;
    const aPinned = (direction > 0 && a.x <= 65) || (direction < 0 && a.x >= VIEW.width - 65);
    const bPinned = (direction > 0 && b.x >= VIEW.width - 65) || (direction < 0 && b.x <= 65);
    if (aPinned && !bPinned) b.x += direction * overlap;
    else if (bPinned && !aPinned) a.x -= direction * overlap;
    else {
      a.x -= direction * overlap / 2;
      b.x += direction * overlap / 2;
    }
  }

  draw(ctx, time) {
    const offset = this.effects.shakeOffset(time);
    ctx.save();
    ctx.translate(offset.x, offset.y);
    drawStage(ctx, time, GROUND_Y, VIEW.width, VIEW.height);
    drawShadow(ctx, this.kael.x, GROUND_Y, this.kael.heightAboveGround, 74);
    drawShadow(ctx, this.bruna.x, GROUND_Y, this.bruna.heightAboveGround, 84);
    // The loser (or the trailing fighter) draws first so the winner reads on top.
    const first = this.winner === this.kael ? this.bruna : this.kael;
    const second = first === this.kael ? this.bruna : this.kael;
    if (this.phase === PHASE_MATCH_END) {
      drawFighter(ctx, first);
      drawFighter(ctx, second);
    } else {
      drawFighter(ctx, this.bruna);
      drawFighter(ctx, this.kael);
    }
    this.drawProjectiles(ctx, time);
    this.effects.draw(ctx);
    ctx.restore();
    this.effects.drawFlash(ctx, VIEW.width, VIEW.height);

    if (this.phase === PHASE_TITLE) {
      drawTitleScreen(ctx, time);
      return;
    }
    if (this.phase === PHASE_MATCH_END) {
      // The winner's screen owns the frame: no bars or clock behind the banner.
      drawWinnerScreen(ctx, this, time);
      return;
    }
    drawFightHud(ctx, this);
    if (this.phase === PHASE_INTRO) {
      const pop = Math.min(1, this.phaseSteps / 9);
      drawBanner(ctx, `ROUND ${this.round}`, this.round === 1 ? 'first to take two rounds' : '', 0.55 + 0.45 * pop);
    } else if (this.phase === PHASE_FIGHT && this.phaseSteps < FIGHT_BANNER_STEPS) {
      const pop = Math.min(1, this.phaseSteps / 7);
      drawBanner(ctx, 'FIGHT!', '', 0.55 + 0.45 * pop, '#7df0e2');
    } else if (this.phase === PHASE_ROUND_END) {
      const pop = Math.min(1, this.phaseSteps / 9);
      if (this.roundWinner !== null && this.kael.health > 0 && this.bruna.health > 0) {
        drawBanner(ctx, 'TIME UP', `${this.roundWinner.def.name} takes the round`, 0.55 + 0.45 * pop);
      } else if (this.roundWinner !== null) {
        drawBanner(ctx, 'K.O.!', `${this.roundWinner.def.name} takes the round`, 0.55 + 0.45 * pop, '#ff5a3c');
      } else {
        drawBanner(ctx, 'TIME UP', 'the round is a draw', 0.55 + 0.45 * pop);
      }
    }
    if (this.paused) drawPausedScreen(ctx);
  }

  drawProjectiles(ctx, time) {
    for (const p of this.projectiles) {
      ctx.save();
      ctx.translate(p.x, p.y + Math.sin(time * 16) * 3);
      ctx.scale(Math.sign(p.vx), 1);
      ctx.shadowColor = '#2fd4c4';
      ctx.shadowBlur = 22;
      // A crescent of wind: two arcs biting into a bright core.
      ctx.fillStyle = '#a9f5ec';
      ctx.beginPath();
      ctx.arc(0, 0, 21, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(23, 60, 77, 0.88)';
      ctx.beginPath();
      ctx.arc(-10, -4, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#eafffb';
      ctx.beginPath();
      ctx.arc(4, 0, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}
