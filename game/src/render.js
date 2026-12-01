// Everything the eye sees, drawn on one 2D canvas: the night arena, the lantern,
// the shades, the embers, the sparks, and the HUD — score across the top, lives
// in a corner, the wave number, and the game-over panel with the final score.
// The renderer never changes the world; it only paints the state it is given.

import { BULLET, COLORS, EMBER, FIELD, FONT, LANTERN, SHADES } from './config.js';
import { KIND_DARTER, KIND_DRIFTER, KIND_SPLITTER } from './world.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;

function makeStars(random) {
  const stars = [];
  for (let i = 0; i < 90; i += 1) {
    stars.push({
      x: random() * FIELD.width,
      y: random() * FIELD.height,
      size: 0.6 + random() * 1.6,
      twinkle: random() * Math.PI * 2,
    });
  }
  return stars;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let seed = 1234567;
  const starRandom = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const stars = makeStars(starRandom);
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function fitCanvas() {
    const width = canvas.clientWidth || FIELD.width;
    const height = canvas.clientHeight || FIELD.height;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    scale = Math.min(width / FIELD.width, height / FIELD.height);
    offsetX = (width - FIELD.width * scale) / 2;
    offsetY = (height - FIELD.height * scale) / 2;
  }

  /** Canvas pixels (from the mouse) back into arena coordinates. */
  function toLogical(clientX, clientY) {
    return { x: (clientX - offsetX) / scale, y: (clientY - offsetY) / scale };
  }

  function circle(x, y, radius, fill) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function glowCircle(x, y, radius, colour, alpha) {
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, colour);
    gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = gradient;
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  function drawBackground(elapsed) {
    const gradient = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, COLORS.backdropTop);
    gradient.addColorStop(1, COLORS.backdropBottom);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const star of stars) {
      const shimmer = 0.35 + 0.3 * Math.sin(elapsed * 1.5 + star.twinkle);
      ctx.globalAlpha = shimmer;
      circle(star.x, star.y, star.size, COLORS.star);
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = COLORS.ring;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(FIELD.width / 2, FIELD.height / 2, 300, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(FIELD.width / 2, FIELD.height / 2, 180, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawEmber(ember) {
    const flicker = 0.75 + 0.25 * Math.sin(ember.life * 9);
    glowCircle(ember.x, ember.y, EMBER.radius * 3.2, COLORS.ember, 0.5 * flicker);
    ctx.save();
    ctx.translate(ember.x, ember.y);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = COLORS.emberCore;
    ctx.fillRect(-EMBER.radius * 0.7, -EMBER.radius * 0.7, EMBER.radius * 1.4, EMBER.radius * 1.4);
    ctx.restore();
  }

  function drawShade(shade, elapsed) {
    const stats = shade.kind === KIND_DARTER ? SHADES.darter : shade.kind === KIND_SPLITTER ? SHADES.splitter : SHADES.drifter;
    const colour = shade.kind === KIND_DARTER ? COLORS.darter : shade.kind === KIND_SPLITTER ? COLORS.splitter : COLORS.drifter;
    const body = shade.flash > 0 ? '#ffffff' : colour;
    if (shade.kind === KIND_DARTER && shade.phase === 1) {
      // A darter about to lunge shows its line first: a warning, not a surprise.
      ctx.strokeStyle = COLORS.danger;
      ctx.globalAlpha = 0.55 + 0.3 * Math.sin(elapsed * 18);
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.moveTo(shade.x, shade.y);
      ctx.lineTo(shade.lockX * 300 + shade.x, shade.lockY * 300 + shade.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }
    glowCircle(shade.x, shade.y, shade.radius * 2.4, colour, 0.35);
    ctx.fillStyle = body;
    if (shade.kind === KIND_DARTER) {
      const angle = Math.atan2(shade.vy, shade.vx);
      ctx.save();
      ctx.translate(shade.x, shade.y);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(shade.radius + 6, 0);
      ctx.lineTo(-shade.radius, -shade.radius * 0.85);
      ctx.lineTo(-shade.radius * 0.5, 0);
      ctx.lineTo(-shade.radius, shade.radius * 0.85);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      circle(shade.x, shade.y, 3.5, COLORS.drifterEye);
    } else if (shade.kind === KIND_SPLITTER) {
      ctx.beginPath();
      for (let i = 0; i < 6; i += 1) {
        const angle = (i / 6) * Math.PI * 2 + elapsed * 0.4;
        const px = shade.x + Math.cos(angle) * shade.radius;
        const py = shade.y + Math.sin(angle) * shade.radius;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      circle(shade.x - 6, shade.y - 3, 3, COLORS.drifterEye);
      circle(shade.x + 6, shade.y - 3, 3, COLORS.drifterEye);
    } else {
      const wobble = 1 + 0.06 * Math.sin(elapsed * 5 + shade.x);
      ctx.beginPath();
      ctx.ellipse(shade.x, shade.y, shade.radius * wobble, shade.radius / wobble, 0, 0, Math.PI * 2);
      ctx.fill();
      circle(shade.x - 6, shade.y - 4, 3.5, COLORS.drifterEye);
      circle(shade.x + 6, shade.y - 4, 3.5, COLORS.drifterEye);
    }
    if (stats.hp > 1 && shade.hp < stats.hp) {
      ctx.fillStyle = COLORS.muted;
      ctx.fillRect(shade.x - 16, shade.y - shade.radius - 12, 32, 4);
      ctx.fillStyle = COLORS.danger;
      ctx.fillRect(shade.x - 16, shade.y - shade.radius - 12, 32 * (shade.hp / stats.hp), 4);
    }
  }

  function drawLantern(player, elapsed) {
    const blink = player.invulnerable > 0 && Math.floor(elapsed * 12) % 2 === 0;
    if (blink) return;
    glowCircle(player.x, player.y, 64, COLORS.lantern, 0.5);
    glowCircle(player.x, player.y, 34, COLORS.lanternFlame, 0.7);
    circle(player.x, player.y, LANTERN.radius, COLORS.lantern);
    // The flame inside the lantern, leaning toward where it aims.
    const angle = Math.atan2(player.aimY - player.y, player.aimX - player.x);
    const fx = player.x + Math.cos(angle) * 5;
    const fy = player.y + Math.sin(angle) * 5;
    ctx.fillStyle = COLORS.lanternFlame;
    ctx.beginPath();
    ctx.moveTo(fx + Math.cos(angle) * 9, fy + Math.sin(angle) * 9);
    ctx.arc(fx, fy, 7, angle + 2.2, angle - 2.2);
    ctx.closePath();
    ctx.fill();
    circle(player.x - 5, player.y - 5, 2.5, '#3a2c10');
    circle(player.x + 5, player.y - 5, 2.5, '#3a2c10');
  }

  function drawHud(state, screen, best) {
    // A soft dark band behind the whole top strip, so the HUD stays readable
    // even when a shade drifts right behind a number.
    ctx.fillStyle = 'rgba(5, 7, 16, 0.45)';
    ctx.fillRect(0, 0, FIELD.width, 132);
    // Score across the top, big enough to read when the picture is shrunk.
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.muted;
    ctx.font = `600 20px ${FONT}`;
    ctx.fillText('SCORE', FIELD.width / 2, 34);
    ctx.fillStyle = COLORS.text;
    ctx.font = `800 44px ${FONT}`;
    ctx.fillText(String(state.score).padStart(6, '0'), FIELD.width / 2, 78);
    if (state.combo >= 2) {
      ctx.fillStyle = COLORS.accent;
      ctx.font = `800 26px ${FONT}`;
      ctx.fillText(`COMBO x${state.combo}`, FIELD.width / 2, 112);
      ctx.fillStyle = COLORS.panelEdge;
      ctx.fillRect(FIELD.width / 2 - 60, 120, 120, 5);
      ctx.fillStyle = COLORS.accent;
      ctx.fillRect(FIELD.width / 2 - 60, 120, 120 * (state.comboTimer / 3), 5);
    }
    // Wave number, top left.
    ctx.textAlign = 'left';
    ctx.fillStyle = COLORS.muted;
    ctx.font = `600 20px ${FONT}`;
    ctx.fillText('WAVE', 28, 34);
    ctx.fillStyle = COLORS.text;
    ctx.font = `800 40px ${FONT}`;
    ctx.fillText(String(state.wave), 28, 74);
    // Lives, top right: little lanterns, lost ones gone dim.
    ctx.textAlign = 'right';
    ctx.fillStyle = COLORS.muted;
    ctx.font = `600 20px ${FONT}`;
    ctx.fillText('LIVES', FIELD.width - 28, 34);
    for (let i = 0; i < 3; i += 1) {
      const x = FIELD.width - 44 - i * 34;
      if (i < state.lives) {
        glowCircle(x, 60, 20, COLORS.lantern, 0.5);
        circle(x, 60, 11, COLORS.lantern);
      } else {
        circle(x, 60, 11, COLORS.panelEdge);
      }
    }
    if (best > 0 && screen !== SCREEN_OVER) {
      ctx.textAlign = 'right';
      ctx.fillStyle = COLORS.muted;
      ctx.font = `600 18px ${FONT}`;
      ctx.fillText(`BEST ${best}`, FIELD.width - 28, 104);
    }
    if (state.bannerTimer > 0 && screen === SCREEN_PLAY) {
      ctx.textAlign = 'center';
      ctx.globalAlpha = Math.min(1, state.bannerTimer);
      ctx.fillStyle = COLORS.accent;
      ctx.font = `800 40px ${FONT}`;
      ctx.fillText(state.banner, FIELD.width / 2, 190);
      ctx.globalAlpha = 1;
    }
  }

  function dimPanel() {
    ctx.fillStyle = 'rgba(5, 7, 16, 0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  function drawTitle(state, best) {
    dimPanel();
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.accent;
    ctx.font = `800 92px ${FONT}`;
    ctx.fillText('LUMEN RUSH', FIELD.width / 2, 250);
    ctx.fillStyle = COLORS.text;
    ctx.font = `400 28px ${FONT}`;
    ctx.fillText('The last lantern against the endless shades.', FIELD.width / 2, 300);
    ctx.fillStyle = COLORS.muted;
    ctx.font = `400 24px ${FONT}`;
    ctx.fillText('Burn shades with light. Catch the embers they drop.', FIELD.width / 2, 338);
    ctx.fillText('Chain embers into a combo — up to x8.', FIELD.width / 2, 372);
    ctx.fillStyle = COLORS.text;
    ctx.font = `600 24px ${FONT}`;
    ctx.fillText('WASD / ARROWS move   •   MOUSE aim   •   HOLD CLICK or SPACE to fire', FIELD.width / 2, 440);
    ctx.fillStyle = COLORS.accent;
    ctx.font = `800 30px ${FONT}`;
    ctx.fillText('CLICK OR PRESS ENTER TO START', FIELD.width / 2, 510);
    if (best > 0) {
      ctx.fillStyle = COLORS.muted;
      ctx.font = `600 22px ${FONT}`;
      ctx.fillText(`BEST SCORE ${best}`, FIELD.width / 2, 556);
    }
  }

  function drawPaused() {
    dimPanel();
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.text;
    ctx.font = `800 64px ${FONT}`;
    ctx.fillText('PAUSED', FIELD.width / 2, 360);
    ctx.fillStyle = COLORS.muted;
    ctx.font = `400 24px ${FONT}`;
    ctx.fillText('Press P or click to keep playing', FIELD.width / 2, 410);
  }

  function drawOver(state) {
    dimPanel();
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.danger;
    ctx.font = `800 84px ${FONT}`;
    ctx.fillText('GAME OVER', FIELD.width / 2, 240);
    ctx.fillStyle = COLORS.muted;
    ctx.font = `600 22px ${FONT}`;
    ctx.fillText('FINAL SCORE', FIELD.width / 2, 310);
    ctx.fillStyle = COLORS.text;
    ctx.font = `800 64px ${FONT}`;
    ctx.fillText(String(state.score), FIELD.width / 2, 380);
    ctx.fillStyle = COLORS.text;
    ctx.font = `600 30px ${FONT}`;
    ctx.fillText(`WAVE REACHED ${state.wave}    •    BEST COMBO x${state.bestCombo}`, FIELD.width / 2, 440);
    ctx.fillStyle = COLORS.muted;
    ctx.font = `400 24px ${FONT}`;
    ctx.fillText(`${state.kills} shades burned   •   ${state.embersCaught} embers caught`, FIELD.width / 2, 482);
    ctx.fillStyle = COLORS.accent;
    ctx.font = `800 28px ${FONT}`;
    ctx.fillText('CLICK OR PRESS ENTER TO PLAY AGAIN', FIELD.width / 2, 556);
  }

  function draw(state, screen, best) {
    fitCanvas();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#05070f';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
    drawBackground(state.elapsed);
    for (const ember of state.embers) if (ember.active) drawEmber(ember);
    for (const shade of state.shades) if (shade.active) drawShade(shade, state.elapsed);
    for (const bullet of state.bullets) {
      if (!bullet.active) continue;
      glowCircle(bullet.x, bullet.y, 14, COLORS.bullet, 0.8);
      circle(bullet.x, bullet.y, BULLET.radius, COLORS.bullet);
    }
    for (const spark of state.sparks) {
      if (!spark.active) continue;
      ctx.globalAlpha = Math.max(0, spark.life / spark.maxLife);
      circle(spark.x, spark.y, 3, COLORS.spark);
    }
    ctx.globalAlpha = 1;
    if (screen !== SCREEN_OVER) drawLantern(state.player, state.elapsed);
    if (screen === SCREEN_PLAY) {
      // A small cross where the lantern is aiming.
      const px = state.player.aimX;
      const py = state.player.aimY;
      ctx.strokeStyle = COLORS.accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px - 10, py);
      ctx.lineTo(px + 10, py);
      ctx.moveTo(px, py - 10);
      ctx.lineTo(px, py + 10);
      ctx.stroke();
    }
    drawHud(state, screen, best);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawOver(state);
  }

  return { draw, toLogical };
}
