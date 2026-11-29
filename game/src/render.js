// How the fighters look: both are drawn from the same skeleton — hips, chest, head, two arms,
// two legs, every joint solved from a target — but posed and dressed so differently that their
// silhouettes never blur: Kael is tall and lean in a teal gi with a flying scarf and spiked
// hair, all straight lines and high kicks; Bruna is shorter and twice as wide, a sleeveless
// smith in iron gauntlets with a mohawk, all weight and hooks. Poses come from the fighter's
// state and attack frame, so a wind-up pulls back, a strike snaps to full extension, and a
// blocked blow folds the guard around the forearms.

import { STATE_ATTACK, STATE_BLOCKSTUN, STATE_DASH, STATE_HITSTUN, STATE_KO, STATE_WIN } from './fighter.js';

/** Two-bone solver, mirroring the one poses are tuned against: joint for root→target. */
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
  return { x: rootX + ux * along - uy * height * bendSign, y: rootY + uy * along + ux * height * bendSign };
}

function strokeLimb(ctx, x1, y1, x2, y2, x3, y3, width, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.stroke();
}

/** 0 at rest, pulls negative through the wind-up, snaps to 1 while the strike is live. */
function attackExtension(fighter) {
  const move = fighter.currentMove;
  if (move === null) return 0;
  const frame = fighter.attackFrame;
  if (frame < move.startup) return -0.3 * (frame / Math.max(1, move.startup));
  if (frame < move.startup + move.active) return frame === move.startup ? 1.12 : 1;
  const intoRecovery = (frame - move.startup - move.active) / Math.max(1, move.recovery);
  return Math.max(0, 1 - intoRecovery * intoRecovery);
}

/** Every joint target for the fighter's current pose, in local space (facing = +x, floor = 0). */
function computePose(fighter) {
  const H = fighter.def.height;
  const time = fighter.animTime;
  const crouch = fighter.crouching || fighter.attackKind === 'low';
  const squash = crouch ? 0.66 : 1;
  const breathe = Math.sin(time * 2.3) * 2;
  const hip = { x: 0, y: -H * 0.52 * squash };
  let lean = 3;
  let headLift = 0;
  if (fighter.state === STATE_HITSTUN) lean = -13;
  if (fighter.state === STATE_BLOCKSTUN) lean = -5;
  if (fighter.state === STATE_DASH) lean = 22;
  if (fighter.state === STATE_ATTACK) lean = 4 + attackExtension(fighter) * 13;
  const chest = { x: lean, y: -H * 0.76 * squash + breathe * (fighter.state === 'idle' ? 1 : 0) };
  const head = { x: lean * 1.35 + headLift, y: -H * 0.90 * squash + breathe * 0.6, r: H * 0.085 };
  if (fighter.state === STATE_HITSTUN) head.x -= 9;

  const pose = {
    hip, chest, head,
    footFront: { x: 27, y: 0 },
    footBack: { x: -25, y: 0 },
    fistFront: { x: chest.x + 30, y: chest.y + 14 },
    fistBack: { x: chest.x + 12, y: chest.y + 24 },
  };

  if (!fighter.grounded) {
    pose.footFront = { x: 22, y: -30 };
    pose.footBack = { x: -16, y: -52 };
    pose.fistFront = { x: chest.x + 30, y: chest.y + 4 };
    pose.fistBack = { x: chest.x + 6, y: chest.y + 26 };
    return pose;
  }
  if (fighter.state === 'idle' && !crouch && Math.abs(fighter.vx) > 20) {
    const swing = Math.sin(fighter.walkPhase);
    pose.footFront = { x: 26 + swing * 19, y: -Math.max(0, swing) * 11 };
    pose.footBack = { x: -25 - swing * 19, y: -Math.max(0, -swing) * 11 };
    pose.fistFront = { x: chest.x + 28 - swing * 5, y: chest.y + 16 };
    pose.fistBack = { x: chest.x + 10 + swing * 5, y: chest.y + 24 };
    return pose;
  }
  if (crouch) {
    pose.footFront = { x: 36, y: 0 };
    pose.footBack = { x: -32, y: 0 };
    pose.fistFront = { x: chest.x + 30, y: chest.y + 18 };
    pose.fistBack = { x: chest.x + 10, y: chest.y + 28 };
  }
  if (fighter.blocking || fighter.blockingLow || fighter.state === STATE_BLOCKSTUN) {
    pose.fistFront = { x: chest.x + 24, y: chest.y + 6 };
    pose.fistBack = { x: chest.x + 20, y: chest.y + 30 };
    return pose;
  }
  if (fighter.state === STATE_HITSTUN) {
    pose.footFront = { x: 15, y: 0 };
    pose.footBack = { x: -36, y: 0 };
    pose.fistFront = { x: chest.x + 8, y: chest.y + 38 };
    pose.fistBack = { x: chest.x - 12, y: chest.y + 32 };
    return pose;
  }
  if (fighter.state === STATE_WIN) {
    pose.fistFront = { x: chest.x + 10, y: chest.y - 62 };
    pose.fistBack = { x: chest.x - 14, y: chest.y + 30 };
    pose.footFront = { x: 23, y: 0 };
    pose.footBack = { x: -23, y: 0 };
    return pose;
  }
  if (fighter.state === STATE_ATTACK || fighter.state === STATE_DASH) {
    poseAttack(fighter, pose);
    return pose;
  }
  return pose;
}

