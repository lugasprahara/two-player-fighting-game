// One fighter: a state machine (idle, airborne, attacking, dashing, stunned, down) driven by a
// player's input snapshot, plus the procedural drawing that gives each fighter its silhouette.
// Fighters never decide hits themselves — each step they expose their body box and, while a
// strike is active, its attack box; match.js compares the two, works out blocks, and calls
// receiveHit. That split keeps the rules of the duel in one place and the feel in this one.

import { GRAVITY, GROUND_Y, JUMP_VELOCITY, MAX_HEALTH, MAX_METER, MOVES, SPECIAL_COST, STAGE_LEFT, STAGE_RIGHT, STEP } from './config.js';

export const STATE_IDLE = 'idle';
export const STATE_AIR = 'air';
export const STATE_ATTACK = 'attack';
export const STATE_DASH = 'dash';
export const STATE_HITSTUN = 'hitstun';
export const STATE_BLOCKSTUN = 'blockstun';
export const STATE_KO = 'ko';
export const STATE_WIN = 'win';

/** Two-bone limb solver: the elbow/knee position for a limb from root to target. */
function solveJoint(rootX, rootY, targetX, targetY, lengthA, lengthB, bendSign) {
  let dx = targetX - rootX;
  let dy = targetY - rootY;
  let distance = Math.hypot(dx, dy);
  const maxReach = lengthA + lengthB - 0.001;
  if (distance > maxReach) {
    dx *= maxReach / distance;
    dy *= maxReach / distance;
    distance = maxReach;
  }
  if (distance < 1) { dx = 1; dy = 0; distance = 1; }
  const along = (lengthA * lengthA - lengthB * lengthB + distance * distance) / (2 * distance);
  const height = Math.sqrt(Math.max(0, lengthA * lengthA - along * along));
  const ux = dx / distance;
  const uy = dy / distance;
  return {
    jointX: rootX + ux * along - uy * height * bendSign,
    jointY: rootY + uy * along + ux * height * bendSign,
    endX: rootX + dx,
    endY: rootY + dy,
  };
}

function limb(ctx, rootX, rootY, jointX, jointY, endX, endY, width, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(rootX, rootY);
  ctx.lineTo(jointX, jointY);
  ctx.lineTo(endX, endY);
  ctx.stroke();
}

export class Fighter {
  constructor(def, sound) {
    this.def = def;
    this.moves = MOVES[def.id];
    this.sound = sound;
    this.wins = 0;
    this.resetForRound(0, 1);
  }

  resetForRound(x, facing) {
    this.x = x;
    this.facing = facing;
    this.heightAboveGround = 0;
    this.vx = 0;
    this.vy = 0;
    this.health = MAX_HEALTH;
    this.meter = 0;
    this.state = STATE_IDLE;
    this.stateTime = 0; // steps spent in the current state
    this.attackKind = null; // 'light' | 'heavy' | 'low' | 'special' while attacking
    this.attackHasHit = false;
    this.projectileSpawned = false;
    this.dashTravelled = 0;
    this.stunSteps = 0;
    this.walkPhase = 0;
    this.crouching = false;
    this.blocking = false;
    this.blockingLow = false;
    this.animTime = Math.random() * 10;
  }

  get feetY() {
    return GROUND_Y - this.heightAboveGround;
  }

  get grounded() {
    return this.heightAboveGround <= 0;
  }

  get busy() {
    return this.state === STATE_ATTACK || this.state === STATE_DASH
      || this.state === STATE_HITSTUN || this.state === STATE_BLOCKSTUN || this.state === STATE_KO;
  }

  /** The move being thrown right now, or null. */
  get currentMove() {
    if ((this.state === STATE_ATTACK || this.state === STATE_DASH) && this.attackKind !== null) {
      return this.moves[this.attackKind];
    }
    return null;
  }

  /** Steps since the current attack began; -1 when not attacking. */
  get attackFrame() {
    return this.state === STATE_ATTACK || this.state === STATE_DASH ? this.stateTime : -1;
  }

