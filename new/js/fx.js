/* Zenith · © 2026 Silverlight DevTech. All rights reserved. */
/* Celebration effects: a short particle burst and a soft chime. Turned off by the
   "Celebrations" setting; the burst is skipped entirely for reduced motion, and the
   chime is only ever a sound, never the only cue (the text always says what happened). */
const Fx = (() => {
  const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const COLORS = ['var(--s-blue)', 'var(--s-green)', 'var(--s-silver)', 'var(--s-orange)', 'var(--s-lime)'];
  let audio = null;

  /** Scatter small coloured pieces out of the centre of `host`. */
  function burst(host, count = 36) {
    if (!host || reduceMotion()) return;
    const layer = document.createElement('div');
    layer.className = 'fx-burst';
    layer.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < count; i++) {
      const piece = document.createElement('i');
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.3;
      const dist = 90 + Math.random() * 120;
      piece.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
      piece.style.setProperty('--dy', `${Math.sin(angle) * dist - 40}px`);
      piece.style.setProperty('--rot', `${Math.round(Math.random() * 540 - 270)}deg`);
      piece.style.background = COLORS[i % COLORS.length];
      piece.style.animationDelay = `${Math.round(Math.random() * 120)}ms`;
      layer.append(piece);
    }
    host.append(layer);
    setTimeout(() => layer.remove(), 1600);
  }

  /** A three-note rising chime. Needs a user gesture first (browsers block audio otherwise). */
  function chime(on = true) {
    if (!on) return;
    try {
      audio ||= new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume();
      const t = audio.currentTime;
      [523.25, 659.25, 783.99].forEach((freq, i) => {
        const start = t + i * 0.12;
        const osc = audio.createOscillator();
        const gain = audio.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.14, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.5);
        osc.connect(gain).connect(audio.destination);
        osc.start(start);
        osc.stop(start + 0.55);
      });
    } catch {
      // No audio available: the visual cue and the text still show.
    }
  }

  /** Brief scale pulse on an element (a ticked-off set, say). */
  function pop(el) {
    if (!el || reduceMotion()) return;
    el.classList.remove('pop');
    void el.offsetWidth; // restart the animation
    el.classList.add('pop');
  }

  return { burst, chime, pop, reduceMotion };
})();