/** Strike poses: each move throws a different limb to a different place. */
function poseAttack(fighter, pose) {
  const e = attackExtension(fighter);
  const chest = pose.chest;
  const kind = fighter.attackKind;
  const isKael = fighter.def.id === 'kael';
  if (kind === 'light') {
    if (isKael) { // Gale Jab: a straight snap of the front fist
      pose.fistFront = { x: chest.x + 28 + 76 * e, y: chest.y + 4 };
      pose.fistBack = { x: chest.x + 4, y: chest.y + 22 };
    } else { // Forge Hook: the front gauntlet arcs in from the side
      pose.fistFront = { x: chest.x + 24 + 62 * e, y: chest.y - 2 - Math.sin(Math.max(0, e) * Math.PI) * 12 };
      pose.fistBack = { x: chest.x - 2, y: chest.y + 24 };
    }
  } else if (kind === 'heavy') {
    if (isKael) { // Tempest Roundhouse: the front leg scythes at head height
      pose.footFront = { x: 24 + 104 * e, y: -6 - 128 * Math.max(0, e) };
      pose.footBack = { x: -18, y: 0 };
      pose.fistFront = { x: chest.x + 2, y: chest.y + 26 };
      pose.fistBack = { x: chest.x - 16, y: chest.y + 18 };
    } else { // Anvil Drop: both gauntlets rise together and crash down in front
      const slam = Math.max(0, e);
      pose.fistFront = { x: chest.x + 14 + 52 * slam, y: chest.y - 46 + 104 * slam * slam };
      pose.fistBack = { x: pose.fistFront.x - 10, y: pose.fistFront.y - 8 };
      pose.footFront = { x: 32, y: 0 };
      pose.footBack = { x: -28, y: 0 };
    }
  } else if (kind === 'low') {
    if (isKael) { // Sweeping Gust: the front leg rakes along the floor
      pose.footFront = { x: 30 + 88 * e, y: -3 };
      pose.fistFront = { x: chest.x + 22, y: chest.y + 26 };
      pose.fistBack = { x: chest.x - 6, y: chest.y + 30 };
    } else { // Slag Sweep: a gauntlet scrapes the ground, sparks and all
      pose.fistFront = { x: chest.x + 26 + 66 * e, y: -14 };
      pose.fistBack = { x: chest.x - 4, y: chest.y + 28 };
    }
  } else if (kind === 'special') {
    if (isKael) { // Gale Crescent: both palms thrust, the scarf blown flat behind
      pose.fistFront = { x: chest.x + 54, y: chest.y + 6 };
      pose.fistBack = { x: chest.x + 44, y: chest.y + 16 };
      pose.footFront = { x: 34, y: 0 };
      pose.footBack = { x: -30, y: 0 };
    } else { // Ember Rush: one gauntlet leads the charge, the other trails for balance
      pose.fistFront = { x: chest.x + 62, y: chest.y + 10 };
      pose.fistBack = { x: chest.x - 26, y: chest.y + 20 };
      pose.footFront = { x: 30, y: -8 };
      pose.footBack = { x: -34, y: 0 };
    }
  }
}

