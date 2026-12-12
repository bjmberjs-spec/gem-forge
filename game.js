/* Glimmerforge — original merge/idle game. All code, art and sound are generated procedurally. */
(() => {
  'use strict';

  // ---------- Platform adapter (CrazyGames SDK v3 only on crazygames domains) ----------
  const Platform = {
    sdk: null, ready: false, adPlaying: false, loaded: false, sdkMute: false,
    init() {
      if (!/crazygames/.test(location.hostname)) return;
      const s = document.createElement('script');
      s.src = 'https://sdk.crazygames.com/crazygames-sdk-v3.js';
      s.onload = async () => {
        try {
          await window.CrazyGames.SDK.init(); this.sdk = window.CrazyGames.SDK; this.ready = true;
          if (this.loaded) { try { this.sdk.game.loadingStop(); } catch (e) {} }
          try {
            const st = this.sdk.game.settings; this.sdkMute = !!(st && st.muteAudio); Sound.apply();
            this.sdk.game.addSettingsChangeListener((ns) => { this.sdkMute = !!(ns && ns.muteAudio); Sound.apply(); });
          } catch (e) {}
        } catch (e) {}
      };
      document.head.appendChild(s);
    },
    loadingStop() { this.loaded = true; try { this.ready && this.sdk.game.loadingStop(); } catch (e) {} },
    gameplayStart() { try { this.ready && this.sdk.game.gameplayStart(); } catch (e) {} },
    gameplayStop() { try { this.ready && this.sdk.game.gameplayStop(); } catch (e) {} },
    happytime() { try { this.ready && this.sdk.game.happytime(); } catch (e) {} }
  };
  Platform.init();

  const store = {
    get(k, d) { try { const v = localStorage.getItem('gemforge_' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('gemforge_' + k, JSON.stringify(v)); } catch (e) {} }
  };

  // ---------- Sound ----------
  const Sound = {
    ctx: null, master: null, muted: store.get('muted', false),
    ensure() {
      if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      this.ctx = new AC(); this.master = this.ctx.createGain(); this.master.connect(this.ctx.destination); this.apply();
    },
    adMute: false,
    apply() { if (this.master) this.master.gain.value = (this.muted || Platform.sdkMute || this.adMute) ? 0 : 0.45; },
    toggle() { this.muted = !this.muted; store.set('muted', this.muted); this.apply(); },
    tone(f, d, type = 'sine', v = 0.2, slide = 0, delay = 0) {
      if (!this.ctx) return;
      const t = this.ctx.currentTime + delay, o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(f, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + d);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g); g.connect(this.master); o.start(t); o.stop(t + d + 0.03);
    },
    spawn() { this.tone(880, 0.08, 'triangle', 0.12); this.tone(1320, 0.06, 'sine', 0.06, 0, 0.04); },
    merge(t) { const b = 330 * Math.pow(2, (t % 12) / 12); this.tone(b, 0.18, 'triangle', 0.2); this.tone(b * 1.5, 0.22, 'sine', 0.12, 0, 0.06); this.tone(b * 2, 0.3, 'sine', 0.08, 0, 0.12); },
    pick() { this.tone(520, 0.04, 'sine', 0.08); },
    buy() { this.tone(660, 0.08, 'square', 0.07); this.tone(990, 0.12, 'square', 0.06, 0, 0.07); },
    deny() { this.tone(160, 0.12, 'sawtooth', 0.07); },
    fanfare() { [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.16, 0, i * 0.09)); },
    over() { [392, 523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.18, 'square', 0.06, 0, i * 0.05)); }
  };

  // ---------- Background music (own calm tune, WebAudio) ----------
  const Music = {
    on: store.get('music', true), step: 0, next: 0,
    toggle() { this.on = !this.on; store.set('music', this.on); },
    tick() {
      const c = Sound.ctx; if (!c || !Sound.master || !this.on || state !== 'play' || Sound.muted || Sound.adMute) { this.next = 0; return; }
      if (!this.next || this.next < c.currentTime) this.next = c.currentTime + 0.05;
      const sd = over > 0 ? 0.16 : 0.24, sc = [0, 3, 5, 7, 10, 12, 15], bassP = [0, 0, 5, 5, 3, 3, -2, -2];
      while (this.next < c.currentTime + 0.4) {
        const st = this.step++, bar = Math.floor(st / 8) % 8, root = 196 * Math.pow(2, bassP[bar] / 12), t0 = this.next;
        const tone = (f, d, type, v) => { const o = c.createOscillator(), gg = c.createGain(); o.type = type; o.frequency.value = f; gg.gain.setValueAtTime(0.0001, t0); gg.gain.exponentialRampToValueAtTime(v, t0 + 0.02); gg.gain.exponentialRampToValueAtTime(0.0001, t0 + d); o.connect(gg); gg.connect(Sound.master); o.start(t0); o.stop(t0 + d + 0.02); };
        if (st % 8 === 0) tone(root / 2, sd * 7, 'sine', 0.08);
        if ((st * 3 + bar) % 4 !== 3) tone(root * 2 * Math.pow(2, sc[(st * 5 + bar) % 7] / 12), sd * 1.6, 'triangle', 0.025);
        this.next += sd;
      }
    }
  };
  setInterval(() => { try { Music.tick(); } catch (e) {} }, 120);

  // ---------- Ads: every reward point in one config (shared module games/_shared/ads.js) ----------
  const Ads = window.Ads || { rewarded: () => Promise.resolve(false), interstitial: () => Promise.resolve(), canShow: () => false, cooldownLeft: () => 0, configure() {}, busy: false };
  Ads.configure({
    noAdsFirstSec: 120, interstitialGapSec: 200,
    placements: {
      offline_x2:    { on: true, dailyLimit: 6 },                     // welcome back: double the offline earnings
      overdrive_now: { on: true, cooldownSec: 300, dailyLimit: 12 },  // start OVERDRIVE right away (x3 income, instant forging)
      free_gem:      { on: true, cooldownSec: 240, dailyLimit: 15 },  // a free gem one tier above your forge
      daily_x2:      { on: true, dailyLimit: 1 }                      // double the daily gift
    }
  });
  Ads.onPause = () => { Platform.adPlaying = true; Sound.adMute = true; Sound.apply(); };
  Ads.onResume = () => { Platform.adPlaying = false; Sound.adMute = false; Sound.apply(); };
  Ads.onMessage = (m) => { toast = { text: m, sub: '', t: 0, tier: 0 }; };

  // ---------- Data ----------
  const GEMS = ['Shard', 'Pebble', 'Quartz', 'Amber', 'Jade', 'Topaz', 'Amethyst', 'Sapphire', 'Emerald', 'Ruby', 'Opal', 'Diamond', 'Star Gem', 'Moon Gem', 'Sun Gem', 'Cosmic Gem'];
  const HUES = [200, 30, 280, 38, 150, 48, 275, 220, 140, 352, 190, 200, 55, 230, 22, 300];
  const MAXT = GEMS.length;
  // ---------- Mines (worlds): a new mine opens after a Remelt once the Cosmic Gem is forged ----------
  const MINES = [
    { name: 'Ember Cave', pre: '', shift: 0, theme: { id: 0, wall: 0xffffff, glow: 0xff8a3a, ember: 0xffa050, slab: 0x8a7888 } },
    { name: 'Frost Grotto', pre: 'Frost', shift: 190, theme: { id: 1, wall: 0x9fc8ff, glow: 0x6ac8ff, ember: 0xbfefff, slab: 0x9ab0c8 } },
    { name: 'Jungle Hollow', pre: 'Leaf', shift: 110, theme: { id: 2, wall: 0xa8e0a0, glow: 0x7aff8a, ember: 0xd8ff8a, slab: 0x7f9a74 } },
    { name: 'Lava Depths', pre: 'Magma', shift: 330, theme: { id: 3, wall: 0xff9a8a, glow: 0xff4a2a, ember: 0xffd04a, slab: 0x8a5a50 } },
    { name: 'Cloud Quarry', pre: 'Cloud', shift: 60, theme: { id: 4, wall: 0xffe8ff, glow: 0xffb0ff, ember: 0xffffff, slab: 0xc8b8d8 } },
    { name: 'Star Mine', pre: 'Star-born', shift: 250, theme: { id: 5, wall: 0xb0a0ff, glow: 0x8a6aff, ember: 0xfff08a, slab: 0x6a6090 } }
  ];
  const REMELT_AT = 12;                       // Diamond: first Remelt possible
  const mineOf = () => MINES[Math.min(MINES.length - 1, S.mine || 0)];
  const gemName = (t, m) => { const M = MINES[m === undefined ? (S.mine || 0) : m]; return (M.pre ? M.pre + ' ' : '') + GEMS[t - 1]; };
  let HUESM = HUES.slice();
  function applyMine() { const sh = mineOf().shift; HUESM = HUES.map(h => (h + sh) % 360); }
  const dustFor = () => S.maxT < REMELT_AT ? 0 : Math.round(Math.pow(2, S.maxT - REMELT_AT + 1) * (1 + (S.mine || 0) * 0.5));
  const dustMul = () => 1 + 0.05 * (S.dust || 0);
  // ---------- Star upgrades: spend stardust (spending never lowers the +5% per ⭐ bonus) ----------
  const STAR = [
    { id: 'shine', name: 'Starshine', desc: '+10% income', base: 2, max: 30 },
    { id: 'quick', name: 'Quick Hands', desc: '-5% forge time', base: 2, max: 10 },
    { id: 'lucky', name: 'Lucky Strike', desc: '+4% chance to forge a better gem', base: 3, max: 10 },
    { id: 'twin', name: 'Twin Spark', desc: '+2% chance a merge jumps 2 steps', base: 5, max: 8 },
    { id: 'kick', name: 'Head Start', desc: 'Start each Remelt with coins', base: 3, max: 10 },
    { id: 'ore', name: 'Rich Vein', desc: 'Start with Better Ore +1', base: 10, max: 3 },
    { id: 'auto', name: 'Little Helper', desc: 'Start with Auto Forge +2', base: 4, max: 5 },
    { id: 'heat', name: 'Hot Coals', desc: 'Overdrive charges 15% faster', base: 3, max: 8 },
    { id: 'long', name: 'Long Blaze', desc: 'Overdrive lasts +2 s', base: 4, max: 6 },
    { id: 'nap', name: 'Night Shift', desc: 'Away earnings +10% and +2 h', base: 3, max: 6 },
    { id: 'gift', name: 'Generous Gift', desc: 'Daily gift +50%', base: 4, max: 4 },
    { id: 'thrift', name: 'Thrifty', desc: 'Forge upgrades 4% cheaper', base: 4, max: 8 }
  ];
  // ---------- Gnome masters: 20 helpers bought with coins, kept forever (also after Remelt), ★1–5 ----------
  // perk: inc (+% income), spd (-% forge time), auto (-% auto-forge time), luck (+% better gem), heat (+% overdrive charge), off (+% away earnings), merge (auto-merge every N s)
  const GNOMES = [
    ['Pebbles', 0xff5a5a, 'inc', 0.05], ['Tink', 0x5aa0ff, 'spd', 0.04], ['Bramble', 0x5ad07a, 'auto', 0.05], ['Fizz', 0xffd25a, 'luck', 0.02],
    ['Ruddy', 0xff8a3a, 'heat', 0.06], ['Snooze', 0x8a7aff, 'off', 0.08], ['Mops', 0xc0c0d0, 'merge', 30], ['Goldie', 0xffc83a, 'inc', 0.08],
    ['Clink', 0x3ad0c8, 'spd', 0.05], ['Moss', 0x6a9a3a, 'auto', 0.06], ['Lucky Lu', 0x3aff8a, 'luck', 0.03], ['Ember Jo', 0xff4a2a, 'heat', 0.08],
    ['Nap Nap', 0x6a6aff, 'off', 0.10], ['Sorty', 0xd8a0ff, 'merge', 22], ['Sparkle', 0xff8ad8, 'inc', 0.10], ['Hammer', 0xa86a3a, 'spd', 0.06],
    ['Whirr', 0x8ae8ff, 'auto', 0.08], ['Clover', 0x2ac05a, 'luck', 0.04], ['Tidy', 0xf0f0f0, 'merge', 15], ['Grand Gnome', 0xb06aff, 'inc', 0.15]
  ].map((a, i) => ({ id: 'g' + i, name: a[0], hat: a[1], perk: a[2], val: a[3], price: Math.round(300 * Math.pow(4, i)) }));
  const PERK_TXT = { inc: '% income', spd: '% faster forging', auto: '% faster auto-forge', luck: '% chance of a better gem', heat: '% faster overdrive', off: '% away earnings' };
  const gst = (g) => ((S && S.gnomes) || {})[g.id] || 0;
  const gnomeVal = (g, st) => g.perk === 'merge' ? Math.max(4, Math.round(g.val / (1 + 0.25 * (st - 1)))) : g.val * (1 + 0.25 * (st - 1));
  const gnomeTxt = (g, st) => g.perk === 'merge' ? 'Merges a pair every ' + gnomeVal(g, st) + ' s' : '+' + Math.round(gnomeVal(g, st) * 100) + PERK_TXT[g.perk];
  const gnomeCost = (g) => { const st = gst(g); return Math.round(g.price * (st ? Math.pow(2.2, st) : 1)); };
  function gperk(kind) { let v = 0; for (const g of GNOMES) { const st = gst(g); if (st && g.perk === kind) v += gnomeVal(g, st); } return v; }
  function mergeEvery() { let best = 0; for (const g of GNOMES) { const st = gst(g); if (st && g.perk === 'merge') { const v = gnomeVal(g, st); best = best ? Math.min(best, v) : v; } } return best; }
  const sl = (id) => ((S && S.star) || {})[id] || 0;
  const starCost = (u) => Math.round(u.base * Math.pow(1.7, sl(u.id)));
  const dustLeft = () => Math.max(0, (S.dust || 0) - (S.dustSpent || 0));
  const mineMul = () => Math.pow(3, S.mine || 0);
  const COLS = 5, ROWS = 6;
  const UPG = [
    { id: 'speed', name: 'Forge Speed', desc: 'Faster forging', base: 25, mul: 2.0, max: 20 },
    { id: 'auto', name: 'Auto Forge', desc: 'Forges by itself', base: 120, mul: 2.3, max: 18 },
    { id: 'quality', name: 'Better Ore', desc: 'Forge higher gems', base: 3000, mul: 18, max: 6 },
    { id: 'polish', name: 'Polish', desc: '+25% income', base: 250, mul: 2.4, max: 40 }
  ];

  let S = load();
  function fresh() { return { grid: Array(COLS * ROWS).fill(0), coins: 0, upg: { speed: 0, auto: 0, quality: 0, polish: 0 }, maxT: 1, heat: 0, total: 0, saved: Date.now(), won: false, mine: 0, minesOpen: 1, dust: 0, dustSpent: 0, star: {}, gnomes: {}, st: { forged: 0, merged: 0, overs: 0, buys: 0, playT: 0 }, dly: null, ach: {}, remelts: 0, album: [0, 0, 0, 0, 0, 0], albumPaid: [0, 0, 0, 0, 0, 0] }; }
  function load() {
    const s = store.get('save', null);
    if (!s || !Array.isArray(s.grid) || s.grid.length !== COLS * ROWS) return fresh();
    const r = Object.assign(fresh(), s);
    if (!Array.isArray(r.album) || r.album.length < 6) r.album = [0, 0, 0, 0, 0, 0];
    if (!Array.isArray(r.albumPaid) || r.albumPaid.length < 6) r.albumPaid = [0, 0, 0, 0, 0, 0];
    r.album[r.mine || 0] = Math.max(r.album[r.mine || 0] || 0, r.maxT || 1);   // migrate: old progress goes into the album
    return r;
  }
  function save() { S.saved = Date.now(); store.set('save', S); }

  const gemIncome = (t) => t <= 0 ? 0 : Math.pow(2.25, t - 1);
  function incomeRate() {
    let r = 0; for (const t of S.grid) r += gemIncome(t);
    return r * baseMul() * (over > 0 ? 3 : 1);
  }
  function baseMul() { return (1 + 0.25 * S.upg.polish) * dustMul() * mineMul() * (1 + 0.1 * sl('shine')) * (1 + gperk('inc')); }
  const forgeCd = () => 2.0 * Math.pow(0.9, S.upg.speed) * Math.pow(0.95, sl('quick')) / (1 + gperk('spd'));
  const autoCd = () => S.upg.auto ? 6 * Math.pow(0.86, S.upg.auto - 1) / (1 + gperk('auto')) : Infinity;
  const spawnTier = () => 1 + S.upg.quality;
  const cost = (u) => Math.round(u.base * Math.pow(u.mul, S.upg[u.id]) * Math.pow(0.96, sl('thrift')));

  function fmt(n) {
    if (n < 1000) return Math.floor(n).toString();
    const u = ['K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp']; let i = -1;
    while (n >= 1000 && i < u.length - 1) { n /= 1000; i++; }
    return (n >= 100 ? n.toFixed(0) : n >= 10 ? n.toFixed(1) : n.toFixed(2)) + u[i];
  }

  // ---------- Canvas & layout ----------
  const cv = document.getElementById('c'), g = cv.getContext('2d');
  let W = 0, H = 0, DPR = 1, UI = 1, cell = 60, bx = 0, by = 0, panel = { x: 0, y: 0, w: 0, h: 0, vertical: true };
  function resize() {
    DPR = Math.min(2, window.devicePixelRatio || 1); W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); g.setTransform(DPR, 0, 0, DPR, 0, 0);
    UI = Math.max(0.75, Math.min(1.25, Math.min(W, H) / 640));
    const top = (W > H * 1.05 ? 96 : 124) * UI;
    if (W > H * 1.05) {           // landscape: board left, panel right
      const pw = Math.min(360 * UI, W * 0.38);
      cell = Math.min((W - pw - 60 * UI) / COLS, (H - top - 110 * UI) / ROWS);
      bx = (W - pw - COLS * cell) / 2; by = top + (H - top - 110 * UI - ROWS * cell) / 2;
      panel = { x: W - pw - 16 * UI, y: top, w: pw, h: H - top - 16 * UI, vertical: true };
    } else {                      // portrait: board top, panel bottom
      const ph = 150 * UI;
      cell = Math.min((W - 24 * UI) / COLS, (H - top - ph - 110 * UI) / ROWS);
      bx = (W - COLS * cell) / 2; by = top + 4 * UI;
      panel = { x: 10 * UI, y: H - ph - 8 * UI, w: W - 20 * UI, h: ph, vertical: false };
    }
  }
  window.addEventListener('resize', resize);

  // ---------- Gem art (cached sprites) ----------
  const sprites = {};
  function gemSprite(t, size, mm) {
    const mi = mm === undefined ? (S.mine || 0) : mm, key = t + '_' + Math.round(size) + '_' + mi;
    if (sprites[key]) return sprites[key];
    const c = document.createElement('canvas'), s = Math.ceil(size * DPR * 1.3); c.width = c.height = s;
    const x = c.getContext('2d'), r = s * 0.36, cx = s / 2, cy = s / 2, h = (HUES[t - 1] + MINES[mi].shift) % 360;
    const sides = [3, 4, 5, 6, 8][(t - 1) % 5] + (t > 10 ? 2 : 0), rot = -Math.PI / 2 + (sides % 2 ? 0 : Math.PI / sides);
    const pts = []; for (let i = 0; i < sides; i++) { const a = rot + i / sides * Math.PI * 2; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r * (t % 3 === 0 ? 0.92 : 1)]); }
    // glow
    const gl = x.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * 1.35);
    gl.addColorStop(0, `hsla(${h},90%,60%,${0.25 + t * 0.02})`); gl.addColorStop(1, `hsla(${h},90%,60%,0)`);
    x.fillStyle = gl; x.beginPath(); x.arc(cx, cy, r * 1.35, 0, Math.PI * 2); x.fill();
    // facets
    const light = t >= 12 ? 70 : 55;
    for (let i = 0; i < sides; i++) {
      const a = pts[i], b = pts[(i + 1) % sides];
      const shade = 30 + ((i * 37) % 40) + (i < sides / 2 ? 15 : 0);
      x.fillStyle = `hsl(${h},${t === 12 ? 15 : 80}%,${Math.min(85, shade + (light - 45))}%)`;
      x.beginPath(); x.moveTo(cx, cy); x.lineTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.closePath(); x.fill();
    }
    // table (inner polygon)
    x.fillStyle = `hsla(${h},70%,${light + 18}%,0.85)`; x.beginPath();
    pts.forEach((p, i) => { const q = [cx + (p[0] - cx) * 0.45, cy + (p[1] - cy) * 0.45]; i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]); }); x.closePath(); x.fill();
    x.strokeStyle = `hsla(${h},60%,92%,0.8)`; x.lineWidth = Math.max(1, s * 0.012);
    x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath(); x.stroke();
    // sparkle
    x.fillStyle = 'rgba(255,255,255,0.9)'; x.beginPath(); x.ellipse(cx - r * 0.3, cy - r * 0.35, r * 0.13, r * 0.06, -0.6, 0, Math.PI * 2); x.fill();
    if (t >= 13) { x.strokeStyle = `hsla(${h + 40},100%,80%,0.7)`; x.lineWidth = s * 0.02; x.beginPath(); x.arc(cx, cy, r * 1.12, 0, Math.PI * 2); x.stroke(); }
    sprites[key] = c; return c;
  }

  // ---------- State ----------
  let state = 'title', forgeT = 0, autoT = 0, over = 0, drag = null, fx = [], floats = [], toast = null, saveT = 0, time = 0, tipShown = store.get('tip', 0);
  let anim = Array(COLS * ROWS).fill(0);   // pop scale per cell

  // offline earnings
  let offline = 0;
  (() => {
    const away = Math.min((8 + 2 * sl('nap')) * 3600, (Date.now() - (S.saved || Date.now())) / 1000);
    if (away > 60) { let r = 0; for (const t of S.grid) r += gemIncome(t); offline = r * baseMul() * away * (0.5 + 0.1 * sl('nap')) * (1 + gperk('off')); }
  })();

  function luckyTier() { const t = spawnTier(); return Math.random() < 0.04 * sl('lucky') + gperk('luck') ? Math.min(MAXT, t + 1) : t; }
  function emptyCells() { const e = []; S.grid.forEach((t, i) => { if (!t) e.push(i); }); return e; }
  function forge(tier) {
    const e = emptyCells(); if (!e.length) return false;
    const i = e[(Math.random() * e.length) | 0]; S.grid[i] = tier; anim[i] = 0.01; Sound.spawn(); stAdd('forged', 1); return true;
  }
  function discover(t) {
    if (t > S.maxT) {
      S.maxT = t; albumMark(t); toast = { text: 'New gem: ' + gemName(t) + '!', sub: '+' + fmt(gemIncome(t)) + '/s each', t: 0, tier: t };
      Sound.fanfare(); Platform.happytime();
      if (t === MAXT && !S.won) { S.won = true; toast.text = 'COSMIC GEM FORGED!'; toast.sub = (S.mine || 0) < MINES.length - 1 ? 'Remelt to open a new mine!' : 'You mastered every mine!'; }
      if (t === REMELT_AT && !S.remelts) setTimeout(() => { toast = { text: 'Remelt unlocked!', sub: 'Tap ⭐ REMELT for stardust: +5% income forever', t: 0, tier: 0 }; }, 2700);
    }
  }
  function albumMark(t) {
    const m = S.mine || 0; if (t <= (S.album[m] || 0)) return;
    S.album[m] = t;
    if (t >= MAXT && !S.albumPaid[m]) { S.albumPaid[m] = 1; const d = 10 * (m + 1); S.dust += d; setTimeout(() => { toast = { text: 'Album page complete!', sub: MINES[m].name + ': +' + d + ' stardust', t: 0, tier: 0 }; Sound.fanfare(); }, 5400); }
  }
  function remelt() {
    const d = dustFor(); if (!d) return;
    const nextMine = S.won && (S.mine || 0) < MINES.length - 1;
    S.dust += d; S.remelts = (S.remelts || 0) + 1;
    if (nextMine) { S.mine = (S.mine || 0) + 1; S.minesOpen = Math.max(S.minesOpen || 1, S.mine + 1); }
    S.grid = Array(COLS * ROWS).fill(0); S.coins = 0; S.upg = { speed: 0, auto: 0, quality: 0, polish: 0 }; S.maxT = 1; S.heat = 0; S.won = false;
    startBonus(); over = 0; forgeT = 0; autoT = 0; anim = Array(COLS * ROWS).fill(0); applyMine(); forge(spawnTier()); forge(spawnTier()); albumMark(spawnTier());
    remeltOpen = false; Sound.fanfare(); Platform.happytime(); save();
    toast = { text: nextMine ? 'Welcome to ' + mineOf().name + '!' : 'Remelted!', sub: '+' + d + ' stardust  •  income x' + (dustMul() * mineMul()).toFixed(dustMul() * mineMul() >= 10 ? 0 : 2), t: 0, tier: 0 };
  }
  function startBonus() {
    S.upg.quality = Math.max(S.upg.quality, sl('ore')); S.upg.auto = Math.max(S.upg.auto, 2 * sl('auto'));
    if (sl('kick')) S.coins += Math.round(150 * Math.pow(4, sl('kick') - 1) * mineMul());
    S.maxT = Math.max(S.maxT, spawnTier());
  }
  // ---------- Daily tasks + awards (rewards in stardust ⭐ and coins) ----------
  const DTASK = [['forged', 'Forge {n} gems', [60, 120, 250]], ['merged', 'Merge {n} times', [40, 80, 160]], ['overs', 'Start Overdrive {n} times', [1, 2, 4]],
    ['buys', 'Buy {n} upgrades or gnomes', [3, 6, 12]], ['playT', 'Forge for {n} minutes', [5, 10, 20]]];
  function dly() {
    const d = new Date().toISOString().slice(0, 10);
    if (!S.dly || S.dly.d !== d) {
      let seed = 7; for (const ch of d) seed = (seed * 31 + ch.charCodeAt(0)) % 100003;
      const r2 = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pool = DTASK.slice(), tasks = [];
      while (tasks.length < 3) { const t = pool.splice(Math.floor(r2() * pool.length), 1)[0]; const n = t[2][Math.floor(r2() * 3)]; tasks.push({ k: t[0], n, p: 0, got: false }); }
      S.dly = { d, tasks, chest: false };
    }
    return S.dly;
  }
  function stAdd(k, v) {
    if (!S.st) S.st = { forged: 0, merged: 0, overs: 0, buys: 0, playT: 0 };
    S.st[k] = (S.st[k] || 0) + v;
    if (state !== 'play') return;
    const D = dly(); for (const t of D.tasks) if (t.k === k && !t.got) t.p = Math.min(t.n, t.p + (k === 'playT' ? v / 60 : v));
    achT += v; if (achT > 3) { achT = 0; checkAch(); }
  }
  const taskCoins = () => Math.max(300, Math.round(incomeRate() * 300 / 10) * 10);
  function claimTask(i) { const t = dly().tasks[i]; if (!t || t.got || t.p < t.n) return; t.got = true; const c = taskCoins(); S.coins += c; S.total += c; Sound.buy(); toast = { text: 'Task done!', sub: '+' + fmt(c) + ' coins', t: 0, tier: 0 }; save(); }
  function claimChest() { const D = dly(); if (D.chest || !D.tasks.every(t => t.got)) return; D.chest = true; S.dust = (S.dust || 0) + 3; Sound.fanfare(); toast = { text: 'Daily chest!', sub: '+3 stardust ⭐ (+15% income forever)', t: 0, tier: 0 }; save(); }
  const albumCount = () => (S.album || []).reduce((a, v) => a + (v || 0), 0);
  const ACHS = [
    ['f1', 'Forge 500 gems', () => S.st.forged >= 500, 1], ['f2', 'Forge 5,000 gems', () => S.st.forged >= 5000, 3], ['f3', 'Forge 50,000 gems', () => S.st.forged >= 50000, 8],
    ['m1', 'Merge 300 times', () => S.st.merged >= 300, 1], ['m2', 'Merge 3,000 times', () => S.st.merged >= 3000, 3], ['m3', 'Merge 30,000 times', () => S.st.merged >= 30000, 8],
    ['t1', 'Find an Amethyst', () => S.maxT >= 7 || (S.remelts || 0) > 0, 1], ['t2', 'Find a Diamond', () => S.maxT >= 12 || (S.remelts || 0) > 0, 2], ['t3', 'Forge the Cosmic Gem', () => S.won || (S.minesOpen || 1) > 1, 5],
    ['o1', 'Overdrive 10 times', () => S.st.overs >= 10, 1], ['o2', 'Overdrive 100 times', () => S.st.overs >= 100, 4],
    ['r1', 'First Remelt', () => (S.remelts || 0) >= 1, 1], ['r2', 'Remelt 5 times', () => (S.remelts || 0) >= 5, 3], ['r3', 'Remelt 20 times', () => (S.remelts || 0) >= 20, 8],
    ['w2', 'Open Frost Grotto', () => (S.minesOpen || 1) >= 2, 3], ['w3', 'Open Jungle Hollow', () => (S.minesOpen || 1) >= 3, 4], ['w4', 'Open Lava Depths', () => (S.minesOpen || 1) >= 4, 5],
    ['w5', 'Open Cloud Quarry', () => (S.minesOpen || 1) >= 5, 6], ['w6', 'Open Star Mine', () => (S.minesOpen || 1) >= 6, 8],
    ['g1', 'Hire 5 gnomes', () => GNOMES.filter(q => gst(q)).length >= 5, 2], ['g2', 'Hire 10 gnomes', () => GNOMES.filter(q => gst(q)).length >= 10, 4], ['g3', 'Hire all 20 gnomes', () => GNOMES.filter(q => gst(q)).length >= 20, 10],
    ['a1', 'Album: 32 gems', () => albumCount() >= 32, 3], ['a2', 'Album: 64 gems', () => albumCount() >= 64, 6], ['a3', 'Album: all 96 gems', () => albumCount() >= 96, 15],
    ['p1', 'Forge for 1 hour', () => S.st.playT >= 3600, 2], ['p2', 'Forge for 10 hours', () => S.st.playT >= 36000, 6]
  ];
  let achT = 0, tasksOpen = false, tasksTab = 0, achScroll = 0;
  function checkAch() {
    if (!S.ach) S.ach = {};
    for (const a of ACHS) if (!S.ach[a[0]] && a[2]()) { S.ach[a[0]] = 1; S.dust = (S.dust || 0) + a[3]; toast = { text: '🏆 ' + a[1], sub: '+' + a[3] + ' stardust ⭐', t: 0, tier: 0 }; Sound.fanfare(); save(); break; }
  }
  const tasksReady = () => { const D = dly(); return D.tasks.some(t => !t.got && t.p >= t.n) || (!D.chest && D.tasks.every(t => t.got)); };
  function drawTasks() {
    g.fillStyle = 'rgba(10,5,20,0.7)'; g.fillRect(0, 0, W, H);
    const w = Math.min(W - 20 * UI, 420 * UI), rh = 46 * UI, vis = Math.max(5, Math.min(ACHS.length, Math.floor((H - 170 * UI) / rh))), h = 110 * UI + vis * rh, x = (W - w) / 2, y = Math.max(10 * UI, (H - h) / 2);
    addBtn('tk_panel', x, y, w, h); rbox(x, y, w, h, 20 * UI, '#2a1a3a', 'rgba(255,210,120,0.6)');
    addBtn('tk_close', x + w - 44 * UI, y + 8 * UI, 34 * UI, 34 * UI); text('✕', x + w - 27 * UI, y + 26 * UI, 18 * UI, 'rgba(255,255,255,0.8)', 900);
    const tw = 120 * UI, th = 30 * UI;
    addBtn('tk_t0', x + 14 * UI, y + 12 * UI, tw, th); rbox(x + 14 * UI, y + 12 * UI, tw, th, 10 * UI, tasksTab === 0 ? '#4ab060' : 'rgba(255,255,255,0.1)'); text('DAILY' + (tasksReady() ? ' •' : ''), x + 14 * UI + tw / 2, y + 12 * UI + th / 2 + 1, 13 * UI, '#fff', 900);
    const nA = Object.keys(S.ach || {}).length;
    addBtn('tk_t1', x + 22 * UI + tw, y + 12 * UI, tw, th); rbox(x + 22 * UI + tw, y + 12 * UI, tw, th, 10 * UI, tasksTab === 1 ? '#c8902a' : 'rgba(255,255,255,0.1)'); text('AWARDS ' + nA + '/' + ACHS.length, x + 22 * UI + tw * 1.5, y + 12 * UI + th / 2 + 1, 12 * UI, '#fff', 900);
    if (tasksTab === 0) {
      const D = dly();
      D.tasks.forEach((t, i) => {
        const ry = y + 60 * UI + i * 66 * UI, txt = DTASK.find(q => q[0] === t.k)[1].replace('{n}', t.n), ready = !t.got && t.p >= t.n;
        rbox(x + 12 * UI, ry, w - 24 * UI, 58 * UI, 12 * UI, 'rgba(255,255,255,0.06)');
        text((t.got ? '✓ ' : '') + txt, x + 24 * UI, ry + 18 * UI, 13.5 * UI, t.got ? '#9dffb5' : '#fff', 800, 'left');
        const pw = w * 0.45; rbox(x + 24 * UI, ry + 34 * UI, pw, 9 * UI, 4 * UI, 'rgba(0,0,0,0.35)'); rbox(x + 24 * UI, ry + 34 * UI, Math.max(9 * UI, pw * t.p / t.n), 9 * UI, 4 * UI, '#4fd8ff');
        text(Math.floor(t.p) + '/' + t.n, x + 30 * UI + pw, ry + 39 * UI, 10.5 * UI, 'rgba(255,255,255,0.7)', 700, 'left');
        const bw = 92 * UI, bh = 34 * UI, bx0 = x + w - 24 * UI - bw, by0 = ry + 12 * UI;
        if (ready) addBtn('tk_c' + i, bx0, by0, bw, bh);
        rbox(bx0, by0, bw, bh, 10 * UI, ready ? '#4ab060' : 'rgba(255,255,255,0.08)');
        text(t.got ? '✓' : ready ? 'CLAIM' : '● ' + fmt(taskCoins()), bx0 + bw / 2, by0 + bh / 2 + 1, 12.5 * UI, ready ? '#fff' : 'rgba(255,255,255,0.5)', 900);
      });
      const cy = y + 60 * UI + 3 * 66 * UI + 6 * UI, all = D.tasks.every(t => t.got), cw = Math.min(w - 40 * UI, 280 * UI), ch = 44 * UI, can = all && !D.chest;
      if (can) addBtn('tk_chest', (W - cw) / 2, cy, cw, ch);
      rbox((W - cw) / 2, cy, cw, ch, 14 * UI, can ? '#ff8a3a' : 'rgba(255,255,255,0.08)');
      text(D.chest ? 'Chest opened — see you tomorrow!' : '🎁 Daily chest: +3 ⭐', W / 2, cy + ch / 2 + 1, 14 * UI, can ? '#2a1206' : 'rgba(255,255,255,0.55)', 900);
      return;
    }
    achScroll = Math.max(0, Math.min(ACHS.length - vis, achScroll));
    for (let k = 0; k < vis; k++) {
      const a = ACHS[k + achScroll]; if (!a) break; const got = !!(S.ach || {})[a[0]], ry = y + 54 * UI + k * rh;
      text((got ? '✓ ' : '• ') + a[1], x + 22 * UI, ry + rh / 2, 13 * UI, got ? '#9dffb5' : '#fff', 800, 'left');
      text('⭐ ' + a[3], x + w - 22 * UI, ry + rh / 2, 13 * UI, got ? 'rgba(255,226,122,0.45)' : '#ffe27a', 900, 'right');
    }
    const bw = 60 * UI, bh = 28 * UI, by0 = y + h - bh - 10 * UI;
    addBtn('tk_up', W / 2 - bw - 6 * UI, by0, bw, bh); rbox(W / 2 - bw - 6 * UI, by0, bw, bh, 10 * UI, 'rgba(255,255,255,0.12)'); text('▲', W / 2 - bw / 2 - 6 * UI, by0 + bh / 2, 14 * UI);
    addBtn('tk_dn', W / 2 + 6 * UI, by0, bw, bh); rbox(W / 2 + 6 * UI, by0, bw, bh, 10 * UI, 'rgba(255,255,255,0.12)'); text('▼', W / 2 + bw / 2 + 6 * UI, by0 + bh / 2, 14 * UI);
  }
  function buyGnome(id) {
    const gn = GNOMES.find(q => q.id === id); if (!gn) return;
    const st = gst(gn); if (st >= 5) { Sound.deny(); return; }
    const c = gnomeCost(gn); if (S.coins < c) { Sound.deny(); return; }
    const gi = GNOMES.indexOf(gn); if (!st && gi > 0 && !gst(GNOMES[gi - 1])) { Sound.deny(); return; }
    S.coins -= c; S.gnomes = S.gnomes || {}; S.gnomes[id] = st + 1; stAdd('buys', 1); Sound.buy(); save();
    toast = { text: st ? gn.name + ' ★' + (st + 1) : gn.name + ' joined the forge!', sub: gnomeTxt(gn, st + 1), t: 0, tier: 0 };
  }
  function buyStar(id) {
    const u = STAR.find(q => q.id === id); if (!u) return;
    if (sl(id) >= u.max) { Sound.deny(); return; }
    const c = starCost(u); if (dustLeft() < c) { Sound.deny(); return; }
    S.dustSpent = (S.dustSpent || 0) + c; S.star = S.star || {}; S.star[id] = sl(id) + 1;
    if (id === 'ore') { S.upg.quality = Math.max(S.upg.quality, sl('ore')); S.maxT = Math.max(S.maxT, spawnTier()); }
    if (id === 'auto') S.upg.auto = Math.max(S.upg.auto, 2 * sl('auto'));
    Sound.buy(); save();
  }
  function goMine(m) {   // revisit an opened mine (keeps the stardust; board restarts)
    if (m === (S.mine || 0) || m >= (S.minesOpen || 1)) return;
    S.mine = m; S.grid = Array(COLS * ROWS).fill(0); S.coins = 0; S.upg = { speed: 0, auto: 0, quality: 0, polish: 0 }; S.maxT = 1; S.won = false; S.heat = 0;
    startBonus(); anim = Array(COLS * ROWS).fill(0); applyMine(); forge(spawnTier()); forge(spawnTier()); albumOpen = false; save();
  }
  let remeltOpen = false, albumOpen = false, mineConfirm = -1, starOpen = false, starScroll = 0, gnomeOpen = false, gnomeScroll = 0, gnomeT = 0;
  applyMine();
  function cellAt(x, y) {
    const c = Math.floor((x - bx) / cell), r = Math.floor((y - by) / cell);
    if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return -1; return r * COLS + c;
  }
  const cellCenter = (i) => [bx + (i % COLS + 0.5) * cell, by + (Math.floor(i / COLS) + 0.5) * cell];

  // ---------- Input ----------
  let buttons = [];
  function addBtn(id, x, y, w, h, extra = {}) { buttons.push({ id, x, y, w, h, ...extra }); }
  function hit(x, y) { for (let i = buttons.length - 1; i >= 0; i--) { const b = buttons[i]; if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b; } return null; }
  function pos(e) { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }

  cv.addEventListener('pointerdown', (e) => {
    Sound.ensure(); const [x, y] = pos(e);
    try { cv.setPointerCapture(e.pointerId); } catch (er) {}
    const b = hit(x, y);
    if (b) { press(b); return; }
    if (state !== 'play' || bonusOpen || remeltOpen || albumOpen || starOpen || gnomeOpen || tasksOpen || offline > 0) return;
    const i = cellAt(x, y);
    if (i >= 0 && S.grid[i]) { drag = { from: i, t: S.grid[i], x, y, ox: x, oy: y }; S.grid[i] = 0; Sound.pick(); }
  });
  cv.addEventListener('pointermove', (e) => { if (!drag) return; const [x, y] = pos(e); drag.x = x; drag.y = y; });
  cv.addEventListener('pointerup', (e) => {
    if (!drag) return; const [x, y] = pos(e);
    const d = drag; drag = null;
    let to = cellAt(x, y);
    if (to < 0) to = d.from;
    if (Math.hypot(x - d.ox, y - d.oy) < 8) to = d.from;
    if (to === d.from) { S.grid[d.from] = d.t; return; }
    const t2 = S.grid[to];
    if (!t2) { S.grid[to] = d.t; }
    else if (t2 === d.t && d.t < MAXT) { merge(to, d.t); }
    else { S.grid[d.from] = t2; S.grid[to] = d.t; anim[d.from] = 0.5; }
  });
  cv.addEventListener('pointercancel', () => { if (drag) { S.grid[drag.from] = drag.t; drag = null; } });
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') { e.preventDefault(); if (state === 'play') tryForge(); else if (state === 'title') start(); }
    if (e.code === 'KeyM') Sound.toggle();
    if (e.code === 'KeyA' && state === 'play') autoMerge();
  });

  function merge(i, t) {
    let nt = t + 1; if (nt < MAXT && Math.random() < 0.02 * sl('twin')) { nt++; floats.push({ x: cellCenter(i)[0], y: cellCenter(i)[1] - cell * 0.4, t: 0, s: 'TWIN SPARK!' }); }
    S.grid[i] = nt; anim[i] = 0.01; Sound.merge(nt); stAdd('merged', 1); if (nt > t + 1) discover(t + 1); discover(nt);
    const [cx, cy] = cellCenter(i);
    for (let k = 0; k < 14; k++) { const a = Math.random() * Math.PI * 2, s = (60 + Math.random() * 120) * UI; fx.push({ x: cx, y: cy, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, h: HUES[t] }); }
    if (over <= 0) { S.heat = Math.min(1, S.heat + (0.035 + t * 0.006) * (1 + 0.15 * sl('heat') + gperk('heat'))); if (S.heat >= 1) { stAdd('overs', 1); over = 12 + 2 * sl('long'); S.heat = 0; Sound.over(); toast = { text: 'OVERDRIVE!', sub: 'x3 income, instant forging', t: 0, tier: 0 }; } }
  }
  function autoMerge() {   // keyboard helper: merge the first matching pair
    for (let a = 0; a < S.grid.length; a++) for (let b = a + 1; b < S.grid.length; b++) if (S.grid[a] && S.grid[a] === S.grid[b] && S.grid[a] < MAXT) { const t = S.grid[a]; S.grid[a] = 0; merge(b, t); return; }
  }
  function tryForge() {
    if (forgeT > 0 && over <= 0) { Sound.deny(); return; }
    if (forge(luckyTier())) forgeT = over > 0 ? 0.15 : forgeCd(); else { Sound.deny(); toast = { text: 'Board full!', sub: 'Merge gems to make room', t: 0, tier: 0 }; }
  }
  function press(b) {
    if (b.id === 'mute') { Sound.toggle(); return; }
    if (b.id === 'gfx') { const Lq = ['auto', 'low', 'med', 'high']; window.Forge3D.setQ(Lq[(Lq.indexOf(window.Forge3D.gfx) + 1) % 4]); return; }
    if (b.id === 'start') { start(); return; }
    if (b.id === 'collect') { S.coins += offline; S.total += offline; offline = 0; Sound.buy(); return; }
    if (b.id === 'off_x2') { const amt = offline; Ads.rewarded('offline_x2').then(ok => { if (!ok || offline <= 0) return; S.coins += amt * 2; S.total += amt * 2; offline = 0; Sound.fanfare(); save(); }); return; }
    if (b.id === 'bonus') { bonusOpen = !bonusOpen; remeltOpen = albumOpen = starOpen = gnomeOpen = tasksOpen = false; return; }
    if (b.id === 'remelt') { remeltOpen = !remeltOpen; bonusOpen = albumOpen = starOpen = gnomeOpen = tasksOpen = false; return; }
    if (b.id === 'album') { albumOpen = !albumOpen; bonusOpen = remeltOpen = starOpen = gnomeOpen = tasksOpen = false; mineConfirm = -1; return; }
    if (b.id === 'rm_close') { remeltOpen = false; return; }
    if (b.id === 'rm_go') { remelt(); return; }
    if (b.id === 'al_close') { albumOpen = false; return; }
    if (b.id.startsWith('al_m')) { const m = +b.id.slice(4); if (mineConfirm === m) goMine(m); else mineConfirm = m; return; }
    if (b.id === 'stars') { starOpen = !starOpen; bonusOpen = remeltOpen = albumOpen = gnomeOpen = tasksOpen = false; return; }
    if (b.id === 'tasks') { tasksOpen = !tasksOpen; bonusOpen = remeltOpen = albumOpen = starOpen = gnomeOpen = false; if (tasksOpen) tasksTab = tasksReady() ? 0 : tasksTab; return; }
    if (b.id === 'tk_close') { tasksOpen = false; return; }
    if (b.id === 'tk_t0') { tasksTab = 0; return; } if (b.id === 'tk_t1') { tasksTab = 1; return; }
    if (b.id === 'tk_up') { achScroll = Math.max(0, achScroll - 5); return; } if (b.id === 'tk_dn') { achScroll += 5; return; }
    if (b.id.startsWith('tk_c') && b.id !== 'tk_chest' && b.id !== 'tk_close') { claimTask(+b.id.slice(4)); return; }
    if (b.id === 'tk_chest') { claimChest(); return; }
    if (b.id === 'tk_panel') return;
    if (b.id === 'music') { Music.toggle(); return; }
    if (b.id === 'gnomes') { gnomeOpen = !gnomeOpen; bonusOpen = remeltOpen = albumOpen = starOpen = tasksOpen = false; return; }
    if (b.id === 'gn_close') { gnomeOpen = false; return; }
    if (b.id === 'gn_up') { gnomeScroll = Math.max(0, gnomeScroll - 4); return; }
    if (b.id === 'gn_dn') { gnomeScroll += 4; return; }
    if (b.id.startsWith('gn_b_')) { buyGnome(b.id.slice(5)); return; }
    if (b.id === 'gn_panel') return;
    if (b.id === 'st_close') { starOpen = false; return; }
    if (b.id === 'st_up') { starScroll = Math.max(0, starScroll - 1); return; }
    if (b.id === 'st_dn') { starScroll++; return; }
    if (b.id.startsWith('st_b_')) { buyStar(b.id.slice(5)); return; }
    if (b.id === 'rm_panel' || b.id === 'al_panel' || b.id === 'st_panel') return;
    if (b.id === 'bx_close') { bonusOpen = false; return; }
    if (b.id === 'b_daily') { dailyCheck(); if (S.daily.claimed) return; S.daily.claimed = true; S.daily.amt = dailyAmount(); S.coins += S.daily.amt; S.total += S.daily.amt; Sound.buy(); toast = { text: 'Daily gift!', sub: '+' + fmt(S.daily.amt) + ' coins', t: 0, tier: 0 }; save(); return; }
    if (b.id === 'b_daily2') { Ads.rewarded('daily_x2').then(ok => { if (!ok) return; dailyCheck(); if (S.daily.doubled) return; S.daily.doubled = true; const a = S.daily.amt || dailyAmount(); S.coins += a; S.total += a; Sound.fanfare(); toast = { text: 'Gift doubled!', sub: '+' + fmt(a) + ' coins', t: 0, tier: 0 }; save(); }); return; }
    if (b.id === 'b_over') { if (over > 0) return; Ads.rewarded('overdrive_now').then(ok => { if (!ok) return; stAdd('overs', 1); over = 12; S.heat = 0; Sound.over(); bonusOpen = false; toast = { text: 'OVERDRIVE!', sub: 'x3 income, instant forging', t: 0, tier: 0 }; }); return; }
    if (b.id === 'b_gem') { if (!emptyCells().length) { Sound.deny(); toast = { text: 'Board full!', sub: 'Merge gems to make room', t: 0, tier: 0 }; return; } Ads.rewarded('free_gem').then(ok => { if (!ok) return; const tr = Math.min(MAXT, spawnTier() + 1); if (forge(tr)) { discover(tr); bonusOpen = false; } save(); }); return; }
    if (bonusOpen || remeltOpen || albumOpen || starOpen || gnomeOpen || tasksOpen) return;
    if (state !== 'play') return;
    if (b.id === 'forge') tryForge();
    else if (b.id.startsWith('u_')) {
      const u = UPG.find(q => q.id === b.id.slice(2));
      if (S.upg[u.id] >= u.max) { Sound.deny(); return; }
      const c = cost(u);
      if (S.coins >= c) { S.coins -= c; S.upg[u.id]++; stAdd('buys', 1); Sound.buy(); save(); } else Sound.deny();
    }
  }
  function dailyCheck() { const d = new Date().toISOString().slice(0, 10); if (!S.daily || S.daily.d !== d) S.daily = { d, claimed: false, doubled: false, amt: 0 }; }
  function dailyAmount() { return Math.max(200, Math.round(incomeRate() * 180 * (1 + 0.5 * sl('gift')) / 10) * 10); }
  let bonusOpen = false;
  function start() { state = 'play'; Platform.gameplayStart(); if (!S.grid.some(t => t)) { forge(1); forge(1); } }

  // ---------- Update ----------
  function update(dt) {
    time += dt;
    for (let i = 0; i < anim.length; i++) if (anim[i] > 0) { anim[i] += dt * 4; if (anim[i] >= 1) anim[i] = 0; }
    for (let i = fx.length - 1; i >= 0; i--) { const p = fx[i]; p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.92; p.vy *= 0.92; if (p.t > 0.6) fx.splice(i, 1); }
    for (let i = floats.length - 1; i >= 0; i--) { floats[i].t += dt; if (floats[i].t > 1) floats.splice(i, 1); }
    if (toast) { toast.t += dt; if (toast.t > 2.6) toast = null; }
    if (state !== 'play') return;
    const inc = incomeRate(); S.coins += inc * dt; S.total += inc * dt;
    forgeT = Math.max(0, forgeT - dt);
    if (over > 0) { over -= dt; }
    if (S.upg.auto) { autoT += dt; const cd = over > 0 ? 0.4 : autoCd(); if (autoT >= cd) { autoT = 0; forge(luckyTier()); } }
    S.heat = Math.max(0, S.heat - dt * 0.004);
    stAdd('playT', dt);
    { const me = mergeEvery(); if (me) { gnomeT += dt; if (gnomeT >= me) { gnomeT = 0; autoMerge(); } } }
    saveT += dt; if (saveT > 4) { saveT = 0; save(); }
    // coin floaters from gems (visual)
    if (Math.random() < dt * 3) { const filled = []; S.grid.forEach((t, i) => t && filled.push(i)); if (filled.length) { const i = filled[(Math.random() * filled.length) | 0]; const [x, y] = cellCenter(i); floats.push({ x, y: y - cell * 0.2, t: 0, s: '+' + fmt(gemIncome(S.grid[i]) * (1 + 0.25 * S.upg.polish) * (over > 0 ? 3 : 1)) }); } }
  }

  // ---------- Render ----------
  function rbox(x, y, w, h, r, fill, stroke, lw = 2) {
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
    if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
  }
  function text(s, x, y, size, color = '#fff', weight = 800, align = 'center') {
    g.font = `${weight} ${Math.round(size)}px system-ui,Segoe UI,Arial`; g.textAlign = align; g.textBaseline = 'middle';
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillText(s, x + 1, y + 2); g.fillStyle = color; g.fillText(s, x, y);
  }
  function coinIcon(x, y, r) {
    g.fillStyle = '#ffcf3a'; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#c88a10'; g.lineWidth = Math.max(1, r * 0.18); g.beginPath(); g.arc(x, y, r * 0.62, 0, Math.PI * 2); g.stroke();
  }

  let F3 = null, A3 = false;
  function ensure3D() { if (F3 === null) { F3 = false; try { const c3 = document.getElementById('g3'); F3 = !!(c3 && window.Forge3D && !/[?&]flat/.test(location.search) && window.Forge3D.init(c3)); if (!F3 && c3) c3.style.display = 'none'; } catch (e) { F3 = false; } } return F3; }
  function render() {
    A3 = false;
    if (ensure3D()) { try { A3 = !!window.Forge3D.frame({ w: W, h: H, dpr: DPR, bx, by, cell, COLS, ROWS, grid: S.grid, anim, drag, time, over, HUES: HUESM, theme: mineOf().theme, playing: state === 'play' }); } catch (e) { console.error(e); F3 = false; const c3 = document.getElementById('g3'); if (c3) c3.style.display = 'none'; } }
    if (A3) { g.clearRect(0, 0, W, H); if (over > 0) { g.fillStyle = 'rgba(255,90,30,0.08)'; g.fillRect(0, 0, W, H); } } else {
    // background: warm forge gradient
    const bgG = g.createLinearGradient(0, 0, 0, H);
    bgG.addColorStop(0, over > 0 ? '#3a1530' : '#1b1433'); bgG.addColorStop(1, over > 0 ? '#5a2410' : '#2c1a24');
    g.fillStyle = bgG; g.fillRect(0, 0, W, H); }
    buttons = [];
    drawBoard();
    drawTop();
    drawPanel();
    for (const p of fx) { const k = p.t / 0.6; g.fillStyle = `hsla(${(p.h + mineOf().shift) % 360},100%,75%,${1 - k})`; g.beginPath(); g.arc(p.x, p.y, 3 * UI * (1 - k) + 1, 0, Math.PI * 2); g.fill(); }
    for (const f of floats) { g.globalAlpha = 1 - f.t; text(f.s, f.x, f.y - f.t * 30 * UI, 12 * UI, '#ffe27a', 800); g.globalAlpha = 1; }
    if (drag && !A3) { const sp = gemSprite(drag.t, cell); const s = cell * 1.25; g.drawImage(sp, drag.x - s / 2, drag.y - s / 2, s, s); }
    if (toast) drawToast();
    if (state === 'title') drawTitle();
    if (state === 'play' && offline <= 0) { drawBonusBtn(); drawMetaBtns(); if (bonusOpen) drawBonus(); if (remeltOpen) drawRemelt(); if (albumOpen) drawAlbum(); if (starOpen) drawStars(); if (gnomeOpen) drawGnomes(); if (tasksOpen) drawTasks(); }
    if (offline > 0 && state === 'play') drawOffline();
    drawMute();
  }

  function drawBoard() {
    const pad = 8 * UI;
    if (!A3) rbox(bx - pad, by - pad, COLS * cell + pad * 2, ROWS * cell + pad * 2, 16 * UI, 'rgba(0,0,0,0.28)', 'rgba(255,200,140,0.18)');
    for (let i = 0; i < COLS * ROWS; i++) {
      const x = bx + (i % COLS) * cell, y = by + Math.floor(i / COLS) * cell;
      if (!A3) rbox(x + 3, y + 3, cell - 6, cell - 6, 10 * UI, (i + Math.floor(i / COLS)) % 2 ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.08)');
      const t = S.grid[i]; if (!t) continue;
      // highlight possible merge target while dragging
      if (drag && drag.t === t && t < MAXT) rbox(x + 3, y + 3, cell - 6, cell - 6, 10 * UI, null, 'rgba(255,230,120,0.9)', 3);
      let sc = 1; if (anim[i] > 0) sc = anim[i] < 0.5 ? 0.6 + anim[i] * 1.4 : 1.3 - (anim[i] - 0.5) * 0.6;
      const bob = Math.sin(time * 2 + i) * cell * 0.02;
      const s = cell * 1.12 * sc, sp = gemSprite(t, cell);
      if (!A3) g.drawImage(sp, x + cell / 2 - s / 2, y + cell / 2 - s / 2 + bob, s, s);
      text(String(t), x + cell - 12 * UI, y + cell - 12 * UI, 11 * UI, 'rgba(255,255,255,0.75)', 800);
    }
    // tutorial hint
    if (state === 'play' && S.maxT < 3 && !drag) {
      const pairs = []; S.grid.forEach((t, i) => { if (t === 1) pairs.push(i); });
      if (pairs.length >= 2) {
        const [ax, ay] = cellCenter(pairs[0]), [bx2, by2] = cellCenter(pairs[1]), k = (time % 1.6) / 1.6;
        g.fillStyle = 'rgba(255,255,255,0.85)'; g.beginPath(); g.arc(ax + (bx2 - ax) * k, ay + (by2 - ay) * k, 9 * UI, 0, Math.PI * 2); g.fill();
        text('Drag a gem onto the same gem to merge', W / 2, by + ROWS * cell + 26 * UI, 15 * UI, '#fff', 700);
      } else text('Tap FORGE to make gems', W / 2, by + ROWS * cell + 26 * UI, 15 * UI, '#fff', 700);
    }
  }

  function drawTop() {
    coinIcon(W / 2 - 70 * UI, 34 * UI, 14 * UI);
    text(fmt(S.coins), W / 2 - 48 * UI, 34 * UI, 30 * UI, '#ffe27a', 900, 'left');
    text(fmt(incomeRate()) + ' / sec', W / 2, 64 * UI, 14 * UI, over > 0 ? '#ff9f5a' : 'rgba(255,255,255,0.75)', 700);
    // heat bar
    const hw = Math.min(260 * UI, W * 0.5), hx = (W - hw) / 2, hy = 80 * UI;
    rbox(hx, hy, hw, 7 * UI, 4, 'rgba(0,0,0,0.35)');
    const k = over > 0 ? over / 12 : S.heat;
    const hg = g.createLinearGradient(hx, 0, hx + hw, 0); hg.addColorStop(0, '#ff8a3a'); hg.addColorStop(1, '#ff3a6a');
    if (k > 0) rbox(hx, hy, Math.max(7, hw * k), 7 * UI, 4, hg);
    text(over > 0 ? 'OVERDRIVE' : 'HEAT', hx - 8 * UI, hy + 4 * UI, 10 * UI, over > 0 ? '#ffb07a' : 'rgba(255,255,255,0.5)', 800, 'right');
    text(gemName(S.maxT), 14 * UI, 34 * UI, 13 * UI, `hsl(${HUESM[S.maxT - 1]},90%,75%)`, 800, 'left');
    text(mineOf().name + ((S.dust || 0) ? '  •  ⭐' + S.dust : ''), 14 * UI, 52 * UI, 10 * UI, 'rgba(255,255,255,0.5)', 600, 'left');
  }

  function drawPanel() {
    if (state !== 'play') return;
    const p = panel, gap = 8 * UI;
    // forge button
    let fx0, fy0, fw, fh, ux, uy, uw, uh, cols;
    if (p.vertical) { fw = p.w; fh = 86 * UI; fx0 = p.x; fy0 = p.y; ux = p.x; uy = fy0 + fh + gap; uw = p.w; uh = Math.min(84 * UI, (p.h - fh - gap * 5) / 4); cols = 1; }
    else { fw = p.w; fh = 58 * UI; fx0 = p.x; fy0 = by + ROWS * cell + 44 * UI; fy0 = Math.min(fy0, p.y - fh - gap); ux = p.x; uy = p.y; uw = (p.w - gap) / 2; uh = (p.h - gap) / 2; cols = 2; }
    addBtn('forge', fx0, fy0, fw, fh);
    const ready = forgeT <= 0 || over > 0;
    rbox(fx0, fy0, fw, fh, 16 * UI, ready ? '#ff8a3a' : 'rgba(255,138,58,0.35)', null);
    if (!ready) { const k = 1 - forgeT / forgeCd(); rbox(fx0, fy0, Math.max(16, fw * k), fh, 16 * UI, 'rgba(255,170,90,0.55)'); }
    text('FORGE', fx0 + fw / 2, fy0 + fh / 2 - (p.vertical ? 8 : 0) * UI, 24 * UI, '#2a1206', 900);
    if (p.vertical) text(gemName(spawnTier()) + (S.upg.auto ? '  •  auto ' + autoCd().toFixed(1) + 's' : ''), fx0 + fw / 2, fy0 + fh / 2 + 20 * UI, 12 * UI, '#2a1206', 700);
    UPG.forEach((u, i) => {
      const c = i % cols, r = Math.floor(i / cols);
      const x = ux + c * (uw + gap), y = uy + r * (uh + gap);
      const lv = S.upg[u.id], maxed = lv >= u.max, cst = cost(u), can = !maxed && S.coins >= cst;
      addBtn('u_' + u.id, x, y, uw, uh);
      rbox(x, y, uw, uh, 12 * UI, can ? 'rgba(80,200,120,0.25)' : 'rgba(255,255,255,0.07)', can ? 'rgba(120,255,160,0.6)' : 'rgba(255,255,255,0.12)');
      const small = uh < 60 * UI;
      text(u.name + '  Lv ' + lv, x + 12 * UI, y + uh * (small ? 0.32 : 0.28), (small ? 13 : 15) * UI, '#fff', 800, 'left');
      if (!small) text(u.desc, x + 12 * UI, y + uh * 0.55, 11 * UI, 'rgba(255,255,255,0.6)', 600, 'left');
      if (maxed) text('MAX', x + uw - 12 * UI, y + uh * (small ? 0.7 : 0.78), 13 * UI, '#9dffb5', 900, 'right');
      else { coinIcon(x + 18 * UI, y + uh * (small ? 0.7 : 0.8), 6 * UI); text(fmt(cst), x + 28 * UI, y + uh * (small ? 0.7 : 0.8), 13 * UI, can ? '#ffe27a' : 'rgba(255,226,122,0.5)', 800, 'left'); }
    });
  }

  function drawToast() {
    const k = toast.t, a = k < 0.2 ? k / 0.2 : k > 2.2 ? Math.max(0, (2.6 - k) / 0.4) : 1;
    g.globalAlpha = a;
    const w = Math.min(W - 40, 360 * UI), h = 74 * UI, x = (W - w) / 2, y = by + ROWS * cell * 0.38;
    rbox(x, y, w, h, 18 * UI, 'rgba(20,10,30,0.88)', 'rgba(255,210,120,0.6)');
    if (toast.tier) { const sp = gemSprite(toast.tier, 60 * UI); g.drawImage(sp, x + 8 * UI, y + 4 * UI, 66 * UI, 66 * UI); }
    text(toast.text, x + w / 2 + (toast.tier ? 26 * UI : 0), y + h * 0.38, 19 * UI, '#ffe27a', 900);
    text(toast.sub, x + w / 2 + (toast.tier ? 26 * UI : 0), y + h * 0.7, 12 * UI, 'rgba(255,255,255,0.85)', 600);
    g.globalAlpha = 1;
  }

  function drawTitle() {
    g.fillStyle = 'rgba(10,5,20,0.72)'; g.fillRect(0, 0, W, H);
    const t = performance.now() / 1000;
    for (let i = 0; i < 5; i++) {
      const tier = [3, 7, 10, 12, 15][i], s = 80 * UI, a = t * 0.6 + i * 1.256;
      g.drawImage(gemSprite(tier, s), W / 2 + Math.cos(a) * 140 * UI - s / 2, H * 0.30 + 150 * UI + Math.sin(a) * 18 * UI - s / 2, s, s);
    }
    text('GLIMMER', W / 2, H * 0.30, 56 * UI, '#ffcf3a', 900);
    text('FORGE', W / 2, H * 0.30 + 58 * UI, 64 * UI, '#ffffff', 900);
    text('Forge. Merge. Get rich.', W / 2, H * 0.30 + 104 * UI, 16 * UI, 'rgba(255,255,255,0.8)', 600);
    const bw = 220 * UI, bh = 60 * UI, x = (W - bw) / 2, y = Math.max(H * 0.62, H * 0.30 + 210 * UI);
    addBtn('start', x, y, bw, bh);
    const pulse = 1 + Math.sin(t * 3) * 0.03; g.save(); g.translate(W / 2, y + bh / 2); g.scale(pulse, pulse);
    rbox(-bw / 2, -bh / 2, bw, bh, 18 * UI, '#ff8a3a'); text(S.total > 0 ? 'CONTINUE' : 'PLAY', 0, 2, 24 * UI, '#2a1206', 900); g.restore();
  }

  function metaSlot(i) {   // left column in landscape, a row under the coins in portrait
    if (W > H * 1.05) return { x: 8 * UI, y: (60 + i * 28) * UI, w: 72 * UI, h: 24 * UI };
    const w = Math.min(76 * UI, (W - 16 * UI) / 6 - 4 * UI);
    return { x: 8 * UI + i * (w + 4 * UI), y: 92 * UI, w, h: 24 * UI };
  }
  function drawBonusBtn() {
    dailyCheck();
    const { x, y, w, h } = metaSlot(0);
    addBtn('bonus', x, y, w, h); rbox(x, y, w, h, 12 * UI, bonusOpen ? 'rgba(255,207,58,0.35)' : 'rgba(138,90,255,0.55)', 'rgba(255,255,255,0.25)');
    text('🎁 BONUS', x + w / 2, y + h / 2 + 1, 10.5 * UI, '#fff', 900);
    if (!S.daily.claimed || (!S.daily.doubled && Ads.canShow('daily_x2'))) { g.fillStyle = '#ff5470'; g.beginPath(); g.arc(x + w - 2 * UI, y + 2 * UI, 5 * UI, 0, Math.PI * 2); g.fill(); }
  }
  function drawBonus() {
    g.fillStyle = 'rgba(10,5,20,0.6)'; g.fillRect(0, 0, W, H);
    const w = Math.min(W - 30 * UI, 360 * UI), rh = 56 * UI, gap = 10 * UI, h = 62 * UI + 3 * (rh + gap) + 4 * UI, x = (W - w) / 2, y = Math.max(100 * UI, (H - h) / 2);
    addBtn('bx_panel', x, y, w, h); rbox(x, y, w, h, 20 * UI, '#2a1a3a', 'rgba(255,210,120,0.6)');
    text('Forge bonuses', W / 2, y + 30 * UI, 20 * UI, '#ffcf3a', 900);
    addBtn('bx_close', x + w - 44 * UI, y + 10 * UI, 34 * UI, 34 * UI); text('✕', x + w - 27 * UI, y + 28 * UI, 18 * UI, 'rgba(255,255,255,0.8)', 900);
    const row = (i, id, title, sub, label, on, col) => {
      const ry = y + 60 * UI + i * (rh + gap); rbox(x + 12 * UI, ry, w - 24 * UI, rh, 14 * UI, 'rgba(255,255,255,0.06)');
      text(title, x + 26 * UI, ry + rh * 0.36, 15 * UI, '#fff', 800, 'left'); text(sub, x + 26 * UI, ry + rh * 0.7, 11 * UI, 'rgba(255,255,255,0.6)', 600, 'left');
      const bw = 96 * UI, bx0 = x + w - 24 * UI - bw, by0 = ry + 9 * UI, bh = rh - 18 * UI;
      if (on) addBtn(id, bx0, by0, bw, bh);
      rbox(bx0, by0, bw, bh, 12 * UI, on ? col : 'rgba(255,255,255,0.08)'); text(label, bx0 + bw / 2, by0 + bh / 2 + 1, 13 * UI, on ? '#fff' : 'rgba(255,255,255,0.45)', 900);
    };
    const cdl = (pl) => { const c = Math.ceil(Ads.cooldownLeft(pl)); return c > 0 ? Math.floor(c / 60) + ':' + String(c % 60).padStart(2, '0') : 'Later'; };
    if (!S.daily.claimed) row(0, 'b_daily', 'Daily gift', '+' + fmt(dailyAmount()) + ' coins, free', 'TAKE', true, '#ff8a3a');
    else row(0, 'b_daily2', 'Daily gift x2', S.daily.doubled ? 'Come back tomorrow!' : 'Watch a short ad: +' + fmt(S.daily.amt || dailyAmount()), S.daily.doubled ? '✓' : (Ads.canShow('daily_x2') ? '▶ x2' : cdl('daily_x2')), !S.daily.doubled && Ads.canShow('daily_x2'), '#8a5aff');
    row(1, 'b_over', 'Overdrive now', 'x3 income and instant forging, 12 s', over > 0 ? 'ON!' : (Ads.canShow('overdrive_now') ? '▶ GO' : cdl('overdrive_now')), over <= 0 && Ads.canShow('overdrive_now'), '#8a5aff');
    const tr = Math.min(MAXT, spawnTier() + 1);
    row(2, 'b_gem', 'Free gem', 'Get a ' + gemName(tr) + ' right away', Ads.canShow('free_gem') ? '▶ GET' : cdl('free_gem'), Ads.canShow('free_gem'), '#8a5aff');
  }

  function drawMetaBtns() {
    let si = 1, { x, y, w, h } = metaSlot(1);
    addBtn('album', x, y, w, h); rbox(x, y, w, h, 12 * UI, albumOpen ? 'rgba(255,207,58,0.35)' : 'rgba(60,140,200,0.55)', 'rgba(255,255,255,0.25)');
    text('📖 ALBUM', x + w / 2, y + h / 2 + 1, 10.5 * UI, '#fff', 900);
    ({ x, y, w, h } = metaSlot(++si)); addBtn('tasks', x, y, w, h); rbox(x, y, w, h, 12 * UI, tasksOpen ? 'rgba(255,207,58,0.35)' : 'rgba(200,140,40,0.6)', 'rgba(255,255,255,0.25)');
    text('📋 TASKS', x + w / 2, y + h / 2 + 1, 10 * UI, '#fff', 900);
    if (tasksReady()) { g.fillStyle = '#ff5470'; g.beginPath(); g.arc(x + w - 2 * UI, y + 2 * UI, 5 * UI, 0, Math.PI * 2); g.fill(); }
    if (S.maxT >= 4 || Object.keys(S.gnomes || {}).length) {
      ({ x, y, w, h } = metaSlot(++si)); addBtn('gnomes', x, y, w, h); rbox(x, y, w, h, 12 * UI, gnomeOpen ? 'rgba(255,207,58,0.35)' : 'rgba(80,170,90,0.6)', 'rgba(255,255,255,0.25)');
      text('🧙 GNOMES', x + w / 2, y + h / 2 + 1, 10 * UI, '#fff', 900);
      if (GNOMES.some(gn => gst(gn) < 5 && S.coins >= gnomeCost(gn) && (gst(gn) || GNOMES.indexOf(gn) === 0 || gst(GNOMES[GNOMES.indexOf(gn) - 1])))) { g.fillStyle = '#ff5470'; g.beginPath(); g.arc(x + w - 2 * UI, y + 2 * UI, 5 * UI, 0, Math.PI * 2); g.fill(); }
    }
    if (S.maxT >= REMELT_AT) {
      ({ x, y, w, h } = metaSlot(++si)); addBtn('remelt', x, y, w, h);
      const pulse = S.won ? 0.75 + Math.sin(time * 4) * 0.25 : 0.6;
      rbox(x, y, w, h, 12 * UI, remeltOpen ? 'rgba(255,207,58,0.35)' : `rgba(255,170,40,${pulse})`, 'rgba(255,255,255,0.3)');
      text('⭐ REMELT', x + w / 2, y + h / 2 + 1, 10.5 * UI, '#fff', 900);
    }
    if ((S.dust || 0) > 0) {
      ({ x, y, w, h } = metaSlot(++si)); addBtn('stars', x, y, w, h);
      rbox(x, y, w, h, 12 * UI, starOpen ? 'rgba(255,207,58,0.35)' : 'rgba(200,120,255,0.6)', 'rgba(255,255,255,0.3)');
      text('✨ STARS', x + w / 2, y + h / 2 + 1, 10.5 * UI, '#fff', 900);
      if (STAR.some(u => sl(u.id) < u.max && dustLeft() >= starCost(u))) { g.fillStyle = '#ff5470'; g.beginPath(); g.arc(x + w - 2 * UI, y + 2 * UI, 5 * UI, 0, Math.PI * 2); g.fill(); }
    }
  }
  function drawRemelt() {
    g.fillStyle = 'rgba(10,5,20,0.65)'; g.fillRect(0, 0, W, H);
    const w = Math.min(W - 30 * UI, 360 * UI), h = 300 * UI, x = (W - w) / 2, y = Math.max(100 * UI, (H - h) / 2);
    addBtn('rm_panel', x, y, w, h); rbox(x, y, w, h, 20 * UI, '#2a1a3a', 'rgba(255,210,120,0.6)');
    addBtn('rm_close', x + w - 44 * UI, y + 10 * UI, 34 * UI, 34 * UI); text('✕', x + w - 27 * UI, y + 28 * UI, 18 * UI, 'rgba(255,255,255,0.8)', 900);
    const d = dustFor(), nextMine = S.won && (S.mine || 0) < MINES.length - 1;
    text('Remelt the forge', W / 2, y + 32 * UI, 20 * UI, '#ffcf3a', 900);
    text('Melt all gems into stardust.', W / 2, y + 66 * UI, 13 * UI, 'rgba(255,255,255,0.8)', 600);
    text('Coins, gems and upgrades start over,', W / 2, y + 86 * UI, 12 * UI, 'rgba(255,255,255,0.6)', 600);
    text('but every ⭐ gives +5% income forever.', W / 2, y + 104 * UI, 12 * UI, 'rgba(255,255,255,0.6)', 600);
    text('⭐ +' + d, W / 2, y + 142 * UI, 30 * UI, '#ffe27a', 900);
    text('Income bonus: x' + dustMul().toFixed(2) + '  →  x' + (1 + 0.05 * ((S.dust || 0) + d)).toFixed(2), W / 2, y + 174 * UI, 12 * UI, '#9dffb5', 700);
    text(nextMine ? 'NEW MINE: ' + MINES[S.mine + 1].name + ' (income x' + Math.pow(3, S.mine + 1) + ')' : (S.mine || 0) < MINES.length - 1 ? 'Forge the Cosmic Gem first to open a new mine' : 'Bigger gems = more stardust', W / 2, y + 196 * UI, 11.5 * UI, nextMine ? '#8fd8ff' : 'rgba(255,255,255,0.55)', 800);
    const bw = 200 * UI, bh = 50 * UI, bx0 = (W - bw) / 2, by0 = y + h - bh - 22 * UI;
    addBtn('rm_go', bx0, by0, bw, bh); rbox(bx0, by0, bw, bh, 16 * UI, '#ff8a3a'); text('REMELT ⭐' + d, W / 2, by0 + bh / 2 + 1, 19 * UI, '#2a1206', 900);
  }
  function gnomeIcon(gn, cx, cy, r, lit) {
    const hex = '#' + gn.hat.toString(16).padStart(6, '0');
    g.globalAlpha = lit ? 1 : 0.4;
    g.fillStyle = '#ffd8b8'; g.beginPath(); g.arc(cx, cy + r * 0.15, r * 0.48, 0, Math.PI * 2); g.fill();                       // face
    g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(cx - r * 0.5, cy + r * 0.2); g.quadraticCurveTo(cx, cy + r * 1.25, cx + r * 0.5, cy + r * 0.2); g.closePath(); g.fill();   // beard
    g.fillStyle = hex; g.beginPath(); g.moveTo(cx - r * 0.6, cy - r * 0.05); g.lineTo(cx + r * 0.6, cy - r * 0.05); g.lineTo(cx + r * 0.15, cy - r * 1.1); g.closePath(); g.fill(); // hat
    g.fillStyle = '#ff9a8a'; g.beginPath(); g.arc(cx, cy + r * 0.22, r * 0.13, 0, Math.PI * 2); g.fill();                        // nose
    g.fillStyle = '#2a1a1a'; g.beginPath(); g.arc(cx - r * 0.2, cy + r * 0.05, r * 0.06, 0, Math.PI * 2); g.arc(cx + r * 0.2, cy + r * 0.05, r * 0.06, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 1;
  }
  function drawGnomes() {
    g.fillStyle = 'rgba(10,5,20,0.7)'; g.fillRect(0, 0, W, H);
    const w = Math.min(W - 20 * UI, 420 * UI), rh = 54 * UI, vis = Math.max(4, Math.min(GNOMES.length, Math.floor((H - 160 * UI) / rh))), h = 104 * UI + vis * rh, x = (W - w) / 2, y = Math.max(10 * UI, (H - h) / 2);
    gnomeScroll = Math.max(0, Math.min(GNOMES.length - vis, gnomeScroll));
    addBtn('gn_panel', x, y, w, h); rbox(x, y, w, h, 20 * UI, '#2a1a3a', 'rgba(255,210,120,0.6)');
    addBtn('gn_close', x + w - 44 * UI, y + 8 * UI, 34 * UI, 34 * UI); text('✕', x + w - 27 * UI, y + 26 * UI, 18 * UI, 'rgba(255,255,255,0.8)', 900);
    const have = GNOMES.filter(gn => gst(gn)).length;
    text('Gnome masters  ' + have + '/' + GNOMES.length, x + 18 * UI, y + 26 * UI, 17 * UI, '#ffcf3a', 900, 'left');
    text('They stay with you forever, even after a Remelt.', x + 18 * UI, y + 48 * UI, 10.5 * UI, 'rgba(255,255,255,0.65)', 600, 'left');
    for (let k = 0; k < vis; k++) {
      const i = k + gnomeScroll, gn = GNOMES[i]; if (!gn) break;
      const st = gst(gn), open = st || i === 0 || gst(GNOMES[i - 1]), ry = y + 62 * UI + k * rh, c = gnomeCost(gn), can = open && st < 5 && S.coins >= c;
      rbox(x + 12 * UI, ry, w - 24 * UI, rh - 6 * UI, 12 * UI, st ? 'rgba(120,255,160,0.08)' : 'rgba(255,255,255,0.05)');
      gnomeIcon(gn, x + 34 * UI, ry + rh * 0.42, 17 * UI, !!st);
      text(open ? gn.name + (st ? '  ' + '★'.repeat(st) : '') : '???', x + 60 * UI, ry + rh * 0.3, 13.5 * UI, st ? '#fff' : 'rgba(255,255,255,0.75)', 800, 'left');
      text(open ? gnomeTxt(gn, Math.max(1, st)) : 'Hire the gnome above first', x + 60 * UI, ry + rh * 0.62, 10.5 * UI, 'rgba(255,255,255,0.6)', 600, 'left');
      const bw = 92 * UI, bh = rh - 20 * UI, bx0 = x + w - 24 * UI - bw, by0 = ry + 7 * UI;
      if (open && st < 5) addBtn('gn_b_' + gn.id, bx0, by0, bw, bh);
      rbox(bx0, by0, bw, bh, 10 * UI, st >= 5 ? 'rgba(120,255,160,0.15)' : can ? '#4ab060' : 'rgba(255,255,255,0.08)');
      if (st >= 5) text('MAX', bx0 + bw / 2, by0 + bh / 2 + 1, 13 * UI, '#9dffb5', 900);
      else if (open) { coinIcon(bx0 + 14 * UI, by0 + bh / 2, 6 * UI); text((st ? '★ ' : '') + fmt(c), bx0 + 24 * UI, by0 + bh / 2 + 1, 12.5 * UI, can ? '#fff' : 'rgba(255,255,255,0.45)', 900, 'left'); }
      else text('🔒', bx0 + bw / 2, by0 + bh / 2 + 1, 13 * UI, '#fff', 900);
    }
    if (GNOMES.length > vis) {
      const bw = 60 * UI, bh = 28 * UI, by0 = y + h - bh - 8 * UI;
      addBtn('gn_up', W / 2 - bw - 6 * UI, by0, bw, bh); rbox(W / 2 - bw - 6 * UI, by0, bw, bh, 10 * UI, 'rgba(255,255,255,0.12)'); text('▲', W / 2 - bw / 2 - 6 * UI, by0 + bh / 2, 14 * UI);
      addBtn('gn_dn', W / 2 + 6 * UI, by0, bw, bh); rbox(W / 2 + 6 * UI, by0, bw, bh, 10 * UI, 'rgba(255,255,255,0.12)'); text('▼', W / 2 + bw / 2 + 6 * UI, by0 + bh / 2, 14 * UI);
    }
  }
  function drawStars() {
    g.fillStyle = 'rgba(10,5,20,0.7)'; g.fillRect(0, 0, W, H);
    const w = Math.min(W - 20 * UI, 420 * UI), rh = 50 * UI, vis = Math.max(4, Math.min(STAR.length, Math.floor((H - 150 * UI) / rh))), h = 100 * UI + vis * rh, x = (W - w) / 2, y = Math.max(10 * UI, (H - h) / 2);
    starScroll = Math.max(0, Math.min(STAR.length - vis, starScroll));
    addBtn('st_panel', x, y, w, h); rbox(x, y, w, h, 20 * UI, '#2a1a3a', 'rgba(255,210,120,0.6)');
    addBtn('st_close', x + w - 44 * UI, y + 8 * UI, 34 * UI, 34 * UI); text('✕', x + w - 27 * UI, y + 26 * UI, 18 * UI, 'rgba(255,255,255,0.8)', 900);
    text('Star upgrades', x + 18 * UI, y + 26 * UI, 18 * UI, '#ffcf3a', 900, 'left');
    text('⭐ ' + dustLeft() + ' to spend  •  every ⭐ earned keeps +5% income', x + 18 * UI, y + 48 * UI, 10.5 * UI, 'rgba(255,255,255,0.65)', 600, 'left');
    for (let k = 0; k < vis; k++) {
      const u = STAR[k + starScroll]; if (!u) break;
      const ry = y + 62 * UI + k * rh, lv = sl(u.id), maxed = lv >= u.max, c = starCost(u), can = !maxed && dustLeft() >= c;
      rbox(x + 12 * UI, ry, w - 24 * UI, rh - 6 * UI, 12 * UI, 'rgba(255,255,255,0.06)');
      text(u.name + '  ' + lv + '/' + u.max, x + 24 * UI, ry + rh * 0.3, 13.5 * UI, '#fff', 800, 'left');
      text(u.desc, x + 24 * UI, ry + rh * 0.62, 10.5 * UI, 'rgba(255,255,255,0.6)', 600, 'left');
      const bw = 78 * UI, bh = rh - 18 * UI, bx0 = x + w - 24 * UI - bw, by0 = ry + 6 * UI;
      if (!maxed) addBtn('st_b_' + u.id, bx0, by0, bw, bh);
      rbox(bx0, by0, bw, bh, 10 * UI, maxed ? 'rgba(120,255,160,0.15)' : can ? '#b06aff' : 'rgba(255,255,255,0.08)');
      text(maxed ? 'MAX' : '⭐ ' + c, bx0 + bw / 2, by0 + bh / 2 + 1, 13 * UI, maxed ? '#9dffb5' : can ? '#fff' : 'rgba(255,255,255,0.4)', 900);
    }
    if (STAR.length > vis) {
      const bw = 60 * UI, bh = 28 * UI, by0 = y + h - bh - 8 * UI;
      addBtn('st_up', W / 2 - bw - 6 * UI, by0, bw, bh); rbox(W / 2 - bw - 6 * UI, by0, bw, bh, 10 * UI, 'rgba(255,255,255,0.12)'); text('▲', W / 2 - bw / 2 - 6 * UI, by0 + bh / 2, 14 * UI);
      addBtn('st_dn', W / 2 + 6 * UI, by0, bw, bh); rbox(W / 2 + 6 * UI, by0, bw, bh, 10 * UI, 'rgba(255,255,255,0.12)'); text('▼', W / 2 + bw / 2 + 6 * UI, by0 + bh / 2, 14 * UI);
    }
  }
  function drawAlbum() {
    g.fillStyle = 'rgba(10,5,20,0.7)'; g.fillRect(0, 0, W, H);
    const w = Math.min(W - 20 * UI, 440 * UI), x = (W - w) / 2, cs = Math.min((w - 40 * UI) / 8, 44 * UI), rowH = cs * 2 + 26 * UI;
    const h = Math.min(H - 20 * UI, 70 * UI + MINES.length * rowH), y = Math.max(10 * UI, (H - h) / 2);
    addBtn('al_panel', x, y, w, h); rbox(x, y, w, h, 20 * UI, '#2a1a3a', 'rgba(255,210,120,0.6)');
    addBtn('al_close', x + w - 44 * UI, y + 8 * UI, 34 * UI, 34 * UI); text('✕', x + w - 27 * UI, y + 26 * UI, 18 * UI, 'rgba(255,255,255,0.8)', 900);
    const found = S.album.reduce((a, v) => a + (v || 0), 0);
    text('Gem Album  ' + found + '/' + (MAXT * MINES.length), x + 18 * UI, y + 26 * UI, 17 * UI, '#ffcf3a', 900, 'left');
    text('Full page = bonus stardust. Tap an open mine twice to travel there.', x + 18 * UI, y + 48 * UI, 10 * UI, 'rgba(255,255,255,0.6)', 600, 'left');
    const sc = Math.min(1, (h - 62 * UI) / (MINES.length * rowH));
    const csz = cs * sc, rh = rowH * sc;
    MINES.forEach((M, m) => {
      const ry = y + 62 * UI + m * rh, open = m < (S.minesOpen || 1), cur = m === (S.mine || 0);
      const label = (open ? M.name : '🔒 ' + M.name) + (S.albumPaid[m] ? '  ✓' : '  (+' + (10 * (m + 1)) + '⭐)') + (cur ? '  • here' : '');
      text(label, x + 18 * UI, ry + 9 * UI * sc, 12 * UI * Math.max(0.8, sc), cur ? '#ffe27a' : open ? '#fff' : 'rgba(255,255,255,0.4)', 800, 'left');
      if (open && !cur) {
        const bw = 78 * UI, bh = 20 * UI * Math.max(0.8, sc), bx0 = x + w - bw - 14 * UI;
        addBtn('al_m' + m, bx0, ry, bw, bh); rbox(bx0, ry, bw, bh, 9 * UI, mineConfirm === m ? '#ff8a3a' : 'rgba(255,255,255,0.12)');
        text(mineConfirm === m ? 'Sure? Tap' : 'GO THERE', bx0 + bw / 2, ry + bh / 2 + 1, 9.5 * UI, mineConfirm === m ? '#2a1206' : '#fff', 900);
      }
      for (let t = 1; t <= MAXT; t++) {
        const c = (t - 1) % 8, r = Math.floor((t - 1) / 8), gx = x + 18 * UI + c * (csz + 2), gy = ry + 18 * UI * sc + r * (csz + 2);
        rbox(gx, gy, csz, csz, 6 * UI, 'rgba(255,255,255,0.05)');
        if (t <= (S.album[m] || 0)) g.drawImage(gemSprite(t, csz, m), gx - csz * 0.15, gy - csz * 0.15, csz * 1.3, csz * 1.3);
        else text('?', gx + csz / 2, gy + csz / 2, csz * 0.4, 'rgba(255,255,255,0.18)', 900);
      }
    });
  }
  function drawOffline() {
    g.fillStyle = 'rgba(10,5,20,0.7)'; g.fillRect(0, 0, W, H);
    const w = Math.min(W - 40, 340 * UI), h = 190 * UI, x = (W - w) / 2, y = (H - h) / 2;
    rbox(x, y, w, h, 20 * UI, '#2a1a3a', 'rgba(255,210,120,0.6)');
    text('Welcome back!', W / 2, y + 36 * UI, 22 * UI, '#fff', 900);
    text('Your gems earned while you were away:', W / 2, y + 68 * UI, 13 * UI, 'rgba(255,255,255,0.75)', 600);
    coinIcon(W / 2 - 60 * UI, y + 102 * UI, 12 * UI); text(fmt(offline), W / 2 - 40 * UI, y + 102 * UI, 26 * UI, '#ffe27a', 900, 'left');
    const bw = Math.min(140 * UI, (w - 36 * UI) / 2), bh = 46 * UI, by0 = y + h - bh - 16 * UI;
    addBtn('collect', W / 2 - bw - 6 * UI, by0, bw, bh);
    rbox(W / 2 - bw - 6 * UI, by0, bw, bh, 14 * UI, '#ff8a3a'); text('COLLECT', W / 2 - bw / 2 - 6 * UI, by0 + bh / 2 + 1, 17 * UI, '#2a1206', 900);
    if (Ads.canShow('offline_x2')) { addBtn('off_x2', W / 2 + 6 * UI, by0, bw, bh); rbox(W / 2 + 6 * UI, by0, bw, bh, 14 * UI, '#8a5aff'); text('▶ x2', W / 2 + bw / 2 + 6 * UI, by0 + bh / 2 + 1, 18 * UI, '#fff', 900); }
  }

  function drawMute() {
    const s = 38 * UI, x = W - s - 10 * UI, y = 10 * UI;
    if (F3 && window.Forge3D) { const gl = { auto: 'AUTO', low: 'LOW', med: 'MID', high: 'HIGH' }[window.Forge3D.gfx] || 'AUTO', gw = 62 * UI, gx = x - gw - 8 * UI; addBtn('gfx', gx, y, gw, s); rbox(gx, y, gw, s, 12 * UI, 'rgba(255,255,255,0.1)', 'rgba(255,255,255,0.15)'); text('GFX', gx + gw / 2, y + s * 0.32, 9 * UI, 'rgba(255,255,255,0.7)', 700); text(gl, gx + gw / 2, y + s * 0.66, 12 * UI, '#fff', 800); }
    addBtn('music', x, y + s + 6 * UI, s, s * 0.8); rbox(x, y + s + 6 * UI, s, s * 0.8, 10 * UI, 'rgba(255,255,255,0.1)', 'rgba(255,255,255,0.15)'); text(Music.on ? '♪' : '♪̸', x + s / 2, y + s + 6 * UI + s * 0.4, 16 * UI, Music.on ? '#fff' : 'rgba(255,255,255,0.35)', 900);
    addBtn('mute', x, y, s, s);
    rbox(x, y, s, s, 12 * UI, 'rgba(255,255,255,0.1)', 'rgba(255,255,255,0.15)');
    const cx = x + s / 2 - 4 * UI, cy = y + s / 2;
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(cx - 8 * UI, cy - 4 * UI); g.lineTo(cx - 3 * UI, cy - 4 * UI); g.lineTo(cx + 3 * UI, cy - 9 * UI); g.lineTo(cx + 3 * UI, cy + 9 * UI); g.lineTo(cx - 3 * UI, cy + 4 * UI); g.lineTo(cx - 8 * UI, cy + 4 * UI); g.closePath(); g.fill();
    if (Sound.muted) { g.strokeStyle = '#ff5470'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx + 6 * UI, cy - 6 * UI); g.lineTo(cx + 14 * UI, cy + 6 * UI); g.stroke(); }
    else { g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(cx + 4 * UI, cy, 7 * UI, -0.8, 0.8); g.stroke(); }
  }

  // ---------- Loop ----------
  let last = performance.now(), hidden = false;
  document.addEventListener('visibilitychange', () => { hidden = document.hidden; last = performance.now(); if (hidden) save(); });
  window.addEventListener('pagehide', save);
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (!hidden && !Platform.adPlaying) update(dt);
    render();
    requestAnimationFrame(frame);
  }
  resize();
  Platform.loadingStop();
  requestAnimationFrame(frame);

  window.__gemBtn = (id) => { const b = buttons.find(q => q.id === id); return b ? { x: b.x, y: b.y, w: b.w, h: b.h } : null; };
  window.__gem = {
    get state() { return state; }, get S() { return S; }, get over() { return over; }, start, tryForge, autoMerge, income: incomeRate,
    buy: (id) => press({ id: 'u_' + id }), press: (id) => press({ id }), dly, claimTask, claimChest, checkAch, remelt, buyStar, buyGnome, GNOMES, dustLeft, goMine, dust: dustFor, reset: () => { S = fresh(); save(); }
  };
})();
