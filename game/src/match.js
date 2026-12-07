// Solstice Strikers — the match: kickoff, the clock, goals, the crowd's
// mood, full time and the results. One fixed step at a time, seeded.
import {
  BALL,
  FORMATION,
  GOAL,
  MATCH_MINUTES,
  MATCH_SECONDS,
  NAMES,
  PITCH,
  TEAMS,
} from './config.js';
import { clamp, distance, mulberry32, range } from './random.js';
import { kickBall, makeBall, makePlayer, stepBall, stepPlayer } from './physics.js';
import { bestPassTarget, decidePlayer } from './ai.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_PLAY = 'play';
export const SCREEN_GOAL = 'goal';
export const SCREEN_FULLTIME = 'fulltime';

const STEP = 1 / 60;

export class Match {
  constructor(seed = 7) {
    this.seed = seed;
    this.rng = mulberry32(seed);
    this.screen = SCREEN_TITLE;
    this.clock = 0; // real seconds of play
    this.score = [0, 0];
    this.shots = [0, 0];
    this.passes = [0, 0];
    this.possession = [0, 0];
    this.countdown = 0;
    this.countdownShown = 3;
    this.banner = 0; // seconds left on the GOAL banner
    this.bannerTeam = -1;
    this.excitement = 0.12; // crowd energy 0..1
    this.crowd = [];
    this.ball = makeBall();
    this.players = [];
    this.controlledIndex = 3; // an Azure forward starts on the ball
    this.lastTouchTeam = -1;
    this.goalScorer = '';
    this.whistleAt = -1;
    this.buildCrowd();
    this.resetPositions(0);
  }

  /** Fill the stands with a seeded crowd in both teams' colours. */
  buildCrowd() {
    const rng = mulberry32(this.seed * 31 + 5);
    this.crowd = [];
    const cols = ['#dfe8f2', '#f2e3d8', '#2f7fe0', '#e0532f', '#f5d76e', '#ffffff', '#8fa8c8'];
    for (let i = 0; i < 620; i += 1) {
      const side = Math.floor(rng() * 4);
      let x;
      let y;
      if (side === 0) {
        x = range(rng, 30, 1250);
        y = range(rng, 78, 104);
      } else if (side === 1) {
        x = range(rng, 30, 1250);
        y = range(rng, 694, 714);
      } else if (side === 2) {
        x = range(rng, 28, 78);
        y = range(rng, 110, 700);
      } else {
        x = range(rng, 1202, 1252);
        y = range(rng, 110, 700);
      }
      this.crowd.push({
        x,
        y,
        colour: cols[Math.floor(rng() * cols.length)],
        phase: rng() * Math.PI * 2,
        jump: 0,
      });
    }
  }

  /** Line both teams up for a kickoff; `kickingTeam` takes the centre. */
  resetPositions(kickingTeam) {
    this.players = [];
    for (let t = 0; t < 2; t += 1) {
      for (let s = 0; s < 5; s += 1) {
        const home = FORMATION[s];
        const player = makePlayer(t, s, home);
        const baseX = TEAMS[t].attack === 1 ? home.x : 1 - home.x;
        player.x = PITCH.x + baseX * PITCH.width;
        player.y = PITCH.y + home.y * PITCH.height;
        if (home.role === 'GK') {
          player.x = TEAMS[t].attack === 1 ? PITCH.x + 26 : PITCH.x + PITCH.width - 26;
        }
        player.name = NAMES[TEAMS[t].id][s];
        this.players.push(player);
      }
    }
    // The kickoff taker stands on the ball at the centre spot.
    const taker = this.players[kickingTeam * 5 + 3];
    taker.x = PITCH.x + PITCH.width / 2 - (kickingTeam === 0 ? 30 : -30);
    taker.y = PITCH.y + PITCH.height / 2;
    this.ball = makeBall();
    this.ball.lastTouch = kickingTeam;
    this.lastTouchTeam = kickingTeam;
  }

