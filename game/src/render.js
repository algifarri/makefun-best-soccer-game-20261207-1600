// Solstice Strikers — everything you see: the stands and the crowd, the
// striped pitch and its markings, the two goals, the kits, the ball with its
// shadow, the scoreboard and clock, the goal banner and the results.
import { BALL, CANVAS, GOAL, MATCH_MINUTES, MATCH_SECONDS, PITCH, PLAYER, TEAMS } from './config.js';
import { clamp } from './random.js';
import { SCREEN_COUNTDOWN, SCREEN_FULLTIME, SCREEN_GOAL, SCREEN_PLAY, SCREEN_TITLE } from './match.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.confetti = [];
    this.lastScreen = null;
    this.time = 0;
  }

  draw(match, humanName) {
    const ctx = this.ctx;
    this.time += 1 / 60;
    if (match.screen === SCREEN_GOAL && this.lastScreen !== SCREEN_GOAL) {
      this.spawnConfetti();
    }
    this.lastScreen = match.screen;

    ctx.clearRect(0, 0, CANVAS.width, CANVAS.height);
    this.drawArena(match);
    this.drawPitch();
    this.drawGoals();
    if (match.screen !== SCREEN_TITLE) {
      this.drawPlayers(match);
      this.drawBall(match);
    }
    this.drawConfetti();
    this.drawHud(match);
    if (match.screen === SCREEN_TITLE) this.drawTitle(match, humanName);
    if (match.screen === SCREEN_COUNTDOWN) this.drawCountdown(match);
    if (match.screen === SCREEN_GOAL) this.drawGoalBanner(match);
    if (match.screen === SCREEN_FULLTIME) this.drawFullTime(match);
    if (match.screen === SCREEN_PLAY) this.drawHint(match);
  }

  drawArena(match) {
    const ctx = this.ctx;
    ctx.fillStyle = '#12261a';
    ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
    // The stands: dark tiers around the pitch.
    ctx.fillStyle = '#1c2f24';
    ctx.fillRect(12, 62, CANVAS.width - 24, CANVAS.height - 74);
    ctx.fillStyle = '#243b2d';
    ctx.fillRect(20, 70, CANVAS.width - 40, 26);
    ctx.fillRect(20, 684, CANVAS.width - 40, 22);
    // The crowd: dots that bob with the excitement of the match.
    const excitement = match.excitement;
    for (const fan of match.crowd) {
      const bob = Math.sin(this.time * 2.2 + fan.phase) * (0.6 + excitement * 2.4) - fan.jump * 7;
      ctx.fillStyle = fan.colour;
      ctx.globalAlpha = 0.92;
      ctx.fillRect(fan.x, fan.y + bob, 3.4, 3.4);
    }
    ctx.globalAlpha = 1;
    // Floodlight glow in the corners.
    const glow = ctx.createRadialGradient(60, 60, 10, 60, 60, 220);
    glow.addColorStop(0, 'rgba(255,244,200,0.10)');
    glow.addColorStop(1, 'rgba(255,244,200,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 300, 200);
    const glow2 = ctx.createRadialGradient(1220, 60, 10, 1220, 60, 220);
    glow2.addColorStop(0, 'rgba(255,244,200,0.10)');
    glow2.addColorStop(1, 'rgba(255,244,200,0)');
    ctx.fillStyle = glow2;
    ctx.fillRect(980, 0, 300, 200);
  }

  drawPitch() {
    const ctx = this.ctx;
    ctx.fillStyle = PITCH.surround;
    ctx.fillRect(PITCH.x - 14, PITCH.y - 14, PITCH.width + 28, PITCH.height + 28);
    // Mowing stripes.
    const stripes = 12;
    for (let i = 0; i < stripes; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? PITCH.stripeA : PITCH.stripeB;
      ctx.fillRect(PITCH.x + (i * PITCH.width) / stripes, PITCH.y, PITCH.width / stripes, PITCH.height);
    }
    ctx.strokeStyle = PITCH.line;
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(PITCH.x + PITCH.width / 2, PITCH.y);
    ctx.lineTo(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PITCH.line;
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 5, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes, six-yard boxes and spots, both ends.
    for (const side of [0, 1]) {
      const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(Math.min(x0, x0 + dir * 150), PITCH.y + 105, 150, PITCH.height - 210);
      ctx.strokeRect(Math.min(x0, x0 + dir * 62), PITCH.y + 185, 62, PITCH.height - 370);
      ctx.beginPath();
      ctx.arc(x0 + dir * 108, PITCH.y + PITCH.height / 2, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x0 + dir * 150, PITCH.y + PITCH.height / 2 - 62, 52, side === 0 ? -Math.PI / 3 : Math.PI - Math.PI / 3, side === 0 ? Math.PI / 3 : Math.PI + Math.PI / 3);
      ctx.stroke();
    }
    // Corner arcs.
    for (const [cx, cy, a0, a1] of [
      [PITCH.x, PITCH.y, 0, Math.PI / 2],
      [PITCH.x + PITCH.width, PITCH.y, Math.PI / 2, Math.PI],
      [PITCH.x + PITCH.width, PITCH.y + PITCH.height, Math.PI, Math.PI * 1.5],
      [PITCH.x, PITCH.y + PITCH.height, Math.PI * 1.5, Math.PI * 2],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 16, a0, a1);
      ctx.stroke();
    }
  }

  drawGoals() {
    const ctx = this.ctx;
    const goalTop = PITCH.y + (PITCH.height - GOAL.mouth) / 2;
    for (const side of [0, 1]) {
      const x0 = side === 0 ? PITCH.x - GOAL.depth : PITCH.x + PITCH.width;
      // Netting.
      ctx.fillStyle = 'rgba(255,255,255,0.13)';
      ctx.fillRect(Math.min(x0, x0 + GOAL.depth), goalTop, GOAL.depth, GOAL.mouth);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx <= GOAL.depth; gx += 8) {
        ctx.beginPath();
        ctx.moveTo(Math.min(x0, x0 + GOAL.depth) + gx, goalTop);
        ctx.lineTo(Math.min(x0, x0 + GOAL.depth) + gx, goalTop + GOAL.mouth);
        ctx.stroke();
      }
      for (let gy = 0; gy <= GOAL.mouth; gy += 12) {
        ctx.beginPath();
        ctx.moveTo(Math.min(x0, x0 + GOAL.depth), goalTop + gy);
        ctx.lineTo(Math.min(x0, x0 + GOAL.depth) + GOAL.depth, goalTop + gy);
        ctx.stroke();
      }
      // Posts and crossbar.
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(side === 0 ? PITCH.x - GOAL.post : PITCH.x + PITCH.width, goalTop - GOAL.post, GOAL.post, GOAL.post);
      ctx.fillRect(side === 0 ? PITCH.x - GOAL.post : PITCH.x + PITCH.width, goalTop + GOAL.mouth, GOAL.post, GOAL.post);
      ctx.fillRect(side === 0 ? PITCH.x - GOAL.post : PITCH.x + PITCH.width, goalTop, GOAL.post, GOAL.mouth);
    }
  }

  drawPlayers(match) {
    const ctx = this.ctx;
    for (const player of match.players) {
      const team = TEAMS[player.team];
      const bob = Math.sin(player.runPhase) * 1.5;
      // Shadow.
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.ellipse(player.x, player.y + PLAYER.radius * 0.85, PLAYER.radius * 0.95, PLAYER.radius * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
      // Kit: a circle with a trim ring, a number and a facing tick.
      ctx.fillStyle = player.role === 'GK' ? '#f5d76e' : team.kit;
      ctx.beginPath();
      ctx.arc(player.x, player.y + bob * 0.3, PLAYER.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = player.role === 'GK' ? '#8a6d1d' : team.kitDark;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.strokeStyle = team.trim;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(player.x, player.y + bob * 0.3, PLAYER.radius - 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(player.slot + 1), player.x, player.y + bob * 0.3 + 0.5);
      // Facing tick.
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(player.x + Math.cos(player.facing) * (PLAYER.radius - 2), player.y + Math.sin(player.facing) * (PLAYER.radius - 2));
      ctx.lineTo(player.x + Math.cos(player.facing) * (PLAYER.radius + 6), player.y + Math.sin(player.facing) * (PLAYER.radius + 6));
      ctx.stroke();
      // The human's player gets a ring, a YOU tag and a stamina bar.
      if (player.controlled && match.screen === SCREEN_PLAY) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(player.x, player.y, PLAYER.radius + 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 11px system-ui, sans-serif';
        ctx.fillText('YOU', player.x, player.y - PLAYER.radius - 12);
        const barW = 44;
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(player.x - barW / 2, player.y + PLAYER.radius + 8, barW, 5);
        ctx.fillStyle = player.stamina > 30 ? '#7ee787' : '#f5a623';
        ctx.fillRect(player.x - barW / 2, player.y + PLAYER.radius + 8, barW * clamp(player.stamina / 100, 0, 1), 5);
      }
      // Goalkeeper dive stretch.
      if (player.dive > 0) {
        ctx.strokeStyle = 'rgba(245,215,110,0.7)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(player.x, player.y, PLAYER.radius + 10 + (0.55 - player.dive) * 20, 0, Math.PI * 2);
        ctx.stroke();
      }
      // A celebrating scorer jumps.
      if (match.screen === SCREEN_GOAL && player.team === match.bannerTeam) {
        ctx.fillStyle = team.kit;
        ctx.font = 'bold 12px system-ui, sans-serif';
        ctx.fillText('★', player.x, player.y - PLAYER.radius - 14 - Math.abs(Math.sin(this.time * 6)) * 8);
      }
    }
  }

  drawBall(match) {
    const ctx = this.ctx;
    const ball = match.ball;
    const lift = ball.z * 0.55;
    const scale = 1 + ball.z / 220;
    // Shadow stays on the grass; the ball rises above it.
    ctx.fillStyle = `rgba(0,0,0,${0.35 - Math.min(0.2, ball.z / 800)})`;
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + BALL.radius * 0.8, BALL.radius * 0.9, BALL.radius * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(ball.x, ball.y - lift);
    ctx.rotate(ball.spin);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, BALL.radius * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#222222';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#222222';
    ctx.beginPath();
    ctx.arc(0, 0, 3.2 * scale, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 6.4 * scale, Math.sin(a) * 6.4 * scale, 1.6 * scale, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  spawnConfetti() {
    const colours = ['#f5d76e', '#2f7fe0', '#e0532f', '#ffffff', '#7ee787'];
    for (let i = 0; i < 140; i += 1) {
      this.confetti.push({
        x: 340 + Math.random() * 600,
        y: 120 + Math.random() * 120,
        vx: (Math.random() - 0.5) * 160,
        vy: 60 + Math.random() * 160,
        colour: colours[i % colours.length],
        size: 4 + Math.random() * 5,
        spin: Math.random() * Math.PI * 2,
        life: 2.2,
      });
    }
  }

  drawConfetti() {
    const ctx = this.ctx;
    this.confetti = this.confetti.filter((p) => p.life > 0);
    for (const p of this.confetti) {
      p.life -= 1 / 60;
      p.x += p.vx / 60;
      p.y += p.vy / 60;
      p.vy += 60 / 60;
      p.spin += 0.1;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.spin);
      ctx.fillStyle = p.colour;
      ctx.globalAlpha = Math.min(1, p.life);
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  drawHud(match) {
    const ctx = this.ctx;
    const barH = 64;
    ctx.fillStyle = '#101d15';
    ctx.fillRect(0, 0, CANVAS.width, barH);
    ctx.fillStyle = '#1e3a28';
    ctx.fillRect(0, barH - 3, CANVAS.width, 3);
    // Team names and score.
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillStyle = TEAMS[0].kit;
    ctx.fillText('AZURE', 300, 26);
    ctx.fillStyle = TEAMS[1].kit;
    ctx.fillText('EMBER', 980, 26);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText(`${match.score[0]}  –  ${match.score[1]}`, 640, 28);
    // The clock: match minutes, and the half.
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillStyle = '#f5d76e';
    const half = match.clock < MATCH_SECONDS / 2 ? '1ST HALF' : '2ND HALF';
    ctx.fillText(`${match.clockText()}  ${match.screen === SCREEN_FULLTIME ? 'FULL TIME' : half}`, 640, 50);
    // Small team tags under the names.
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = '#9fb8a8';
    ctx.fillText('YOU  •  attack →', 300, 50);
    ctx.fillText('← attack  •  CPU', 980, 50);
    // Match progress bar under the HUD.
    const progress = clamp(match.clock / MATCH_SECONDS, 0, 1);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(520, 60, 240, 3);
    ctx.fillStyle = '#f5d76e';
    ctx.fillRect(520, 60, 240 * progress, 3);
  }

  drawHint(match) {
    const ctx = this.ctx;
    ctx.textAlign = 'left';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillText('WASD / arrows — run    SPACE — shoot    X — pass    SHIFT — sprint    P — pause    M — mute', 24, 712);
    ctx.textAlign = 'right';
    ctx.fillText('Click anywhere to shoot toward the mouse', 1256, 712);
  }

  drawTitle(match, humanName) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(8,18,12,0.72)';
    ctx.fillRect(0, 64, CANVAS.width, CANVAS.height - 64);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f5d76e';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText('SOLSTICE STRIKERS', 640, 220);
    ctx.fillStyle = '#ffffff';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText('A five-a-side soccer match under the lights — first to the final whistle wins.', 640, 272);
    // The two teams, face to face.
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillStyle = TEAMS[0].kit;
    ctx.fillText('AZURE', 480, 350);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('VS', 640, 350);
    ctx.fillStyle = TEAMS[1].kit;
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText('EMBER', 800, 350);
    ctx.fillStyle = '#cfe3d4';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('You play Azure, attacking the right-hand goal. 90 minutes, one match, no extra time.', 640, 396);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    const pulse = 0.75 + Math.sin(this.time * 3) * 0.25;
    ctx.globalAlpha = pulse;
    ctx.fillText('Press ENTER or click to kick off', 640, 470);
    ctx.globalAlpha = 1;
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = '#9fb8a8';
    ctx.fillText('WASD / arrows run · SPACE shoot · X pass · SHIFT sprint · click shoots toward the mouse', 640, 516);
    ctx.fillText('Passing, pressing, shooting and stamina — shape the move, don’t just chase the ball.', 640, 544);
    if (humanName) {
      ctx.fillStyle = '#f5d76e';
      ctx.font = '14px system-ui, sans-serif';
      ctx.fillText(`Good luck, ${humanName}.`, 640, 590);
    }
  }

  drawCountdown(match) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(8,18,12,0.35)';
    ctx.fillRect(0, 64, CANVAS.width, CANVAS.height - 64);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const shown = Math.max(1, Math.ceil(match.countdown));
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 110px system-ui, sans-serif';
    ctx.fillText(String(shown), 640, 360);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = '#f5d76e';
    ctx.fillText(match.clock === 0 ? 'KICK-OFF' : 'PLAY RESUMES', 640, 450);
  }

  drawGoalBanner(match) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(8,18,12,0.45)';
    ctx.fillRect(0, 64, CANVAS.width, CANVAS.height - 64);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const team = TEAMS[match.bannerTeam];
    ctx.fillStyle = team.kit;
    ctx.font = 'bold 96px system-ui, sans-serif';
    ctx.fillText('GOAL!', 640, 300);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText(`${team.name} score — ${match.goalScorer} finds the net`, 640, 380);
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText(`${match.score[0]}  –  ${match.score[1]}`, 640, 448);
    ctx.fillStyle = '#f5d76e';
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText('The crowd is on its feet.', 640, 500);
  }

  drawFullTime(match) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(8,18,12,0.78)';
    ctx.fillRect(0, 64, CANVAS.width, CANVAS.height - 64);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f5d76e';
    ctx.font = 'bold 56px system-ui, sans-serif';
    ctx.fillText('FULL TIME', 640, 180);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText(`${match.score[0]}  –  ${match.score[1]}`, 640, 260);
    const winner =
      match.score[0] > match.score[1]
        ? 'Azure win it — the home crowd goes home happy.'
        : match.score[1] > match.score[0]
          ? 'Ember steal it at the death.'
          : 'Honours even after ninety minutes.';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillStyle = '#cfe3d4';
    ctx.fillText(winner, 640, 322);
    // The stats table.
    const rows = [
      ['Shots', match.shots[0], match.shots[1]],
      ['Passes', match.passes[0], match.passes[1]],
      ['Possession', this.possessionText(match, 0), this.possessionText(match, 1)],
    ];
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillStyle = '#9fb8a8';
    ctx.fillText('AZURE', 480, 390);
    ctx.fillText('EMBER', 800, 390);
    ctx.font = '18px system-ui, sans-serif';
    rows.forEach((row, i) => {
      const y = 424 + i * 34;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(String(row[1]), 480, y);
      ctx.fillText(String(row[2]), 800, y);
      ctx.fillStyle = '#9fb8a8';
      ctx.fillText(row[0], 640, y);
    });
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    const pulse = 0.75 + Math.sin(this.time * 3) * 0.25;
    ctx.globalAlpha = pulse;
    ctx.fillText('Press R or click to play again', 640, 560);
    ctx.globalAlpha = 1;
  }

  possessionText(match, team) {
    const total = match.possession[0] + match.possession[1];
    if (total <= 0) return '—';
    return `${Math.round((match.possession[team] / total) * 100)}%`;
  }
}
