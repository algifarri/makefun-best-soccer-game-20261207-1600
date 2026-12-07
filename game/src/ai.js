// Solstice Strikers — the brains: teammates hold a shifted formation,
// the nearest outfield player presses, the keeper guards the line and dives,
// and a forward with space shapes a shot instead of chasing the ball.
import { PITCH } from './config.js';
import { angleTo, clamp, distance } from './random.js';
import { canKick, kickBall, tryTackle } from './physics.js';

function goalCentre(team) {
  const x = team.attack === 1 ? PITCH.x + PITCH.width : PITCH.x;
  return { x, y: PITCH.y + PITCH.height / 2 };
}

function ownGoalCentre(team) {
  const x = team.attack === 1 ? PITCH.x : PITCH.x + PITCH.width;
  return { x, y: PITCH.y + PITCH.height / 2 };
}

/** Where a player stands when the ball is elsewhere: home spot, pulled toward the ball. */
export function formationSpot(player, team, ball) {
  const baseX = team.attack === 1 ? player.homeX : 1 - player.homeX;
  const homeX = PITCH.x + baseX * PITCH.width;
  const homeY = PITCH.y + player.homeY * PITCH.height;
  const pull = player.role === 'GK' ? 0.08 : 0.38;
  return {
    x: homeX + (ball.x - homeX) * pull,
    y: homeY + (ball.y - homeY) * pull,
  };
}

