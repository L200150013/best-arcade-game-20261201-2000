// The game's rules and state, with no drawing and no browser in it: the lantern
// pilot, the pool of bullets, shades and embers, spawning, collisions, the combo,
// score, lives and waves. step() advances one fixed step and returns what
// happened as bit flags, so the caller can react without the world knowing about
// screens or sound. Nothing here allocates after createWorld returns.

import { BULLET, COMBO, EMBER, FIELD, LANTERN, LIVES, SHADES, WAVE, waveRoster } from './config.js';
import { pickBetween, pickIndex } from './random.js';

export const KIND_DRIFTER = 0;
export const KIND_DARTER = 1;
export const KIND_SPLITTER = 2;

export const EVENT_HIT = 1;
export const EVENT_KILL = 2;
export const EVENT_EMBER = 4;
export const EVENT_CLEAR = 8;
export const EVENT_OVER = 16;

const POOL_BULLETS = 64;
const POOL_SHADES = 96;
const POOL_EMBERS = 48;
const POOL_SPARKS = 128;

const DARTER_STALK = 0;
const DARTER_WARN = 1;
const DARTER_LUNGE = 2;

function circlesTouch(ax, ay, ar, bx, by, br) {
  const dx = ax - bx;
  const dy = ay - by;
  const reach = ar + br;
  return dx * dx + dy * dy < reach * reach;
}

function clampToField(value, low, high) {
  return value < low ? low : value > high ? high : value;
}

