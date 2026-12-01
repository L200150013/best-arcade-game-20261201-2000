// Lumen Rush: every tunable number and colour lives here. The arena is a fixed
// 1280 by 720 logical space and the renderer scales it to the window, so no rule
// below depends on the size of the screen it is played on.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The lantern pilot: a glowing circle that drifts freely around the arena. */
export const LANTERN = {
  radius: 16,
  speed: 340,
  fireInterval: 1 / 7,
  invulnerable: 2,
};

export const LIVES = 3;

export const BULLET = { radius: 5, speed: 640, life: 0.8, damage: 1 };

/** One row per shade kind: how fast it moves, how much hurt it takes, what it pays. */
export const SHADES = {
  drifter: { radius: 18, hp: 1, speed: 72, speedPerWave: 6, score: 50 },
  darter: {
    radius: 15, hp: 1, stalkSpeed: 58, lungeSpeed: 430,
    stalkTime: 0.9, warnTime: 0.7, lungeTime: 0.5, score: 80, firstWave: 3,
  },
  splitter: { radius: 24, hp: 2, speed: 54, speedPerWave: 4, score: 120, firstWave: 5 },
};

/** An ember is the light a dead shade drops: it falls where the shade died. Every shade drops exactly one. */
export const EMBER = {
  radius: 9, fallSpeed: 42, life: 7,
  magnetRange: 110, catchRange: 28, maxSpeed: 320,
};

export const COMBO = { window: 3, max: 8, emberPoints: 10 };

export const WAVE = {
  intermission: 2.5,
  spawnInterval: 0.6,
  spawnIntervalMin: 0.25,
  spawnIntervalPerWave: 0.94,
  keepAway: 230,
};

/** How many of each shade a wave sends in: drifters always, darters from wave 3, splitters from wave 5. */
export function waveRoster(wave) {
  return {
    drifter: 6 + 3 * wave,
    darter: wave >= SHADES.darter.firstWave ? 1 + (wave - SHADES.darter.firstWave) : 0,
    splitter: wave >= SHADES.splitter.firstWave ? wave - SHADES.splitter.firstWave + 1 : 0,
  };
}

export const COLORS = {
  backdropTop: '#0b0e1d',
  backdropBottom: '#1a1030',
  star: '#cdd7ff',
  ring: '#2c3550',
  ember: '#ffb347',
  emberCore: '#ffe9a8',
  drifter: '#5b4a8a',
  drifterEye: '#ff5d73',
  darter: '#8a3d6e',
  splitter: '#3d6e8a',
  bullet: '#fff3b0',
  lantern: '#ffd76a',
  lanternFlame: '#ff9d3c',
  spark: '#ffe9a8',
  panel: '#141828',
  panelEdge: '#3a4364',
  text: '#f2f0ff',
  muted: '#9aa3c0',
  accent: '#ffb347',
  danger: '#ff5d73',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'lumen-rush.best';
