// Solstice Strikers — the screenshot scenes behind ?shot=cover|attack|goal|title.
// Each one plays the real rules forward from a fresh match for a fixed
// number of steps, with the autopilot running the Azure side, so the frame
// is what a short match really looks like and the same seed always gives
// the same frame.
import { PITCH, TEAMS } from './config.js';
import { Match, SCREEN_COUNTDOWN, SCREEN_FULLTIME, SCREEN_GOAL, SCREEN_PLAY, SCREEN_TITLE, STEP } from './match.js';
import { autopilotMove } from './ai.js';

const SIM_STEP = STEP;

/** Drive one frame of the match with the autopilot on both sides. */
function autopilotFrame(match) {
  const ctx = {
    players: match.players,
    ball: match.ball,
    teams: TEAMS,
    rng: match.rng,
    difficulty: 1,
    onShot: (team) => {
      match.shots[team] += 1;
    },
    onPass: (team) => {
      match.passes[team] += 1;
    },
  };
  const human = {
    move: { x: 0, y: 0 },
    sprint: false,
    shoot: false,
    pass: false,
    mouseShoot: false,
    mouseX: 0,
    mouseY: 0,
    onBeep: null,
    onWhistle: null,
  };
  // The human's player is driven by the same autopilot as the AI.
  const controlled = match.players[match.controlledIndex];
  if (controlled) {
    const decision = autopilotMove(controlled, ctx);
    human.move = decision.move;
    human.sprint = decision.sprint;
  }
  match.step(SIM_STEP, human);
}

/** Step the match until `until` returns true, or `maxSeconds` run out. */
function runUntil(match, until, maxSeconds) {
  const maxSteps = Math.floor(maxSeconds / SIM_STEP);
  for (let i = 0; i < maxSteps; i += 1) {
    autopilotFrame(match);
    if (until(match)) return true;
  }
  return false;
}

/**
 * Set `match` to the named scene and return the screen to draw over it.
 * cover: open play in the second half, ball in midfield. attack: an Azure
 * forward shaping a shot on goal, keeper set to dive. goal: the celebration
 * just after Azure score. title: the title screen over a lined-up pitch.
 */
export function stageShot(name, match) {
  match.kickOff();
  // Skip the countdown: start play at once.
  match.screen = SCREEN_PLAY;
  match.countdown = 0;
  if (name === 'title') {
    match.screen = SCREEN_TITLE;
    match.resetPositions(0);
    return;
  }
  if (name === 'cover') {
    // Play a while: a real second-half midfield battle, clock running.
    // Celebrations eat sim time without advancing the clock, so the
    // budget is generous; the scene only ends on open play.
    runUntil(match, (m) => m.clock > 34 && m.screen === SCREEN_PLAY, 100);
    return;
  }
  if (name === 'attack') {
    // Play until Azure take a real shot: a shot on the counter, the ball
    // fast toward Ember's goal from the attacking third.
    const shotsAtStart = match.shots[0];
    const found = runUntil(
      match,
      (m) => {
        const ball = m.ball;
        const speed = Math.hypot(ball.vx, ball.vy);
        const shotInFlight =
          m.shots[0] > shotsAtStart &&
          speed > 450 &&
          ball.vx > 250 &&
          ball.x > PITCH.x + PITCH.width - 480 &&
          ball.x < PITCH.x + PITCH.width - 150;
        return m.screen === SCREEN_PLAY && shotInFlight;
      },
      115,
    );
    if (!found) {
      // Fall back to an Azure forward carrying the ball deep on the right.
      runUntil(
        match,
        (m) =>
          m.screen === SCREEN_PLAY &&
          m.players.some((p) => p.team === 0 && p.role === 'FW' && p.hasBall && p.x > PITCH.x + PITCH.width - 320),
        60,
      );
    } else {
      // Let the shot travel toward the goal so the keeper is reacting,
      // but stop well before it can reach the line.
      for (let i = 0; i < 6; i += 1) {
        if (match.screen !== SCREEN_PLAY) break;
        autopilotFrame(match);
      }
    }
    return;
  }
  if (name === 'goal') {
    // Play until Azure score, then let the celebration run a beat.
    const scored = runUntil(match, (m) => m.screen === SCREEN_GOAL && m.bannerTeam === 0, 115);
    if (!scored) {
      // No goal came: play on into the second half rather than stage one.
      runUntil(match, (m) => m.clock > 45 && m.screen === SCREEN_PLAY, 60);
      return;
    }
    // Let the banner and the confetti settle into the frame.
    for (let i = 0; i < Math.floor(0.9 / SIM_STEP); i += 1) {
      match.step(SIM_STEP, {
        move: { x: 0, y: 0 },
        sprint: false,
        shoot: false,
        pass: false,
        mouseShoot: false,
        mouseX: 0,
        mouseY: 0,
      });
    }
    return;
  }
  if (name === 'fulltime') {
    // A whole match is 120 seconds of play plus every goal celebration
    // and restart, so the scene needs a generous step budget.
    runUntil(match, (m) => m.screen === SCREEN_FULLTIME, 300);
    return;
  }
  runUntil(match, (m) => m.clock > 10 && m.screen === SCREEN_PLAY, 20);
}
