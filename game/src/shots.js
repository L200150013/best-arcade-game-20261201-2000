// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh world for a fixed stretch, steered by an autopilot
// that flees nearby shades and chases embers when it can, so the frame is what
// a short game really looks like and the same seed always gives the same frame.
// The end scene's pilot is deliberately sloppy — it only flinches when a shade
// is nearly on top of it — so a game over arrives on its own.

import { FIELD, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_CAP_SECONDS = 120;
const PLAY_MIN_WAVE = 3;
const PLAY_MIN_SHADES = 8;
const END_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 30;

/**
 * Where the autopilot steers the lantern: away from shades that are close,
 * toward the nearest ember when it is safe to reach for one, and otherwise
 * gently back toward the middle. It always aims at the nearest shade and
 * fires whenever one is alive.
 */
export function autopilot(state, careful) {
  const player = state.player;
  const fleeRange = careful ? 170 : 55;
  const emberRange = careful ? 340 : 0;
  let mx = 0;
  let my = 0;
  let nearestShade = null;
  let nearestShadeDistance = Infinity;
  for (const shade of state.shades) {
    if (!shade.active) continue;
    const dx = player.x - shade.x;
    const dy = player.y - shade.y;
    const distance = Math.hypot(dx, dy) || 1;
    if (distance < nearestShadeDistance) {
      nearestShadeDistance = distance;
      nearestShade = shade;
    }
    if (distance < fleeRange) {
      const push = (1 - distance / fleeRange) * 1.6;
      mx += (dx / distance) * push;
      my += (dy / distance) * push;
    }
  }
  if (emberRange > 0) {
    let nearestEmber = null;
    let nearestEmberDistance = Infinity;
    for (const ember of state.embers) {
      if (!ember.active) continue;
      const dx = ember.x - player.x;
      const dy = ember.y - player.y;
      const distance = Math.hypot(dx, dy) || 1;
      if (distance < nearestEmberDistance) {
        nearestEmberDistance = distance;
        nearestEmber = ember;
      }
    }
    if (nearestEmber !== null && nearestEmberDistance < emberRange) {
      const dx = nearestEmber.x - player.x;
      const dy = nearestEmber.y - player.y;
      const distance = nearestEmberDistance || 1;
      mx += (dx / distance) * 1.1;
      my += (dy / distance) * 1.1;
    }
  }
  if (mx === 0 && my === 0) {
    mx = (FIELD.width / 2 - player.x) / FIELD.width;
    my = (FIELD.height / 2 - player.y) / FIELD.height;
  }
  const length = Math.hypot(mx, my);
  if (length > 1) {
    mx /= length;
    my /= length;
  }
  const aimX = nearestShade === null ? player.x : nearestShade.x;
  const aimY = nearestShade === null ? player.y - 120 : nearestShade.y;
  return { mx, my, aimX, aimY, fire: nearestShade !== null };
}

/** Play `seconds` of the game with the autopilot, in fixed steps. */
function playForward(world, seconds, careful) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.step(STEP, autopilot(world.state, careful), false) & EVENT_OVER) break;
  }
}

/**
 * Play until the frame is busy — a later wave with plenty of shades alive —
 * instead of stopping at a fixed clock time, which can land on the quiet gap
 * between two waves. The cap keeps it bounded; the seed keeps it repeatable.
 */
function playUntilBusy(world, careful) {
  const cap = Math.round(PLAY_CAP_SECONDS / STEP);
  for (let i = 0; i < cap; i += 1) {
    if (world.step(STEP, autopilot(world.state, careful), false) & EVENT_OVER) break;
    const state = world.state;
    if (state.wave < PLAY_MIN_WAVE || state.intermission > 0) continue;
    let alive = 0;
    for (const shade of state.shades) if (shade.active) alive += 1;
    if (alive >= PLAY_MIN_SHADES) break;
  }
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let i = 0; i < Math.round(START_SECONDS / STEP); i += 1) {
      world.step(STEP, { mx: 0, my: 0, aimX: FIELD.width / 2, aimY: 0, fire: false }, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    playUntilBusy(world, true);
  } else {
    playForward(world, END_LIMIT_SECONDS, false);
  }
  const over = world.state.lives === 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