function drawLyingBody(ctx, fighter) {
  const c = fighter.def.colors;
  const y = -13;
  ctx.lineCap = 'round';
  // Legs sprawled, torso flat, head turned up: a fighter who is done.
  strokeLimb(ctx, -30, y, -52, y - 8, -84, y + 2, 13, c.pants);
  strokeLimb(ctx, -26, y, -38, y + 6, -66, y + 10, 13, c.pants);
  ctx.fillStyle = c.cloth;
  ctx.beginPath();
  ctx.ellipse(2, y - 2, 42, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  strokeLimb(ctx, 18, y - 4, 40, y + 8, 62, y + 6, 11, c.limb);
  strokeLimb(ctx, 8, y + 2, 22, y - 16, 44, y - 18, 11, c.limb);
  ctx.fillStyle = c.skin;
  ctx.beginPath();
  ctx.arc(56, y - 6, fighter.def.height * 0.082, 0, Math.PI * 2);
  ctx.fill();
  // Crossed eyes: this round is over.
  ctx.strokeStyle = '#241722';
  ctx.lineWidth = 2.4;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(56 + s * 5 - 4, y - 12);
    ctx.lineTo(56 + s * 5 + 4, y - 4);
    ctx.moveTo(56 + s * 5 + 4, y - 12);
    ctx.lineTo(56 + s * 5 - 4, y - 4);
    ctx.stroke();
  }
}