export function createWorld(random) {
  const player = {
    x: FIELD.width / 2, y: FIELD.height / 2,
    aimX: FIELD.width / 2, aimY: 0,
    cooldown: 0, invulnerable: 0,
  };
  const bullets = [];
  for (let i = 0; i < POOL_BULLETS; i += 1) {
    bullets.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0 });
  }
  const shades = [];
  for (let i = 0; i < POOL_SHADES; i += 1) {
    shades.push({
      active: false, kind: KIND_DRIFTER, x: 0, y: 0, vx: 0, vy: 0,
      hp: 1, radius: 10, phase: DARTER_STALK, phaseTimer: 0, lockX: 0, lockY: 0, flash: 0,
    });
  }
  const embers = [];
  for (let i = 0; i < POOL_EMBERS; i += 1) {
    embers.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0 });
  }
  const sparks = [];
  for (let i = 0; i < POOL_SPARKS; i += 1) {
    sparks.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1 });
  }
  const state = {
    player, bullets, shades, embers, sparks,
    score: 0, lives: LIVES, wave: 1,
    combo: 0, comboTimer: 0, bestCombo: 0,
    kills: 0, embersCaught: 0,
    spawnLeft: { drifter: 0, darter: 0, splitter: 0 },
    spawnTimer: 0, intermission: 0, elapsed: 0,
    banner: '', bannerTimer: 0, over: false,
  };

  function freeSlot(pool) {
    for (let i = 0; i < pool.length; i += 1) {
      if (!pool[i].active) return pool[i];
    }
    return null;
  }

  function activeCount(pool) {
    let n = 0;
    for (let i = 0; i < pool.length; i += 1) if (pool[i].active) n += 1;
    return n;
  }

  function burst(x, y, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const spark = freeSlot(sparks);
      if (spark === null) return;
      const angle = random() * Math.PI * 2;
      const push = speed * (0.4 + random() * 0.6);
      spark.active = true;
      spark.x = x;
      spark.y = y;
      spark.vx = Math.cos(angle) * push;
      spark.vy = Math.sin(angle) * push;
      spark.maxLife = 0.35 + random() * 0.3;
      spark.life = spark.maxLife;
    }
  }

  function spawnInterval() {
    const interval = WAVE.spawnInterval * (WAVE.spawnIntervalPerWave ** (state.wave - 1));
    return Math.max(WAVE.spawnIntervalMin, interval);
  }

  function edgePoint() {
    // A point on the arena's edge, tried until it is far enough from the lantern.
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const side = pickIndex(random, 4);
      let x = 0;
      let y = 0;
      if (side === 0) { x = random() * FIELD.width; y = 24; }
      else if (side === 1) { x = random() * FIELD.width; y = FIELD.height - 24; }
      else if (side === 2) { x = 24; y = random() * FIELD.height; }
      else { x = FIELD.width - 24; y = random() * FIELD.height; }
      const dx = x - player.x;
      const dy = y - player.y;
      if (dx * dx + dy * dy > WAVE.keepAway * WAVE.keepAway) return { x, y };
    }
    return { x: 24, y: 24 };
  }

  function spawnShade(kind) {
    const shade = freeSlot(shades);
    if (shade === null) return;
    const spot = edgePoint();
    const stats = kind === KIND_DARTER ? SHADES.darter : kind === KIND_SPLITTER ? SHADES.splitter : SHADES.drifter;
    shade.active = true;
    shade.kind = kind;
    shade.x = spot.x;
    shade.y = spot.y;
    shade.vx = 0;
    shade.vy = 0;
    shade.hp = stats.hp;
    shade.radius = stats.radius;
    shade.phase = DARTER_STALK;
    shade.phaseTimer = SHADES.darter.stalkTime;
    shade.flash = 0;
  }

  function spawnNext() {
    const left = state.spawnLeft;
    const kinds = [];
    if (left.drifter > 0) kinds.push(KIND_DRIFTER);
    if (left.darter > 0) kinds.push(KIND_DARTER);
    if (left.splitter > 0) kinds.push(KIND_SPLITTER);
    if (kinds.length === 0) return;
    const kind = kinds[pickIndex(random, kinds.length)];
    if (kind === KIND_DRIFTER) left.drifter -= 1;
    else if (kind === KIND_DARTER) left.darter -= 1;
    else left.splitter -= 1;
    spawnShade(kind);
  }

  function dropEmber(x, y) {
    const ember = freeSlot(embers);
    if (ember === null) return;
    ember.active = true;
    ember.x = x;
    ember.y = y;
    ember.vx = pickBetween(random, -30, 30);
    ember.vy = EMBER.fallSpeed;
    ember.life = EMBER.life;
  }

  function killShade(shade) {
    const kind = shade.kind;
    const stats = kind === KIND_DARTER ? SHADES.darter : kind === KIND_SPLITTER ? SHADES.splitter : SHADES.drifter;
    state.score += stats.score;
    state.kills += 1;
    burst(shade.x, shade.y, kind === KIND_SPLITTER ? 16 : 10, 260);
    dropEmber(shade.x, shade.y);
    if (kind === KIND_SPLITTER) {
      // A splitter breaks apart into two drifters where it died.
      for (let i = 0; i < 2; i += 1) {
        const child = freeSlot(shades);
        if (child === null) break;
        child.active = true;
        child.kind = KIND_DRIFTER;
        child.x = shade.x + pickBetween(random, -14, 14);
        child.y = shade.y + pickBetween(random, -14, 14);
        child.vx = pickBetween(random, -90, 90);
        child.vy = pickBetween(random, -90, 90);
        child.hp = SHADES.drifter.hp;
        child.radius = SHADES.drifter.radius;
        child.phase = DARTER_STALK;
        child.phaseTimer = 0;
        child.flash = 0;
      }
    }
    shade.active = false;
  }

  function reset() {
    player.x = FIELD.width / 2;
    player.y = FIELD.height / 2;
    player.aimX = FIELD.width / 2;
    player.aimY = 0;
    player.cooldown = 0;
    player.invulnerable = 0;
    for (const bullet of bullets) bullet.active = false;
    for (const shade of shades) shade.active = false;
    for (const ember of embers) ember.active = false;
    for (const spark of sparks) spark.active = false;
    state.score = 0;
    state.lives = LIVES;
    state.wave = 1;
    state.combo = 0;
    state.comboTimer = 0;
    state.bestCombo = 0;
    state.kills = 0;
    state.embersCaught = 0;
    state.spawnLeft = waveRoster(1);
    state.spawnTimer = 0.8;
    state.intermission = 0;
    state.elapsed = 0;
    state.banner = 'WAVE 1';
    state.bannerTimer = 2;
    state.over = false;
  }

  function steerShade(shade, dt) {
    const dx = player.x - shade.x;
    const dy = player.y - shade.y;
    const distance = Math.hypot(dx, dy) || 1;
    if (shade.kind === KIND_DARTER) {
      shade.phaseTimer -= dt;
      if (shade.phase === DARTER_STALK) {
        shade.vx = (dx / distance) * SHADES.darter.stalkSpeed;
        shade.vy = (dy / distance) * SHADES.darter.stalkSpeed;
        if (shade.phaseTimer <= 0) {
          shade.phase = DARTER_WARN;
          shade.phaseTimer = SHADES.darter.warnTime;
        }
      } else if (shade.phase === DARTER_WARN) {
        shade.vx = 0;
        shade.vy = 0;
        if (shade.phaseTimer <= 0) {
          shade.lockX = dx / distance;
          shade.lockY = dy / distance;
          shade.phase = DARTER_LUNGE;
          shade.phaseTimer = SHADES.darter.lungeTime;
        }
      } else {
        shade.vx = shade.lockX * SHADES.darter.lungeSpeed;
        shade.vy = shade.lockY * SHADES.darter.lungeSpeed;
        if (shade.phaseTimer <= 0) {
          shade.phase = DARTER_STALK;
          shade.phaseTimer = SHADES.darter.stalkTime;
        }
      }
    } else {
      const stats = shade.kind === KIND_SPLITTER ? SHADES.splitter : SHADES.drifter;
      const speed = stats.speed + (stats.speedPerWave ?? 0) * (state.wave - 1);
      shade.vx = (dx / distance) * speed;
      shade.vy = (dy / distance) * speed;
    }
    shade.x += shade.vx * dt;
    shade.y += shade.vy * dt;
    shade.x = clampToField(shade.x, shade.radius, FIELD.width - shade.radius);
    shade.y = clampToField(shade.y, shade.radius, FIELD.height - shade.radius);
    if (shade.flash > 0) shade.flash -= dt;
  }

  /**
   * One fixed step. `control` is { mx, my, aimX, aimY, fire }. With `harmless`
   * set (the title screen's backdrop) shades drift in but nothing touches the
   * lantern and nothing scores.
   */
  function step(dt, control, harmless) {
    let events = 0;
    state.elapsed += dt;
    if (state.bannerTimer > 0) state.bannerTimer -= dt;
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 0;
    }

    // Steering: keys move the lantern, the mouse (or autopilot) aims it.
    let mx = control.mx;
    let my = control.my;
    const length = Math.hypot(mx, my);
    if (length > 1) {
      mx /= length;
      my /= length;
    }
    player.x = clampToField(player.x + mx * LANTERN.speed * dt, LANTERN.radius, FIELD.width - LANTERN.radius);
    player.y = clampToField(player.y + my * LANTERN.speed * dt, LANTERN.radius, FIELD.height - LANTERN.radius);
    player.aimX = control.aimX;
    player.aimY = control.aimY;
    if (player.cooldown > 0) player.cooldown -= dt;
    if (player.invulnerable > 0) player.invulnerable -= dt;

    if (!harmless && control.fire && player.cooldown <= 0 && !state.over) {
      const bullet = freeSlot(bullets);
      if (bullet !== null) {
        const dx = player.aimX - player.x;
        const dy = player.aimY - player.y;
        const aim = Math.hypot(dx, dy) || 1;
        bullet.active = true;
        bullet.x = player.x + (dx / aim) * (LANTERN.radius + 6);
        bullet.y = player.y + (dy / aim) * (LANTERN.radius + 6);
        bullet.vx = (dx / aim) * BULLET.speed;
        bullet.vy = (dy / aim) * BULLET.speed;
        bullet.life = BULLET.life;
        player.cooldown = LANTERN.fireInterval;
      }
    }

    // Spawning and the gap between waves.
    if (harmless) {
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0 && activeCount(shades) < 6) {
        spawnShade(KIND_DRIFTER);
        state.spawnTimer = 1.2;
      }
    } else if (state.intermission > 0) {
      state.intermission -= dt;
      if (state.intermission <= 0) {
        state.wave += 1;
        state.spawnLeft = waveRoster(state.wave);
        state.spawnTimer = 0.6;
        state.banner = `WAVE ${state.wave}`;
        state.bannerTimer = 2;
      }
    } else {
      const left = state.spawnLeft.drifter + state.spawnLeft.darter + state.spawnLeft.splitter;
      if (left > 0) {
        state.spawnTimer -= dt;
        if (state.spawnTimer <= 0) {
          spawnNext();
          state.spawnTimer = spawnInterval();
        }
      }
    }

    for (const bullet of bullets) {
      if (!bullet.active) continue;
      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;
      bullet.life -= dt;
      if (bullet.life <= 0 || bullet.x < 0 || bullet.x > FIELD.width || bullet.y < 0 || bullet.y > FIELD.height) {
        bullet.active = false;
      }
    }

    for (const shade of shades) {
      if (!shade.active) continue;
      steerShade(shade, dt);
    }

    // Bullets meet shades.
    for (const bullet of bullets) {
      if (!bullet.active) continue;
      for (const shade of shades) {
        if (!shade.active) continue;
        if (!circlesTouch(bullet.x, bullet.y, BULLET.radius, shade.x, shade.y, shade.radius)) continue;
        bullet.active = false;
        shade.hp -= BULLET.damage;
        shade.flash = 0.12;
        burst(bullet.x, bullet.y, 4, 160);
        if (shade.hp <= 0) {
          killShade(shade);
          events |= EVENT_KILL;
        }
        break;
      }
    }

    // Embers drift down, lean toward the lantern when close, and are caught on touch.
    for (const ember of embers) {
      if (!ember.active) continue;
      ember.life -= dt;
      if (ember.life <= 0) {
        ember.active = false;
        continue;
      }
      const dx = player.x - ember.x;
      const dy = player.y - ember.y;
      const distance = Math.hypot(dx, dy) || 1;
      if (distance < EMBER.magnetRange) {
        ember.vx += (dx / distance) * 420 * dt;
        ember.vy += (dy / distance) * 420 * dt;
        // The magnet pull stacks every step: cap the speed so an ember never
        // slingshots past the lantern instead of being caught.
        const speed = Math.hypot(ember.vx, ember.vy);
        if (speed > EMBER.maxSpeed) {
          ember.vx = (ember.vx / speed) * EMBER.maxSpeed;
          ember.vy = (ember.vy / speed) * EMBER.maxSpeed;
        }
      }
      ember.x += ember.vx * dt;
      ember.y += ember.vy * dt;
      if (!harmless && distance < EMBER.catchRange + LANTERN.radius) {
        ember.active = false;
        state.combo = state.comboTimer > 0 ? Math.min(state.combo + 1, COMBO.max) : 1;
        state.comboTimer = COMBO.window;
        if (state.combo > state.bestCombo) state.bestCombo = state.combo;
        state.score += COMBO.emberPoints * state.combo;
        state.embersCaught += 1;
        burst(ember.x, ember.y, 6, 200);
        events |= EVENT_EMBER;
      }
    }

    for (const spark of sparks) {
      if (!spark.active) continue;
      spark.life -= dt;
      if (spark.life <= 0) {
        spark.active = false;
        continue;
      }
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
      spark.vx *= 0.96;
      spark.vy *= 0.96;
    }

    // A shade that reaches the lantern costs one life and breaks the combo.
    if (!harmless && !state.over && player.invulnerable <= 0) {
      for (const shade of shades) {
        if (!shade.active) continue;
        if (!circlesTouch(player.x, player.y, LANTERN.radius, shade.x, shade.y, shade.radius)) continue;
        shade.active = false;
        burst(shade.x, shade.y, 18, 320);
        state.lives -= 1;
        state.combo = 0;
        state.comboTimer = 0;
        player.invulnerable = LANTERN.invulnerable;
        events |= EVENT_HIT;
        if (state.lives <= 0) {
          state.over = true;
          events |= EVENT_OVER;
          burst(player.x, player.y, 40, 420);
        }
        break;
      }
    }

    // The wave is done when nothing is left to arrive and nothing is left alive.
    if (!harmless && !state.over && state.intermission <= 0) {
      const left = state.spawnLeft.drifter + state.spawnLeft.darter + state.spawnLeft.splitter;
      if (left === 0 && activeCount(shades) === 0) {
        const bonus = 100 * state.wave;
        state.score += bonus;
        state.intermission = WAVE.intermission;
        state.banner = `WAVE ${state.wave} CLEAR  +${bonus}`;
        state.bannerTimer = WAVE.intermission;
        events |= EVENT_CLEAR;
      }
    }

    return events;
  }

  reset();
  return { state, reset, step };
}
