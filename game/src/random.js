// A small seeded generator: the same seed always deals the same game, which is
// what makes the screenshot scenes and the autopilot playthrough repeatable.
// It is a xorshift: three shifts and xors scramble the state, and the top bits
// come out as a fraction between 0 and 1.

export function createSeededRandom(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  return function nextRandom() {
    state ^= state << 13;
    state >>>= 0;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 4294967296;
  };
}

/** A number between `low` and `high`, drawn from `random`. */
export function pickBetween(random, low, high) {
  return low + random() * (high - low);
}

/** One of `count` choices, picked with `random`. */
export function pickIndex(random, count) {
  return Math.floor(random() * count);
}

/** True with probability `p` (0 to 1), drawn from `random`. */
export function chance(random, p) {
  return random() < p;
}
