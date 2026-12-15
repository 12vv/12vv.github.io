(() => {
  // Exact A4 = 440 Hz equal-temperament guitar tuning presets (string 6 -> string 1)
  const PRESETS = {
    standard: [
      { str: 6, note: 'E2', label: 'E', freq: 82.4069 },
      { str: 5, note: 'A2', label: 'A', freq: 110.0 },
      { str: 4, note: 'D3', label: 'D', freq: 146.8324 },
      { str: 3, note: 'G3', label: 'G', freq: 195.9977 },
      { str: 2, note: 'B3', label: 'B', freq: 246.9417 },
      { str: 1, note: 'E4', label: 'E', freq: 329.6276 },
    ],
    dropd: [
      { str: 6, note: 'D2', label: 'D', freq: 73.4162 },
      { str: 5, note: 'A2', label: 'A', freq: 110.0 },
      { str: 4, note: 'D3', label: 'D', freq: 146.8324 },
      { str: 3, note: 'G3', label: 'G', freq: 195.9977 },
      { str: 2, note: 'B3', label: 'B', freq: 246.9417 },
      { str: 1, note: 'E4', label: 'E', freq: 329.6276 },
    ],
    halfdown: [
      { str: 6, note: 'Eb2', label: 'Eb', freq: 77.7817 },
      { str: 5, note: 'Ab2', label: 'Ab', freq: 103.8262 },
      { str: 4, note: 'Db3', label: 'Db', freq: 138.5913 },
      { str: 3, note: 'Gb3', label: 'Gb', freq: 184.9972 },
      { str: 2, note: 'Bb3', label: 'Bb', freq: 233.0819 },
      { str: 1, note: 'Eb4', label: 'Eb', freq: 311.127 },
    ],
    openg: [
      { str: 6, note: 'D2', label: 'D', freq: 73.4162 },
      { str: 5, note: 'G2', label: 'G', freq: 97.9989 },
      { str: 4, note: 'D3', label: 'D', freq: 146.8324 },
      { str: 3, note: 'G3', label: 'G', freq: 195.9977 },
      { str: 2, note: 'B3', label: 'B', freq: 246.9417 },
      { str: 1, note: 'D4', label: 'D', freq: 293.6648 },
    ],
    dadgad: [
      { str: 6, note: 'D2', label: 'D', freq: 73.4162 },
      { str: 5, note: 'A2', label: 'A', freq: 110.0 },
      { str: 4, note: 'D3', label: 'D', freq: 146.8324 },
      { str: 3, note: 'G3', label: 'G', freq: 195.9977 },
      { str: 2, note: 'A3', label: 'A', freq: 220.0 },
      { str: 1, note: 'D4', label: 'D', freq: 293.6648 },
    ],
  };

  const synth = new window.AcousticGuitarSynth();

  let currentPresetKey = 'standard';
  let autoMode = true;
  let lockedString = null;
  let activeString = null;
  const tunedStrings = new Set();

  let analyser = null;
  let micStream = null;
  let rafId = null;
  let isListening = false;
  let smoothedCents = 0;
  let freqHistory = [];
  let inTuneFrames = 0;
  let chimePlayedFor = null;

  const $ = (id) => document.getElementById(id);
  const elPreset = $('presetSelect');
  const elAutoBtn = $('autoModeBtn');
  const elManualBtn = $('manualModeBtn');
  const elMicBtn = $('micToggleBtn');
  const elMicText = $('micBtnText');
  const elMeterCard = $('meterCard');
  const elNoteDisplay = $('noteDisplay');
  const elFreqDisplay = $('freqDisplay');
  const elStatusBadge = $('statusBadge');
  const elNeedle = $('gaugeNeedle');
  const elCentsDisplay = $('centsDisplay');
  const elTuneTip = $('tuneTip');

  function getStrings() {
    return PRESETS[currentPresetKey] || PRESETS.standard;
  }

  function getStringObj(strNum) {
    return getStrings().find((s) => s.str === strNum);
  }

  // YIN fundamental frequency estimator with sub-sample parabolic refinement
  function detectPitchYIN(buf, sampleRate) {
    const n = buf.length;
    let rms = 0;
    for (let i = 0; i < n; i++) rms += buf[i] * buf[i];
    rms = Math.sqrt(rms / n);
    if (rms < 0.01) return -1;

    const half = Math.floor(n / 2);
    const minLag = Math.floor(sampleRate / 460);
    const maxLag = Math.min(half - 1, Math.floor(sampleRate / 62));

    const diff = new Float32Array(maxLag + 1);
    for (let tau = minLag; tau <= maxLag; tau++) {
      let sum = 0;
      for (let i = 0; i < half; i++) {
        const d = buf[i] - buf[i + tau];
        sum += d * d;
      }
      diff[tau] = sum;
    }

    const cmnd = new Float32Array(maxLag + 1);
    cmnd[0] = 1;
    let running = 0;
    for (let tau = 1; tau <= maxLag; tau++) {
      running += diff[tau];
      cmnd[tau] = running > 0 ? (diff[tau] * tau) / running : 1;
    }

    const threshold = 0.14;
    let bestTau = -1;
    for (let tau = minLag; tau < maxLag; tau++) {
      if (cmnd[tau] < threshold) {
        while (tau + 1 < maxLag && cmnd[tau + 1] < cmnd[tau]) {
          tau++;
        }
        bestTau = tau;
        break;
      }
    }

    if (bestTau === -1) {
      let minVal = 0.24;
      for (let tau = minLag; tau < maxLag; tau++) {
        if (cmnd[tau] < minVal) {
          minVal = cmnd[tau];
          bestTau = tau;
        }
      }
    }

    if (bestTau <= minLag || bestTau >= maxLag) return -1;

    const y0 = cmnd[bestTau - 1];
    const y1 = cmnd[bestTau];
    const y2 = cmnd[bestTau + 1];
    const denom = 2 * (2 * y1 - y2 - y0);
    const shift = denom !== 0 ? (y2 - y0) / denom : 0;
    const refinedTau = bestTau + Math.max(-0.5, Math.min(0.5, shift));

    return sampleRate / refinedTau;
  }

  function median(arr) {
    const sorted = [...arr].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) * 0.5;
  }

  function findTargetString(freq) {
    if (!autoMode && lockedString) {
      return getStringObj(lockedString);
    }
    const list = getStrings();
    let best = list[0];
    let bestDist = Infinity;
    for (const s of list) {
      const dist = Math.abs(1200 * Math.log2(freq / s.freq));
      if (dist < bestDist) {
        bestDist = dist;
        best = s;
      }
    }
    return best;
  }

  function renderPegs() {
    for (const s of getStrings()) {
      const btn = $(`peg-${s.str}`);
      if (!btn) continue;
      btn.querySelector('.peg-note').textContent = s.label;
      btn.classList.toggle('selected', activeString === s.str || (!autoMode && lockedString === s.str));
      btn.classList.toggle('tuned', tunedStrings.has(s.str));

      const line = document.querySelector(`[data-line="${s.str}"]`);
      const post = document.querySelector(`[data-post="${s.str}"]`);
      const isTuned = tunedStrings.has(s.str);
      const isActive = activeString === s.str || (!autoMode && lockedString === s.str);
      if (line) {
        line.classList.toggle('tuned', isTuned);
        line.classList.toggle('active', !isTuned && isActive);
      }
      if (post) {
        post.classList.toggle('tuned', isTuned);
        post.classList.toggle('active', !isTuned && isActive);
      }
    }
  }

  function updateMeterIdle() {
    elMeterCard.classList.remove('in-tune');
    elNeedle.className = 'gauge-needle';
    elNeedle.style.left = '50%';
    if (!autoMode && lockedString) {
      const s = getStringObj(lockedString);
      elNoteDisplay.textContent = s.note;
      elFreqDisplay.textContent = `目标 ${s.str} 弦 · ${s.freq.toFixed(2)} Hz`;
      elStatusBadge.textContent = isListening ? '请拨动该弦' : '已锁定，点开始调音';
      elStatusBadge.className = 'status-badge';
    } else {
      elNoteDisplay.textContent = '--';
      elFreqDisplay.textContent = isListening ? '监听中，请拨动任意琴弦...' : '点击「开始调音」或点琴钮试音';
      elStatusBadge.textContent = isListening ? '监听中' : '等待拨弦';
      elStatusBadge.className = 'status-badge';
    }
    elCentsDisplay.textContent = '0 ¢';
  }

  function loop() {
    if (!isListening || !analyser) return;
    const ctx = synth.ensure();
    const buf = new Float32Array(analyser.fftSize);
    analyser.getFloatTimeDomainData(buf);
    const rawFreq = detectPitchYIN(buf, ctx.sampleRate);

    if (rawFreq > 62 && rawFreq < 450) {
      freqHistory.push(rawFreq);
      if (freqHistory.length > 5) freqHistory.shift();
      const freq = median(freqHistory);

      const target = findTargetString(freq);
      activeString = target.str;
      const rawCents = 1200 * Math.log2(freq / target.freq);
      const clamped = Math.max(-50, Math.min(50, rawCents));
      smoothedCents = smoothedCents * 0.6 + clamped * 0.4;

      const pct = 50 + (smoothedCents / 50) * 44;
      elNeedle.style.left = `${pct}%`;
      elNoteDisplay.textContent = target.note;
      elFreqDisplay.textContent = `${freq.toFixed(1)} Hz / 目标 ${target.freq.toFixed(2)} Hz`;
      elCentsDisplay.textContent = `${smoothedCents >= 0 ? '+' : ''}${Math.round(smoothedCents)} ¢`;

      if (Math.abs(smoothedCents) <= 4.0) {
        inTuneFrames++;
        elMeterCard.classList.add('in-tune');
        elNeedle.className = 'gauge-needle active-ok';
        elStatusBadge.textContent = '音准完美 ✓';
        elStatusBadge.className = 'status-badge ok';
        elTuneTip.textContent = `${target.str} 弦 (${target.note}) 已调准！`;
        if (inTuneFrames >= 10) {
          tunedStrings.add(target.str);
          if (chimePlayedFor !== target.str) {
            chimePlayedFor = target.str;
            synth.chime();
          }
        }
      } else if (smoothedCents < -4.0) {
        inTuneFrames = 0;
        chimePlayedFor = null;
        elMeterCard.classList.remove('in-tune');
        elNeedle.className = 'gauge-needle active-flat';
        elStatusBadge.textContent = '偏低 · 拧紧 ↑';
        elStatusBadge.className = 'status-badge flat';
        elTuneTip.textContent = `${target.str} 弦音偏低，请稍微拧紧琴钮`;
      } else {
        inTuneFrames = 0;
        chimePlayedFor = null;
        elMeterCard.classList.remove('in-tune');
        elNeedle.className = 'gauge-needle active-sharp';
        elStatusBadge.textContent = '偏高 · 放松 ↓';
        elStatusBadge.className = 'status-badge sharp';
        elTuneTip.textContent = `${target.str} 弦音偏高，请稍微放松琴钮`;
      }
      renderPegs();
    } else {
      if (freqHistory.length) freqHistory.shift();
      inTuneFrames = Math.max(0, inTuneFrames - 1);
    }

    rafId = requestAnimationFrame(loop);
  }

  async function startMic() {
    try {
      const ctx = synth.ensure();
      micStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
      const src = ctx.createMediaStreamSource(micStream);

      // Bandpass pre-filter (65 Hz - 880 Hz) removes room rumble & upper harmonic confusion
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 65;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 880;

      analyser = ctx.createAnalyser();
      analyser.fftSize = 4096;
      src.connect(hp);
      hp.connect(lp);
      lp.connect(analyser);

      freqHistory = [];
      isListening = true;
      elMicBtn.classList.add('listening');
      elMicText.textContent = '停止调音';
      updateMeterIdle();
      loop();
    } catch (err) {
      elTuneTip.textContent = '无法访问麦克风，请在浏览器中允许麦克风权限（或点击琴钮听标准音手动调弦）。';
      elStatusBadge.textContent = '麦克风未授权';
      elStatusBadge.className = 'status-badge sharp';
    }
  }

  function stopMic() {
    isListening = false;
    if (rafId) cancelAnimationFrame(rafId);
    if (micStream) {
      micStream.getTracks().forEach((t) => t.stop());
      micStream = null;
    }
    elMicBtn.classList.remove('listening');
    elMicText.textContent = '开始调音';
    activeString = null;
    freqHistory = [];
    renderPegs();
    updateMeterIdle();
  }

  elMicBtn.addEventListener('click', () => {
    if (isListening) stopMic();
    else startMic();
  });

  elAutoBtn.addEventListener('click', () => {
    autoMode = true;
    lockedString = null;
    freqHistory = [];
    elAutoBtn.classList.add('active');
    elManualBtn.classList.remove('active');
    elTuneTip.textContent = '自动模式：拨动任意琴弦，系统自动识别对应弦号';
    renderPegs();
    updateMeterIdle();
  });

  elManualBtn.addEventListener('click', () => {
    autoMode = false;
    if (!lockedString) lockedString = 6;
    freqHistory = [];
    elManualBtn.classList.add('active');
    elAutoBtn.classList.remove('active');
    const s = getStringObj(lockedString);
    elTuneTip.textContent = `手动锁定 ${s.str} 弦 (${s.note})，可点击琴钮切换并试听标准音`;
    renderPegs();
    updateMeterIdle();
  });

  elPreset.addEventListener('change', () => {
    currentPresetKey = elPreset.value;
    tunedStrings.clear();
    activeString = null;
    freqHistory = [];
    renderPegs();
    updateMeterIdle();
  });

  document.querySelectorAll('.peg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const strNum = Number(btn.dataset.string);
      const s = getStringObj(strNum);
      if (!s) return;
      // Play dead-on 0.00-cent wooden acoustic guitar reference tone
      synth.pluck(s.freq, null, { velocity: 0.72, duration: 2.8, brightness: 0.45 });
      autoMode = false;
      lockedString = strNum;
      activeString = strNum;
      elManualBtn.classList.add('active');
      elAutoBtn.classList.remove('active');
      elNoteDisplay.textContent = s.note;
      elFreqDisplay.textContent = `${s.str} 弦标准音 · ${s.freq.toFixed(2)} Hz`;
      elTuneTip.textContent = `正在播放 ${s.str} 弦 (${s.note}) 木吉他标准音，已锁定该弦`;
      renderPegs();
    });
  });

  renderPegs();
  updateMeterIdle();
})();
