import type { IslandEvent } from "@/lib/island";

/** Generative plucks for music, a stream and birds for ambience, and small sound effects. Everything starts silent. */
export function createIslandAudio() {
  let ctx: AudioContext | null = null;
  let music: GainNode, sound: GainNode, delay: DelayNode, noise: AudioBuffer;
  let musicOn = false, soundOn = false, night = 0;
  let timer = 0, ambient = 0, beat = 0, next = 0;
  const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
  const ROOTS = [57, 53, 55, 52];

  const ensure = () => {
    if (ctx) return ctx;
    ctx = new AudioContext();
    const master = ctx.createGain();
    master.gain.value = 0.7;
    master.connect(ctx.destination);
    music = ctx.createGain();
    music.gain.value = 0;
    sound = ctx.createGain();
    sound.gain.value = 0;
    delay = ctx.createDelay(1);
    delay.delayTime.value = 0.375;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.38;
    const tone = ctx.createBiquadFilter();
    tone.type = "lowpass";
    tone.frequency.value = 2200;
    delay.connect(tone).connect(feedback).connect(delay);
    tone.connect(music);
    music.connect(master);
    sound.connect(master);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    // A low drone under the music.
    for (const [f, g] of [[55, 0.05], [82.4, 0.03]]) {
      const o = ctx.createOscillator();
      o.frequency.value = f;
      const v = ctx.createGain();
      v.gain.value = g;
      o.connect(v).connect(music);
      o.start();
    }
    // The stream: filtered noise, gently swelling.
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = 700;
    band.Q.value = 0.6;
    const v = ctx.createGain();
    v.gain.value = 0.05;
    src.connect(band).connect(v).connect(sound);
    src.start();
    return ctx;
  };

  const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

  function pluck(midi: number, when: number, level = 0.12, out: AudioNode = music) {
    const c = ctx!;
    const o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain();
    o.type = "triangle";
    o.frequency.value = hz(midi);
    o2.frequency.value = hz(midi) * 2;
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(level, when + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 1.8);
    const g2 = c.createGain();
    g2.gain.value = 0.25;
    o.connect(g);
    o2.connect(g2).connect(g);
    g.connect(out);
    if (out === music) g.connect(delay);
    o.start(when);
    o2.start(when);
    o.stop(when + 1.9);
    o2.stop(when + 1.9);
  }

  function burst(when: number, length: number, from: number, to: number, level: number, type: BiquadFilterType = "bandpass") {
    const c = ctx!;
    const src = c.createBufferSource();
    src.buffer = noise;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(from, when);
    f.frequency.exponentialRampToValueAtTime(to, when + length);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(level, when + Math.min(0.05, length / 4));
    g.gain.exponentialRampToValueAtTime(0.0001, when + length);
    src.connect(f).connect(g).connect(sound);
    src.start(when, Math.random());
    src.stop(when + length + 0.05);
  }

  function tone(freq: number, when: number, length: number, level: number, type: OscillatorType = "sine", glideTo?: number) {
    const c = ctx!;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, when);
    if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, when + length);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(level, when + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, when + length);
    o.connect(g).connect(sound);
    o.start(when);
    o.stop(when + length + 0.05);
  }

  const schedule = () => {
    const c = ctx!;
    while (next < c.currentTime + 0.3) {
      if (musicOn) {
        const root = ROOTS[Math.floor(beat / 16) % ROOTS.length];
        if (beat % 8 === 0) pluck(root - 12, next, 0.09);
        if (Math.random() < 0.5) pluck(root + SCALE[Math.floor(Math.random() * SCALE.length)], next, 0.07 + Math.random() * 0.05);
      }
      beat++;
      next += 0.5;
    }
  };

  const ambience = () => {
    if (!soundOn || !ctx) return;
    const now = ctx.currentTime;
    if (night > 0.5) {
      for (let i = 0; i < 6; i++) tone(4300, now + i * 0.06, 0.04, 0.012, "square");
    } else {
      const base = 2400 + Math.random() * 1200;
      for (let i = 0; i < 2 + Math.floor(Math.random() * 3); i++) tone(base, now + i * 0.12, 0.09, 0.03, "sine", base * 1.4);
    }
  };

  return {
    setMusic(on: boolean) {
      const c = ensure();
      void c.resume();
      musicOn = on;
      music.gain.setTargetAtTime(on ? 0.9 : 0, c.currentTime, 0.4);
      if (on && !timer) {
        next = c.currentTime + 0.05;
        timer = window.setInterval(schedule, 100);
      }
    },
    setSound(on: boolean) {
      const c = ensure();
      void c.resume();
      soundOn = on;
      sound.gain.setTargetAtTime(on ? 1 : 0, c.currentTime, 0.3);
      window.clearInterval(ambient);
      if (on) ambient = window.setInterval(ambience, 3800);
    },
    setNight(n: number) {
      night = n;
    },
    play(event: IslandEvent) {
      if (!soundOn || !ctx) return;
      const now = ctx.currentTime;
      if (event === "splash") burst(now, 0.45, 2400, 500, 0.25, "highpass");
      if (event === "catch") [69, 73, 76, 81].forEach((m, i) => pluck(m, now + i * 0.08, 0.1, sound));
      if (event === "gust") burst(now, 1.8, 300, 1400, 0.2);
      if (event === "steam") burst(now, 1.4, 5000, 2000, 0.08, "highpass");
      if (event === "horn") {
        tone(330, now, 0.5, 0.06, "sawtooth");
        tone(415, now, 0.5, 0.05, "sawtooth");
        tone(330, now + 0.6, 0.7, 0.06, "sawtooth");
        tone(415, now + 0.6, 0.7, 0.05, "sawtooth");
      }
      if (event === "bell") for (const [f, l] of [[392, 0.18], [392 * 2.76, 0.05], [392 * 5.4, 0.025], [196, 0.08]]) tone(f, now, 3.5, l);
    },
    dispose() {
      window.clearInterval(timer);
      window.clearInterval(ambient);
      void ctx?.close();
    },
  };
}