/** The best pass target: a teammate ahead of the ball, in space. */
export function bestPassTarget(players, teamIndex, ball) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of players) {
    if (mate.team !== teamIndex || mate.hasBall) continue;
    const ahead = (mate.x - ball.x) * (teamIndex === 0 ? 1 : -1);
    let space = 0;
    for (const foe of players) {
      if (foe.team === teamIndex) continue;
      space += distance(mate.x, mate.y, foe.x, foe.y);
    }
    const score = ahead * 0.6 + space * 0.4 - distance(mate.x, mate.y, ball.x, ball.y) * 0.15;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/**
 * Decide one AI player's move for this step, and kick when it has the ball.
 * `controlled` is the human's player (team 0); every other player is AI.
 * Returns { move, sprint, shoot, pass } — the match applies the actions.
 */
export function decidePlayer(player, ctx) {
  const { players, ball, teams, rng, difficulty } = ctx;
  const team = teams[player.team];
  const targetGoal = goalCentre(team);
  const ownGoal = ownGoalCentre(team);
  const ballDist = distance(player.x, player.y, ball.x, ball.y);
  const myTeam = players.filter((p) => p.team === player.team);
  const nearest = myTeam.reduce((best, p) => {
    const d = distance(p.x, p.y, ball.x, ball.y);
    const bd = distance(best.x, best.y, ball.x, ball.y);
    return d < bd ? p : best;
  }, myTeam[0]);
  const ballComingToMe = ballDist < 320;
  const weHaveIt = ball.lastTouch === player.team && ballDist < 60;

  // --- goalkeeper: stay on the line, shuffle with the ball, dive at shots.
  if (player.role === 'GK') {
    const lineX = team.attack === 1 ? PITCH.x + 26 : PITCH.x + PITCH.width - 26;
    const guardY = PITCH.y + PITCH.height / 2 + (ball.y - (PITCH.y + PITCH.height / 2)) * 0.42;
    const ballSpeed = Math.hypot(ball.vx, ball.vy);
    const shotAtMe = ballSpeed > 360 && Math.abs(ball.vy) < 500 && distance(ball.x, ball.y, ownGoal.x, ownGoal.y) < 460;
    let move = { x: 0, y: 0 };
    if (shotAtMe && player.dive <= 0) {
      player.dive = 0.55;
      const dir = ball.y > player.y ? 1 : -1;
      move = { x: 0, y: dir };
      if (ballDist < 70 && canKick(player, ball)) {
        kickBall(ball, player, angleTo(ball.x, ball.y, targetGoal.x, targetGoal.y), 520, 120);
      }
      return { move, sprint: true, shoot: false, pass: false };
    }
    const dx = lineX - player.x;
    const dy = clamp(guardY, PITCH.y + 60, PITCH.y + PITCH.height - 60) - player.y;
    const len = Math.hypot(dx, dy) || 1;
    const arrive = Math.min(1, Math.hypot(dx, dy) / 40);
    move = { x: (dx / len) * arrive, y: (dy / len) * arrive };
    if (ballDist < 34 && canKick(player, ball)) {
      const target = bestPassTarget(players, player.team, ball);
      if (target) {
        kickBall(ball, player, angleTo(ball.x, ball.y, target.x, target.y), 430);
        if (ctx.onPass) ctx.onPass(player.team);
      } else kickBall(ball, player, angleTo(ball.x, ball.y, targetGoal.x, targetGoal.y), 520, 120);
      return { move, sprint: false, shoot: false, pass: false };
    }
    return { move, sprint: false, shoot: false, pass: false };
  }

  // --- outfield: the nearest player presses; the rest hold shape.
  const pressing = player === nearest && !weHaveIt;
  let tx;
  let ty;
  if (pressing) {
    tx = ball.x + ball.vx * 0.12;
    ty = ball.y + ball.vy * 0.12;
  } else {
    const spot = formationSpot(player, team, ball);
    tx = spot.x;
    ty = spot.y;
  }
  const dx = tx - player.x;
  const dy = ty - player.y;
  const dist = Math.hypot(dx, dy);
  const move = dist > 6 ? { x: dx / dist, y: dy / dist } : { x: 0, y: 0 };
  const sprint = pressing && dist > 120 && player.stamina > 25;

  // Tackle when close to a ball the other team controls.
  if (ball.lastTouch !== player.team && ballDist < 44) {
    tryTackle(player, ball, rng);
  }

  // With the ball: dribble upfield, pass when pressed, shoot when in range.
  if (player.hasBall || (weHaveIt && canKick(player, ball))) {
    const goalDist = distance(ball.x, ball.y, targetGoal.x, targetGoal.y);
    const goalAngle = angleTo(ball.x, ball.y, targetGoal.x, targetGoal.y);
    const nearestFoe = players
      .filter((p) => p.team !== player.team)
      .reduce((best, p) => Math.min(best, distance(p.x, p.y, ball.x, ball.y)), Infinity);
    const inRange = goalDist < 280 * difficulty;
    const angleGood = Math.abs(((goalAngle - player.facing + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < 1.1;
    if (inRange && (angleGood || goalDist < 170)) {
      const aim = goalAngle + (rng() - 0.5) * 0.24;
      const chip = goalDist > 230;
      kickBall(ball, player, aim, chip ? 640 : 760, chip ? 320 : 190);
      if (ctx.onShot) ctx.onShot(player.team);
      return { move, sprint: false, shoot: true, pass: false };
    }
    if (nearestFoe < 70 && player.passTimer <= 0 && rng() < 0.5) {
      const target = bestPassTarget(players, player.team, ball);
      if (target) {
        kickBall(ball, player, angleTo(ball.x, ball.y, target.x, target.y), 430);
        player.passTimer = 1.5;
        if (ctx.onPass) ctx.onPass(player.team);
        return { move, sprint: false, shoot: false, pass: true };
      }
    }
    // Dribble: nudge the ball ahead toward the goal, not just chase it.
    const dribbleAngle = goalAngle + Math.sin(player.runPhase * 0.5) * 0.15;
    if (canKick(player, ball)) {
      kickBall(ball, player, dribbleAngle, 175);
    }
    return { move: { x: Math.cos(dribbleAngle), y: Math.sin(dribbleAngle) }, sprint: false, shoot: false, pass: false };
  }

  return { move, sprint, shoot: false, pass: false };
}

/** The human side's autopilot, used by the staged screenshot scenes. */
export function autopilotMove(player, ctx) {
  return decidePlayer(player, ctx);
}
