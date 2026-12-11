
export let sharedAudioCtx = null;

// À appeler depuis un vrai clic utilisateur (ex: valider une série) pour "débloquer" le son :
// beaucoup de navigateurs empêchent de créer/jouer du son depuis un minuteur si aucune
// interaction directe n'a eu lieu avant.
export function unlockAudio() {
  try {
    if (!sharedAudioCtx) {
      sharedAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (sharedAudioCtx.state === "suspended") {
      sharedAudioCtx.resume();
    }
  } catch (err) {
    console.error("Erreur déverrouillage audio:", err);
  }
}

export function playBeep() {
  try {
    const ctx = sharedAudioCtx || new (window.AudioContext || window.webkitAudioContext)();
    sharedAudioCtx = ctx;
    if (ctx.state === "suspended") ctx.resume();

    const playTone = (freq, startTime, duration) => {
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.connect(gain);
      gain.connect(ctx.destination);
      oscillator.type = "triangle";
      oscillator.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, startTime);
      gain.gain.exponentialRampToValueAtTime(0.9, startTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
      oscillator.start(startTime);
      oscillator.stop(startTime + duration + 0.02);
    };

    const now = ctx.currentTime;
    // Sonnerie forte à 3 notes montantes, répétée deux fois pour bien se faire remarquer
    playTone(784, now, 0.16);
    playTone(988, now + 0.18, 0.16);
    playTone(1318, now + 0.36, 0.4);
    playTone(784, now + 1.0, 0.16);
    playTone(988, now + 1.18, 0.16);
    playTone(1318, now + 1.36, 0.4);
  } catch (err) {
    console.error("Erreur son:", err);
  }
}
