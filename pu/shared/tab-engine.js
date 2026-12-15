(() => {
  // Standard tuning open-string MIDI numbers: string 6 (E2=40) .. string 1 (E4=64)
  const OPEN_MIDI = { 6: 40, 5: 45, 4: 50, 3: 55, 2: 59, 1: 64 };

  function midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  function esc(s) {
    return String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  // ===== Realistic Acoustic Guitar Web Audio Synth =====
  class GuitarSynth {
    constructor() {
      this.ctx = null;
      this.noiseBuf = null;
    }

    ensure() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AC();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume();
      }
      return this.ctx;
    }

    pluck(freq, time, velocity = 0.55, harmonic = false) {
      const ctx = this.ensure();
      const t0 = Math.max(ctx.currentTime, time);

      if (harmonic) {
        // Bell-like 12th fret natural harmonic
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t0);
        gain.gain.setValueAtTime(0.001, t0);
        gain.gain.linearRampToValueAtTime(velocity * 0.45, t0 + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0008, t0 + 2.2);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 2.3);
        return;
      }

      // Karplus-Strong plucked acoustic string buffer
      const dur = 1.65;
      const sr = ctx.sampleRate;
      const len = Math.floor(sr * dur);
      const buf = ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);

      const period = Math.max(2, Math.round(sr / freq));
      const ring = new Float32Array(period);
      for (let i = 0; i < period; i++) {
        ring[i] = (Math.random() * 2 - 1) * velocity;
      }
      // Low-pass smooth initial burst for warm nylon/steel acoustic body
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < period; i++) {
          ring[i] = (ring[i] + ring[(i + 1) % period]) * 0.5;
        }
      }

      let idx = 0;
      const damp = freq < 160 ? 0.9965 : 0.9945;
      for (let i = 0; i < len; i++) {
        const nxt = (idx + 1) % period;
        const val = (ring[idx] + ring[nxt]) * 0.5 * damp;
        ring[idx] = val;
        data[i] = val;
        idx = nxt;
      }

      const src = ctx.createBufferSource();
      src.buffer = buf;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2800, t0);
      filter.frequency.exponentialRampToValueAtTime(900, t0 + 1.4);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.65, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(t0);
    }

    click(time, accent = false) {
      const ctx = this.ensure();
      const t0 = Math.max(ctx.currentTime, time);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(accent ? 1280 : 880, t0);
      gain.gain.setValueAtTime(accent ? 0.18 : 0.1, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.045);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.05);
    }
  }

  // ===== Render Mini Chord Diagram SVG =====
  function renderChordDiagramSVG(chordDef, width = 56, height = 56) {
    const frets = chordDef ? chordDef.frets : [0, 0, 0, 0, 0, 0];
    const baseFret = (chordDef && chordDef.baseFret) || 1;
    const padL = 11;
    const padT = 12;
    const gridW = width - 18;
    const gridH = height - 18;
    const strGap = gridW / 5;
    const fretGap = gridH / 4;

    let svg = `<svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" aria-hidden="true">`;
    // Nut or base fret indicator
    if (baseFret === 1) {
      svg += `<rect x="${padL}" y="${padT - 1.5}" width="${gridW}" height="3" fill="currentColor" rx="1" />`;
    } else {
      svg += `<line x1="${padL}" y1="${padT}" x2="${padL + gridW}" y2="${padT}" stroke="currentColor" stroke-width="1.2" />`;
      svg += `<text x="2" y="${padT + fretGap * 0.75}" font-size="8.5" font-weight="700" fill="currentColor">${baseFret}</text>`;
    }

    // Horizontal fret lines
    for (let f = 1; f <= 4; f++) {
      const y = padT + f * fretGap;
      svg += `<line x1="${padL}" y1="${y}" x2="${padL + gridW}" y2="${y}" stroke="currentColor" stroke-opacity="0.35" stroke-width="0.9" />`;
    }
    // Vertical string lines (left = 6th string, right = 1st string)
    for (let s = 0; s < 6; s++) {
      const x = padL + s * strGap;
      svg += `<line x1="${x}" y1="${padT}" x2="${x}" y2="${padT + gridH}" stroke="currentColor" stroke-opacity="0.45" stroke-width="0.95" />`;
    }

    // Markers (frets array is [s6, s5, s4, s3, s2, s1])
    for (let s = 0; s < 6; s++) {
      const f = frets[s];
      const x = padL + s * strGap;
      if (f < 0) {
        svg += `<text x="${x}" y="${padT - 4}" font-size="8" text-anchor="middle" fill="currentColor" opacity="0.6">×</text>`;
      } else if (f === 0) {
        svg += `<circle cx="${x}" cy="${padT - 5.5}" r="2.3" fill="none" stroke="currentColor" stroke-width="1" opacity="0.7" />`;
      } else {
        const rel = f - baseFret + 1;
        if (rel >= 1 && rel <= 4) {
          const y = padT + (rel - 0.5) * fretGap;
          svg += `<circle cx="${x}" cy="${y}" r="3.2" fill="currentColor" />`;
        }
      }
    }
    svg += '</svg>';
    return svg;
  }

  // ===== Main Electronic TAB App Controller =====
  window.initGuitarTabApp = function initGuitarTabApp(score) {
    const synth = new GuitarSynth();
    const beatsPerBar = score.beatsPerBar || 4;

    const state = {
      mode: 'practice', // 'read' | 'practice'
      bpm: score.bpm || 65,
      playing: false,
      countIn: true,
      metronome: false,
      guitarSound: true,
      autoScroll: true,
      loopRange: null, // [startBarIdx, endBarIdx] inclusive
      currentBar: 0,
      theme: localStorage.getItem('pu_theme') || 'light',
      colsPerRow: window.innerWidth <= 720 ? 2 : 4,
    };

    document.documentElement.setAttribute('data-theme', state.theme);

    const root = document.getElementById('tabAppRoot');
    if (!root) return;

    // Collect sections for quick jump & loop
    const sections = [];
    score.measures.forEach((m, idx) => {
      if (m.section) {
        if (sections.length) sections[sections.length - 1].end = idx - 1;
        sections.push({ name: m.section, start: idx, end: score.measures.length - 1 });
      }
    });

    // Helper: get active chord name at a given (barIdx, beat)
    function getChordAt(barIdx, beat) {
      let chosen = null;
      for (let i = barIdx; i >= 0; i--) {
        const mc = score.measures[i].chords || [];
        if (i === barIdx) {
          for (const c of mc) {
            if (c.beat <= beat + 0.001) chosen = c.name;
          }
          if (chosen) return chosen;
        } else if (mc.length) {
          return mc[mc.length - 1].name;
        }
      }
      return Object.keys(score.chords)[0] || '';
    }

    // Build page skeleton
    root.innerHTML = `
      <header class="score-topbar">
        <div class="topbar-inner">
          <div class="top-left">
            <a href="../" class="nav-chip">← 谱库目录</a>
            <a href="../../guitar/" class="nav-chip">🎸 调音器</a>
          </div>
          <div class="mode-switch" role="tablist" aria-label="浏览模式切换">
            <button id="readModeBtn" class="mode-btn" role="tab">只读看谱</button>
            <button id="practiceModeBtn" class="mode-btn active" role="tab">跟练模式</button>
          </div>
          <div class="top-right">
            <button id="themeBtn" class="icon-btn" title="切换浅色/深色主题">◐</button>
          </div>
        </div>
      </header>

      <main class="score-main">
        <section class="score-hero">
          <div>
            <h1 class="hero-title">${esc(score.title)}</h1>
            <div class="hero-artist">${esc(score.artist)} · 电子六线谱</div>
          </div>
          <div class="hero-badges">
            <span class="hero-badge">调式 ${esc(score.key)}</span>
            <span class="hero-badge">拍号 ${esc(score.timeSig || '4/4')}</span>
            <span class="hero-badge">原速 ♩=${score.bpm}</span>
            <span class="hero-badge">${esc(score.capo || '标准调弦')}</span>
            <span class="hero-badge">共 ${score.measures.length} 小节</span>
          </div>
        </section>

        <section class="chord-strip-card">
          <div class="chord-strip-head">
            <span>本曲和弦指法图（点击任意和弦可试听扫弦）</span>
            <span id="activeChordHint"></span>
          </div>
          <div class="chord-strip-grid" id="chordStrip"></div>
        </section>

        <nav class="section-nav" id="sectionNav"></nav>

        <section class="tab-sheet" id="tabSheet"></section>
      </main>

      <div id="countinOverlay" class="countin-overlay" hidden>
        <div class="countin-num" id="countinNum">4</div>
      </div>

      <div class="practice-dock" id="practiceDock">
        <div class="dock-inner">
          <div class="dock-transport">
            <button id="playPauseBtn" class="play-btn">▶ 开始跟练</button>
            <button id="restartBtn" class="dock-btn" title="回到开头">⏮ 重头</button>
            <button id="countInBtn" class="dock-btn active" title="播放前给4拍预备拍">预备拍</button>
            <button id="metroBtn" class="dock-btn" title="开启或关闭节拍器">🥁 节拍器</button>
            <button id="soundBtn" class="dock-btn active" title="开启或关闭吉他伴奏音">🎸 吉他声</button>
            <button id="clearLoopBtn" class="dock-btn" hidden>✕ 取消循环</button>
          </div>
          <div class="dock-tempo">
            <button class="dock-btn" data-speed="0.7">0.7x</button>
            <button class="dock-btn" data-speed="0.85">0.85x</button>
            <button class="dock-btn" data-speed="1">原速</button>
            <input id="bpmRange" type="range" min="35" max="110" value="${score.bpm}" />
            <span id="bpmVal" class="bpm-val">♩=${score.bpm}</span>
          </div>
          <div id="dockStatus" class="dock-status">第 1 / ${score.measures.length} 小节 · 点击任意小节跳转</div>
        </div>
      </div>
    `;

    const elReadBtn = document.getElementById('readModeBtn');
    const elPracticeBtn = document.getElementById('practiceModeBtn');
    const elThemeBtn = document.getElementById('themeBtn');
    const elChordStrip = document.getElementById('chordStrip');
    const elActiveChordHint = document.getElementById('activeChordHint');
    const elSectionNav = document.getElementById('sectionNav');
    const elTabSheet = document.getElementById('tabSheet');
    const elPlayBtn = document.getElementById('playPauseBtn');
    const elRestartBtn = document.getElementById('restartBtn');
    const elCountInBtn = document.getElementById('countInBtn');
    const elMetroBtn = document.getElementById('metroBtn');
    const elSoundBtn = document.getElementById('soundBtn');
    const elClearLoopBtn = document.getElementById('clearLoopBtn');
    const elBpmRange = document.getElementById('bpmRange');
    const elBpmVal = document.getElementById('bpmVal');
    const elDockStatus = document.getElementById('dockStatus');
    const elCountOverlay = document.getElementById('countinOverlay');
    const elCountNum = document.getElementById('countinNum');

    // Render chord reference strip
    function renderChordStrip() {
      elChordStrip.innerHTML = Object.entries(score.chords)
        .map(
          ([name, def]) => `
          <div class="chord-ref-item" data-chord-ref="${esc(name)}">
            <div class="chord-ref-name">${esc(name)}</div>
            ${renderChordDiagramSVG(def, 54, 52)}
          </div>
        `
        )
        .join('');
    }

    function playChordStrum(chordName, dir = 'down', time = null, spread = 0.018) {
      const def = score.chords[chordName];
      if (!def) return;
      const ctx = synth.ensure();
      const baseT = time != null ? time : ctx.currentTime;
      const order = dir === 'up' ? [1, 2, 3, 4, 5, 6] : [6, 5, 4, 3, 2, 1];
      let step = 0;
      for (const s of order) {
        const fret = def.frets[6 - s];
        if (fret >= 0) {
          const freq = midiToFreq(OPEN_MIDI[s] + fret);
          synth.pluck(freq, baseT + step * spread, dir === 'up' ? 0.36 : 0.46);
          step++;
        }
      }
    }

    // Render section quick-jump nav
    function renderSectionNav() {
      elSectionNav.innerHTML = sections
        .map(
          (sec, i) => `<button class="sec-pill" data-sec-idx="${i}">${esc(sec.name)} (${sec.start + 1}-${sec.end + 1})</button>`
        )
        .join('');
    }

    // ===== Render Single Measure as Crisp Electronic SVG =====
    function buildMeasureSVG(measure, barIdx, isFirstInRow, isLastInSong) {
      const W = 250;
      const H = 192;
      const leftPad = isFirstInRow ? 34 : 12;
      const rightPad = isLastInSong ? 12 : 8;
      const usableW = W - leftPad - rightPad;

      const staffTop = 58;
      const strGap = 11.5;
      const staffBot = staffTop + 5 * strGap; // 115.5
      const stemBot = staffBot + 24;          // 139.5
      const lyricY = 172;

      const beatToX = (b) => leftPad + (b / beatsPerBar) * usableW + 10;
      const strToY = (s) => staffTop + (s - 1) * strGap;

      let svg = `<svg class="measure-svg" viewBox="0 0 ${W} ${H}" data-bar-svg="${barIdx}">`;

      // Bar number
      svg += `<text x="${isFirstInRow ? 4 : 4}" y="13" class="svg-bar-num">${barIdx + 1}</text>`;

      // Chord labels + mini diagrams above measure
      const mChords = measure.chords || [];
      for (const ch of mChords) {
        const cx = Math.min(W - 36, Math.max(leftPad - 2, beatToX(ch.beat) - 10));
        svg += `<text x="${cx + 16}" y="15" text-anchor="middle" class="svg-chord-label" data-mchord="${esc(ch.name)}">${esc(ch.name)}</text>`;
        // Tiny inline dot grid next to label if space allows
        const def = score.chords[ch.name];
        if (def) {
          const gx = cx;
          const gy = 20;
          const gw = 32;
          const gh = 26;
          const sg = gw / 5;
          const fg = gh / 4;
          const bf = def.baseFret || 1;
          svg += `<g opacity="0.82">`;
          svg += `<line x1="${gx}" y1="${gy}" x2="${gx + gw}" y2="${gy}" stroke="currentColor" stroke-width="${bf === 1 ? 2 : 1}" />`;
          if (bf > 1) {
            svg += `<text x="${gx - 6}" y="${gy + fg}" font-size="7" fill="currentColor">${bf}</text>`;
          }
          for (let f = 1; f <= 4; f++) {
            svg += `<line x1="${gx}" y1="${gy + f * fg}" x2="${gx + gw}" y2="${gy + f * fg}" stroke="currentColor" stroke-opacity="0.3" stroke-width="0.7" />`;
          }
          for (let s = 0; s < 6; s++) {
            const sx = gx + s * sg;
            svg += `<line x1="${sx}" y1="${gy}" x2="${sx}" y2="${gy + gh}" stroke="currentColor" stroke-opacity="0.4" stroke-width="0.7" />`;
            const fr = def.frets[s];
            if (fr > 0) {
              const rel = fr - bf + 1;
              if (rel >= 1 && rel <= 4) {
                svg += `<circle cx="${sx}" cy="${gy + (rel - 0.5) * fg}" r="2.1" fill="currentColor" />`;
              }
            }
          }
          svg += `</g>`;
        }
      }

      // 6 Guitar Strings
      for (let s = 1; s <= 6; s++) {
        const y = strToY(s);
        svg += `<line x1="0" y1="${y}" x2="${W}" y2="${y}" class="svg-staff-line" />`;
      }

      // Left Barline + TAB Clef on first bar of row
      if (isFirstInRow) {
        svg += `<line x1="1" y1="${staffTop}" x2="1" y2="${staffBot}" class="svg-barline" />`;
        svg += `<text x="9" y="${staffTop + 14}" class="svg-tab-clef">T</text>`;
        svg += `<text x="9" y="${staffTop + 32}" class="svg-tab-clef">A</text>`;
        svg += `<text x="9" y="${staffTop + 50}" class="svg-tab-clef">B</text>`;
        if (barIdx === 0) {
          svg += `<text x="22" y="${staffTop + 21}" class="svg-tab-clef">4</text>`;
          svg += `<text x="22" y="${staffTop + 44}" class="svg-tab-clef">4</text>`;
        }
      }

      // Right Barline (or double ending barline)
      if (isLastInSong) {
        svg += `<line x1="${W - 6}" y1="${staffTop}" x2="${W - 6}" y2="${staffBot}" class="svg-barline" />`;
        svg += `<line x1="${W - 1.5}" y1="${staffTop}" x2="${W - 1.5}" y2="${staffBot}" class="svg-barline-end" />`;
      } else {
        svg += `<line x1="${W - 0.8}" y1="${staffTop}" x2="${W - 0.8}" y2="${staffBot}" class="svg-barline" />`;
      }

      // Playhead vertical line
      svg += `<line x1="${leftPad}" y1="${staffTop - 6}" x2="${leftPad}" y2="${stemBot + 6}" class="svg-playhead" id="playhead-${barIdx}" />`;

      // Events (notes, strums, arpeggios, rests)
      const events = measure.events || [];
      const stemXs = [];

      events.forEach((ev, eIdx) => {
        const x = beatToX(ev.b);
        const evId = `${barIdx}-${eIdx}`;

        if (ev.rest) {
          svg += `<g class="tab-event" id="ev-${evId}">`;
          svg += `<rect x="${x - 6}" y="${staffTop + 25}" width="12" height="3.2" fill="var(--text-sec)" rx="1" />`;
          svg += `</g>`;
          return;
        }

        svg += `<g class="tab-event" id="ev-${evId}" data-bar="${barIdx}" data-beat="${ev.b}">`;

        if (ev.strum) {
          const isUp = ev.strum === 'up';
          const isArp = ev.strum === 'arp';
          // In Chinese TAB: down-strum draws arrow from string 6 (bottom) UP to string 1 (top)
          const yTop = staffTop + 1;
          const yBot = staffBot - 1;
          svg += `<rect class="note-halo" x="${x - 7}" y="${yTop - 3}" width="14" height="${yBot - yTop + 6}" rx="7" />`;

          if (isArp) {
            // Wavy arpeggio roll line + upward arrowhead
            let pathD = `M ${x} ${yBot}`;
            const steps = 8;
            const dy = (yBot - yTop - 6) / steps;
            for (let k = 1; k <= steps; k++) {
              const cy = yBot - k * dy;
              const cx = x + (k % 2 === 1 ? -3.2 : 3.2);
              pathD += ` Q ${cx} ${cy + dy * 0.5} ${x} ${cy}`;
            }
            svg += `<path d="${pathD}" class="svg-strum-line" />`;
            svg += `<polygon points="${x},${yTop - 1} ${x - 4},${yTop + 7} ${x + 4},${yTop + 7}" class="svg-strum-head" />`;
          } else if (!isUp) {
            // Down-strum (下扫): bottom -> top arrow
            svg += `<line x1="${x}" y1="${yBot}" x2="${x}" y2="${yTop + 5}" class="svg-strum-line" />`;
            svg += `<polygon points="${x},${yTop - 1} ${x - 4},${yTop + 7} ${x + 4},${yTop + 7}" class="svg-strum-head" />`;
          } else {
            // Up-strum (上扫): top -> bottom arrow
            svg += `<line x1="${x}" y1="${yTop}" x2="${x}" y2="${yBot - 5}" class="svg-strum-line" />`;
            svg += `<polygon points="${x},${yBot + 1} ${x - 4},${yBot - 7} ${x + 4},${yBot - 7}" class="svg-strum-head" />`;
          }

          if (ev.d < 2) {
            svg += `<line x1="${x}" y1="${staffBot + 4}" x2="${x}" y2="${stemBot}" class="svg-stem" />`;
            stemXs.push({ x, b: ev.b, d: ev.d });
          } else {
            svg += `<line x1="${x}" y1="${staffBot + 8}" x2="${x}" y2="${stemBot}" class="svg-stem" />`;
          }
        } else if (Array.isArray(ev.n)) {
          let lowestStr = 1;
          let highestStr = 6;
          for (const note of ev.n) {
            const [s, fret, tech] = note;
            if (s > lowestStr) lowestStr = s;
            if (s < highestStr) highestStr = s;
            const y = strToY(s);
            const label = fret === 'x' ? '×' : String(fret);
            const wBg = label.length >= 2 ? 16 : 11;
            svg += `<rect x="${x - wBg / 2}" y="${y - 6}" width="${wBg}" height="12" class="svg-note-bg" rx="2" />`;
            svg += `<circle class="note-halo" cx="${x}" cy="${y}" r="${label.length >= 2 ? 10 : 8.5}" />`;
            svg += `<text x="${x}" y="${y}" class="svg-note-text">${label}</text>`;

            if (tech) {
              const techY = Math.max(staffTop - 6, y - 10);
              svg += `<text x="${x}" y="${techY}" class="svg-tech-label">${esc(tech)}</text>`;
            }
          }

          // Stem below staff
          const stemStartY = ev.d >= 2 ? staffBot + 8 : staffBot + 3;
          svg += `<line x1="${x}" y1="${stemStartY}" x2="${x}" y2="${stemBot}" class="svg-stem" />`;
          stemXs.push({ x, b: ev.b, d: ev.d });
        }

        svg += `</g>`;
      });

      // Connect eighth-note & sixteenth-note beams per beat group (0-1, 1-2, 2-3, 3-4)
      for (let beat = 0; beat < beatsPerBar; beat++) {
        const group = stemXs.filter((it) => it.b >= beat - 0.001 && it.b < beat + 1 - 0.001 && it.d <= 0.5);
        if (group.length >= 2) {
          const x1 = group[0].x;
          const x2 = group[group.length - 1].x;
          svg += `<line x1="${x1}" y1="${stemBot}" x2="${x2}" y2="${stemBot}" class="svg-beam" />`;
          // 16th-note secondary beams for consecutive 0.25 notes
          for (let k = 0; k < group.length - 1; k++) {
            if (group[k].d <= 0.25 && group[k + 1].d <= 0.25) {
              svg += `<line x1="${group[k].x}" y1="${stemBot - 4.5}" x2="${group[k + 1].x}" y2="${stemBot - 4.5}" class="svg-beam" />`;
            }
          }
        }
      }

      // Lyrics under measure
      if (measure.lyrics) {
        svg += `<text x="${leftPad + 6}" y="${lyricY}" class="svg-lyric">${esc(measure.lyrics)}</text>`;
      }

      svg += '</svg>';
      return svg;
    }

    // ===== Render Full TAB Sheet grouped by Sections & Systems =====
    function renderSheet() {
      const cols = state.colsPerRow;
      let html = '';

      sections.forEach((sec, secIdx) => {
        const isLoopingSec = state.loopRange && state.loopRange[0] === sec.start && state.loopRange[1] === sec.end;
        html += `
          <div class="section-divider" id="sec-${secIdx}">
            <span class="section-divider-tag">${esc(sec.name)}</span>
            <span class="section-divider-line"></span>
            <button class="section-loop-btn ${isLoopingSec ? 'looping' : ''}" data-loop-sec="${secIdx}">
              ${isLoopingSec ? '🔁 循环中' : '🔁 循环本段'}
            </button>
          </div>
        `;

        const secMeasures = [];
        for (let i = sec.start; i <= sec.end; i++) secMeasures.push(i);

        for (let offset = 0; offset < secMeasures.length; offset += cols) {
          const rowBars = secMeasures.slice(offset, offset + cols);
          html += `<div class="tab-system" style="--cols:${rowBars.length}">`;
          rowBars.forEach((barIdx, colIdx) => {
            const m = score.measures[barIdx];
            const inLoop = state.loopRange && barIdx >= state.loopRange[0] && barIdx <= state.loopRange[1];
            html += `<div class="measure-cell ${inLoop ? 'in-loop' : ''}" id="bar-${barIdx}" data-bar-idx="${barIdx}">`;
            html += buildMeasureSVG(m, barIdx, colIdx === 0, barIdx === score.measures.length - 1);
            html += `</div>`;
          });
          html += `</div>`;
        }
      });

      elTabSheet.innerHTML = html;
    }

    // ===== Playback & Real-Time Note Flashing Engine =====
    let playRaf = null;
    let playStartTime = 0;
    let startBeatOffset = 0; // total beat offset from bar 0 beat 0
    let lastScheduledBeat = -1;
    let activeEvIds = new Set();
    let activeBarEl = null;
    let countInTimers = [];

    function clearVisualPlayback() {
      activeEvIds.forEach((id) => {
        const el = document.getElementById(`ev-${id}`);
        if (el) el.classList.remove('is-active');
      });
      activeEvIds.clear();
      if (activeBarEl) {
        activeBarEl.classList.remove('is-playing');
        activeBarEl = null;
      }
      document.querySelectorAll('.chord-ref-item.active-chord').forEach((el) => el.classList.remove('active-chord'));
      elActiveChordHint.textContent = '';
    }

    function stopPlayback() {
      state.playing = false;
      countInTimers.forEach((t) => clearTimeout(t));
      countInTimers = [];
      elCountOverlay.hidden = true;
      if (playRaf) cancelAnimationFrame(playRaf);
      playRaf = null;
      elPlayBtn.textContent = '▶ 开始跟练';
      elPlayBtn.classList.remove('playing');
      clearVisualPlayback();
    }

    function triggerEventSound(barIdx, ev, when) {
      if (!state.guitarSound || ev.rest) return;
      const chordName = getChordAt(barIdx, ev.b);
      if (ev.strum) {
        if (ev.strum === 'arp') playChordStrum(chordName, 'down', when, 0.045);
        else playChordStrum(chordName, ev.strum, when, 0.015);
        return;
      }
      if (Array.isArray(ev.n)) {
        const def = score.chords[chordName];
        for (const [s, fret, tech] of ev.n) {
          let actualFret = 0;
          if (fret === 'x') {
            actualFret = def ? Math.max(0, def.frets[6 - s]) : 0;
          } else {
            actualFret = Number(fret) || 0;
          }
          const isHarm = tech === 'Harm';
          const freq = midiToFreq(OPEN_MIDI[s] + actualFret);
          synth.pluck(freq, when, s >= 5 ? 0.62 : 0.5, isHarm);
        }
      }
    }

    function highlightChord(chordName) {
      document.querySelectorAll('.chord-ref-item').forEach((el) => {
        el.classList.toggle('active-chord', el.dataset.chordRef === chordName);
      });
      elActiveChordHint.textContent = chordName ? `当前和弦：${chordName}` : '';
    }

    function startPlaybackLoop(fromBar) {
      const ctx = synth.ensure();
      state.playing = true;
      state.currentBar = fromBar;
      elPlayBtn.textContent = '⏸ 暂停跟练';
      elPlayBtn.classList.add('playing');

      const secPerBeat = 60 / state.bpm;
      playStartTime = ctx.currentTime;
      startBeatOffset = fromBar * beatsPerBar;
      lastScheduledBeat = startBeatOffset - 0.001;

      const endBar = state.loopRange ? state.loopRange[1] : score.measures.length - 1;
      const startBar = state.loopRange ? state.loopRange[0] : 0;
      const totalEndBeat = (endBar + 1) * beatsPerBar;

      // Track last metronome beat played
      let lastMetroBeat = Math.floor(startBeatOffset) - 1;

      function tick() {
        if (!state.playing) return;
        const now = ctx.currentTime;
        const elapsedBeats = (now - playStartTime) / secPerBeat;
        let curTotalBeat = startBeatOffset + elapsedBeats;

        if (curTotalBeat >= totalEndBeat) {
          if (state.loopRange) {
            playStartTime = now;
            startBeatOffset = startBar * beatsPerBar;
            lastScheduledBeat = startBeatOffset - 0.001;
            lastMetroBeat = Math.floor(startBeatOffset) - 1;
            curTotalBeat = startBeatOffset;
          } else {
            stopPlayback();
            return;
          }
        }

        const curBar = Math.floor(curTotalBeat / beatsPerBar);
        const curBeatInBar = curTotalBeat - curBar * beatsPerBar;

        // Metronome click on integer beats
        const intBeat = Math.floor(curTotalBeat);
        if (state.metronome && intBeat > lastMetroBeat) {
          lastMetroBeat = intBeat;
          synth.click(now, intBeat % beatsPerBar === 0);
        }

        // Schedule guitar audio events slightly ahead (lookahead 0.06s)
        const lookAheadBeats = curTotalBeat + 0.06 / secPerBeat;
        const checkStartBar = Math.max(0, Math.floor(lastScheduledBeat / beatsPerBar));
        const checkEndBar = Math.min(score.measures.length - 1, Math.floor(lookAheadBeats / beatsPerBar));

        for (let bIdx = checkStartBar; bIdx <= checkEndBar; bIdx++) {
          const m = score.measures[bIdx];
          for (const ev of m.events || []) {
            const evGlobalBeat = bIdx * beatsPerBar + ev.b;
            if (evGlobalBeat > lastScheduledBeat && evGlobalBeat <= lookAheadBeats) {
              const when = playStartTime + (evGlobalBeat - startBeatOffset) * secPerBeat;
              triggerEventSound(bIdx, ev, when);
            }
          }
        }
        lastScheduledBeat = lookAheadBeats;

        // Visual: highlight current bar & auto-scroll
        const barEl = document.getElementById(`bar-${curBar}`);
        if (barEl && barEl !== activeBarEl) {
          if (activeBarEl) activeBarEl.classList.remove('is-playing');
          activeBarEl = barEl;
          barEl.classList.add('is-playing');
          state.currentBar = curBar;
          if (state.autoScroll) {
            const rect = barEl.getBoundingClientRect();
            if (rect.top < 95 || rect.bottom > window.innerHeight - 125) {
              barEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
          }
        }

        // Visual: move playhead smoothly across bar
        const ph = document.getElementById(`playhead-${curBar}`);
        if (ph) {
          const isFirst = barEl && barEl.previousElementSibling === null;
          const leftPad = isFirst ? 34 : 12;
          const rightPad = curBar === score.measures.length - 1 ? 12 : 8;
          const usableW = 250 - leftPad - rightPad;
          const x = leftPad + (curBeatInBar / beatsPerBar) * usableW + 10;
          ph.setAttribute('x1', x.toFixed(1));
          ph.setAttribute('x2', x.toFixed(1));
        }

        // Visual: flash currently active note(s) on the exact beat!
        const m = score.measures[curBar];
        const nextActive = new Set();
        (m.events || []).forEach((ev, eIdx) => {
          if (curBeatInBar >= ev.b - 0.03 && curBeatInBar < ev.b + Math.max(0.24, ev.d * 0.92)) {
            nextActive.add(`${curBar}-${eIdx}`);
          }
        });

        activeEvIds.forEach((id) => {
          if (!nextActive.has(id)) {
            const el = document.getElementById(`ev-${id}`);
            if (el) el.classList.remove('is-active');
          }
        });
        nextActive.forEach((id) => {
          if (!activeEvIds.has(id)) {
            const el = document.getElementById(`ev-${id}`);
            if (el) {
              el.classList.remove('is-active');
              void el.getBoundingClientRect(); // force reflow so pulse animation restarts cleanly
              el.classList.add('is-active');
            }
          }
        });
        activeEvIds = nextActive;

        // Visual: update active chord & status
        const activeChord = getChordAt(curBar, curBeatInBar);
        highlightChord(activeChord);
        elDockStatus.textContent = `第 ${curBar + 1} / ${score.measures.length} 小节 · 第 ${Math.floor(curBeatInBar) + 1} 拍 · ${activeChord}`;

        playRaf = requestAnimationFrame(tick);
      }

      playRaf = requestAnimationFrame(tick);
    }

    function beginPractice(fromBar) {
      stopPlayback();
      synth.ensure();
      const targetBar = state.loopRange && (fromBar < state.loopRange[0] || fromBar > state.loopRange[1])
        ? state.loopRange[0]
        : fromBar;

      if (!state.countIn) {
        startPlaybackLoop(targetBar);
        return;
      }

      // 4-beat visual + audio count-in
      const beatMs = (60 / state.bpm) * 1000;
      elCountOverlay.hidden = false;
      elPlayBtn.textContent = '⏸ 取消';
      elPlayBtn.classList.add('playing');

      for (let i = 0; i < 4; i++) {
        const t = setTimeout(() => {
          elCountNum.textContent = String(i + 1);
          elCountNum.style.animation = 'none';
          void elCountNum.offsetWidth;
          elCountNum.style.animation = '';
          synth.click(synth.ctx.currentTime, i === 0);
        }, i * beatMs);
        countInTimers.push(t);
      }
      const goTimer = setTimeout(() => {
        elCountOverlay.hidden = true;
        startPlaybackLoop(targetBar);
      }, 4 * beatMs);
      countInTimers.push(goTimer);
    }

    // ===== Mode & UI Controls =====
    function applyMode(mode) {
      state.mode = mode;
      document.body.classList.toggle('mode-read', mode === 'read');
      document.body.classList.toggle('mode-practice', mode === 'practice');
      elReadBtn.classList.toggle('active', mode === 'read');
      elPracticeBtn.classList.toggle('active', mode === 'practice');
      if (mode === 'read' && state.playing) {
        stopPlayback();
      }
    }

    function updateBpm(newBpm) {
      const wasPlaying = state.playing;
      const bar = state.currentBar;
      state.bpm = Math.max(35, Math.min(110, Math.round(newBpm)));
      elBpmRange.value = String(state.bpm);
      elBpmVal.textContent = `♩=${state.bpm}`;
      if (wasPlaying) {
        stopPlayback();
        startPlaybackLoop(bar);
      }
    }

    elReadBtn.addEventListener('click', () => applyMode('read'));
    elPracticeBtn.addEventListener('click', () => applyMode('practice'));

    elThemeBtn.addEventListener('click', () => {
      state.theme = state.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', state.theme);
      localStorage.setItem('pu_theme', state.theme);
    });

    elChordStrip.addEventListener('click', (e) => {
      const item = e.target.closest('.chord-ref-item');
      if (!item) return;
      const name = item.dataset.chordRef;
      playChordStrum(name, 'down', null, 0.028);
      highlightChord(name);
    });

    elSectionNav.addEventListener('click', (e) => {
      const btn = e.target.closest('.sec-pill');
      if (!btn) return;
      const idx = Number(btn.dataset.secIdx);
      const sec = sections[idx];
      if (!sec) return;
      const el = document.getElementById(`sec-${idx}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      state.currentBar = sec.start;
      if (state.playing) {
        stopPlayback();
        startPlaybackLoop(sec.start);
      }
    });

    elTabSheet.addEventListener('click', (e) => {
      const loopBtn = e.target.closest('.section-loop-btn');
      if (loopBtn) {
        const idx = Number(loopBtn.dataset.loopSec);
        const sec = sections[idx];
        if (!sec) return;
        if (state.loopRange && state.loopRange[0] === sec.start && state.loopRange[1] === sec.end) {
          state.loopRange = null;
          elClearLoopBtn.hidden = true;
        } else {
          state.loopRange = [sec.start, sec.end];
          elClearLoopBtn.hidden = false;
          state.currentBar = sec.start;
        }
        renderSheet();
        if (state.playing && state.loopRange) {
          stopPlayback();
          startPlaybackLoop(state.loopRange[0]);
        }
        return;
      }

      if (state.mode !== 'practice') return;
      const cell = e.target.closest('.measure-cell');
      if (!cell) return;
      const barIdx = Number(cell.dataset.barIdx);
      state.currentBar = barIdx;
      elDockStatus.textContent = `已定位至第 ${barIdx + 1} / ${score.measures.length} 小节`;
      if (state.playing) {
        stopPlayback();
        startPlaybackLoop(barIdx);
      } else {
        // Preview the first beat chord of clicked bar and flash border briefly
        const ch = getChordAt(barIdx, 0);
        playChordStrum(ch, 'down', null, 0.022);
        highlightChord(ch);
        if (activeBarEl) activeBarEl.classList.remove('is-playing');
        activeBarEl = cell;
        cell.classList.add('is-playing');
      }
    });

    elPlayBtn.addEventListener('click', () => {
      if (state.playing || countInTimers.length) {
        stopPlayback();
      } else {
        beginPractice(state.currentBar);
      }
    });

    elRestartBtn.addEventListener('click', () => {
      const startB = state.loopRange ? state.loopRange[0] : 0;
      state.currentBar = startB;
      if (state.playing) {
        stopPlayback();
        startPlaybackLoop(startB);
      } else {
        const el = document.getElementById(`bar-${startB}`);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        elDockStatus.textContent = `第 ${startB + 1} / ${score.measures.length} 小节`;
      }
    });

    elCountInBtn.addEventListener('click', () => {
      state.countIn = !state.countIn;
      elCountInBtn.classList.toggle('active', state.countIn);
    });

    elMetroBtn.addEventListener('click', () => {
      state.metronome = !state.metronome;
      elMetroBtn.classList.toggle('active', state.metronome);
    });

    elSoundBtn.addEventListener('click', () => {
      state.guitarSound = !state.guitarSound;
      elSoundBtn.classList.toggle('active', state.guitarSound);
    });

    elClearLoopBtn.addEventListener('click', () => {
      state.loopRange = null;
      elClearLoopBtn.hidden = true;
      renderSheet();
    });

    elBpmRange.addEventListener('input', () => {
      updateBpm(Number(elBpmRange.value));
    });

    document.querySelectorAll('[data-speed]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mult = Number(btn.dataset.speed);
        updateBpm((score.bpm || 65) * mult);
      });
    });

    // Spacebar play/pause in practice mode
    document.addEventListener('keydown', (e) => {
      if (e.code === 'Space' && state.mode === 'practice' && e.target.tagName !== 'INPUT') {
        e.preventDefault();
        elPlayBtn.click();
      }
    });

    // Responsive columns on resize
    let resizeTimer = null;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        const nextCols = window.innerWidth <= 720 ? 2 : 4;
        if (nextCols !== state.colsPerRow) {
          state.colsPerRow = nextCols;
          renderSheet();
        }
      }, 180);
    });

    // Initial render
    renderChordStrip();
    renderSectionNav();
    renderSheet();
    applyMode('practice');
  };
})();
