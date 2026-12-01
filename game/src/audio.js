// Tiny synthesized sound effects, made with the Web Audio API and nothing else:
// no audio files, no network, just short oscillator blips. The audio context is
// only created after the player first presses a key or clicks, so a quiet page
// load stays silent and a headless run never touches audio at all.

export function createAudio() {
  let context = null;

  function ensure() {
    if (context !== null) return context;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return null;
      context = new AudioContextClass();
    } catch {
      context = null;
    }
    return context;
  }

  function blip(startFreq, endFreq, seconds, kind, volume) {
    const audio = ensure();
    if (audio === null) return;
    if (audio.state === 'suspended') {
      audio.resume().catch(() => {});
      return;
    }
    try {
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = kind;
      oscillator.frequency.setValueAtTime(startFreq, audio.currentTime);
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, endFreq), audio.currentTime + seconds);
      gain.gain.setValueAtTime(volume, audio.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + seconds);
      oscillator.connect(gain);
      gain.connect(audio.destination);
      oscillator.start();
      oscillator.stop(audio.currentTime + seconds);
    } catch {
      // Sound is garnish: a browser that refuses it still plays the game.
    }
  }

  return {
    /** Call from a real key press or click: wakes the context browsers keep asleep. */
    unlock() {
      const audio = ensure();
      if (audio !== null && audio.state === 'suspended') {
        audio.resume().catch(() => {});
      }
    },
    shoot() {
      blip(720, 320, 0.07, 'square', 0.04);
    },
    pop() {
      blip(220, 60, 0.18, 'sawtooth', 0.09);
    },
    ember() {
      blip(880, 1320, 0.09, 'sine', 0.07);
    },
    clear() {
      blip(523, 784, 0.16, 'triangle', 0.08);
      setTimeout(() => blip(784, 1046, 0.18, 'triangle', 0.08), 120);
    },
    over() {
      blip(392, 98, 0.6, 'sawtooth', 0.09);
    },
  };
}
