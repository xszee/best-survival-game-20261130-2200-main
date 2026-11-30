// Emberwild — original synthesized sound. No audio files: every effect is
// a few WebAudio oscillators and filtered noise, composed in code.

export function createAudio() {
  const audio = {
    ctx: null,
    muted: false,
    master: null,
  };

  audio.ensure = () => {
    if (audio.ctx) {
      if (audio.ctx.state === 'suspended') audio.ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      audio.ctx = new AC();
      audio.master = audio.ctx.createGain();
      audio.master.gain.value = 0.35;
      audio.master.connect(audio.ctx.destination);
      return true;
    } catch {
      return false;
    }
  };

  const tone = (freq, dur, type = 'sine', vol = 0.5, slideTo = null, delay = 0) => {
    if (!audio.ensure() || audio.muted) return;
    const t0 = audio.ctx.currentTime + delay;
    const osc = audio.ctx.createOscillator();
    const gain = audio.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(audio.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  };

  const noise = (dur, vol = 0.4, filterFreq = 1200, delay = 0) => {
    if (!audio.ensure() || audio.muted) return;
    const t0 = audio.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(audio.ctx.sampleRate * dur));
    const buf = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = audio.ctx.createBufferSource();
    src.buffer = buf;
    const filter = audio.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = audio.ctx.createGain();
    gain.gain.value = vol;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(audio.master);
    src.start(t0);
  };

  audio.chop = () => {
    noise(0.09, 0.5, 900);
    tone(140, 0.1, 'triangle', 0.5, 70);
  };
  audio.mine = () => {
    noise(0.07, 0.45, 2400);
    tone(520, 0.07, 'square', 0.16, 320);
  };
  audio.pickup = () => tone(660, 0.12, 'sine', 0.4, 990);
  audio.eat = () => {
    tone(300, 0.09, 'sine', 0.4, 420);
    tone(420, 0.09, 'sine', 0.3, 560, 0.09);
  };
  audio.cook = () => {
    noise(0.25, 0.25, 3000);
    tone(220, 0.2, 'sine', 0.25, 440);
  };
  audio.craft = () => {
    tone(392, 0.1, 'triangle', 0.4);
    tone(523, 0.12, 'triangle', 0.4, null, 0.09);
    tone(659, 0.16, 'triangle', 0.35, null, 0.18);
  };
  audio.roll = () => noise(0.16, 0.25, 700);
  audio.hurt = () => {
    tone(180, 0.22, 'sawtooth', 0.4, 60);
    noise(0.12, 0.3, 500);
  };
  audio.houndHit = () => {
    tone(240, 0.08, 'square', 0.25, 140);
    noise(0.06, 0.3, 1600);
  };
  audio.growl = () => {
    tone(82, 0.7, 'sawtooth', 0.3, 55);
    tone(110, 0.7, 'sawtooth', 0.18, 70, 0.05);
  };
  audio.nightSting = () => {
    tone(196, 0.5, 'triangle', 0.3, 185);
    tone(233, 0.5, 'triangle', 0.25, 220, 0.08);
    tone(147, 0.9, 'triangle', 0.3, 138, 0.16);
  };
  audio.dawn = () => {
    tone(523, 0.3, 'sine', 0.3);
    tone(659, 0.3, 'sine', 0.28, null, 0.12);
    tone(784, 0.45, 'sine', 0.3, null, 0.24);
  };
  audio.toggleMute = () => {
    audio.muted = !audio.muted;
    return audio.muted;
  };

  return audio;
}