  /** Start the match from the title screen. */
  kickOff() {
    this.score = [0, 0];
    this.shots = [0, 0];
    this.passes = [0, 0];
    this.possession = [0, 0];
    this.clock = 0;
    this.resetPositions(0);
    this.screen = SCREEN_COUNTDOWN;
    this.countdown = 3.2;
    this.countdownShown = 3;
    this.banner = 0;
    this.excitement = 0.3;
  }

  /** The match clock as shown on the scoreboard: 00:00 up to 90:00. */
  clockText() {
    const minutes = Math.floor((this.clock / MATCH_SECONDS) * MATCH_MINUTES);
    const seconds = Math.floor((((this.clock / MATCH_SECONDS) * MATCH_MINUTES) % 1) * 60);
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }

  /** Who is on the ball, and who the human controls. */
  updatePossession() {
    let owner = null;
    let ownerDist = Infinity;
    for (const player of this.players) {
      const d = distance(player.x, player.y, this.ball.x, this.ball.y);
      if (d < ownerDist) {
        ownerDist = d;
        owner = player;
      }
    }
    for (const player of this.players) player.hasBall = false;
    if (owner && ownerDist < 42 && this.ball.z < 30) {
      owner.hasBall = true;
      this.ball.lastTouch = owner.team;
      this.lastTouchTeam = owner.team;
    }
    if (this.ball.lastTouch >= 0) {
      this.possession[this.ball.lastTouch] += STEP;
    }
    // The human controls the Azure player nearest the ball.
    let best = null;
    let bestDist = Infinity;
    for (const player of this.players) {
      if (player.team !== 0) continue;
      const d = distance(player.x, player.y, this.ball.x, this.ball.y);
      if (d < bestDist) {
        bestDist = d;
        best = player;
      }
    }
    this.controlledIndex = this.players.indexOf(best);
    for (const player of this.players) player.controlled = false;
    if (best) best.controlled = true;
  }

  /** A goal is in when the ball crosses a goal line inside the mouth. */
  checkGoal() {
    const goalTop = PITCH.y + (PITCH.height - GOAL.mouth) / 2;
    const goalBottom = PITCH.y + (PITCH.height + GOAL.mouth) / 2;
    const inMouth = this.ball.y > goalTop && this.ball.y < goalBottom;
    if (!inMouth) return;
    if (this.ball.x < PITCH.x - 4) {
      this.onGoal(1);
    } else if (this.ball.x > PITCH.x + PITCH.width + 4) {
      this.onGoal(0);
    }
  }

  onGoal(team) {
    this.score[team] += 1;
    this.bannerTeam = team;
    this.banner = 2.6;
    this.screen = SCREEN_GOAL;
    // The ball dies in the net so the celebration shows it where it went in.
    this.ball.vx *= 0.12;
    this.ball.vy *= 0.12;
    const scorer = this.players.find((p) => p.team === team && p.role === 'FW');
    this.goalScorer = scorer ? scorer.name : TEAMS[team].name;
    this.excitement = 1;
    for (const fan of this.crowd) fan.jump = 0.6 + this.rng() * 0.8;
  }

  /** After the celebration, line up again with the conceding team kicking off. */
  resumeAfterGoal() {
    const conceding = this.bannerTeam === 0 ? 1 : 0;
    this.resetPositions(conceding);
    this.screen = SCREEN_COUNTDOWN;
    this.countdown = 1.6;
    this.countdownShown = 2;
    this.banner = 0;
  }

  /** The final whistle: stop play and show the results. */
  fullTime() {
    this.screen = SCREEN_FULLTIME;
    this.excitement = 0.8;
  }

