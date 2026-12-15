// 《安河桥》- 宋冬野 (1=G, 4/4, ♩=65) 完整 52 小节电子化六线谱数据
(() => {
  // 常用伴奏织体辅助函数（保持与原谱完全一致）
  const patG_D6 = () => [
    { b: 0,   d: 0.5, n: [[6, 'x']] },
    { b: 0.5, d: 0.5, n: [[4, 'x']] },
    { b: 1,   d: 0.5, n: [[2, 'x']] },
    { b: 1.5, d: 0.5, n: [[3, 'x']] },
    { b: 2,   d: 0.5, n: [[6, 'x']] },
    { b: 2.5, d: 0.5, n: [[4, 'x']] },
    { b: 3,   d: 0.5, n: [[2, 'x']] },
    { b: 3.5, d: 0.5, n: [[3, 'x']] },
  ];

  // 经典 Em 滑音小节 (2 S 4 / 4 S 2 0)
  const patEmSlide = () => [
    { b: 0,   d: 0.5, n: [[6, 'x'], [3, 'x']] },
    { b: 0.5, d: 0.5, n: [[4, 2]] },
    { b: 1,   d: 0.5, n: [[4, 4, 'S']] },
    { b: 1.5, d: 0.5, n: [[3, 'x']] },
    { b: 2,   d: 0.5, n: [[4, 4]] },
    { b: 2.5, d: 0.5, n: [[4, 2, 'S']] },
    { b: 3,   d: 1.0, n: [[4, 0]] },
  ];

  // Cadd9 -> Dadd9 标准分解（末拍 2弦空弦0 过渡）
  const patC_D = () => [
    { b: 0,   d: 0.5, n: [[5, 'x'], [2, 'x']] },
    { b: 0.5, d: 0.5, n: [[4, 'x']] },
    { b: 1,   d: 0.5, n: [[3, 'x']] },
    { b: 1.5, d: 0.5, n: [[2, 'x']] },
    { b: 2,   d: 0.5, n: [[5, 'x'], [2, 'x']] },
    { b: 2.5, d: 0.5, n: [[4, 'x']] },
    { b: 3,   d: 0.5, n: [[3, 'x']] },
    { b: 3.5, d: 0.5, n: [[2, 0]] },
  ];

  // Gadd9 全小节分解
  const patGFull = () => [
    { b: 0,   d: 0.5, n: [[6, 'x']] },
    { b: 0.5, d: 0.5, n: [[4, 'x']] },
    { b: 1,   d: 0.5, n: [[3, 'x']] },
    { b: 1.5, d: 0.5, n: [[4, 'x']] },
    { b: 2,   d: 0.5, n: [[2, 'x']] },
    { b: 2.5, d: 0.5, n: [[4, 'x']] },
    { b: 3,   d: 0.5, n: [[3, 'x']] },
    { b: 3.5, d: 0.5, n: [[4, 'x']] },
  ];

  // Em 休止收尾小节
  const patEmRest = () => [
    { b: 0,   d: 0.5, n: [[6, 'x'], [1, 'x']] },
    { b: 0.5, d: 0.5, n: [[3, 'x']] },
    { b: 1,   d: 0.5, n: [[2, 'x']] },
    { b: 1.5, d: 0.5, n: [[3, 'x']] },
    { b: 2,   d: 1.0, n: [[6, 'x']] },
    { b: 3,   d: 1.0, rest: true },
  ];

  // 副歌 Em -> Dadd9 分解
  const patEm_D = () => [
    { b: 0,   d: 0.5, n: [[6, 'x'], [1, 'x']] },
    { b: 0.5, d: 0.5, n: [[4, 'x']] },
    { b: 1,   d: 0.5, n: [[1, 'x']] },
    { b: 1.5, d: 0.5, n: [[4, 'x']] },
    { b: 2,   d: 0.5, n: [[5, 'x'], [2, 'x']] },
    { b: 2.5, d: 0.5, n: [[4, 'x']] },
    { b: 3,   d: 0.5, n: [[3, 'x']] },
    { b: 3.5, d: 0.5, n: [[2, 'x']] },
  ];

  // 副歌 Cadd9 -> Dadd9 强拍一弦分解
  const patC_D_Chorus = () => [
    { b: 0,   d: 0.5, n: [[5, 'x'], [2, 'x']] },
    { b: 0.5, d: 0.5, n: [[4, 'x']] },
    { b: 1,   d: 0.5, n: [[1, 'x']] },
    { b: 1.5, d: 0.5, n: [[4, 'x']] },
    { b: 2,   d: 0.5, n: [[5, 'x'], [2, 'x']] },
    { b: 2.5, d: 0.5, n: [[4, 'x']] },
    { b: 3,   d: 0.5, n: [[3, 'x']] },
    { b: 3.5, d: 0.5, n: [[2, 0]] },
  ];

  // 后半段扫弦高潮节奏型：↓ (1) | ↓ (0.5) ↓↑ (0.25+0.25) | ↓ (0.5) ↓↑ | ↓ (0.5) ↓↑
  const patStrum = () => [
    { b: 0,    d: 1.0,  strum: 'down' },
    { b: 1,    d: 0.5,  strum: 'down' },
    { b: 1.5,  d: 0.25, strum: 'down' },
    { b: 1.75, d: 0.25, strum: 'up' },
    { b: 2,    d: 0.5,  strum: 'down' },
    { b: 2.5,  d: 0.25, strum: 'down' },
    { b: 2.75, d: 0.25, strum: 'up' },
    { b: 3,    d: 0.5,  strum: 'down' },
    { b: 3.5,  d: 0.25, strum: 'down' },
    { b: 3.75, d: 0.25, strum: 'up' },
  ];

  // 尾奏半音符琶音
  const patArpHalf = () => [
    { b: 0, d: 2.0, strum: 'arp' },
    { b: 2, d: 2.0, strum: 'arp' },
  ];

  window.ANHEQIAO_SCORE = {
    slug: 'anheqiao',
    title: '安河桥',
    artist: '宋冬野',
    key: '1=G',
    timeSig: '4/4',
    beatsPerBar: 4,
    bpm: 65,
    capo: '标准调弦 · 无变调夹',
    chords: {
      // frets 数组顺序: [6弦, 5弦, 4弦, 3弦, 2弦, 1弦]，-1 表示不弹(×)，0 表示空弦(○)
      'Gadd9':  { frets: [3, 0, 0, 2, 0, 3], strumFrets: [3, 2, 0, 2, 0, 3], baseFret: 1 },
      'D6/#F':  { frets: [2, -1, 0, 2, 0, -1], baseFret: 1 },
      'Em':     { frets: [0, 2, 2, 0, 0, 0], baseFret: 1 },
      'Cadd9':  { frets: [-1, 3, 2, 0, 3, 3], baseFret: 1 },
      'Dadd9':  { frets: [-1, 5, 4, 0, 5, 5], strumFrets: [-1, 5, 4, 2, 5, 5], baseFret: 3 },
      'Cmaj7':  { frets: [-1, 3, 2, 0, 0, 0], baseFret: 1 },
      'D':      { frets: [-1, -1, 0, 2, 3, 2], baseFret: 1 },
    },
    measures: [
      // ===== 前奏 Intro (第 1-8 小节) =====
      {
        section: '前奏 Intro',
        chords: [{ beat: 0, name: 'Gadd9' }, { beat: 2, name: 'D6/#F' }],
        events: patG_D6(),
        lyrics: '',
      },
      {
        chords: [{ beat: 0, name: 'Em' }],
        events: patEmSlide(),
        lyrics: '',
      },
      {
        chords: [{ beat: 0, name: 'Cadd9' }, { beat: 2, name: 'Dadd9' }],
        events: patC_D(),
        lyrics: '',
      },
      {
        chords: [{ beat: 0, name: 'Gadd9' }],
        events: [
          { b: 0,   d: 0.5, n: [[6, 'x'], [2, 'x']] },
          { b: 0.5, d: 0.5, n: [[4, 'x']] },
          { b: 1,   d: 0.5, n: [[3, 'x']] },
          { b: 1.5, d: 0.5, n: [[2, 'x']] },
          { b: 2,   d: 0.5, n: [[4, 'x']] },
          { b: 2.5, d: 0.5, n: [[3, 'x']] },
          { b: 3,   d: 0.5, n: [[2, 'x']] },
          { b: 3.5, d: 0.5, n: [[3, 'x']] },
        ],
        lyrics: '',
      },
      {
        chords: [{ beat: 0, name: 'Gadd9' }, { beat: 2, name: 'D6/#F' }],
        events: patG_D6(),
        lyrics: '',
      },
      {
        chords: [{ beat: 0, name: 'Em' }],
        events: patEmSlide(),
        lyrics: '',
      },
      {
        chords: [{ beat: 0, name: 'Cadd9' }, { beat: 2, name: 'Dadd9' }],
        events: patC_D(),
        lyrics: '',
      },
      {
        chords: [{ beat: 0, name: 'Em' }],
        events: patEmRest(),
        lyrics: '',
      },

      // ===== 主歌 A1 (第 9-16 小节) =====
      {
        section: '主歌 A1 · 让我再看你一遍',
        chords: [{ beat: 0, name: 'Gadd9' }, { beat: 2, name: 'D6/#F' }],
        events: patG_D6(),
        lyrics: '让我再看你一遍 从南',
      },
      {
        chords: [{ beat: 0, name: 'Em' }],
        events: patEmSlide(),
        lyrics: '到北              像是',
      },
      {
        chords: [{ beat: 0, name: 'Cadd9' }, { beat: 2, name: 'Dadd9' }],
        events: patC_D(),
        lyrics: '被五环路 蒙住的',
      },
      {
        chords: [{ beat: 0, name: 'Gadd9' }],
        events: patGFull(),
        lyrics: '双眼',
      },
      {
        chords: [{ beat: 0, name: 'Gadd9' }, { beat: 2, name: 'D6/#F' }],
        events: patG_D6(),
        lyrics: '请你再讲一遍关于那',
      },
      {
        chords: [{ beat: 0, name: 'Em' }],
        events: patEmSlide(),
        lyrics: '天                抱着',
      },
      {
        chords: [{ beat: 0, name: 'Cadd9' }, { beat: 2, name: 'Dadd9' }],
        events: patC_D(),
        lyrics: '盒子的姑娘 和擦汗的',
      },
      {
        chords: [{ beat: 0, name: 'Em' }],
        events: [
          { b: 0,   d: 0.5, n: [[6, 'x'], [1, 'x']] },
          { b: 0.5, d: 0.5, n: [[3, 'x']] },
          { b: 1,   d: 0.5, n: [[2, 'x']] },
          { b: 1.5, d: 0.5, n: [[3, 'x']] },
          { b: 2,   d: 0.5, n: [[6, 'x']] },
          { b: 2.5, d: 0.5, n: [[4, 'x']] },
          { b: 3,   d: 0.5, n: [[3, 'x']] },
          { b: 3.5, d: 0.5, n: [[4, 0]] },
        ],
        lyrics: '男人             我知',
      },

      // ===== 副歌 B1 (第 17-24 小节) =====
      {
        section: '副歌 B1 · 我知道那些夏天',
        chords: [{ beat: 0, name: 'Cadd9' }, { beat: 2, name: 'Dadd9' }],
        events: [
          { b: 0,   d: 0.5, n: [[5, 'x'], [2, 'x']] },
          { b: 0.5, d: 0.5, n: [[4, 'x']] },
          { b: 1,   d: 0.5, n: [[2, 'x']] },
          { b: 1.5, d: 0.5, n: [[4, 'x']] },
          { b: 2,   d: 0.5, n: [[5, 'x'], [2, 'x']] },
          { b: 2.5, d: 0.5, n: [[4, 'x']] },
          { b: 3,   d: 0.5, n: [[2, 'x']] },
          { b: 3.5, d: 0.5, n: [[4, 'x']] },
        ],
        lyrics: '道  那些夏天  就像',
      },
      {
        chords: [{ beat: 0, name: 'Em' }, { beat: 2, name: 'Dadd9' }],
        events: patEm_D(),
        lyrics: '青春一样回不来 代替',
      },
      {
        chords: [{ beat: 0, name: 'Cadd9' }, { beat: 2, name: 'Dadd9' }],
        events: patC_D_Chorus(),
        lyrics: '梦想的 也只能是勉为',
      },
      {
        chords: [{ beat: 0, name: 'Gadd9' }],
        events: [
          { b: 0,   d: 0.5, n: [[6, 'x']] },
          { b: 0.5, d: 0.5, n: [[4, 'x']] },
          { b: 1,   d: 0.5, n: [[3, 'x']] },
          { b: 1.5, d: 0.5, n: [[4, 'x']] },
          { b: 2,   d: 0.5, n: [[2, 'x']] },
          { b: 2.5, d: 0.5, n: [[4, 'x']] },
          { b: 3,   d: 0.5, n: [[1, 'x']] },
          { b: 3.5, d: 0.5, n: [[4, 'x']] },
        ],
        lyrics: '其难             我知',
      },
      {
        chords: [{ beat: 0, name: 'Cadd9' }, { beat: 2, name: 'Dadd9' }],
        events: [
          { b: 0,   d: 0.5, n: [[5, 'x'], [2, 'x']] },
          { b: 0.5, d: 0.5, n: [[4, 'x']] },
          { b: 1,   d: 0.5, n: [[1, 'x']] },
          { b: 1.5, d: 0.5, n: [[4, 'x']] },
          { b: 2,   d: 0.5, n: [[5, 'x'], [1, 'x']] },
          { b: 2.5, d: 0.5, n: [[4, 'x']] },
          { b: 3,   d: 0.5, n: [[2, 'x']] },
          { b: 3.5, d: 0.5, n: [[4, 'x']] },
        ],
        lyrics: '道 吹过的牛逼也会随',
      },
      {
        chords: [{ beat: 0, name: 'Em' }, { beat: 2, name: 'Dadd9' }],
        events: patEm_D(),
        lyrics: '青春一笑 了之  让我',
      },
      {
        chords: [{ beat: 0, name: 'Cadd9' }, { beat: 2, name: 'Dadd9' }],
        events: patC_D_Chorus(),
        lyrics: '困在城市里  纪念你',
      },
      {
        chords: [{ beat: 0, name: 'Em' }],
        events: patEmRest(),
        lyrics: '（延音）',
      },

      // ===== 主歌 A2 (第 25-31 小节) =====
      {
        section: '主歌 A2 · 让我再尝一口秋天的酒',
        chords: [{ beat: 0, name: 'Gadd9' }, { beat: 2, name: 'D6/#F' }],
        events: patG_D6(),
        lyrics: '让我再尝一口秋天',
      },
      {
        chords: [{ beat: 0, name: 'Em' }],
        events: patEmSlide(),
        lyrics: '的酒              一直',
      },
      {
        chords: [{ beat: 0, name: 'Cadd9' }, { beat: 2, name: 'Dadd9' }],
        events: patC_D(),
        lyrics: '往南方开  不会',
      },
      {
        chords: [{ beat: 0, name: 'Gadd9' }],
        events: patGFull(),
        lyrics: '太久',
      },
      {
        chords: [{ beat: 0, name: 'Gadd9' }, { beat: 2, name: 'D6/#F' }],
        events: patG_D6(),
        lyrics: '让我再听一遍 最美的',
      },
      {
        chords: [{ beat: 0, name: 'Em' }],
        events: patEmSlide(),
        lyrics: '那一句            你回',
      },
      {
        chords: [{ beat: 0, name: 'Cadd9' }, { beat: 2, name: 'Dadd9' }],
        events: patC_D(),
        lyrics: '家了    我在等你呢',
      },

      // ===== 间奏指弹 Solo (第 32-40 小节) =====
      {
        section: '间奏 Solo · 十二品泛音与击勾弦',
        chords: [{ beat: 0, name: 'Em' }],
        events: [
          { b: 0,    d: 0.5,  n: [[6, 'x'], [1, 'x']] },
          { b: 0.5,  d: 0.5,  n: [[3, 'x']] },
          { b: 1,    d: 0.5,  n: [[2, 'x']] },
          { b: 1.5,  d: 0.5,  n: [[1, 12, 'Harm'], [2, 12]] },
          { b: 2,    d: 0.25, n: [[3, 2]] },
          { b: 2.25, d: 0.25, n: [[3, 4, 'S']] },
          { b: 2.5,  d: 0.5,  n: [[2, 5]] },
          { b: 3,    d: 0.25, n: [[2, 3]] },
          { b: 3.25, d: 0.25, n: [[2, 5, 'H']] },
          { b: 3.5,  d: 0.5,  n: [[2, 3, 'P']] },
        ],
        lyrics: '',
      },
      {
        chords: [{ beat: 0, name: 'Cmaj7' }, { beat: 2, name: 'D' }],
        events: [
          { b: 0,    d: 0.5,  n: [[5, 'x'], [4, 'x']] },
          { b: 0.5,  d: 0.5,  n: [[3, 'x']] },
          { b: 1,    d: 0.5,  n: [[2, 'x']] },
          { b: 1.5,  d: 0.25, n: [[3, 0]] },
          { b: 1.75, d: 0.25, n: [[3, 2, 'H']] },
          { b: 2,    d: 0.5,  n: [[4, 'x'], [3, 'x']] },
          { b: 2.5,  d: 0.5,  n: [[4, 'x']] },
          { b: 3,    d: 0.5,  n: [[1, 0]] },
          { b: 3.5,  d: 0.5,  n: [[1, 3, 'H']] },
        ],
        lyrics: '',
      },
      {
        chords: [{ beat: 0, name: 'Em' }],
        events: [
          { b: 0,    d: 0.25, n: [[6, 'x'], [1, 0]] },
          { b: 0.25, d: 0.25, n: [[1, 3, 'H']] },
          { b: 0.5,  d: 0.5,  n: [[1, 0, 'P']] },
          { b: 1,    d: 0.5,  n: [[2, 'x']] },
          { b: 1.5,  d: 0.5,  n: [[4, 0]] },
          { b: 2,    d: 0.25, n: [[3, 2]] },
          { b: 2.25, d: 0.25, n: [[3, 4, 'S']] },
          { b: 2.5,  d: 0.5,  n: [[2, 5]] },
          { b: 3,    d: 0.25, n: [[2, 3]] },
          { b: 3.25, d: 0.25, n: [[2, 5, 'H']] },
          { b: 3.5,  d: 0.5,  n: [[2, 3, 'P']] },
        ],
        lyrics: '',
      },
      {
        chords: [{ beat: 0, name: 'Cmaj7' }, { beat: 2, name: 'D' }],
        events: [
          { b: 0,    d: 0.5,  n: [[5, 'x'], [4, 'x']] },
          { b: 0.5,  d: 0.5,  n: [[3, 'x']] },
          { b: 1,    d: 0.5,  n: [[2, 0]] },
          { b: 1.5,  d: 0.25, n: [[3, 0]] },
          { b: 1.75, d: 0.25, n: [[3, 2, 'H']] },
          { b: 2,    d: 0.5,  n: [[4, 'x'], [3, 'x']] },
          { b: 2.5,  d: 0.5,  n: [[4, 'x']] },
          { b: 3,    d: 0.5,  n: [[1, 0]] },
          { b: 3.5,  d: 0.5,  n: [[1, 3, 'H']] },
        ],
        lyrics: '',
      },
      {
        chords: [{ beat: 0, name: 'Gadd9' }],
        events: [
          { b: 0,    d: 0.25, n: [[6, 'x'], [1, 0]] },
          { b: 0.25, d: 0.25, n: [[1, 3, 'H']] },
          { b: 0.5,  d: 0.5,  n: [[1, 0, 'P']] },
          { b: 1,    d: 0.5,  n: [[3, 'x']] },
          { b: 1.5,  d: 0.5,  n: [[3, 'x']] },
          { b: 2,    d: 0.5,  n: [[2, 'x']] },
          { b: 2.5,  d: 0.25, n: [[1, 5]] },
          { b: 2.75, d: 0.25, n: [[1, 7, 'S']] },
          { b: 3,    d: 1.0,  n: [[1, 5]] },
        ],
        lyrics: '',
      },
      {
        chords: [{ beat: 0, name: 'Cmaj7' }, { beat: 2, name: 'D' }],
        events: [
          { b: 0,    d: 0.5,  n: [[5, 'x'], [1, 3]] },
          { b: 0.5,  d: 0.5,  n: [[3, 'x']] },
          { b: 1,    d: 0.5,  n: [[2, 'x']] },
          { b: 1.5,  d: 0.5,  n: [[3, 'x']] },
          { b: 2,    d: 0.5,  n: [[4, 'x'], [1, 5]] },
          { b: 2.5,  d: 0.5,  n: [[4, 'x']] },
          { b: 3,    d: 0.5,  n: [[1, 7]] },
          { b: 3.5,  d: 0.5,  n: [[1, 10, 'S']] },
        ],
        lyrics: '',
      },
      {
        chords: [{ beat: 0, name: 'Em' }],
        events: [
          { b: 0,    d: 0.25, n: [[6, 'x'], [1, 7]] },
          { b: 0.25, d: 0.25, n: [[1, 10, 'H']] },
          { b: 0.5,  d: 0.5,  n: [[1, 7, 'P']] },
          { b: 1,    d: 0.5,  n: [[3, 'x']] },
          { b: 1.5,  d: 0.5,  n: [[2, 'x']] },
          { b: 2,    d: 0.5,  n: [[4, 0]] },
          { b: 2.5,  d: 0.25, n: [[1, 10]] },
          { b: 2.75, d: 0.25, n: [[1, 12, 'S']] },
          { b: 3,    d: 0.25, n: [[1, 10]] },
          { b: 3.25, d: 0.25, n: [[1, 12, 'H']] },
          { b: 3.5,  d: 0.5,  n: [[1, 12]] },
        ],
        lyrics: '',
      },
      {
        chords: [{ beat: 0, name: 'Cmaj7' }, { beat: 2, name: 'D' }],
        events: [
          { b: 0,    d: 0.5,  n: [[5, 'x'], [1, 5]] },
          { b: 0.5,  d: 0.5,  n: [[3, 'x']] },
          { b: 1,    d: 0.5,  n: [[2, 'x']] },
          { b: 1.5,  d: 0.5,  n: [[1, 3]] },
          { b: 2,    d: 0.5,  n: [[4, 'x'], [1, 5]] },
          { b: 2.5,  d: 0.5,  n: [[1, 3]] },
          { b: 3,    d: 0.5,  n: [[1, 5]] },
          { b: 3.5,  d: 0.25, n: [[1, 7]] },
          { b: 3.75, d: 0.25, n: [[1, 7]] },
        ],
        lyrics: '',
      },
      {
        chords: [{ beat: 0, name: 'Em' }],
        events: [
          { b: 0,   d: 0.5, n: [[6, 'x'], [1, 'x']] },
          { b: 0.5, d: 0.5, n: [[3, 'x']] },
          { b: 1,   d: 0.5, n: [[2, 'x']] },
          { b: 1.5, d: 0.5, n: [[3, 'x']] },
          { b: 2,   d: 0.5, strum: 'down' },
          { b: 2.5, d: 0.5, strum: 'up' },
          { b: 3,   d: 0.5, strum: 'down' },
          { b: 3.5, d: 0.5, strum: 'up' },
        ],
        lyrics: '                  我知',
      },

      // ===== 扫弦高潮副歌 B2 (第 41-48 小节) =====
      {
        section: '扫弦高潮 · 我知道那些夏天',
        chords: [{ beat: 0, name: 'Cadd9' }, { beat: 2, name: 'Dadd9' }],
        events: patStrum(),
        lyrics: '道  那些夏天  就像',
      },
      {
        chords: [{ beat: 0, name: 'Em' }, { beat: 2, name: 'Dadd9' }],
        events: patStrum(),
        lyrics: '你  一样回不来  我已',
      },
      {
        chords: [{ beat: 0, name: 'Cadd9' }, { beat: 2, name: 'Dadd9' }],
        events: patStrum(),
        lyrics: '不会再对谁  满怀',
      },
      {
        chords: [{ beat: 0, name: 'Gadd9' }],
        events: patStrum(),
        lyrics: '期待             我知',
      },
      {
        chords: [{ beat: 0, name: 'Cadd9' }, { beat: 2, name: 'Dadd9' }],
        events: patStrum(),
        lyrics: '道  这个世界  每天',
      },
      {
        chords: [{ beat: 0, name: 'Em' }, { beat: 2, name: 'Dadd9' }],
        events: patStrum(),
        lyrics: '都有太多遗憾  所以',
      },
      {
        chords: [{ beat: 0, name: 'Cadd9' }, { beat: 2, name: 'Dadd9' }],
        events: patStrum(),
        lyrics: '你好           再',
      },
      {
        chords: [{ beat: 0, name: 'Em' }],
        events: patStrum(),
        lyrics: '见              我知',
      },

      // ===== 尾奏 Outro 琶音收尾 (第 49-52 小节) =====
      {
        section: '尾奏 Outro · 轻柔琶音',
        chords: [{ beat: 0, name: 'Cadd9' }, { beat: 2, name: 'Dadd9' }],
        events: patArpHalf(),
        lyrics: '道  那些夏天  就像',
      },
      {
        chords: [{ beat: 0, name: 'Em' }, { beat: 2, name: 'Dadd9' }],
        events: patArpHalf(),
        lyrics: '青春一样回不来 所以',
      },
      {
        chords: [{ beat: 0, name: 'Cadd9' }, { beat: 2, name: 'Dadd9' }],
        events: patArpHalf(),
        lyrics: '你好           再',
      },
      {
        chords: [{ beat: 0, name: 'Gadd9' }],
        events: [{ b: 0, d: 4.0, strum: 'arp' }],
        lyrics: '见',
      },
    ],
  };
})();
