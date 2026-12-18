/* Small synthesised cues. The audio context is created only after a click. */
(function () {
  'use strict';
  const TB = window.TB;
  const CUES = { click: [520], notify: [660, 880], build: [200, 260, 330], alert: [440, 330], victory: [392, 523, 659, 784], defeat: [300, 240, 180] };
  let context = null;
  let muted = false;
  try { muted = localStorage.getItem('thronebound.muted') === '1'; } catch (e) { /* storage blocked */ }

  function play(name) {
    if (muted || !context) return;
    CUES[name].forEach((hz, i) => {
      const osc = context.createOscillator();
      const gain = context.createGain();
      const at = context.currentTime + i * 0.09;
      osc.type = 'triangle';
      osc.frequency.value = hz;
      gain.gain.setValueAtTime(name === 'click' ? 0.03 : 0.07, at);
      gain.gain.exponentialRampToValueAtTime(0.001, at + 0.16);
      osc.connect(gain).connect(context.destination);
      osc.start(at);
      osc.stop(at + 0.18);
    });
  }

  TB.audio = {
    play,
    isMuted: () => muted,
    unlock() {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!context && Ctx) context = new Ctx();
    },
    setMuted(value) {
      muted = value;
      try { localStorage.setItem('thronebound.muted', value ? '1' : '0'); } catch (e) { /* storage blocked */ }
    }
  };
  TB.bus.on('sound', play);
})();
