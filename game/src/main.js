// Solstice Strikers — boot and the frame loop. The game runs on a fixed
// 60 Hz step with an accumulator; ?shot=<name>&seed=<n> renders one staged
// scene for screenshots instead of starting the interactive match.
import { CANVAS } from './config.js';
import { Match, SCREEN_COUNTDOWN, SCREEN_FULLTIME, SCREEN_GOAL, SCREEN_PLAY, SCREEN_TITLE, STEP } from './match.js';
import { Renderer } from './render.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || 7);
const match = new Match(seed);
const renderer = new Renderer(canvas);
const input = new Input(canvas);
const sounds = new SoundBank();
let paused = false;
let lastStatus = '';

function setStatus(text) {
  if (text === lastStatus) return;
  lastStatus = text;
  if (statusEl) statusEl.textContent = text;
}

function humanInput() {
  const move = input.moveVector();
  return {
    move,
    sprint: input.down('shift'),
    shoot: input.wasPressed(' '),
    pass: input.wasPressed('x'),
    mouseShoot: input.mouse.clicked,
    mouseX: input.mouse.x,
    mouseY: input.mouse.y,
    onBeep: (final) => sounds.beep(final),
    onWhistle: (blasts) => sounds.whistle(blasts),
  };
}

function handleMenus() {
  if (input.wasPressed('enter') && match.screen === SCREEN_TITLE) {
    sounds.ensure();
    sounds.click();
    match.kickOff();
    setStatus('Kick-off! Azure against Ember.');
    return;
  }
  if (input.mouse.clicked && match.screen === SCREEN_TITLE) {
    sounds.ensure();
    sounds.click();
    match.kickOff();
    setStatus('Kick-off! Azure against Ember.');
    return;
  }
  if ((input.wasPressed('r') || input.mouse.clicked) && match.screen === SCREEN_FULLTIME) {
    sounds.ensure();
    sounds.click();
    match.kickOff();
    setStatus('Kick-off! Azure against Ember.');
    return;
  }
  if (input.wasPressed('p', 'escape') && match.screen === SCREEN_PLAY) {
    paused = !paused;
    setStatus(paused ? 'Paused.' : 'Playing.');
  }
  if (input.wasPressed('m')) {
    sounds.ensure();
    const muted = sounds.toggleMute();
    setStatus(muted ? 'Sound off.' : 'Sound on.');
  }
}

function describeScreen() {
  if (match.screen === SCREEN_TITLE) return 'Solstice Strikers. Press Enter to kick off.';
  if (match.screen === SCREEN_COUNTDOWN) return 'Kick-off in a moment.';
  if (match.screen === SCREEN_GOAL) return `Goal! ${match.score[0]} Azure, ${match.score[1]} Ember.`;
  if (match.screen === SCREEN_FULLTIME) return `Full time: Azure ${match.score[0]}, Ember ${match.score[1]}. Press R to play again.`;
  return `Azure ${match.score[0]}, Ember ${match.score[1]}, ${match.clockText()}.`;
}

let accumulator = 0;
let lastTime = performance.now();

function frame(now) {
  const elapsed = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  handleMenus();
  if (!paused && match.screen !== SCREEN_TITLE) {
    accumulator += elapsed;
    let guard = 0;
    while (accumulator >= STEP && guard < 5) {
      accumulator -= STEP;
      guard += 1;
      const human = humanInput();
      const prevScreen = match.screen;
      match.step(STEP, human);
      if (match.screen === SCREEN_GOAL && prevScreen !== SCREEN_GOAL) {
        sounds.goalJingle();
        sounds.cheer();
      }
      if (match.screen === SCREEN_PLAY && prevScreen === SCREEN_GOAL) {
        sounds.stopCheer();
      }
    }
    if (guard === 5) accumulator = 0;
  }
  // The kick sound and the pass tick ride on the human's actions.
  match.onKick = (power) => {
    if (power >= 1) sounds.kick(1);
    else sounds.pass();
  };
  renderer.draw(match, 'iboys');
  setStatus(describeScreen());
  input.endFrame();
  requestAnimationFrame(frame);
}

function boot() {
  canvas.width = CANVAS.width;
  canvas.height = CANVAS.height;
  // Exposed for play-testing and debugging from the console.
  window.__match = match;
  if (shotName) {
    // A staged scene: play the real rules forward, render one frame.
    stageShot(shotName, match);
    renderer.draw(match, 'iboys');
    setStatus(describeScreen());
    return;
  }
  setStatus(describeScreen());
  requestAnimationFrame(frame);
}

boot();