  /** The box a strike must reach: narrower and lower while crouching. */
  bodyBox() {
    const half = this.def.shoulderWidth;
    const top = this.crouching ? this.feetY - 104 : this.feetY - this.def.height;
    if (this.state === STATE_KO && this.grounded) {
      return { x1: this.x - 74, x2: this.x + 74, top: this.feetY - 26, bottom: this.feetY };
    }
    return { x1: this.x - half, x2: this.x + half, top, bottom: this.feetY };
  }

  /**
   * The box the current strike covers, or null when no strike is live this step. The band
   * follows the move's height: a high strike passes over a crouching body, a low one sweeps the
   * floor line, a mid one covers everything between.
   */
  attackBox() {
    const move = this.currentMove;
    if (move === null) return null;
    const frame = this.attackFrame;
    if (frame < move.startup || frame >= move.startup + move.active) return null;
    if (this.attackKind === 'special' && move.projectileSpeed !== undefined) return null; // the crescent itself is the strike
    const front = this.x + this.facing * this.def.shoulderWidth * 0.6;
    const reach = front + this.facing * move.range;
    let top;
    let bottom;
    if (move.height === 'high') { top = this.feetY - this.def.height - 6; bottom = this.feetY - 104; }
    else if (move.height === 'low') { top = this.feetY - 62; bottom = this.feetY + 2; }
    else { top = this.feetY - this.def.height - 6; bottom = this.feetY + 2; }
    return { x1: Math.min(front, reach), x2: Math.max(front, reach), top, bottom, move, kind: this.attackKind };
  }

  /** True on the one step a projectile special should leave the fighter's palms. */
  consumeProjectileSpawn() {
    const move = this.currentMove;
    if (move === null || move.projectileSpeed === undefined || this.projectileSpawned) return false;
    if (this.attackFrame >= move.startup) {
      this.projectileSpawned = true;
      return true;
    }
    return false;
  }

  tryAttack(kind, crouching) {
    let resolved = kind;
    if (kind === 'light' && crouching) resolved = 'low';
    if (resolved === 'special') {
      if (this.meter < SPECIAL_COST) return false;
      this.meter -= SPECIAL_COST;
    }
    this.attackKind = resolved;
    this.attackHasHit = false;
    this.projectileSpawned = false;
    this.dashTravelled = 0;
    this.stateTime = 0;
    this.state = this.moves[resolved].dashSpeed !== undefined ? STATE_DASH : STATE_ATTACK;
    const move = this.moves[resolved];
    if (resolved === 'special') this.sound.castSpecial();
    else if (resolved === 'heavy') this.sound.swingHeavy();
    else this.sound.swing();
    return true;
  }

  /**
   * Take a strike the match has judged. `blocked` says the guard held: chip damage, a shorter
   * stun, a blue spark from match.js. Returns 'ko' when this blow ends the round.
   */
  receiveHit(move, attackerFacing, blocked) {
    const chip = Math.max(1, Math.ceil(move.damage / 6));
    if (blocked) {
      this.health = Math.max(1, this.health - chip); // a block can never kill
      this.state = STATE_BLOCKSTUN;
      this.stunSteps = 5 + Math.round(move.damage / 2);
      this.vx = attackerFacing * move.pushback * 0.55;
      this.meter = Math.min(MAX_METER, this.meter + 4);
      this.stateTime = 0;
      return 'blocked';
    }
    this.health -= move.damage;
    this.meter = Math.min(MAX_METER, this.meter + move.damage * 0.6);
    this.vx = attackerFacing * move.pushback;
    if ((move.damage >= 11 || move.dashSpeed !== undefined) && this.grounded) {
      this.vy = 300; // heavy blows pop the loser off the floor a little
      this.heightAboveGround = Math.max(this.heightAboveGround, 1);
    }
    this.stateTime = 0;
    if (this.health <= 0) {
      this.health = 0;
      this.state = STATE_KO;
      return 'ko';
    }
    this.state = STATE_HITSTUN;
    this.stunSteps = 8 + move.damage;
    return 'hit';
  }

