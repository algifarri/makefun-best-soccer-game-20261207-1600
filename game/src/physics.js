// Solstice Strikers — the ball and the players: rolling friction, bounces
// off the boards, shots that rise and fall, kicks, passes and tackles.
import { BALL, GOAL, PITCH, PLAYER } from './config.js';
import { clamp, distance } from './random.js';

export function makeBall() {
  return {
    x: PITCH.x + PITCH.width / 2,
    y: PITCH.y + PITCH.height / 2,
    z: 0, // height above the grass; a shot rises, then gravity pulls it down
    vz: 0,
    vx: 0,
    vy: 0,
    lastTouch: -1, // team index that last touched it
    spin: 0,
  };
}

/** One fixed step of the ball: roll, rise, fall, bounce off the boards. */
export function stepBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const friction = ball.z > 1 ? BALL.airFriction : BALL.friction;
  const drag = Math.pow(friction, dt * 60);
  ball.vx *= drag;
  ball.vy *= drag;
  if (Math.hypot(ball.vx, ball.vy) < 4) {
    ball.vx = 0;
    ball.vy = 0;
  }
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= BALL.gravity * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }
  ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 0.02;

  const top = PITCH.y + BALL.radius;
  const bottom = PITCH.y + PITCH.height - BALL.radius;
  const left = PITCH.x + BALL.radius;
  const right = PITCH.x + PITCH.width - BALL.radius;
  const goalTop = PITCH.y + (PITCH.height - GOAL.mouth) / 2;
  const goalBottom = PITCH.y + (PITCH.height + GOAL.mouth) / 2;
  const inMouth = ball.y > goalTop && ball.y < goalBottom;
  if (ball.y < top) {
    ball.y = top;
    ball.vy = Math.abs(ball.vy) * BALL.wallBounce;
  } else if (ball.y > bottom) {
    ball.y = bottom;
    ball.vy = -Math.abs(ball.vy) * BALL.wallBounce;
  }
  // The side boards stop the ball everywhere except the goal mouth, where it
  // flies into the net (the match watches for the line crossing).
  if (ball.x < left && !inMouth) {
    ball.x = left;
    ball.vx = Math.abs(ball.vx) * BALL.wallBounce;
  } else if (ball.x > right && !inMouth) {
    ball.x = right;
    ball.vx = -Math.abs(ball.vx) * BALL.wallBounce;
  }
  // Inside the net the ball dies quickly against the back of the goal.
  const netLeft = PITCH.x - GOAL.depth;
  const netRight = PITCH.x + PITCH.width + GOAL.depth;
  if (ball.x < netLeft) {
    ball.x = netLeft;
    ball.vx = Math.abs(ball.vx) * 0.2;
  } else if (ball.x > netRight) {
    ball.x = netRight;
    ball.vx = -Math.abs(ball.vx) * 0.2;
  }
}

export function makePlayer(teamIndex, slot, home) {
  return {
    team: teamIndex,
    slot,
    role: home.role,
    homeX: home.x,
    homeY: home.y,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    facing: teamIndex === 0 ? 0 : Math.PI,
    stamina: 100,
    kickTimer: 0,
    tackleTimer: 0,
    passTimer: 0, // a player who just passed holds the ball a beat before passing again
    controlled: false,
    hasBall: false,
    runPhase: 0,
    dive: 0, // goalkeeper dive timer, for the save animation
  };
}

/** One fixed step of a player: accelerate toward a move vector, sprint on stamina. */
export function stepPlayer(player, move, sprinting, dt) {
  const speed = sprinting && player.stamina > 1 ? PLAYER.sprintSpeed : PLAYER.maxSpeed;
  const targetVx = move.x * speed;
  const targetVy = move.y * speed;
  const blend = Math.min(1, (PLAYER.accel / speed) * dt);
  player.vx += (targetVx - player.vx) * blend;
  player.vy += (targetVy - player.vy) * blend;
  player.x = clamp(player.x + player.vx * dt, PITCH.x + PLAYER.radius, PITCH.x + PITCH.width - PLAYER.radius);
  player.y = clamp(player.y + player.vy * dt, PITCH.y + PLAYER.radius, PITCH.y + PITCH.height - PLAYER.radius);
  if (Math.hypot(player.vx, player.vy) > 20) {
    player.facing = Math.atan2(player.vy, player.vx);
    player.runPhase += Math.hypot(player.vx, player.vy) * dt * 0.045;
  }
  if (sprinting && Math.hypot(move.x, move.y) > 0.1) {
    player.stamina = Math.max(0, player.stamina - PLAYER.sprintDrain * dt);
  } else {
    player.stamina = Math.min(100, player.stamina + PLAYER.sprintRegen * dt);
  }
  if (player.kickTimer > 0) player.kickTimer -= dt;
  if (player.tackleTimer > 0) player.tackleTimer -= dt;
  if (player.passTimer > 0) player.passTimer -= dt;
  if (player.dive > 0) player.dive -= dt;
}

/** Can this player reach the ball and kick it right now? */
export function canKick(player, ball) {
  return (
    player.kickTimer <= 0 &&
    ball.z < 26 &&
    distance(player.x, player.y, ball.x, ball.y) < BALL.trapRadius + PLAYER.radius
  );
}

/** Strike the ball along `angle` at `speed`, with a little lift on hard shots. */
export function kickBall(ball, player, angle, speed, lift = 0) {
  ball.vx = Math.cos(angle) * speed;
  ball.vy = Math.sin(angle) * speed;
  if (lift > 0) {
    ball.vz = lift;
    ball.z = Math.max(ball.z, 2);
  }
  ball.lastTouch = player.team;
  player.kickTimer = PLAYER.kickCooldown;
  player.facing = angle;
}

/** A tackle: a nearby opponent pokes the ball loose. Returns true on success. */
export function tryTackle(player, ball, rng) {
  if (player.tackleTimer > 0 || ball.z > 20) return false;
  if (distance(player.x, player.y, ball.x, ball.y) > PLAYER.tackleRange + PLAYER.radius) return false;
  player.tackleTimer = PLAYER.tackleCooldown;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed < 60 || rng() < 0.55) {
    const angle = player.facing + (rng() - 0.5) * 0.9;
    ball.vx = Math.cos(angle) * 260;
    ball.vy = Math.sin(angle) * 260;
    ball.lastTouch = player.team;
    return true;
  }
  return false;
}