function drawHairAndFace(ctx, fighter, head) {
  const c = fighter.def.colors;
  ctx.fillStyle = c.skin;
  ctx.beginPath();
  ctx.arc(head.x, head.y, head.r, 0, Math.PI * 2);
  ctx.fill();
  if (fighter.def.id === 'kael') {
    // Spiked hair swept back, with one accent-tipped lock.
    ctx.fillStyle = c.hair;
    ctx.beginPath();
    ctx.moveTo(head.x - head.r - 2, head.y - 2);
    for (let i = 0; i < 5; i += 1) {
      const bx = head.x - head.r + i * (head.r * 0.5);
      ctx.lineTo(bx, head.y - head.r - 4 - (i % 2) * 5);
      ctx.lineTo(bx + head.r * 0.26, head.y - head.r * 0.55);
    }
    ctx.lineTo(head.x + head.r + 2, head.y - 2);
    ctx.quadraticCurveTo(head.x, head.y - head.r * 1.25, head.x - head.r - 2, head.y - 2);
    ctx.fill();
    ctx.fillStyle = c.hairAccent;
    ctx.fillRect(head.x - head.r - 3, head.y - head.r * 0.46, (head.r + 3) * 2, 4.5); // headband, above the eyes
  } else {
    // A mohawk fin, dark with ember tips.
    ctx.fillStyle = c.hair;
    ctx.beginPath();
    ctx.moveTo(head.x - head.r * 0.9, head.y - head.r * 0.5);
    ctx.quadraticCurveTo(head.x, head.y - head.r * 2.05, head.x + head.r * 0.9, head.y - head.r * 0.5);
    ctx.quadraticCurveTo(head.x, head.y - head.r * 0.95, head.x - head.r * 0.9, head.y - head.r * 0.5);
    ctx.fill();
    ctx.fillStyle = c.hairAccent;
    ctx.beginPath();
    ctx.moveTo(head.x - head.r * 0.42, head.y - head.r * 1.28);
    ctx.quadraticCurveTo(head.x, head.y - head.r * 1.95, head.x + head.r * 0.42, head.y - head.r * 1.28);
    ctx.quadraticCurveTo(head.x, head.y - head.r * 1.5, head.x - head.r * 0.42, head.y - head.r * 1.28);
    ctx.fill();
  }
  // One visible eye and a set jaw: small marks, but they aim the face.
  ctx.fillStyle = '#221318';
  ctx.beginPath();
  ctx.arc(head.x + head.r * 0.45, head.y + 1, 2.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(34, 19, 24, 0.75)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(head.x + head.r * 0.2, head.y + head.r * 0.52);
  ctx.lineTo(head.x + head.r * 0.66, head.y + head.r * 0.52);
  ctx.stroke();
}

function drawScarf(ctx, fighter, neckX, neckY) {
  const time = fighter.animTime;
  const blown = fighter.attackKind === 'special' && fighter.def.id === 'kael' ? 26 : 0;
  ctx.strokeStyle = fighter.def.colors.scarf;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  for (const lane of [0, 9]) {
    const wave = Math.sin(time * 5.2 + lane) * 6;
    ctx.beginPath();
    ctx.moveTo(neckX - 4, neckY + lane * 0.4);
    ctx.quadraticCurveTo(neckX - 26 - blown, neckY + 4 + wave, neckX - 46 - blown * 1.4, neckY + 10 + wave * 1.6 + lane * 0.3);
    ctx.stroke();
  }
}

function drawFist(ctx, fighter, x, y, front) {
  const c = fighter.def.colors;
  if (fighter.def.id === 'bruna') {
    // Iron gauntlets: a heavy rounded block with a glowing forge seam.
    const size = front ? 27 : 24;
    ctx.fillStyle = '#333a45';
    ctx.beginPath();
    ctx.roundRect(x - size / 2, y - size / 2, size, size * 0.86, 7);
    ctx.fill();
    ctx.strokeStyle = c.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - size / 2 + 3, y);
    ctx.lineTo(x + size / 2 - 3, y);
    ctx.stroke();
    return;
  }
  ctx.fillStyle = c.skin;
  ctx.beginPath();
  ctx.arc(x, y, front ? 9.5 : 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = c.accent;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, front ? 9.5 : 8.5, -0.6, 1.5);
  ctx.stroke();
}

