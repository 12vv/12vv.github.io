// Shared Studio-Grade Acoustic Steel-String Guitar Synthesizer
// Uses Allpass Fractional-Delay Karplus-Strong (<0.05 cent pitch accuracy)
// + Pick-position comb filtering + Dreadnought wooden body EQ + natural room ambience
(() => {
  class AcousticGuitarSynth {
    constructor() {
      this.ctx = null;
      this.busInput = null;
      this.bufferCache = new Map();
    }

    ensure() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AC();
        this._buildBodyBus();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      return this.ctx;
    }

    _buildBodyBus() {
      const ctx = this.ctx;

      // Master input -> Acoustic Dreadnought Body Resonators -> Compressor -> Dry + Subtle Room Reverb -> Out
      const input = ctx.createGain();
      input.gain.value = 0.9;

      // Remove sub-rumble below 65 Hz
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 68;
      hp.Q.value = 0.7;

      // Helmholtz air cavity resonance (~105 Hz)
      const bodyAir = ctx.createBiquadFilter();
      bodyAir.type = 'peaking';
      bodyAir.frequency.value = 106;
      bodyAir.Q.value = 2.4;
      bodyAir.gain.value = 4.2;

      // Spruce top main wood resonance (~215 Hz)
      const bodyTop = ctx.createBiquadFilter();
      bodyTop.type = 'peaking';
      bodyTop.frequency.value = 215;
      bodyTop.Q.value = 2.0;
      bodyTop.gain.value = 3.2;

      // Slight dip in boxy/nasal midrange (~680 Hz)
      const midDip = ctx.createBiquadFilter();
      midDip.type = 'peaking';
      midDip.frequency.value = 680;
      midDip.Q.value = 1.2;
      midDip.gain.value = -2.4;

      // Warm phosphor-bronze string shimmer (~2300 Hz)
      const presence = ctx.createBiquadFilter();
      presence.type = 'peaking';
      presence.frequency.value = 2350;
      presence.Q.value = 1.1;
      presence.gain.value = 1.8;

      // Silky high-frequency rolloff (eliminates harsh digital fizz)
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 4500;
      lp.Q.value = 0.65;

      // Gentle master compressor so full 6-string strums stay lush & clip-free
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 18;
      comp.ratio.value = 3.5;
      comp.attack.value = 0.006;
      comp.release.value = 0.14;

      // Dry path
      const dryGain = ctx.createGain();
      dryGain.gain.value = 0.88;

      // Subtle natural wooden room reverb (0.5s impulse response)
      const convolver = ctx.createConvolver();
      convolver.buffer = this._createRoomImpulse(ctx, 0.55);
      const wetGain = ctx.createGain();
      wetGain.gain.value = 0.18;

      input.connect(hp);
      hp.connect(bodyAir);
      bodyAir.connect(bodyTop);
      bodyTop.connect(midDip);
      midDip.connect(presence);
      presence.connect(lp);
      lp.connect(comp);

      comp.connect(dryGain);
      dryGain.connect(ctx.destination);

      comp.connect(convolver);
      convolver.connect(wetGain);
      wetGain.connect(ctx.destination);

      this.busInput = input;
    }

    _createRoomImpulse(ctx, duration) {
      const sr = ctx.sampleRate;
      const len = Math.floor(sr * duration);
      const buf = ctx.createBuffer(2, len, sr);
      let seed = 987654321;
      const rand = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return (seed / 0xffffffff) * 2 - 1;
      };
      for (let ch = 0; ch < 2; ch++) {
        const data = buf.getChannelData(ch);
        let lp = 0;
        for (let i = 0; i < len; i++) {
          const t = i / len;
          const env = Math.pow(1 - t, 2.8);
          // Warm low-passed room reflections
          lp = lp * 0.62 + rand() * 0.38;
          data[i] = lp * env;
        }
      }
      return buf;
    }

    // Generate pitch-exact (<0.05 cents) plucked acoustic string AudioBuffer
    _getStringBuffer(freq, duration = 2.4, brightness = 0.5) {
      const ctx = this.ensure();
      const sr = ctx.sampleRate;
      const key = `${Math.round(freq * 100)}_${Math.round(duration * 10)}_${Math.round(brightness * 10)}`;
      if (this.bufferCache.has(key)) {
        return this.bufferCache.get(key);
      }

      const len = Math.floor(sr * duration);
      const buffer = ctx.createBuffer(1, len, sr);
      const out = buffer.getChannelData(0);

      // Exact phase delay of 2-point loop lowpass filter: (1-a) + a*z^-1
      const omega = (2 * Math.PI * freq) / sr;
      const a = 0.5;
      const reLP = (1 - a) + a * Math.cos(omega);
      const imLP = -a * Math.sin(omega);
      const lpDelay = -Math.atan2(imLP, reLP) / omega;

      const exactPeriod = sr / freq;
      let N = Math.floor(exactPeriod - lpDelay);
      let frac = (exactPeriod - lpDelay) - N;
      if (frac < 0.18) {
        N -= 1;
        frac += 1.0;
      }
      N = Math.max(4, N);

      // Exact 1st-order allpass coefficient matching fractional delay at fundamental omega
      const sinNum = Math.sin(((1 - frac) * omega) / 2);
      const sinDen = Math.sin(((1 + frac) * omega) / 2);
      const C = sinDen !== 0 ? Math.max(-0.92, Math.min(0.92, sinNum / sinDen)) : 0;

      // Seeded warm excitation (noise + gentle fundamental/2nd-harmonic wood seed)
      const ring = new Float32Array(N);
      let seed = (Math.round(freq * 1000) * 2654435761) >>> 0 || 1234567;
      const rand = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return (seed / 0xffffffff) * 2 - 1;
      };

      for (let i = 0; i < N; i++) {
        const phase = (2 * Math.PI * i) / N;
        const bodySeed = 0.28 * Math.sin(phase) + 0.14 * Math.sin(2 * phase) + 0.05 * Math.sin(3 * phase);
        ring[i] = rand() * 0.72 + bodySeed;
      }

      // Remove DC offset
      let mean = 0;
      for (let i = 0; i < N; i++) mean += ring[i];
      mean /= N;
      for (let i = 0; i < N; i++) ring[i] -= mean;

      // Smooth excitation according to brightness (more passes = warmer fingerstyle)
      const smoothPasses = brightness > 0.65 ? 2 : (brightness < 0.35 ? 5 : 3);
      for (let p = 0; p < smoothPasses; p++) {
        let prev = ring[N - 1];
        for (let i = 0; i < N; i++) {
          const cur = ring[i];
          ring[i] = 0.55 * cur + 0.45 * prev;
          prev = cur;
        }
      }

      // Pick-position comb filter (~18.5% from bridge = classic acoustic soundhole warmth)
      const pickPos = Math.max(1, Math.round(N * 0.185));
      const combed = new Float32Array(N);
      for (let i = 0; i < N; i++) {
        combed[i] = ring[i] - 0.62 * ring[(i + pickPos) % N];
      }
      // Normalize excitation peak
      let peak = 0.001;
      for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs(combed[i]));
      for (let i = 0; i < N; i++) ring[i] = (combed[i] / peak) * 0.85;

      // Frequency-dependent natural decay (bass strings ring longer, high strings naturally faster)
      // Target RT60 ~ 2.8s at 82 Hz, ~ 1.8s at 330 Hz, ~ 1.2s at 660 Hz
      const targetRT = Math.max(1.0, 3.0 - Math.log2(Math.max(80, freq) / 80) * 0.48);
      // Damp per period so energy drops to 0.001 in targetRT seconds
      const periodsInRT = freq * targetRT;
      const damp = Math.min(0.9988, Math.pow(0.001, 1 / Math.max(20, periodsInRT)));

      let idx = 0;
      let lpPrev = 0;
      let apPrevX = 0;
      let apPrevY = 0;
      const attackSamples = Math.min(len, Math.floor(sr * 0.0035)); // 3.5ms smooth finger attack
      const fadeSamples = Math.min(len, Math.floor(sr * 0.06));

      for (let i = 0; i < len; i++) {
        const x = ring[idx];
        let sample = x;
        if (i < attackSamples) {
          sample *= i / attackSamples;
        } else if (i > len - fadeSamples) {
          sample *= (len - i) / fadeSamples;
        }
        out[i] = sample;

        // 1) Loop lowpass filter
        const lp = ((1 - a) * x + a * lpPrev) * damp;
        lpPrev = x;

        // 2) Allpass fractional-delay filter
        const ap = C * lp + apPrevX - C * apPrevY;
        apPrevX = lp;
        apPrevY = ap;

        ring[idx] = ap;
        idx = (idx + 1) % N;
      }

      // Limit cache size cleanly
      if (this.bufferCache.size > 140) {
        const firstKey = this.bufferCache.keys().next().value;
        this.bufferCache.delete(firstKey);
      }
      this.bufferCache.set(key, buffer);
      return buffer;
    }

    pluck(freq, time = null, opts = {}) {
      const ctx = this.ensure();
      const t0 = Math.max(ctx.currentTime, time != null ? time : ctx.currentTime);
      const velocity = opts.velocity != null ? opts.velocity : 0.6;
      const duration = opts.duration != null ? opts.duration : 2.3;
      const harmonic = Boolean(opts.harmonic);
      const slideFromFreq = opts.slideFromFreq || null;
      const brightness = opts.brightness != null ? opts.brightness : 0.5;

      if (harmonic) {
        // Pure bell-like 12th fret natural harmonic (fundamental + subtle 2nd harmonic)
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const g1 = ctx.createGain();
        const g2 = ctx.createGain();
        osc1.type = 'sine';
        osc2.type = 'sine';
        osc1.frequency.setValueAtTime(freq, t0);
        osc2.frequency.setValueAtTime(freq * 2, t0);

        g1.gain.setValueAtTime(0.0001, t0);
        g1.gain.linearRampToValueAtTime(velocity * 0.42, t0 + 0.012);
        g1.gain.exponentialRampToValueAtTime(0.0006, t0 + 2.5);

        g2.gain.setValueAtTime(0.0001, t0);
        g2.gain.linearRampToValueAtTime(velocity * 0.08, t0 + 0.008);
        g2.gain.exponentialRampToValueAtTime(0.0004, t0 + 0.9);

        osc1.connect(g1);
        osc2.connect(g2);
        g1.connect(this.busInput);
        g2.connect(this.busInput);
        osc1.start(t0);
        osc2.start(t0);
        osc1.stop(t0 + 2.6);
        osc2.stop(t0 + 1.0);
        return;
      }

      const buf = this._getStringBuffer(freq, duration, brightness);
      const src = ctx.createBufferSource();
      src.buffer = buf;

      // Expressive finger slide pitch glide (e.g. 2 S 4 or 4 S 2)
      if (slideFromFreq && slideFromFreq > 40 && Math.abs(slideFromFreq - freq) > 1) {
        const startRatio = slideFromFreq / freq;
        src.playbackRate.setValueAtTime(startRatio, t0);
        src.playbackRate.exponentialRampToValueAtTime(1.0, t0 + 0.095);
      }

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(velocity, t0);
      src.connect(gain);
      gain.connect(this.busInput);
      src.start(t0);
    }

    // Crisp wooden metronome click
    click(time = null, accent = false) {
      const ctx = this.ensure();
      const t0 = Math.max(ctx.currentTime, time != null ? time : ctx.currentTime);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(accent ? 1320 : 880, t0);
      osc.frequency.exponentialRampToValueAtTime(accent ? 980 : 660, t0 + 0.025);
      gain.gain.setValueAtTime(accent ? 0.2 : 0.11, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.04);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.045);
    }

    // Soft confirmation chime for tuner
    chime() {
      const ctx = this.ensure();
      const t0 = ctx.currentTime;
      [880, 1318.51].forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, t0 + idx * 0.07);
        gain.gain.setValueAtTime(0.001, t0 + idx * 0.07);
        gain.gain.linearRampToValueAtTime(0.1, t0 + idx * 0.07 + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0008, t0 + idx * 0.07 + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t0 + idx * 0.07);
        osc.stop(t0 + idx * 0.07 + 0.38);
      });
    }
  }

  window.AcousticGuitarSynth = AcousticGuitarSynth;
})();
