// EMBER CIRCUIT — sound. One job: every sound the game makes, synthesized
// with Web Audio so the game ships no audio files: an engine hum that
// follows speed, a skid, countdown beeps, a checkpoint chime and a finish
// fanfare. Nothing here touches the network.

export function makeAudio() {
  const audio = {
    ctx: null, master: null, engineOsc: null, engineGain: null,
    skidSrc: null, skidGain: null, muted: false, started: false,
  };

  function ensure() {
    if (audio.ctx) return true;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      audio.ctx = new Ctx();
      audio.master = audio.ctx.createGain();
      audio.master.gain.value = audio.muted ? 0 : 0.5;
      audio.master.connect(audio.ctx.destination);
      // Engine: two detuned saws through a lowpass, pitch follows speed.
      audio.engineOsc = audio.ctx.createOscillator();
      audio.engineOsc.type = 'sawtooth';
      audio.engineOsc.frequency.value = 60;
      const engineOsc2 = audio.ctx.createOscillator();
      engineOsc2.type = 'square';
      engineOsc2.frequency.value = 30;
      const engineFilter = audio.ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 900;
      audio.engineGain = audio.ctx.createGain();
      audio.engineGain.gain.value = 0;
      audio.engineOsc.connect(engineFilter);
      engineOsc2.connect(engineFilter);
      engineFilter.connect(audio.engineGain);
      audio.engineGain.connect(audio.master);
      audio.engineOsc.start();
      engineOsc2.start();
      audio.engineOsc2 = engineOsc2;
      // Skid: looped noise through a bandpass, gain follows sliding.
      const noiseLen = audio.ctx.sampleRate;
      const noiseBuf = audio.ctx.createBuffer(1, noiseLen, audio.ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < noiseLen; i++) data[i] = Math.random() * 2 - 1;
      audio.skidSrc = audio.ctx.createBufferSource();
      audio.skidSrc.buffer = noiseBuf;
      audio.skidSrc.loop = true;
      const skidFilter = audio.ctx.createBiquadFilter();
      skidFilter.type = 'bandpass';
      skidFilter.frequency.value = 1100;
      skidFilter.Q.value = 0.8;
      audio.skidGain = audio.ctx.createGain();
      audio.skidGain.gain.value = 0;
      audio.skidSrc.connect(skidFilter);
      skidFilter.connect(audio.skidGain);
      audio.skidGain.connect(audio.master);
      audio.skidSrc.start();
      audio.started = true;
      return true;
    } catch {
      return false;
    }
  }

  function beep(freq, dur, type, vol, when = 0) {
    if (!audio.ctx || audio.muted) return;
    const t = audio.ctx.currentTime + when;
    const osc = audio.ctx.createOscillator();
    const gain = audio.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(vol || 0.25, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(audio.master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  return {
    get muted() { return audio.muted; },
    unlock() {
      if (ensure() && audio.ctx.state === 'suspended') audio.ctx.resume();
    },
    toggleMute() {
      audio.muted = !audio.muted;
      if (audio.master) audio.master.gain.value = audio.muted ? 0 : 0.5;
      return audio.muted;
    },
    // Called every frame while racing: engine pitch follows speed, skid
    // noise follows how hard the car is sliding.
    update(speedNorm, sliding) {
      if (!audio.ctx || audio.muted) return;
      const t = audio.ctx.currentTime;
      const freq = 55 + speedNorm * 165;
      audio.engineOsc.frequency.setTargetAtTime(freq, t, 0.05);
      audio.engineOsc2.frequency.setTargetAtTime(freq * 0.5, t, 0.05);
      audio.engineGain.gain.setTargetAtTime(0.02 + speedNorm * 0.075, t, 0.08);
      audio.skidGain.gain.setTargetAtTime(sliding ? 0.12 : 0, t, 0.06);
    },
    silence() {
      if (!audio.ctx) return;
      const t = audio.ctx.currentTime;
      audio.engineGain.gain.setTargetAtTime(0, t, 0.05);
      audio.skidGain.gain.setTargetAtTime(0, t, 0.05);
    },
    countBeep(final) {
      if (final) { beep(880, 0.5, 'square', 0.3); beep(1320, 0.4, 'sine', 0.2, 0.02); }
      else beep(440, 0.18, 'square', 0.25);
    },
    lapBeep() { beep(660, 0.12, 'sine', 0.22); beep(990, 0.2, 'sine', 0.22, 0.1); },
    scrape() { beep(140, 0.12, 'sawtooth', 0.15); },
    finishJingle() {
      [523, 659, 784, 1047].forEach((f, i) => beep(f, 0.28, 'triangle', 0.25, i * 0.13));
    },
  };
}
