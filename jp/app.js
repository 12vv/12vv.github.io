(() => {
  const STORAGE_KEY = 'wudi_lvbaoshu_state_v1';

  const state = {
    data: null,
    units: [],
    allWords: [],
    levelFilter: 'ALL',
    selectedUnitId: null,
    searchQuery: '',
    searchGlobal: true,
    filter: 'all', // all | unmastered | starred | has_exam | has_analysis
    hideKanjiDefault: false,
    hideMeaningsDefault: false,
    expandNotesDefault: false,
    showRomaji: true,
    showFurigana: true,
    studyMode: false,
    // Per-word overrides relative to current defaults
    kanjiRevealed: new Set(),
    meaningRevealed: new Set(),
    notesExpanded: new Set(),
    examRevealed: new Set(),
    // Persistent user progress
    mastered: new Set(),
    starred: new Set(),
    theme: 'light',
    renderLimit: 120,
  };

  // DOM refs
  const $ = (id) => document.getElementById(id);
  const elSidebar = $('sidebar');
  const elOverlay = $('sidebarOverlay');
  const elUnitNav = $('unitNav');
  const elWordList = $('wordList');
  const elSearch = $('searchInput');
  const elScopeBtn = $('searchScopeBtn');
  const elClearSearch = $('clearSearchBtn');
  const elStudyMode = $('studyModeBtn');
  const elToggleRomaji = $('toggleRomajiBtn');
  const elToggleFurigana = $('toggleFuriganaBtn');
  const elToggleKanji = $('toggleAllKanjiBtn');
  const elToggleMeanings = $('toggleAllMeaningsBtn');
  const elKanjiPopover = $('kanjiPopover');
  const elToggleNotes = $('toggleAllNotesBtn');
  const elThemeBtn = $('themeToggleBtn');
  const elUnitCrumbs = $('unitCrumbs');
  const elUnitTitle = $('unitTitle');
  const elUnitSubtitle = $('unitSubtitle');
  const elResultCount = $('resultCount');
  const elPrevUnit = $('prevUnitBtn');
  const elNextUnit = $('nextUnitBtn');
  const elLoadMoreWrap = $('loadMoreWrap');
  const elLoadMoreBtn = $('loadMoreBtn');
  const elStatTotal = $('statTotal');
  const elStatMastered = $('statMastered');
  const elStatStarred = $('statStarred');

  function loadPersisted() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (Array.isArray(saved.mastered)) state.mastered = new Set(saved.mastered);
      if (Array.isArray(saved.starred)) state.starred = new Set(saved.starred);
      if (saved.theme === 'dark' || saved.theme === 'light') state.theme = saved.theme;
      if (saved.selectedUnitId) state.selectedUnitId = saved.selectedUnitId;
    } catch (_) {}
  }

  function savePersisted() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          mastered: Array.from(state.mastered),
          starred: Array.from(state.starred),
          theme: state.theme,
          selectedUnitId: state.selectedUnitId,
        })
      );
    } catch (_) {}
  }

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', state.theme);
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function speakJapanese(text) {
    if (!text || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'ja-JP';
    utter.rate = 0.92;
    const voices = window.speechSynthesis.getVoices();
    const jaVoice = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('ja'));
    if (jaVoice) utter.voice = jaVoice;
    window.speechSynthesis.speak(utter);
  }

  function hasAnnotations(w) {
    return Boolean(
      (w.examples && w.examples.length) ||
        w.synonyms ||
        w.antonyms ||
        w.idioms ||
        w.derivatives ||
        w.analysis ||
        (w.exam && (w.exam.question || w.exam.explanation))
    );
  }

  function getAnnotationTags(w) {
    const tags = [];
    if (w.examples && w.examples.length) tags.push('例');
    if (w.synonyms) tags.push('近');
    if (w.antonyms) tags.push('反');
    if (w.idioms) tags.push('惯');
    if (w.derivatives) tags.push('派');
    if (w.analysis) tags.push('析');
    if (w.exam && (w.exam.question || w.exam.explanation)) tags.push('考题');
    return tags;
  }

  function isKanjiVisible(wordId) {
    if (state.hideKanjiDefault) {
      return state.kanjiRevealed.has(wordId);
    }
    return !state.kanjiRevealed.has(wordId);
  }

  function isMeaningVisible(wordId) {
    if (state.hideMeaningsDefault) {
      return state.meaningRevealed.has(wordId);
    }
    return !state.meaningRevealed.has(wordId);
  }

  function isNotesExpanded(wordId) {
    if (state.expandNotesDefault) {
      return !state.notesExpanded.has(wordId);
    }
    return state.notesExpanded.has(wordId);
  }

  function updateGlobalStats() {
    elStatTotal.textContent = state.allWords.length.toLocaleString();
    elStatMastered.textContent = state.mastered.size.toLocaleString();
    elStatStarred.textContent = state.starred.size.toLocaleString();
  }

  // IME keyboard romaji helper (matches build_vocab.py rules)
  const ROMAJI_DI = {
    きゃ:'kya',きゅ:'kyu',きょ:'kyo',ぎゃ:'gya',ぎゅ:'gyu',ぎょ:'gyo',
    しゃ:'sha',しゅ:'shu',しょ:'sho',しぇ:'she',じゃ:'ja',じゅ:'ju',じょ:'jo',じぇ:'je',
    ちゃ:'cha',ちゅ:'chu',ちょ:'cho',ちぇ:'che',ぢゃ:'dya',ぢゅ:'dyu',ぢょ:'dyo',
    にゃ:'nya',にゅ:'nyu',にょ:'nyo',ひゃ:'hya',ひゅ:'hyu',ひょ:'hyo',
    びゃ:'bya',びゅ:'byu',びょ:'byo',ぴゃ:'pya',ぴゅ:'pyu',ぴょ:'pyo',
    みゃ:'mya',みゅ:'myu',みょ:'myo',りゃ:'rya',りゅ:'ryu',りょ:'ryo',
    ふぁ:'fa',ふぃ:'fi',ふぇ:'fe',ふぉ:'fo',ふゅ:'fyu',
    ゔぁ:'va',ゔぃ:'vi',ゔぇ:'ve',ゔぉ:'vo',てぃ:'thi',でぃ:'dhi',
    うぃ:'wi',うぇ:'we',うぉ:'who',つぁ:'tsa',つぃ:'tsi',つぇ:'tse',つぉ:'tso',
  };
  const ROMAJI_MONO = {
    あ:'a',い:'i',う:'u',え:'e',お:'o',か:'ka',き:'ki',く:'ku',け:'ke',こ:'ko',
    さ:'sa',し:'shi',す:'su',せ:'se',そ:'so',た:'ta',ち:'chi',つ:'tsu',て:'te',と:'to',
    な:'na',に:'ni',ぬ:'nu',ね:'ne',の:'no',は:'ha',ひ:'hi',ふ:'fu',へ:'he',ほ:'ho',
    ま:'ma',み:'mi',む:'mu',め:'me',も:'mo',や:'ya',ゆ:'yu',よ:'yo',
    ら:'ra',り:'ri',る:'ru',れ:'re',ろ:'ro',わ:'wa',を:'wo',
    が:'ga',ぎ:'gi',ぐ:'gu',げ:'ge',ご:'go',ざ:'za',じ:'ji',ず:'zu',ぜ:'ze',ぞ:'zo',
    だ:'da',ぢ:'di',づ:'du',で:'de',ど:'do',ば:'ba',び:'bi',ぶ:'bu',べ:'be',ぼ:'bo',
    ぱ:'pa',ぴ:'pi',ぷ:'pu',ぺ:'pe',ぽ:'po',ゔ:'vu',
    ぁ:'xa',ぃ:'xi',ぅ:'xu',ぇ:'xe',ぉ:'xo',ゃ:'xya',ゅ:'xyu',ょ:'xyo',ゎ:'xwa',っ:'xtu','ー':'-',
  };

  function kanaToRomaji(kana) {
    if (!kana) return '';
    const h = Array.from(kana)
      .map((c) => {
        const o = c.charCodeAt(0);
        return o >= 0x30a1 && o <= 0x30f6 ? String.fromCharCode(o - 0x60) : c;
      })
      .join('');
    let out = '';
    for (let i = 0; i < h.length; i++) {
      const ch = h[i];
      if (ch === 'っ') {
        const nxt = ROMAJI_DI[h.slice(i + 1, i + 3)] || ROMAJI_MONO[h[i + 1]] || '';
        out += nxt && /^[bcdfghjklmpqrstvwxyz]/.test(nxt) ? nxt[0] : 'xtu';
        continue;
      }
      if (ch === 'ん') {
        const nxt = ROMAJI_DI[h.slice(i + 1, i + 3)] || ROMAJI_MONO[h[i + 1]] || (h[i + 1] === 'ん' ? 'nn' : '');
        out += !nxt || /^[aiueoyn-]/.test(nxt) ? 'nn' : 'n';
        continue;
      }
      if (ROMAJI_DI[h.slice(i, i + 2)]) {
        out += ROMAJI_DI[h.slice(i, i + 2)];
        i++;
      } else if (ROMAJI_MONO[ch]) {
        out += ROMAJI_MONO[ch];
      } else {
        out += ch;
      }
    }
    return out;
  }

  function renderRubyToken(surface, reading, compoundCandidate) {
    // Strip matching trailing okurigana so <rt> sits strictly over kanji (e.g. 会っ/あっ -> <ruby>会<rt>あ</rt></ruby>っ)
    let s = surface;
    let r = reading;
    let tail = '';
    while (s.length > 1 && r.length > 1 && s[s.length - 1] === r[r.length - 1]) {
      const last = s[s.length - 1];
      if (!/[\u3040-\u309f]/.test(last)) break;
      tail = last + tail;
      s = s.slice(0, -1);
      r = r.slice(0, -1);
    }
    const inner = r
      ? `<ruby>${escapeHtml(s)}<rt>${escapeHtml(r)}</rt></ruby>${escapeHtml(tail)}`
      : escapeHtml(surface);
    const compAttr = compoundCandidate ? ` data-compound="${escapeHtml(compoundCandidate)}"` : '';
    return `<button type="button" class="kanji-tok" data-surface="${escapeHtml(surface)}" data-reading="${escapeHtml(reading)}"${compAttr} title="点击查询「${escapeHtml(surface)}」读音与释义">${inner}</button>`;
  }

  function renderExampleJp(ex) {
    if (!Array.isArray(ex.tokens) || !ex.tokens.length) {
      return escapeHtml(ex.jp || '');
    }
    return ex.tokens
      .map((tok, idx) => {
        if (typeof tok === 'string') return escapeHtml(tok);
        if (Array.isArray(tok) && tok.length >= 2) {
          const [surf, read] = tok;
          // Check if adjacent token is also a kanji token so compound lookup works (e.g. 運動+会 -> 運動会)
          let comp = '';
          const nextTok = ex.tokens[idx + 1];
          const prevTok = ex.tokens[idx - 1];
          if (Array.isArray(nextTok)) comp = surf + nextTok[0];
          else if (Array.isArray(prevTok)) comp = prevTok[0] + surf;
          return renderRubyToken(surf, read, comp);
        }
        return '';
      })
      .join('');
  }

  function extractKanjiChars(str) {
    return (str || '').replace(/[^\u4e00-\u9fff々]/g, '');
  }

  function lookupInBook(surface, reading, compound) {
    const results = [];
    const seen = new Set();
    const addList = (arr) => {
      if (!arr) return;
      for (const w of arr) {
        if (!seen.has(w.id)) {
          seen.add(w.id);
          results.push(w);
        }
      }
    };

    // 1. Exact kanji surface match (e.g. 公園, 先生, 暑い)
    addList(state.byKanji.get(surface));
    // 2. Adjacent compound match (e.g. 運動会, 喫茶店)
    if (compound) addList(state.byKanji.get(compound));

    // 3. De-inflection / kanji stem match (e.g. 会っ -> 会う, 近く -> 近い, 続き -> 続く)
    const kStem = extractKanjiChars(surface);
    if (kStem && results.length < 4) {
      const stemHits = state.byKanjiStem.get(kStem) || [];
      // Rank stem hits whose kana shares the reading prefix first
      const readPrefix = (reading || '').slice(0, Math.min(2, (reading || '').length));
      const ranked = [...stemHits].sort((a, b) => {
        const aMatch = readPrefix && a.kana.startsWith(readPrefix) ? 1 : 0;
        const bMatch = readPrefix && b.kana.startsWith(readPrefix) ? 1 : 0;
        return bMatch - aMatch;
      });
      addList(ranked.slice(0, 5));
    }

    // 4. Reading match fallback (for words written in kana or alternate kanji)
    if (reading && results.length < 3) {
      addList((state.byKana.get(reading) || []).slice(0, 3));
    }

    return results.slice(0, 5);
  }

  let activeKanjiBtn = null;

  function closeKanjiPopover() {
    elKanjiPopover.hidden = true;
    if (activeKanjiBtn) {
      activeKanjiBtn.classList.remove('active-lookup');
      activeKanjiBtn = null;
    }
  }

  function openKanjiPopover(btn) {
    if (activeKanjiBtn === btn && !elKanjiPopover.hidden) {
      closeKanjiPopover();
      return;
    }
    if (activeKanjiBtn) activeKanjiBtn.classList.remove('active-lookup');
    activeKanjiBtn = btn;
    btn.classList.add('active-lookup');

    const surface = btn.dataset.surface || '';
    const reading = btn.dataset.reading || '';
    const compound = btn.dataset.compound || '';
    const romaji = kanaToRomaji(reading);
    const matches = lookupInBook(surface, reading, compound);

    const matchesHtml = matches.length
      ? `<div class="kp-matches">${matches
          .map(
            (w) => `<div class="kp-match-card">
              <div class="kp-match-top">
                <span class="kp-match-head">${escapeHtml(w.kana)} ${escapeHtml(w.pitch || '')} ${w.kanji ? `【${escapeHtml(w.kanji)}】` : ''}${w.pos ? `<span class="kp-match-pos">(${escapeHtml(w.pos)})</span>` : ''}</span>
              </div>
              <div class="kp-match-meaning">${escapeHtml(w.meaning || '')}</div>
              <div class="kp-match-foot">
                <span class="kp-unit-tag">${escapeHtml(w._unitShort)}</span>
                <button type="button" class="kp-jump-btn" data-jump-word="${escapeHtml(w.id)}">定位词条 →</button>
              </div>
            </div>`
          )
          .join('')}</div>`
      : `<div class="kp-empty">本书 N3–N5 词库未收录该词条，上方已标注其五十音读音与键盘拼写，也可点击下方词典查看详解。</div>`;

    const qEnc = encodeURIComponent(surface);
    elKanjiPopover.innerHTML = `
      <div class="kp-header">
        <div>
          <div class="kp-word-row">
            <span class="kp-surface">${escapeHtml(surface)}</span>
            ${reading ? `<span class="kp-reading">${escapeHtml(reading)}</span>` : ''}
          </div>
          ${romaji ? `<div class="kp-romaji">⌨ ${escapeHtml(romaji)}</div>` : ''}
        </div>
        <div class="kp-head-btns">
          <button type="button" class="kp-icon-btn" data-speak="${escapeHtml(reading || surface)}" title="朗读">🔊</button>
          <button type="button" class="kp-icon-btn" data-close-popover="1" title="关闭">✕</button>
        </div>
      </div>
      ${matchesHtml}
      <div class="kp-ext-links">
        <a class="kp-ext-link" href="https://dict.hjenglish.com/jp/jc/${qEnc}" target="_blank" rel="noopener noreferrer">沪江小D ↗</a>
        <a class="kp-ext-link" href="https://jisho.org/search/${qEnc}" target="_blank" rel="noopener noreferrer">Jisho 词典 ↗</a>
      </div>
    `;

    elKanjiPopover.hidden = false;

    // Position cleanly near the clicked kanji token
    const rect = btn.getBoundingClientRect();
    const popRect = elKanjiPopover.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let left = rect.left;
    if (left + popRect.width > vw - 12) {
      left = Math.max(12, vw - popRect.width - 12);
    }
    let top = rect.bottom + 8;
    if (top + popRect.height > vh - 12) {
      top = Math.max(12, rect.top - popRect.height - 8);
    }
    elKanjiPopover.style.left = `${left}px`;
    elKanjiPopover.style.top = `${top}px`;
  }

  function jumpToWord(wordId) {
    const w = state.wordById.get(wordId);
    if (!w) return;
    closeKanjiPopover();
    state.searchQuery = '';
    elSearch.value = '';
    elClearSearch.hidden = true;
    state.filter = 'all';
    document.querySelectorAll('.filter-pill').forEach((p) => {
      p.classList.toggle('active', p.dataset.filter === 'all');
    });
    state.selectedUnitId = w._unitId;
    state.renderLimit = 300;
    savePersisted();
    renderSidebar();
    renderWords();

    requestAnimationFrame(() => {
      const card = elWordList.querySelector(`.word-card[data-word-id="${CSS.escape(wordId)}"]`);
      if (card) {
        card.scrollIntoView({ behavior: 'smooth', block: 'center' });
        card.classList.add('flash-highlight');
        setTimeout(() => card.classList.remove('flash-highlight'), 2000);
      }
    });
  }

  function updateControlButtons() {
    elStudyMode.classList.toggle('active', state.studyMode);
    elToggleRomaji.classList.toggle('active', state.showRomaji);
    elToggleFurigana.classList.toggle('active', state.showFurigana);
    document.body.classList.toggle('hide-furigana', !state.showFurigana);
    elToggleKanji.classList.toggle('active', state.hideKanjiDefault);
    elToggleKanji.textContent = state.hideKanjiDefault ? '显示汉字' : '隐藏汉字';
    elToggleMeanings.classList.toggle('active', state.hideMeaningsDefault);
    elToggleMeanings.textContent = state.hideMeaningsDefault ? '显示全部释义' : '隐藏全部释义';
    elToggleNotes.classList.toggle('active', state.expandNotesDefault);
    elToggleNotes.textContent = state.expandNotesDefault ? '收起全部注释' : '展开全部注释';
    elScopeBtn.textContent = state.searchGlobal ? '全书' : '本单元';
    elScopeBtn.classList.toggle('global', state.searchGlobal);
  }

  function renderSidebar() {
    const groups = new Map();
    for (const u of state.units) {
      if (state.levelFilter !== 'ALL' && u.level !== state.levelFilter) continue;
      const gKey = `${u.level} ${u.category}`;
      if (!groups.has(gKey)) groups.set(gKey, []);
      groups.get(gKey).push(u);
    }

    let html = '';
    for (const [gName, unitList] of groups.entries()) {
      const totalInGroup = unitList.reduce((acc, u) => acc + u.words.length, 0);
      html += `<div class="nav-group">
        <div class="nav-group-title">
          <span>${escapeHtml(gName)}</span>
          <span class="nav-group-count">${totalInGroup} 词</span>
        </div>
        <div class="nav-unit-list">`;

      for (const u of unitList) {
        const masteredCount = u.words.reduce((acc, w) => acc + (state.mastered.has(w.id) ? 1 : 0), 0);
        const pct = u.words.length ? Math.round((masteredCount / u.words.length) * 100) : 0;
        const activeCls = u.id === state.selectedUnitId && !(state.searchQuery && state.searchGlobal) ? 'active' : '';
        html += `<button class="nav-unit-btn ${activeCls}" data-unit-id="${escapeHtml(u.id)}">
          <span>${escapeHtml(u.unit_name)}</span>
          <span class="nav-unit-meta">
            <span>${u.words.length}</span>
            <span class="mini-progress" title="已掌握 ${masteredCount}/${u.words.length}">
              <span style="width:${pct}%"></span>
            </span>
          </span>
        </button>`;
      }
      html += `</div></div>`;
    }
    elUnitNav.innerHTML = html;
  }

  function getFilteredWords() {
    const q = state.searchQuery.trim().toLowerCase();
    const isGlobalSearch = Boolean(q && state.searchGlobal);
    let source = [];

    if (isGlobalSearch) {
      source = state.allWords;
      if (state.levelFilter !== 'ALL') {
        source = source.filter((w) => w._level === state.levelFilter);
      }
    } else {
      const unit = state.units.find((u) => u.id === state.selectedUnitId) || state.units[0];
      source = unit ? unit.words : [];
    }

    return source.filter((w) => {
      if (state.filter === 'unmastered' && state.mastered.has(w.id)) return false;
      if (state.filter === 'starred' && !state.starred.has(w.id)) return false;
      if (state.filter === 'has_exam' && !(w.exam && w.exam.question)) return false;
      if (state.filter === 'has_analysis' && !w.analysis) return false;

      if (q) {
        const hay = w._searchHay;
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderBanner(filteredCount) {
    const q = state.searchQuery.trim();
    const isGlobalSearch = Boolean(q && state.searchGlobal);
    const unitIdx = state.units.findIndex((u) => u.id === state.selectedUnitId);
    const unit = state.units[unitIdx] || state.units[0];

    if (isGlobalSearch) {
      elUnitCrumbs.textContent = state.levelFilter === 'ALL' ? '全书检索' : `${state.levelFilter} 范围检索`;
      elUnitTitle.textContent = `搜索 “${q}”`;
      elUnitSubtitle.textContent = `在全书共找到 ${filteredCount} 个匹配词条`;
      elPrevUnit.disabled = true;
      elNextUnit.disabled = true;
    } else if (unit) {
      const masteredCount = unit.words.reduce((acc, w) => acc + (state.mastered.has(w.id) ? 1 : 0), 0);
      elUnitCrumbs.textContent = `${unit.level} · ${unit.category} · 书本第 ${unit.pages} 页`;
      elUnitTitle.textContent = `${unit.level} ${unit.category} · ${unit.unit_name}`;
      elUnitSubtitle.textContent = `共 ${unit.words.length} 个词条 · 已掌握 ${masteredCount} 个`;
      elPrevUnit.disabled = unitIdx <= 0;
      elNextUnit.disabled = unitIdx < 0 || unitIdx >= state.units.length - 1;
    }
    elResultCount.textContent = `当前显示 ${filteredCount} 条`;
  }

  function buildNotesHtml(w) {
    const parts = [];

    if (w.examples && w.examples.length) {
      for (const ex of w.examples) {
        const jpHtml = renderExampleJp(ex);
        const zh = escapeHtml(ex.zh || '');
        parts.push(`<div class="note-row">
          <span class="note-badge badge-ex">例</span>
          <div class="note-content example-item">
            <div class="example-jp-line">
              <span class="example-jp">${jpHtml}</span>
              ${ex.jp ? `<button class="mini-speak-btn" data-speak="${escapeHtml(ex.jp)}" title="朗读例句">🔊</button>` : ''}
            </div>
            ${zh ? `<div class="example-zh">${zh}</div>` : ''}
          </div>
        </div>`);
      }
    }

    if (w.synonyms) {
      parts.push(`<div class="note-row">
        <span class="note-badge badge-syn">近</span>
        <div class="note-content">${escapeHtml(w.synonyms)}</div>
      </div>`);
    }

    if (w.antonyms) {
      parts.push(`<div class="note-row">
        <span class="note-badge badge-ant">反</span>
        <div class="note-content">${escapeHtml(w.antonyms)}</div>
      </div>`);
    }

    if (w.idioms) {
      parts.push(`<div class="note-row">
        <span class="note-badge badge-idiom">惯</span>
        <div class="note-content">${escapeHtml(w.idioms)}</div>
      </div>`);
    }

    if (w.derivatives) {
      parts.push(`<div class="note-row">
        <span class="note-badge badge-deriv">派</span>
        <div class="note-content">${escapeHtml(w.derivatives)}</div>
      </div>`);
    }

    if (w.analysis) {
      parts.push(`<div class="note-row">
        <span class="note-badge badge-note">析</span>
        <div class="note-content analysis-text">${escapeHtml(w.analysis)}</div>
      </div>`);
    }

    if (w.exam && (w.exam.question || w.exam.explanation)) {
      const ansShown = state.examRevealed.has(w.id);
      const opts = Array.isArray(w.exam.options) && w.exam.options.length
        ? `<div class="exam-options">${w.exam.options.map((o) => `<span>${escapeHtml(o)}</span>`).join('')}</div>`
        : '';
      parts.push(`<div class="exam-box">
        ${w.exam.question ? `<div class="exam-q"><span class="exam-q-label">考题</span>${escapeHtml(w.exam.question)}</div>` : ''}
        ${opts}
        ${w.exam.explanation ? `
          <button class="exam-ans-toggle" data-action="toggle-exam" data-id="${escapeHtml(w.id)}">
            ${ansShown ? '收起真题解析 ▲' : '点击查看真题解析 ▼'}
          </button>
          <div class="exam-ans-text" ${ansShown ? '' : 'hidden'}>${escapeHtml(w.exam.explanation)}</div>
        ` : ''}
      </div>`);
    }

    return parts.join('');
  }

  function renderWordCard(w, showUnitChip) {
    const kanjiVisible = isKanjiVisible(w.id);
    const meaningVisible = isMeaningVisible(w.id);
    const notesOpen = isNotesExpanded(w.id);
    const hasNotes = hasAnnotations(w);
    const tags = getAnnotationTags(w);
    const mastered = state.mastered.has(w.id);
    const starred = state.starred.has(w.id);
    const speakText = w.kanji ? w.kana : w.kana;

    return `<article class="word-card ${mastered ? 'is-mastered' : ''}" data-word-id="${escapeHtml(w.id)}">
      <div class="word-top">
        <div class="word-head-left">
          ${w.num ? `<span class="word-num">${escapeHtml(w.num)}</span>` : ''}
          ${showUnitChip ? `<span class="word-unit-chip">${escapeHtml(w._unitShort)}</span>` : ''}
          <span class="word-kana">${escapeHtml(w.kana)}</span>
          ${w.pitch ? `<span class="word-pitch" title="声调">${escapeHtml(w.pitch)}</span>` : ''}
          ${w.kanji ? `<button class="word-kanji-btn ${kanjiVisible ? '' : 'masked'}" data-action="toggle-kanji" data-id="${escapeHtml(w.id)}" title="${kanjiVisible ? '点击隐藏汉字' : '点击显示汉字'}">${kanjiVisible ? escapeHtml(w.kanji) : '点击显示汉字'}</button>` : ''}
          ${w.foreign ? `<span class="word-foreign">(${escapeHtml(w.foreign)})</span>` : ''}
          ${w.pos ? `<span class="word-pos">${escapeHtml(w.pos)}</span>` : ''}
        </div>
        <div class="word-actions">
          <button class="word-action-btn" data-speak="${escapeHtml(speakText)}" title="日语朗读">🔊</button>
          <button class="word-action-btn ${starred ? 'active-star' : ''}" data-action="star" data-id="${escapeHtml(w.id)}" title="${starred ? '取消收藏' : '加入收藏'}">${starred ? '★' : '☆'}</button>
          <button class="word-action-btn ${mastered ? 'active-master' : ''}" data-action="master" data-id="${escapeHtml(w.id)}" title="${mastered ? '取消已掌握' : '标记已掌握'}">${mastered ? '✓ 已会' : '✓'}</button>
        </div>
      </div>

      <div class="word-romaji-row" ${state.showRomaji && w.romaji ? '' : 'hidden'}>
        <button class="romaji-pill" data-action="copy-romaji" data-romaji="${escapeHtml(w.romaji || '')}" title="点击复制键盘罗马拼音">
          <span class="romaji-kbd-icon">⌨</span>
          <span class="romaji-val">${escapeHtml(w.romaji || '')}</span>
        </button>
        <span class="romaji-hint">键盘拼写</span>
      </div>

      <div class="word-meaning-row">
        <button class="meaning-toggle ${meaningVisible ? '' : 'masked'}" data-action="toggle-meaning" data-id="${escapeHtml(w.id)}" title="点击隐藏或显示释义">
          <span class="meaning-text">${meaningVisible ? escapeHtml(w.meaning || '（无释义）') : '点击查看中文释义'}</span>
          <span class="meaning-eye">${meaningVisible ? '隐藏' : '展开'}</span>
        </button>

        ${hasNotes ? `
          <button class="notes-trigger ${notesOpen ? 'expanded' : ''}" data-action="toggle-notes" data-id="${escapeHtml(w.id)}">
            <span>${notesOpen ? '收起注释' : '展开注释'}</span>
            <span class="notes-preview-tags">${tags.map((t) => `<span class="mini-tag">${t}</span>`).join('')}</span>
            <span class="chevron">▼</span>
          </button>
        ` : ''}
      </div>

      ${hasNotes ? `<div class="notes-body" ${notesOpen ? '' : 'hidden'}>${notesOpen ? buildNotesHtml(w) : ''}</div>` : ''}
    </article>`;
  }

  function renderWords() {
    const list = getFilteredWords();
    renderBanner(list.length);

    if (!list.length) {
      elWordList.innerHTML = `<div class="empty-state">没有找到符合条件的词条，试试切换筛选条件或搜索其他关键词。</div>`;
      elLoadMoreWrap.hidden = true;
      return;
    }

    const showUnitChip = Boolean(state.searchQuery.trim() && state.searchGlobal);
    const slice = list.slice(0, state.renderLimit);
    elWordList.innerHTML = slice.map((w) => renderWordCard(w, showUnitChip)).join('');
    elLoadMoreWrap.hidden = list.length <= state.renderLimit;
    if (!elLoadMoreWrap.hidden) {
      elLoadMoreBtn.textContent = `加载更多（剩余 ${list.length - state.renderLimit} 条）`;
    }
  }

  function selectUnit(unitId, closeMobile = true) {
    state.selectedUnitId = unitId;
    state.renderLimit = 120;
    if (state.searchQuery && state.searchGlobal) {
      // If user clicks a unit while in global search, switch to that unit
      state.searchQuery = '';
      elSearch.value = '';
      elClearSearch.hidden = true;
    }
    savePersisted();
    renderSidebar();
    renderWords();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (closeMobile) closeSidebar();
  }

  function openSidebar() {
    elSidebar.classList.add('open');
    elOverlay.hidden = false;
  }

  function closeSidebar() {
    elSidebar.classList.remove('open');
    elOverlay.hidden = true;
  }

  function bindEvents() {
    // Level tabs
    document.querySelectorAll('.level-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.level-tab').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.levelFilter = btn.dataset.level;
        renderSidebar();
        if (state.levelFilter !== 'ALL') {
          const cur = state.units.find((u) => u.id === state.selectedUnitId);
          if (!cur || cur.level !== state.levelFilter) {
            const first = state.units.find((u) => u.level === state.levelFilter);
            if (first) state.selectedUnitId = first.id;
          }
        }
        renderWords();
      });
    });

    // Unit navigation
    elUnitNav.addEventListener('click', (e) => {
      const btn = e.target.closest('.nav-unit-btn');
      if (!btn) return;
      selectUnit(btn.dataset.unitId);
    });

    // Prev / Next unit
    elPrevUnit.addEventListener('click', () => {
      const idx = state.units.findIndex((u) => u.id === state.selectedUnitId);
      if (idx > 0) selectUnit(state.units[idx - 1].id, false);
    });
    elNextUnit.addEventListener('click', () => {
      const idx = state.units.findIndex((u) => u.id === state.selectedUnitId);
      if (idx >= 0 && idx < state.units.length - 1) selectUnit(state.units[idx + 1].id, false);
    });

    // Filter pills
    $('filterPills').addEventListener('click', (e) => {
      const pill = e.target.closest('.filter-pill');
      if (!pill) return;
      document.querySelectorAll('.filter-pill').forEach((p) => p.classList.remove('active'));
      pill.classList.add('active');
      state.filter = pill.dataset.filter;
      state.renderLimit = 120;
      renderWords();
    });

    // Search
    let searchTimer = null;
    elSearch.addEventListener('input', () => {
      elClearSearch.hidden = !elSearch.value;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        state.searchQuery = elSearch.value;
        state.renderLimit = 120;
        renderSidebar();
        renderWords();
      }, 120);
    });

    elClearSearch.addEventListener('click', () => {
      elSearch.value = '';
      state.searchQuery = '';
      elClearSearch.hidden = true;
      renderSidebar();
      renderWords();
      elSearch.focus();
    });

    elScopeBtn.addEventListener('click', () => {
      state.searchGlobal = !state.searchGlobal;
      updateControlButtons();
      renderSidebar();
      renderWords();
    });

    // Study mode (hide both meanings & annotations by default)
    elStudyMode.addEventListener('click', () => {
      state.studyMode = !state.studyMode;
      state.hideMeaningsDefault = state.studyMode;
      state.expandNotesDefault = false;
      state.meaningRevealed.clear();
      state.notesExpanded.clear();
      state.examRevealed.clear();
      updateControlButtons();
      renderWords();
    });

    // Romaji toggle
    elToggleRomaji.addEventListener('click', () => {
      state.showRomaji = !state.showRomaji;
      updateControlButtons();
      renderWords();
    });

    // Example furigana toggle
    elToggleFurigana.addEventListener('click', () => {
      state.showFurigana = !state.showFurigana;
      updateControlButtons();
    });

    // Global kanji hide/show
    elToggleKanji.addEventListener('click', () => {
      state.hideKanjiDefault = !state.hideKanjiDefault;
      state.kanjiRevealed.clear();
      updateControlButtons();
      renderWords();
    });

    // Global meaning hide/show
    elToggleMeanings.addEventListener('click', () => {
      state.hideMeaningsDefault = !state.hideMeaningsDefault;
      state.studyMode = state.hideMeaningsDefault && !state.expandNotesDefault;
      state.meaningRevealed.clear();
      updateControlButtons();
      renderWords();
    });

    // Global annotations expand/collapse
    elToggleNotes.addEventListener('click', () => {
      state.expandNotesDefault = !state.expandNotesDefault;
      if (state.expandNotesDefault) state.studyMode = false;
      state.notesExpanded.clear();
      updateControlButtons();
      renderWords();
    });

    // Theme
    elThemeBtn.addEventListener('click', () => {
      state.theme = state.theme === 'dark' ? 'light' : 'dark';
      applyTheme();
      savePersisted();
    });

    // Mobile sidebar
    $('openSidebarBtn').addEventListener('click', openSidebar);
    $('closeSidebarBtn').addEventListener('click', closeSidebar);
    elOverlay.addEventListener('click', closeSidebar);

    // Load more
    elLoadMoreBtn.addEventListener('click', () => {
      state.renderLimit += 120;
      renderWords();
    });

    // Word card delegated actions
    elWordList.addEventListener('click', (e) => {
      const kanjiTok = e.target.closest('.kanji-tok');
      if (kanjiTok) {
        e.stopPropagation();
        openKanjiPopover(kanjiTok);
        return;
      }

      const speakBtn = e.target.closest('[data-speak]');
      if (speakBtn) {
        e.stopPropagation();
        speakJapanese(speakBtn.dataset.speak);
        return;
      }

      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const action = btn.dataset.action;
      const id = btn.dataset.id;
      const card = btn.closest('.word-card');
      const word = state.wordById.get(id);
      if (!word || !card) return;

      if (action === 'copy-romaji') {
        const rom = btn.dataset.romaji || '';
        if (rom && navigator.clipboard) {
          navigator.clipboard.writeText(rom).catch(() => {});
        }
        const valEl = btn.querySelector('.romaji-val');
        const oldText = valEl ? valEl.textContent : rom;
        btn.classList.add('copied');
        if (valEl) valEl.textContent = '已复制 ' + rom;
        setTimeout(() => {
          btn.classList.remove('copied');
          if (valEl) valEl.textContent = oldText;
        }, 900);
        return;
      }

      if (action === 'toggle-kanji') {
        if (state.kanjiRevealed.has(id)) state.kanjiRevealed.delete(id);
        else state.kanjiRevealed.add(id);
        const vis = isKanjiVisible(id);
        btn.classList.toggle('masked', !vis);
        btn.textContent = vis ? word.kanji : '点击显示汉字';
        btn.title = vis ? '点击隐藏汉字' : '点击显示汉字';
        return;
      }

      if (action === 'toggle-meaning') {
        if (state.meaningRevealed.has(id)) state.meaningRevealed.delete(id);
        else state.meaningRevealed.add(id);
        const vis = isMeaningVisible(id);
        btn.classList.toggle('masked', !vis);
        btn.querySelector('.meaning-text').textContent = vis ? (word.meaning || '（无释义）') : '点击查看中文释义';
        btn.querySelector('.meaning-eye').textContent = vis ? '隐藏' : '展开';
      } else if (action === 'toggle-notes') {
        if (state.notesExpanded.has(id)) state.notesExpanded.delete(id);
        else state.notesExpanded.add(id);
        const open = isNotesExpanded(id);
        btn.classList.toggle('expanded', open);
        btn.querySelector('span').textContent = open ? '收起注释' : '展开注释';
        const body = card.querySelector('.notes-body');
        if (body) {
          if (open && !body.innerHTML) {
            body.innerHTML = buildNotesHtml(word);
          }
          body.hidden = !open;
        }
      } else if (action === 'toggle-exam') {
        if (state.examRevealed.has(id)) state.examRevealed.delete(id);
        else state.examRevealed.add(id);
        const shown = state.examRevealed.has(id);
        btn.textContent = shown ? '收起真题解析 ▲' : '点击查看真题解析 ▼';
        const ansEl = btn.nextElementSibling;
        if (ansEl) ansEl.hidden = !shown;
      } else if (action === 'star') {
        if (state.starred.has(id)) state.starred.delete(id);
        else state.starred.add(id);
        const starred = state.starred.has(id);
        btn.classList.toggle('active-star', starred);
        btn.textContent = starred ? '★' : '☆';
        btn.title = starred ? '取消收藏' : '加入收藏';
        savePersisted();
        updateGlobalStats();
      } else if (action === 'master') {
        if (state.mastered.has(id)) state.mastered.delete(id);
        else state.mastered.add(id);
        const mastered = state.mastered.has(id);
        btn.classList.toggle('active-master', mastered);
        btn.textContent = mastered ? '✓ 已会' : '✓';
        btn.title = mastered ? '取消已掌握' : '标记已掌握';
        card.classList.toggle('is-mastered', mastered);
        savePersisted();
        updateGlobalStats();
        renderSidebar();
      }
    });

    // Kanji popover interactions
    elKanjiPopover.addEventListener('click', (e) => {
      const speakBtn = e.target.closest('[data-speak]');
      if (speakBtn) {
        speakJapanese(speakBtn.dataset.speak);
        return;
      }
      if (e.target.closest('[data-close-popover]')) {
        closeKanjiPopover();
        return;
      }
      const jumpBtn = e.target.closest('[data-jump-word]');
      if (jumpBtn) {
        jumpToWord(jumpBtn.dataset.jumpWord);
      }
    });

    document.addEventListener('click', (e) => {
      if (!elKanjiPopover.hidden && !elKanjiPopover.contains(e.target) && !e.target.closest('.kanji-tok')) {
        closeKanjiPopover();
      }
    });

    window.addEventListener('scroll', () => {
      if (!elKanjiPopover.hidden) closeKanjiPopover();
    }, { passive: true });

    // Keyboard shortcuts: `/` search, `Escape` close popover
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !elKanjiPopover.hidden) {
        closeKanjiPopover();
        return;
      }
      if (e.key === '/' && document.activeElement !== elSearch) {
        e.preventDefault();
        elSearch.focus();
      }
    });
  }

  async function init() {
    loadPersisted();
    applyTheme();
    updateControlButtons();
    bindEvents();

    try {
      const res = await fetch('./data/vocab.json');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      state.data = data;
      state.units = data.units || [];
      state.wordById = new Map();
      state.byKanji = new Map();
      state.byKanjiStem = new Map();
      state.byKana = new Map();
      state.allWords = [];

      const pushMap = (map, key, val) => {
        if (!key) return;
        if (!map.has(key)) map.set(key, []);
        map.get(key).push(val);
      };

      for (const u of state.units) {
        const unitShort = `${u.level}${u.category === '惯用句' ? '' : u.category.slice(0, 2)}·${u.unit_name}`;
        for (const w of u.words) {
          w._level = u.level;
          w._unitId = u.id;
          w._unitShort = unitShort;
          w._searchHay = [
            w.num,
            w.kana,
            w.romaji,
            w.kanji,
            w.foreign,
            w.meaning,
            w.synonyms,
            w.antonyms,
            w.idioms,
            w.derivatives,
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          state.wordById.set(w.id, w);
          state.allWords.push(w);

          // Index by exact kanji variants, kanji stem, and kana for instant example lookup
          if (w.kanji) {
            for (const variant of w.kanji.split(/[・/／、]/)) {
              const v = variant.trim();
              if (!v) continue;
              pushMap(state.byKanji, v, w);
              const stem = extractKanjiChars(v);
              if (stem) pushMap(state.byKanjiStem, stem, w);
            }
          }
          if (w.kana) {
            pushMap(state.byKana, w.kana.trim(), w);
          }
        }
      }

      if (!state.selectedUnitId || !state.units.some((u) => u.id === state.selectedUnitId)) {
        state.selectedUnitId = state.units[0]?.id || null;
      }

      updateGlobalStats();
      renderSidebar();
      renderWords();
    } catch (err) {
      elWordList.innerHTML = `<div class="empty-state">加载词库失败：${escapeHtml(err.message)}</div>`;
    }
  }

  init();
})();