/** Draw one fighter at its position, facing its facing. ctx is the arena context. */
export function drawFighter(ctx, fighter) {
  const c = fighter.def.colors;
  ctx.save();
  ctx.translate(fighter.x, fighter.feetY);
  ctx.scale(fighter.facing, 1);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (fighter.state === STATE_KO && fighter.grounded) {
    drawLyingBody(ctx, fighter);
    ctx.restore();
    return;
  }

  const pose = computePose(fighter);
  const { hip, chest, head } = pose;
  const legWidth = fighter.def.id === 'bruna' ? 15 : 13;
  const armWidth = fighter.def.id === 'bruna' ? 13 : 11;

  // Back limbs first, slightly darkened, so the front ones read on top.
  ctx.globalAlpha = 0.82;
  const kneeBack = solveJoint(hip.x - 4, hip.y, pose.footBack.x, pose.footBack.y, 47, 47, 1);
  strokeLimb(ctx, hip.x - 4, hip.y, kneeBack.x, kneeBack.y, pose.footBack.x, pose.footBack.y, legWidth, c.pants);
  const shoulderBack = { x: chest.x - 6, y: chest.y + 6 };
  const elbowBack = solveJoint(shoulderBack.x, shoulderBack.y, pose.fistBack.x, pose.fistBack.y, 33, 31, 1);
  strokeLimb(ctx, shoulderBack.x, shoulderBack.y, elbowBack.x, elbowBack.y, pose.fistBack.x, pose.fistBack.y, armWidth, c.clothDark);
  ctx.globalAlpha = 1;

  // Scarf behind the torso (Kael only; Bruna's sash sits at the belt instead).
  if (fighter.def.id === 'kael') drawScarf(ctx, fighter, chest.x - 6, chest.y + 2);

  // Front leg.
  const kneeFront = solveJoint(hip.x + 4, hip.y, pose.footFront.x, pose.footFront.y, 47, 47, 1);
  strokeLimb(ctx, hip.x + 4, hip.y, kneeFront.x, kneeFront.y, pose.footFront.x, pose.footFront.y, legWidth, c.pants);
  // Shoes.
  ctx.fillStyle = '#171019';
  for (const foot of [pose.footFront, pose.footBack]) {
    ctx.beginPath();
    ctx.roundRect(foot.x - 5, foot.y - 6, 17, 7, 3);
    ctx.fill();
  }

  // Torso: a tapered vest/gi from hips to shoulders, with a belt.
  const half = fighter.def.shoulderWidth / 2;
  ctx.fillStyle = c.cloth;
  ctx.beginPath();
  ctx.moveTo(hip.x - half * 0.72, hip.y + 4);
  ctx.lineTo(chest.x - half, chest.y);
  ctx.lineTo(chest.x + half, chest.y);
  ctx.lineTo(hip.x + half * 0.72, hip.y + 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = c.clothDark;
  ctx.beginPath();
  ctx.moveTo(chest.x + half * 0.3, chest.y);
  ctx.lineTo(chest.x + half, chest.y);
  ctx.lineTo(hip.x + half * 0.72, hip.y + 4);
  ctx.lineTo(hip.x + half * 0.2, hip.y + 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = c.sash;
  ctx.fillRect(hip.x - half * 0.74, hip.y - 3, half * 1.48, 8);

  drawHairAndFace(ctx, fighter, head);

  // Front arm, then both fists on top of everything.
  const shoulderFront = { x: chest.x + 6, y: chest.y + 6 };
  const elbowFront = solveJoint(shoulderFront.x, shoulderFront.y, pose.fistFront.x, pose.fistFront.y, 33, 31, 1);
  strokeLimb(ctx, shoulderFront.x, shoulderFront.y, elbowFront.x, elbowFront.y, pose.fistFront.x, pose.fistFront.y, armWidth, c.limb);
  drawFist(ctx, fighter, pose.fistBack.x, pose.fistBack.y, false);
  drawFist(ctx, fighter, pose.fistFront.x, pose.fistFront.y, true);

  // The strike's swoosh: a pale arc through the limb's path on the frames it lands.
  const move = fighter.currentMove;
  if (move !== null && fighter.attackFrame >= move.startup && fighter.attackFrame < move.startup + move.active) {
    ctx.save();
    ctx.globalAlpha = 0.34;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    if (fighter.attackKind === 'heavy' && fighter.def.id === 'kael') {
      ctx.arc(chest.x, chest.y + 30, 118, -1.25, 0.15);
    } else if (fighter.attackKind === 'low') {
      ctx.arc(chest.x + 20, chest.y + 66, 92, 0.15, 1.1);
    } else {
      ctx.arc(chest.x + 16, chest.y + 8, 84, -0.5, 0.55);
    }
    ctx.stroke();
    ctx.restore();
  }

  // The guard, when it is up: a curved plate of light in front of the forearms.
  if (fighter.blocking || fighter.blockingLow || fighter.state === STATE_BLOCKSTUN) {
    ctx.save();
    ctx.globalAlpha = 0.5 + Math.sin(fighter.animTime * 9) * 0.1;
    ctx.strokeStyle = '#bfe4ff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(chest.x + 30, chest.y + 16, 47, -1.05, 1.05);
    ctx.stroke();
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = '#9fd8ff';
    ctx.beginPath();
    ctx.arc(chest.x + 30, chest.y + 16, 47, -1.05, 1.05);
    ctx.lineTo(chest.x + 30, chest.y + 16);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}