  /** One fixed step of the match, given the human's input for this frame. */
  step(dt, human) {
    if (this.screen === SCREEN_COUNTDOWN) {
      this.countdown -= dt;
      const shown = Math.ceil(this.countdown);
      if (shown !== this.countdownShown && shown > 0) {
        this.countdownShown = shown;
        if (human && human.onBeep) human.onBeep(false);
      }
      if (this.countdown <= 0) {
        this.screen = SCREEN_PLAY;
        if (human && human.onBeep) human.onBeep(true);
        if (human && human.onWhistle) human.onWhistle(1);
      }
      return;
    }
    if (this.screen === SCREEN_GOAL) {
      this.banner -= dt;
      this.excitement = Math.max(0.4, this.excitement - dt * 0.25);
      for (const player of this.players) {
        if (player.team === this.bannerTeam) {
          player.runPhase += dt * 6;
        }
      }
      stepBall(this.ball, dt);
      if (this.banner <= 0) this.resumeAfterGoal();
      return;
    }
    if (this.screen !== SCREEN_PLAY) return;

    this.clock += dt;
    this.updatePossession();
    const ctx = {
      players: this.players,
      ball: this.ball,
      teams: TEAMS,
      rng: this.rng,
      difficulty: 1,
      onShot: (team) => {
        this.shots[team] += 1;
        if (this.onKick) this.onKick(1);
      },
      onPass: (team) => {
        this.passes[team] += 1;
        if (this.onKick) this.onKick(0.4);
      },
    };

    // The human's player follows the keys and the mouse; everyone else thinks.
    for (const player of this.players) {
      let move = { x: 0, y: 0 };
      let sprint = false;
      if (player.controlled && human) {
        move = human.move;
        sprint = human.sprint;
        if (human.shoot) this.humanShoot(player);
        if (human.pass) this.humanPass(player);
        if (human.mouseShoot) this.humanShootAt(player, human.mouseX, human.mouseY);
      } else {
        const decision = decidePlayer(player, ctx);
        move = decision.move;
        sprint = decision.sprint;
      }
      stepPlayer(player, move, sprint, dt);
    }
    stepBall(this.ball, dt);

    // The crowd buzzes when the ball is near a goal, erupts on one.
    const nearGoal = Math.min(
      distance(this.ball.x, this.ball.y, PITCH.x, PITCH.y + PITCH.height / 2),
      distance(this.ball.x, this.ball.y, PITCH.x + PITCH.width, PITCH.y + PITCH.height / 2),
    );
    const target = nearGoal < 260 ? 0.55 : 0.18;
    this.excitement += (target - this.excitement) * dt * 0.6;
    for (const fan of this.crowd) {
      if (fan.jump > 0) fan.jump = Math.max(0, fan.jump - dt);
    }

    this.checkGoal();
    if (this.clock >= MATCH_SECONDS && this.screen === SCREEN_PLAY) {
      this.fullTime();
      if (human && human.onWhistle) human.onWhistle(2);
    }
  }

  /** The human shoots: toward the goal, or toward the mouse when clicked. */
  humanShoot(player) {
    if (!player.hasBall || !this.canKickNow(player)) return;
    const target = { x: TEAMS[0].attack === 1 ? PITCH.x + PITCH.width : PITCH.x, y: PITCH.y + PITCH.height / 2 };
    const angle = Math.atan2(target.y - this.ball.y, target.x - this.ball.x);
    const dist = distance(this.ball.x, this.ball.y, target.x, target.y);
    this.registerShot(player, angle, dist);
  }

  humanShootAt(player, mx, my) {
    if (!player.hasBall || !this.canKickNow(player)) return;
    const angle = Math.atan2(my - this.ball.y, mx - this.ball.x);
    const dist = distance(this.ball.x, this.ball.y, mx, my);
    this.registerShot(player, angle, dist);
  }

  canKickNow(player) {
    return player.kickTimer <= 0 && this.ball.z < 26 && distance(player.x, player.y, this.ball.x, this.ball.y) < 42;
  }

  registerShot(player, angle, dist) {
    this.shots[player.team] += 1;
    const power = dist < 240 ? 760 : 640;
    const lift = dist < 240 ? 190 : 320;
    const spread = (this.rng() - 0.5) * 0.14;
    kickBall(this.ball, player, angle + spread, power, lift);
    if (player.team === 0 && this.onKick) this.onKick(1);
  }

  humanPass(player) {
    if (!player.hasBall || !this.canKickNow(player)) return;
    const target = bestPassTarget(this.players, 0, this.ball);
    if (!target) return;
    this.passes[0] += 1;
    kickBall(this.ball, player, Math.atan2(target.y - this.ball.y, target.x - this.ball.x), 430);
    if (this.onKick) this.onKick(0.4);
  }
}

export { STEP };
