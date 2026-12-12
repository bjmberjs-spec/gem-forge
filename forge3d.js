/* Glimmerforge — 3D forge scene under the 2D interface (three.js r128, local copy).
   Own models built in code: faceted 3D gems (shape and color per tier), stone forge table with sockets,
   glowing furnace, rising embers. Orthographic top view keeps taps 1:1 with the 2D layout. */
(function () {
  'use strict';
  const T = window.THREE; if (!T) { window.Forge3D = null; return; }
  const store = { get(k, d) { try { const v = localStorage.getItem('glimmerforge3d_' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('glimmerforge3d_' + k, JSON.stringify(v)); } catch (e) {} } };
  function guessQ() { const hc = navigator.hardwareConcurrency || 4, dm = navigator.deviceMemory || 4, mob = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent); if (hc <= 2 || dm <= 2) return 0; if (mob && (hc <= 6 || dm <= 4)) return 1; return 2; }
  let R = null, scene, cam, hemi, key, warm, bgGrp, tblGrp, gemGrp, fxGrp, W = 0, H = 0, DPR = 1, Q = 2, gfx = 'auto', last = performance.now();
  let tblKey = '', bgKey = '';
  const fps = { n: 0, sum: 0, t: 0, done: false, tries: 0 };
  function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); return t; }
  const glowTex = canvasTex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.3, 'rgba(255,255,255,0.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
  const starTex = canvasTex(64, 64, (g) => { g.translate(32, 32); g.fillStyle = '#fff'; for (let k = 0; k < 2; k++) { g.rotate(Math.PI / 4 * k); g.beginPath(); g.moveTo(0, -30); g.quadraticCurveTo(3, -3, 30, 0); g.quadraticCurveTo(3, 3, 0, 30); g.quadraticCurveTo(-3, 3, -30, 0); g.quadraticCurveTo(-3, -3, 0, -30); g.fill(); } });
  const stoneTex = canvasTex(256, 256, (g) => { g.fillStyle = '#7a6a78'; g.fillRect(0, 0, 256, 256); let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 160; i++) { const v = 90 + r() * 70; g.fillStyle = `rgba(${v | 0},${(v * 0.9) | 0},${v | 0},0.35)`; g.beginPath(); g.ellipse(r() * 256, r() * 256, 6 + r() * 22, 4 + r() * 12, r() * 3, 0, 7); g.fill(); } });
  stoneTex.wrapS = stoneTex.wrapT = T.RepeatWrapping;
  const caveTex = canvasTex(64, 256, (g) => { const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#2a1a40'); gr.addColorStop(0.55, '#24162c'); gr.addColorStop(1, '#3a1c1a'); g.fillStyle = gr; g.fillRect(0, 0, 64, 256); });
  const caveHot = canvasTex(64, 256, (g) => { const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#4a1838'); gr.addColorStop(1, '#6a2a10'); g.fillStyle = gr; g.fillRect(0, 0, 64, 256); });
  function init(canvas) {
    gfx = store.get('gfx', 'auto'); Q = gfx === 'auto' ? guessQ() : Math.max(0, ['low', 'med', 'high'].indexOf(gfx));
    try { R = new T.WebGLRenderer({ canvas, antialias: Q >= 1, alpha: false, powerPreference: 'high-performance' }); } catch (e) { R = null; return false; }
    if (!R.getContext()) { R = null; return false; }
    R.setClearColor(0x1b1433, 1); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
    scene = new T.Scene(); cam = new T.OrthographicCamera(0, 100, 0, -100, 1, 8000); cam.position.set(0, 0, 3000); cam.lookAt(0, 0, 0);
    hemi = new T.HemisphereLight(0xfff1e0, 0x40284a, 0.6); key = new T.DirectionalLight(0xffffff, 0.6); warm = new T.PointLight(0xff9a4a, 0.9, 0, 0);
    scene.add(hemi, key, key.target, warm);
    bgGrp = new T.Group(); tblGrp = new T.Group(); gemGrp = new T.Group(); fxGrp = new T.Group(); scene.add(bgGrp, tblGrp, gemGrp, fxGrp);
    return true;
  }
  function setQ(v) { gfx = v; store.set('gfx', v); applyQ(v === 'auto' ? guessQ() : Math.max(0, ['low', 'med', 'high'].indexOf(v))); fps.done = v !== 'auto'; fps.n = fps.sum = fps.t = 0; fps.tries = 0; }
  function applyQ(nq) { Q = nq; tblKey = bgKey = ''; for (const c of cells) if (c) { gemGrp.remove(c.grp); } cells.length = 0; if (dragGem) { gemGrp.remove(dragGem.grp); dragGem = null; } }
  // ---------- gems ----------
  const gemGeo = {};
  function geoFor(t) {
    const k = t + ':' + Q; if (gemGeo[k]) return gemGeo[k];
    const sides = [3, 4, 5, 6, 8][(t - 1) % 5] + (t > 10 ? 2 : 0) + (Q >= 2 && t > 5 ? sides2(t) : 0);
    const crown = new T.CylinderGeometry(0.58, 1, 0.38, sides, 1); crown.translate(0, 0.19, 0);
    const pav = new T.ConeGeometry(1, t >= 12 ? 1.15 : 0.9, sides, 1); pav.rotateX(Math.PI); pav.translate(0, -(t >= 12 ? 0.575 : 0.45), 0);
    return (gemGeo[k] = { crown, pav, sides });
  }
  function sides2() { return 0; }
  const matCache = {};
  function gemMat(t, hue) {
    const mk = t + ':' + hue; if (matCache[mk]) return matCache[mk];
    const col = new T.Color().setHSL(hue / 360, t === 12 ? 0.12 : 0.85, t >= 12 ? 0.6 : 0.5);
    return (matCache[mk] = { body: new T.MeshPhongMaterial({ color: col, emissive: col.clone().multiplyScalar(0.16), specular: 0xffffff, shininess: 140, flatShading: true }), top: new T.MeshPhongMaterial({ color: col.clone().lerp(new T.Color(0xffffff), 0.22), emissive: col.clone().multiplyScalar(0.2), specular: 0xffffff, shininess: 200, flatShading: true, transparent: true, opacity: 0.92 }), col });
  }
  function makeGem(t, hue) {
    const gg = geoFor(t), m = gemMat(t, hue), grp = new T.Group(), inner = new T.Group();
    const a = new T.Mesh(gg.crown, m.top), b = new T.Mesh(gg.pav, m.body); a.castShadow = b.castShadow = Q >= 1; inner.add(a, b);
    inner.rotation.x = Math.PI / 2 - 0.5; // look mostly at the camera, a little tilted so facets show
    grp.add(inner);
    let glow = null;
    if (t >= 7) { glow = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: m.col, transparent: true, opacity: 0.25 + (t - 7) * 0.05, depthWrite: false, blending: T.AdditiveBlending })); glow.position.z = -0.8; grp.add(glow); }
    const spark = [];
    if (t >= 10 && Q >= 1) for (let k = 0; k < (t >= 13 ? 3 : 1); k++) { const s = new T.Sprite(new T.SpriteMaterial({ map: starTex, color: 0xffffff, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); grp.add(s); spark.push(s); }
    gemGrp.add(grp);
    return { grp, inner, glow, spark, t };
  }
  const cells = []; let dragGem = null;
  // ---------- table + background ----------
  let TH = { id: 0, wall: 0xffffff, glow: 0xff8a3a, ember: 0xffa050, slab: 0x8a7888 };
  function buildBg(over) {
    while (bgGrp.children.length) bgGrp.remove(bgGrp.children[0]);
    const wall = new T.Mesh(new T.PlaneGeometry(W, H), new T.MeshBasicMaterial({ map: over ? caveHot : caveTex, color: over ? 0xffffff : TH.wall })); wall.position.set(W / 2, -H / 2, -1500); bgGrp.add(wall);
    // furnace glow behind the table top
    const f = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: over ? 0xff6a2a : TH.glow, transparent: true, opacity: 0.35, depthWrite: false, blending: T.AdditiveBlending })); f.scale.set(Math.max(W, H) * 0.9, Math.max(W, H) * 0.6, 1); f.position.set(W / 2, -H * 0.05, -1400); f.userData.pulse = 0.35; bgGrp.add(f);
    // embers
    const n = [30, 70, 120][Q], pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { pos[i * 3] = Math.random() * W; pos[i * 3 + 1] = -Math.random() * H; pos[i * 3 + 2] = -1300; }
    const eg = new T.BufferGeometry(); eg.setAttribute('position', new T.BufferAttribute(pos, 3));
    const em = new T.Points(eg, new T.PointsMaterial({ map: glowTex, color: over ? 0xffa050 : TH.ember, size: 7 * Math.min(DPR, 2), sizeAttenuation: false, transparent: true, opacity: 0.8, depthWrite: false, blending: T.AdditiveBlending })); em.userData.embers = true; bgGrp.add(em);
  }
  function buildTable(o) {
    while (tblGrp.children.length) tblGrp.remove(tblGrp.children[0]);
    const { bx, by, cell, COLS, ROWS } = o, pad = cell * 0.1, tw = COLS * cell + pad * 2, th = ROWS * cell + pad * 2;
    const tex = stoneTex.clone(); tex.needsUpdate = true; tex.repeat.set(tw / 220, th / 220);
    const slab = new T.Mesh(new T.BoxGeometry(tw, th, cell * 0.5), new T.MeshLambertMaterial({ map: tex, color: TH.slab })); slab.position.set(bx + COLS * cell / 2, -(by + ROWS * cell / 2), -cell * 0.3); slab.receiveShadow = true; tblGrp.add(slab);
    // golden rim
    const rimM = new T.MeshPhongMaterial({ color: 0xd8a040, specular: 0xfff0c0, shininess: 80 });
    for (const [x, y, w, h] of [[0, -th / 2, tw + cell * 0.12, cell * 0.12], [0, th / 2, tw + cell * 0.12, cell * 0.12], [-tw / 2, 0, cell * 0.12, th], [tw / 2, 0, cell * 0.12, th]]) { const r = new T.Mesh(new T.BoxGeometry(w, h, cell * 0.16), rimM); r.position.set(slab.position.x + x, slab.position.y + y, -cell * 0.02); tblGrp.add(r); }
    const sockM = new T.MeshLambertMaterial({ color: 0x3a2440 }), ringM = new T.MeshPhongMaterial({ color: 0x8a6a7a, shininess: 30 }), seg = [10, 20, 28][Q];
    const sock = new T.CylinderGeometry(cell * 0.4, cell * 0.36, cell * 0.06, seg); sock.rotateX(Math.PI / 2);
    const ring = new T.TorusGeometry(cell * 0.41, cell * 0.035, 6, seg);
    for (let i = 0; i < COLS * ROWS; i++) {
      const x = bx + (i % COLS + 0.5) * cell, y = -(by + (Math.floor(i / COLS) + 0.5) * cell);
      const s = new T.Mesh(sock, sockM); s.position.set(x, y, -cell * 0.05); s.receiveShadow = true; tblGrp.add(s);
      const r = new T.Mesh(ring, ringM); r.position.set(x, y, -cell * 0.03); tblGrp.add(r);
    }
    // lights follow the table
    key.position.set(bx - cell * 2, -by + cell * 3, cell * 10); key.target.position.set(bx + COLS * cell / 2, -(by + ROWS * cell / 2), 0);
    key.castShadow = Q >= 1; const sc = key.shadow.camera, half = Math.max(tw, th) * 0.8; sc.left = -half; sc.right = half; sc.top = half; sc.bottom = -half; sc.near = 1; sc.far = cell * 30; sc.updateProjectionMatrix();
    key.shadow.mapSize.set(Q >= 2 ? 1024 : 512, Q >= 2 ? 1024 : 512); if (key.shadow.map) { key.shadow.map.dispose(); key.shadow.map = null; }
    key.shadow.bias = -0.002;
    warm.position.set(bx + COLS * cell / 2, -by + cell, cell * 3);
  }
  // ---------- merge bursts ----------
  const bursts = [];
  function burst(x, y, hue, cell) {
    if (Q === 0) return;
    const n = Q >= 2 ? 18 : 10, pos = new Float32Array(n * 3), vel = [];
    for (let i = 0; i < n; i++) { pos[i * 3] = x; pos[i * 3 + 1] = -y; pos[i * 3 + 2] = cell; const a = Math.random() * Math.PI * 2, s = cell * (1.5 + Math.random() * 2.5); vel.push([Math.cos(a) * s, Math.sin(a) * s]); }
    const gg = new T.BufferGeometry(); gg.setAttribute('position', new T.BufferAttribute(pos, 3));
    const p = new T.Points(gg, new T.PointsMaterial({ map: starTex, color: new T.Color().setHSL(hue / 360, 1, 0.75), size: cell * 0.28 * Math.min(DPR, 2), sizeAttenuation: false, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
    fxGrp.add(p); bursts.push({ p, vel, t: 0 });
  }
  // ---------- frame ----------
  let prevGrid = null, prevOver = false;
  function frame(o) {
    if (!R) return false;
    const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (o.w !== W || o.h !== H || o.dpr !== DPR) { W = o.w; H = o.h; DPR = o.dpr; R.setSize(W, H, false); cam.left = 0; cam.right = W; cam.top = 0; cam.bottom = -H; cam.updateProjectionMatrix(); tblKey = bgKey = ''; }
    R.setPixelRatio([1, Math.min(DPR, 1.5), Math.min(DPR, 2)][Q]);
    const ov = o.over > 0;
    TH = o.theme || TH; const bk = W + 'x' + H + ':' + Q + ':' + ov + ':' + TH.id; if (bk !== bgKey) { bgKey = bk; buildBg(ov); }
    const tk = o.bx + ':' + o.by + ':' + o.cell + ':' + Q + ':' + TH.id; if (tk !== tblKey) { tblKey = tk; buildTable(o); }
    for (const c of bgGrp.children) {
      if (c.userData.pulse) c.material.opacity = c.userData.pulse * (0.85 + Math.sin(o.time * 2.3) * 0.12 + (ov ? 0.4 : 0));
      if (c.userData.embers) { const a = c.geometry.attributes.position.array; for (let i = 0; i < a.length; i += 3) { a[i + 1] += dt * (25 + (i % 7) * 6) * (ov ? 2.2 : 1); a[i] += Math.sin(o.time + i) * dt * 8; if (a[i + 1] > 0) { a[i + 1] = -H; a[i] = Math.random() * W; } } c.geometry.attributes.position.needsUpdate = true; }
    }
    warm.intensity = 0.8 + Math.sin(o.time * 3) * 0.08 + (ov ? 0.6 : 0);
    // gems on the board
    const { grid, cell, bx, by, COLS, HUES, anim } = o;
    for (let i = 0; i < grid.length; i++) {
      const t = grid[i]; let c = cells[i];
      if (c && (c.t !== t || c.hue !== HUES[t - 1])) { gemGrp.remove(c.grp); c = cells[i] = null; }
      if (!t) continue;
      if (!c) { c = cells[i] = makeGem(t, HUES[t - 1]); c.hue = HUES[t - 1]; }
      let sc = 1; if (anim[i] > 0) sc = anim[i] < 0.5 ? 0.6 + anim[i] * 1.4 : 1.3 - (anim[i] - 0.5) * 0.6;
      const x = bx + (i % COLS + 0.5) * cell, y = by + (Math.floor(i / COLS) + 0.5) * cell, bob = Math.sin(o.time * 2 + i) * cell * 0.025;
      c.grp.position.set(x, -y + bob, cell * 0.42); const s = cell * 0.36 * sc * (1 + Math.min(t, 16) * 0.008); c.grp.scale.setScalar(s);
      c.inner.rotation.y = o.time * (0.5 + (t % 3) * 0.15) + i; // spin around own axis: facets flash in the light
      if (c.glow) { c.glow.scale.set(3.4, 3.4, 1); c.glow.material.opacity = (0.25 + (t - 7) * 0.05) * (0.85 + Math.sin(o.time * 3 + i) * 0.15); }
      c.spark.forEach((sp, k) => { const ph = (o.time * 0.9 + k * 0.37 + i * 0.13) % 1.6; const v = ph < 0.4 ? Math.sin(ph / 0.4 * Math.PI) : 0; sp.material.opacity = v; sp.scale.set(0.9 * v + 0.01, 0.9 * v + 0.01, 1); sp.position.set(Math.cos(k * 2.1 + i) * 0.55, Math.sin(k * 2.1 + i) * 0.55, 1.2); });
      // merge just happened here: burst
      if (prevGrid && prevGrid[i] && t === prevGrid[i] + 1 && anim[i] > 0 && anim[i] < 0.2) burst(x, y, HUES[t - 1], cell);
    }
    for (let i = grid.length; i < cells.length; i++) if (cells[i]) { gemGrp.remove(cells[i].grp); cells[i] = null; }
    prevGrid = grid.slice();
    // dragged gem
    if (o.drag) {
      if (!dragGem || dragGem.t !== o.drag.t || dragGem.hue !== HUES[o.drag.t - 1]) { if (dragGem) gemGrp.remove(dragGem.grp); dragGem = makeGem(o.drag.t, HUES[o.drag.t - 1]); dragGem.hue = HUES[o.drag.t - 1]; }
      dragGem.grp.position.set(o.drag.x, -o.drag.y, cell * 1.4); dragGem.grp.scale.setScalar(cell * 0.46); dragGem.inner.rotation.y = o.time * 3; if (dragGem.glow) dragGem.glow.scale.set(3.4, 3.4, 1);
    } else if (dragGem) { gemGrp.remove(dragGem.grp); dragGem = null; }
    for (let k = bursts.length - 1; k >= 0; k--) { const b = bursts[k]; b.t += dt; const a = b.p.geometry.attributes.position.array; b.vel.forEach((v, i) => { a[i * 3] += v[0] * dt; a[i * 3 + 1] += v[1] * dt; v[0] *= 0.93; v[1] *= 0.93; }); b.p.geometry.attributes.position.needsUpdate = true; b.p.material.opacity = 1 - b.t / 0.7; if (b.t > 0.7) { fxGrp.remove(b.p); b.p.geometry.dispose(); b.p.material.dispose(); bursts.splice(k, 1); } }
    prevOver = ov;
    R.render(scene, cam);
    if (gfx === 'auto' && !fps.done && o.playing) { fps.t += dt; fps.n++; fps.sum += dt; if (fps.t > 3) { const f = fps.n / fps.sum; if (f < 45 && Q > 0 && fps.tries < 2) { fps.tries++; applyQ(Q - 1); } else fps.done = true; fps.n = fps.sum = fps.t = 0; } }
    return true;
  }
  window.Forge3D = { init, frame, setQ, get gfx() { return gfx; }, get q() { return Q; } };
})();