  /** One fixed step of behaviour. `input` is this player's snapshot; `opponent` the other fighter. */
  update(input, opponent) {
    this.stateTime += 1;
    this.animTime += STEP;
    const wasGrounded = this.grounded;

    if (this.state === STATE_KO) {
      this.applyPhysics(input, opponent, false);
      return;
    }
    if (this.state === STATE_WIN) {
      this.vx = 0;
      return;
    }

    if (this.state === STATE_HITSTUN || this.state === STATE_BLOCKSTUN) {
      this.applyPhysics(input, opponent, false);
      if (this.stateTime >= this.stunSteps && this.grounded) {
        this.state = STATE_IDLE;
        this.stateTime = 0;
      }
      return;
    }

    if (this.state === STATE_ATTACK) {
      const move = this.currentMove;
      const total = move.startup + move.active + move.recovery;
      // Heavy strikes step in as they wind up, so their reach is honest.
      if (this.stateTime <= move.startup && this.grounded) {
        this.vx = this.facing * (this.attackKind === 'heavy' ? 52 : 16);
      } else {
        this.vx = 0;
      }
      this.applyPhysics(input, opponent, false);
      if (this.stateTime >= total) {
        this.state = STATE_IDLE;
        this.stateTime = 0;
        this.attackKind = null;
      }
      return;
    }

    if (this.state === STATE_DASH) {
      const move = this.currentMove;
      if (this.stateTime > move.startup) {
        const stepDistance = move.dashSpeed * STEP;
        this.x += this.facing * stepDistance;
        this.dashTravelled += stepDistance;
      }
      this.applyPhysics(input, opponent, false);
      const total = move.startup + move.active + move.recovery;
      if (this.stateTime >= total || this.dashTravelled > (move.dashDistance ?? 0) + 130) {
        this.state = STATE_IDLE;
        this.stateTime = 0;
        this.attackKind = null;
      }
      return;
    }

    // Locomotion: idle on the ground, or airborne.
    this.crouching = this.grounded && input.down;
    this.blocking = this.grounded && input.away && !this.crouching;
    this.blockingLow = this.grounded && input.away && this.crouching;
    if (this.grounded) this.faceOpponent(opponent);

    if (!this.grounded) {
      const drift = (input.toward ? 1 : 0) - (input.away ? 1 : 0);
      this.vx = drift * this.facing * this.def.walkSpeed * 0.9;
      this.applyPhysics(input, opponent, true);
      return;
    }

    if (input.jumpPressed) {
      this.vy = JUMP_VELOCITY;
      this.heightAboveGround = 1;
      this.crouching = false;
      this.sound.jump();
      this.applyPhysics(input, opponent, true);
      return;
    }

    if (input.specialPressed && this.tryAttack('special', this.crouching)) return;
    if (input.heavyPressed && this.tryAttack('heavy', this.crouching)) return;
    if (input.lightPressed && this.tryAttack('light', this.crouching)) return;

    if (this.crouching) {
      this.vx = 0;
    } else if (input.toward && !input.away) {
      this.vx = this.facing * this.def.walkSpeed;
      this.walkPhase += STEP * 9;
    } else if (input.away && !input.toward) {
      this.vx = -this.facing * this.def.walkSpeed * 0.82;
      this.walkPhase += STEP * 7;
    } else {
      this.vx = 0;
    }
    this.applyPhysics(input, opponent, true);
    if (!wasGrounded && this.grounded) this.walkPhase = 0;
  }

  faceOpponent(opponent) {
    const direction = Math.sign(opponent.x - this.x);
    if (direction !== 0) this.facing = direction;
  }

  applyPhysics(input, opponent, allowPushSound) {
    if (!this.grounded || this.vy > 0) {
      this.vy -= GRAVITY * STEP;
      this.heightAboveGround += this.vy * STEP;
      if (this.heightAboveGround <= 0) {
        this.heightAboveGround = 0;
        this.vy = 0;
      }
    }
    this.x += this.vx * STEP;
    if (this.state === STATE_IDLE || this.state === STATE_AIR) {
      // locomotion already set vx deliberately; friction applies to stun knockback instead
    }
    if (this.state === STATE_HITSTUN || this.state === STATE_BLOCKSTUN || this.state === STATE_KO) {
      this.vx *= Math.pow(0.0015, STEP); // knockback decays fast
      if (Math.abs(this.vx) < 4) this.vx = 0;
    }
    if (this.x < STAGE_LEFT) this.x = STAGE_LEFT;
    if (this.x > STAGE_RIGHT) this.x = STAGE_RIGHT;
    void input;
    void opponent;
    void allowPushSound;
  }
}
