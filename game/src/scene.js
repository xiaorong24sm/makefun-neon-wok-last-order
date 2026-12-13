// Procedural night-market scene: dim neon street behind, one bright stall in front.
// Canvas only, no assets. Drawn every frame with time-based animation + particles.
// Lighting model: ONE key light - the wok flame at (352, 392). Every contact
// shadow falls away from it, guests are rim-lit on their wok side, and a
// cached multiply lightmap pools warm light around it while cooling the
// corners. Three depth layers (far lane / mid stalls / near stall) are
// separated by atmospheric haze; additive glow is reserved for three focal
// points only: the wok flame, the wok-hei flame heart, the title arch sign.
export class Scene {
  constructor(canvas) {
    this.cv = canvas; this.ctx = canvas.getContext('2d');
    this.particles = []; this.t = 0; this.heat = 1; this.toss = 0; this.shake = 0;
    this.reduced = false; this.particleScale = 1; this.hitStop = 0; // comfort settings (main.js)
    this.mode = 'battle'; this.stars = [];
    for (let i = 0; i < 90; i++) this.stars.push([Math.random() * 1280, Math.random() * 240, Math.random() * 1.6 + 0.4]);
    this.crowd = Array.from({ length: 14 }, (_, i) => ({ x: (i * 97) % 1280, s: 0.7 + (i % 5) * 0.12, v: 6 + (i % 4) * 3, ph: i * 1.7 }));
    this.lightmap = null; this.lightKey = '';
    this.resize();
  }
  // Render at device pixel ratio (capped at 2) so the scene stays crisp
  // when the 1280x720 stage is scaled up on large / retina displays.
  resize() {
    const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    if (this.dpr === dpr && this.cv.width === 1280 * dpr) return;
    this.dpr = dpr;
    this.cv.width = 1280 * dpr; this.cv.height = 720 * dpr;
    this.cv.style.width = '1280px'; this.cv.style.height = '720px';
  }
  // Contact shadow cast away from the single key light at (352, 392).
  shadow(c, x, y, rx, ry, alpha = 0.35) {
    const dx = Math.max(-34, Math.min(34, (x - 352) * 0.09));
    c.fillStyle = `rgba(4,4,14,${alpha})`;
    c.beginPath(); c.ellipse(x + dx, y, rx, ry, 0, 0, 7); c.fill();
  }
  // Additive glow - focal points only, never decoration.
  glow(c, x, y, r, rgb, alpha) {
    c.save(); c.globalCompositeOperation = 'lighter';
    const g = c.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, `rgba(${rgb},${alpha})`); g.addColorStop(1, `rgba(${rgb},0)`);
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
    c.restore();
  }
  // Cached multiply lightmap: white-warm at the key light, cool and dark
  // toward the corners. Rebuilt only when the heat bucket changes.
  applyLightmap(c) {
    const bucket = this.heat >= 7 ? 3 : this.heat >= 5 ? 2 : this.heat >= 3 ? 1 : 0;
    const key = bucket + ':' + (this.mode === 'battle' ? 'b' : 'o');
    if (this.lightKey !== key) {
      this.lightKey = key;
      const lm = document.createElement('canvas'); lm.width = 640; lm.height = 360;
      const g = lm.getContext('2d');
      const lx = 352 / 2, ly = 392 / 2, r = 300 + bucket * 42;
      const rg = g.createRadialGradient(lx, ly, 10, lx, ly, r);
      rg.addColorStop(0, 'rgb(255,247,230)');
      rg.addColorStop(0.38, 'rgb(240,230,220)');
      rg.addColorStop(0.72, 'rgb(202,200,226)');
      rg.addColorStop(1, 'rgb(156,162,204)'); // floor lifted: corners stay night-blue, never dead black
      g.fillStyle = rg; g.fillRect(0, 0, 640, 360);
      const top = g.createLinearGradient(0, 0, 0, 360);
      top.addColorStop(0, 'rgba(70,80,130,0.28)'); top.addColorStop(0.34, 'rgba(70,80,130,0)');
      top.addColorStop(1, 'rgba(40,36,80,0.16)');
      g.fillStyle = top; g.fillRect(0, 0, 640, 360);
      this.lightmap = lm;
    }
    c.save(); c.globalCompositeOperation = 'multiply';
    c.drawImage(this.lightmap, 0, 0, 1280, 720);
    c.restore();
  }
  haze(c, alpha) { // atmospheric perspective wash between depth layers
    const hz = c.createLinearGradient(0, 120, 0, 580);
    hz.addColorStop(0, `rgba(96,116,190,${alpha})`);
    hz.addColorStop(0.6, `rgba(96,116,190,${alpha * 0.55})`);
    hz.addColorStop(1, 'rgba(20,16,44,0)');
    c.fillStyle = hz; c.fillRect(0, 120, 1280, 460);
  }
  burst(x, y, n, color, speed = 160, life = 0.7, size = 4, grav = -60) {
    n = Math.round(n * this.particleScale);
    if (this.particles.length > 420) this.particles.splice(0, this.particles.length - 420);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = speed * (0.3 + Math.random() * 0.9);
      this.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
        life: life * (0.5 + Math.random()), max: life, color, size: size * (0.5 + Math.random()), grav });
    }
  }
  confetti(x, y, n = 18) {
    n = Math.round(n * this.particleScale);
    if (this.particles.length > 420) this.particles.splice(0, this.particles.length - 420);
    const cols = ['#ffcf5c', '#ff4d6d', '#2ec4b6', '#8fe3a8', '#ffb84d'];
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.7, v = 190 + Math.random() * 220;
      this.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        life: 0.9 + Math.random() * 0.5, max: 1.3, color: cols[i % cols.length],
        size: 5 + Math.random() * 5, grav: 330, confetti: true, rot: Math.random() * 7, vr: (Math.random() - 0.5) * 14 });
    }
  }
  steam(x, y, n = 3) {
    n = Math.max(1, Math.round(n * this.particleScale));
    if (this.particles.length > 420) return;
    for (let i = 0; i < n; i++) this.particles.push({ x: x + (Math.random() - 0.5) * 90, y,
      vx: (Math.random() - 0.5) * 24, vy: -46 - Math.random() * 40, life: 1.6, max: 1.6,
      color: 'rgba(235,242,245,0.5)', size: 13 + Math.random() * 16, grav: -14, puff: true });
  }
  frame(dt) {
    // Hit-stop: big moments freeze the scene (not the HUD, not input) for
    // 60-90ms. Rules, timing and hitboxes are untouched; reduced motion skips it.
    let pdt = dt;
    if (this.hitStop > 0) { this.hitStop = Math.max(0, this.hitStop - dt); pdt = 0; }
    this.t += pdt === 0 ? 0 : this.reduced ? dt * 0.55 : dt;
    const c = this.ctx, W = 1280, H = 720;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.save();
    if (this.shake > 0.01) {
      const s = this.shake * this.shake * 14;
      c.translate(Math.sin(this.t * 61) * s, Math.cos(this.t * 53) * s * 0.7);
      this.shake = Math.max(0, this.shake - dt * 1.6);
    }
    // --- far layer: sky, rooftops, dim signs, lantern strings, crowd ---
    this.sky(c, W, H); this.street(c, W, H); this.signs(c); this.lanterns(c);
    if (this.mode === 'title') this.crowdLayer(c, this.reduced ? dt * 0.25 : dt);
    this.haze(c, 0.10);
    // --- mid layer: arch, back stalls, lane furniture ---
    if (this.mode === 'title') this.arch(c);
    this.backStalls(c);
    if (this.mode === 'battle') this.laneProps(c);
    else if (this.mode !== 'map' && this.mode !== 'title') {
      c.save(); c.globalAlpha = 0.8; c.translate(0, 44); this.laneProps(c); c.restore();
    }
    this.haze(c, 0.045);
    // --- near layer: the stall, the chef, the wok (key light lives here) ---
    if (this.mode === 'battle' || this.mode === 'title') { this.stall(c); this.cook(c); this.wok(c, pdt); this.counterFront(c); }
    else if (this.mode !== 'map') { c.save(); c.globalAlpha = 0.85; c.translate(0, 44); this.stall(c); this.cook(c); this.counterFront(c); c.restore(); }
    if (this.mode === 'battle') this.serveArc(c);
    // --- lighting pass: multiply lightmap, then additive focal glow ---
    this.applyLightmap(c);
    if (this.mode === 'battle' || this.mode === 'title')
      this.glow(c, 352, 386, 215 + this.heat * 13, this.heat >= 3 ? '255,140,50' : '90,160,255',
        0.20 + 0.035 * Math.sin(this.t * 6) + this.heat * 0.012); // focal 1: wok flame
    if (this.mode === 'battle')
      this.glow(c, 825, 258 + Math.sin(this.t * 3) * 5, 150, '255,140,50', 0.26); // focal 2: flame heart
    if (this.mode === 'title')
      this.glow(c, 820, 281, 190, '255,170,80', 0.16); // focal 3: arch sign
    this.updateParticles(c, pdt);
    this.foreground(c);
    // vignette centred toward the key light, plus a top falloff for the HUD
    const vg = c.createRadialGradient(520, 350, 360, 640, 360, 880);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(0.72, 'rgba(4,6,18,0.08)');
    vg.addColorStop(1, 'rgba(3,4,14,0.34)');
    c.fillStyle = vg; c.fillRect(0, 0, W, H);
    const top = c.createLinearGradient(0, 0, 0, 92);
    top.addColorStop(0, 'rgba(3,4,14,0.32)'); top.addColorStop(1, 'rgba(3,4,14,0)');
    c.fillStyle = top; c.fillRect(0, 0, W, 92);
    c.restore();
  }
  sky(c, W, H) {
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#141a42'); g.addColorStop(0.42, '#2c2e5c'); g.addColorStop(0.7, '#5c3550'); g.addColorStop(1, '#3a2440');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    if (this.mode === 'title') { c.fillStyle = 'rgba(245,236,215,0.14)'; c.beginPath(); c.arc(640, 104, 58, 0, 7); c.fill(); c.fillStyle = '#f5ecd7'; c.beginPath(); c.arc(640, 104, 27, 0, 7); c.fill(); }
    c.fillStyle = 'rgba(255,255,255,0.75)';
    for (const [x, y, r] of this.stars) { c.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(this.t + x)); c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
    c.globalAlpha = 1;
    // far rooftops
    c.fillStyle = '#232850';
    const roofs = [[0,190,180],[150,150,150],[290,205,190],[460,140,160],[600,185,210],[790,145,170],[940,200,180],[1100,160,190]];
    for (const [x, y, w] of roofs) { c.fillRect(x, y, w, 400); c.beginPath(); c.moveTo(x - 8, y); c.lineTo(x + w / 2, y - 34); c.lineTo(x + w + 8, y); c.fill(); }
    c.strokeStyle = 'rgba(140,150,210,0.20)'; c.lineWidth = 2;
    for (const [x, y, w] of roofs) for (let i = 1; i < 4; i++) {
      c.beginPath(); c.moveTo(x + w / 2 - (w / 2 + 8) * i / 4, y - 34 + 34 * i / 4);
      c.lineTo(x + w / 2 + (w / 2 + 8) * i / 4, y - 34 + 34 * i / 4); c.stroke();
    }
    for (let i = 0; i < 30; i++) {
      const x = (i * 173) % 1240 + 14, y = 196 + (i * 67) % 200;
      if ((i * 7) % 3 === 0) continue;
      c.fillStyle = i % 4 === 0 ? 'rgba(150,220,220,0.5)' : 'rgba(255,196,96,0.62)';
      c.fillRect(x, y, 7, 10);
      c.fillStyle = 'rgba(10,10,28,0.55)'; c.fillRect(x + 3, y, 1.6, 10);
    }
  }
  street(c, W, H) {
    const g = c.createLinearGradient(0, 470, 0, H);
    g.addColorStop(0, '#382a4c'); g.addColorStop(1, '#221a36');
    c.fillStyle = g; c.fillRect(0, 470, W, H - 470);
    // wet reflections: smeared neon streaks
    const streaks = [['#ff4d6d', 150], ['#2ec4b6', 380], ['#ffb84d', 640], ['#ff4d6d', 900], ['#2ec4b6', 1120]];
    for (const [col, x] of streaks) {
      const rg = c.createLinearGradient(0, 480, 0, 700);
      rg.addColorStop(0, col + '80'); rg.addColorStop(1, col + '00');
      c.fillStyle = rg;
      for (let i = 0; i < 9; i++) { const w = 26 - i * 2 + Math.sin(this.t * 2 + i + x) * 4;
        c.fillRect(x - w / 2 + Math.sin(i * 2.4 + x) * 7, 486 + i * 24, w, 13); }
    }
    // wet cobblestones: offset rows of worn ellipses catching lane light
    for (let row = 0; row < 6; row++) {
      const y = 500 + row * 38, rw = 46 + row * 9;
      for (let i = 0; i < 22; i++) {
        const x = i * rw + (row % 2) * rw / 2 - 20;
        c.fillStyle = `rgba(${86 + ((i * 13 + row * 7) % 26)},${72 + ((i * 7) % 18)},${104 + ((i * 11) % 24)},0.34)`;
        c.beginPath(); c.ellipse(x, y, rw * 0.46, 13 + row * 2.2, 0, 0, 7); c.fill();
        c.strokeStyle = 'rgba(10,8,24,0.35)'; c.lineWidth = 1.6; c.stroke();
        c.fillStyle = 'rgba(255,220,170,0.10)';
        c.beginPath(); c.ellipse(x - rw * 0.14, y - 4, rw * 0.2, 4.5, -0.2, 0, 7); c.fill();
      }
    }
  }
  signs(c) {
    // Background signage stays dim and at the edges so UI subjects own the frame.
    const all = [
      ['TEA', 1120, 250, '#ffb84d', 22], ['MALA', 1106, 404, '#ff4d6d', 22]]; // left side is the stall + WOK sign now
    const signs = this.mode === 'title' ? all : [];
    c.textAlign = 'center';
    for (const [txt, x, y, col, size] of signs) {
      c.save(); c.globalAlpha = this.mode === 'battle' ? 0.34 : 0.5;
      c.font = `900 ${size}px "Trebuchet MS", system-ui, sans-serif`;
      c.shadowColor = col; c.shadowBlur = 14;
      c.strokeStyle = col; c.lineWidth = 1.4;
      const w = c.measureText(txt).width + 26;
      c.beginPath(); c.roundRect(x - w / 2, y - size - 10, w, size + 20, 10); c.stroke();
      c.fillStyle = '#fff5f7'; c.fillText(txt, x, y);
      c.restore();
    }
  }
  lanterns(c) {
    c.save(); c.globalAlpha = this.mode === 'title' ? 1 : 0.88;
    for (let row = 0; row < (this.mode === 'title' ? 2 : 1); row++) {
      const y0 = 34 + row * 58, sag = 42 - row * 8;
      c.strokeStyle = 'rgba(20,16,30,0.8)'; c.lineWidth = 2.5; c.beginPath();
      for (let x = -20; x <= 1300; x += 40) { const y = y0 + Math.sin((x / 1280) * Math.PI) * sag; x === -20 ? c.moveTo(x, y) : c.lineTo(x, y); }
      c.stroke();
      for (let i = 0; i < 9; i++) {
        const x = 84 + i * 142 + row * 52, y = y0 + Math.sin((x / 1280) * Math.PI) * sag + 22;
        const sway = Math.sin(this.t * 1.3 + i * 1.9 + row) * 4;
        const g = c.createRadialGradient(x + sway, y, 2, x + sway, y, 27);
        g.addColorStop(0, 'rgba(255,120,80,0.20)'); g.addColorStop(1, 'rgba(255,80,60,0)');
        c.fillStyle = g; c.beginPath(); c.arc(x + sway, y, 27, 0, 7); c.fill();
        c.fillStyle = i % 3 === 1 ? '#e4572e' : '#d93a2b';
        c.beginPath(); c.ellipse(x + sway, y, 15, 18, 0, 0, 7); c.fill();
        c.strokeStyle = 'rgba(120,20,16,0.65)'; c.lineWidth = 1.4;
        for (const dx of [-9, -4.5, 0, 4.5, 9]) { c.beginPath(); c.ellipse(x + sway + dx * 0.35, y, Math.max(2, 15 - Math.abs(dx) * 1.15), 18, 0, 0, 7); c.stroke(); }
        c.fillStyle = '#f7c948'; c.fillRect(x + sway - 6, y - 21, 12, 5); c.fillRect(x + sway - 6, y + 16, 12, 5);
        c.strokeStyle = '#f7c948'; c.beginPath(); c.moveTo(x + sway, y + 21); c.lineTo(x + sway, y + 34); c.stroke();
      }
    }
    c.restore();
  }

  arch(c) {
    // market archway mid-ground, fills the lane between stall and guests
    c.save(); c.globalAlpha = 0.9;
    c.fillStyle = '#3a2a3f'; c.fillRect(668, 300, 14, 212); c.fillRect(958, 300, 14, 212);
    c.fillStyle = '#8a1f2d'; c.beginPath(); c.roundRect(648, 252, 344, 58, 12); c.fill();
    c.strokeStyle = '#ffcf5c'; c.lineWidth = 3; c.beginPath(); c.roundRect(648, 252, 344, 58, 12); c.stroke();
    c.fillStyle = '#ffe9b0'; c.font = '900 30px "Trebuchet MS",sans-serif'; c.textAlign = 'center';
    c.shadowColor = '#ffb84d'; c.shadowBlur = 16;
    c.fillText('NIGHT MARKET', 820, 291);
    c.shadowBlur = 0;
    for (let i = 0; i < 7; i++) {
      const x = 684 + i * 46, y = 326 + Math.sin(this.t * 1.6 + i) * 3;
      c.fillStyle = i % 2 ? '#e4572e' : '#d93a2b';
      c.beginPath(); c.ellipse(x, y, 12, 15, 0, 0, 7); c.fill();
      c.fillStyle = '#f7c948'; c.fillRect(x - 5, y - 18, 10, 4);
    }
    // stools and a steamer cart silhouette
    c.fillStyle = 'rgba(16,14,34,0.85)';
    for (const x of [716, 796, 876]) { c.beginPath(); c.ellipse(x, 462, 30, 9, 0, 0, 7); c.fill(); c.fillRect(x - 4, 462, 8, 42); }
    c.restore();
  }
  crowdLayer(c, dt) {
    c.fillStyle = 'rgba(10,10,24,0.55)';
    for (const p of this.crowd) {
      p.x += p.v * dt; if (p.x > 1340) p.x = -60;
      const bob = Math.abs(Math.sin(this.t * 5 + p.ph)) * 4, y = 512 - bob, s = p.s;
      c.beginPath(); c.arc(p.x, y - 52 * s, 11 * s, 0, 7); c.fill();
      c.beginPath(); c.roundRect(p.x - 13 * s, y - 42 * s, 26 * s, 46 * s, 10 * s); c.fill();
    }
  }

  laneProps(c) {
    // Mid-ground lane furniture between stall and guest: tables, stools,
    // steamer stacks fill the battle frame with depth.
    c.save();
    this.shadow(c, 700, 506, 74, 12, 0.34);
    this.shadow(c, 701, 536, 84, 10, 0.28);
    // steamer stack with steam curls
    for (let i = 0; i < 3; i++) {
      const y = 470 - i * 30;
      c.fillStyle = i % 2 ? '#b98a52' : '#c99a5e'; c.beginPath(); c.roundRect(646, y, 108, 30, 7); c.fill();
      c.fillStyle = 'rgba(90,58,28,0.55)'; c.fillRect(646, y + 22, 108, 5);
      c.strokeStyle = 'rgba(90,58,28,0.4)'; c.lineWidth = 2;
      for (let x = 662; x < 748; x += 14) { c.beginPath(); c.moveTo(x, y + 4); c.lineTo(x, y + 22); c.stroke(); }
    }
    c.fillStyle = '#8a6d4b'; c.beginPath(); c.ellipse(700, 404, 58, 13, 0, 0, 7); c.fill();
    c.fillStyle = '#a97e50'; c.beginPath(); c.ellipse(700, 400, 52, 11, 0, 0, 7); c.fill();
    c.strokeStyle = 'rgba(235,242,245,0.55)'; c.lineWidth = 4; c.lineCap = 'round';
    for (const dx of [-26, 0, 26]) {
      c.beginPath(); const wob = Math.sin(this.t * 2.4 + dx) * 5;
      c.moveTo(700 + dx, 392); c.bezierCurveTo(692 + dx + wob, 368, 710 + dx - wob, 352, 700 + dx + wob, 328); c.stroke();
    }
    // sauce bottle shelf
    c.fillStyle = '#5b4636'; c.fillRect(626, 522, 150, 9);
    const sauces = ['#d93a2b', '#f4b942', '#58b368', '#6b4f8a', '#e4572e', '#2e7f9e'];
    sauces.forEach((col, i) => {
      const x = 640 + i * 23;
      c.fillStyle = col; c.beginPath(); c.roundRect(x, 492, 16, 31, 4); c.fill();
      c.fillRect(x + 4, 484, 8, 9);
      c.fillStyle = 'rgba(255,255,255,0.4)'; c.fillRect(x + 3, 496, 4, 20);
      c.fillStyle = '#f3e5c3'; c.fillRect(x + 2, 504, 12, 10);
    });
    c.restore();
  }
  stall(c) {
    c.save();
    // warm stall light the chef stands in: separates figure from lane
    // without a cut-out halo, and pools on the counter
    const sg = c.createRadialGradient(290, 350, 30, 290, 350, 360);
    sg.addColorStop(0, 'rgba(255,176,92,0.20)'); sg.addColorStop(0.6, 'rgba(255,150,80,0.08)');
    sg.addColorStop(1, 'rgba(255,150,80,0)');
    c.fillStyle = sg; c.fillRect(-70, -10, 720, 720);
    // canopy
    for (let i = 0; i < 10; i++) {
      c.fillStyle = i % 2 ? '#c93b4a' : '#f3e5c3';
      c.beginPath();
      c.moveTo(56 + i * 52, 158); c.lineTo(108 + i * 52, 158); c.lineTo(96 + i * 52, 196); c.lineTo(44 + i * 52, 196);
      c.closePath(); c.fill();
    }
    const canG = c.createLinearGradient(0, 158, 0, 200);
    canG.addColorStop(0, 'rgba(255,255,255,0.22)'); canG.addColorStop(1, 'rgba(60,10,20,0.30)');
    c.fillStyle = canG; c.beginPath(); c.moveTo(44, 196); c.lineTo(56, 158); c.lineTo(576, 158); c.lineTo(564, 196); c.closePath(); c.fill();
    c.fillStyle = 'rgba(0,0,0,0.18)'; c.fillRect(44, 188, 520, 10);
    this.shadow(c, 310, 554, 300, 22, 0.38);
    for (const x of [66, 542]) { c.fillStyle = '#5b4636'; c.fillRect(x, 196, 10, 300); }
    // string bulbs under canopy
    for (let i = 0; i < 9; i++) {
      const x = 84 + i * 58, y = 206 + Math.sin(i * 1.1) * 5;
      const g = c.createRadialGradient(x, y, 1, x, y, 12);
      g.addColorStop(0, 'rgba(255,207,92,0.38)'); g.addColorStop(1, 'rgba(255,207,92,0)');
      c.fillStyle = g; c.beginPath(); c.arc(x, y, 12, 0, 7); c.fill();
      c.fillStyle = '#ffe9b0'; c.beginPath(); c.arc(x, y, 4.5, 0, 7); c.fill();
    }
    // stainless counter
    const g = c.createLinearGradient(0, 472, 0, 548);
    g.addColorStop(0, '#cfd8dc'); g.addColorStop(0.12, '#90a4ae'); g.addColorStop(0.5, '#607d8b'); g.addColorStop(1, '#37474f');
    c.fillStyle = g; c.beginPath(); c.roundRect(40, 472, 560, 76, 10); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(48, 476, 544, 5);
    // ingredient crates on counter ends
    this.crate(c, 62, 428, ['#e2483d', '#f7c948', '#7fbf5a']);
    this.crate(c, 486, 428, ['#ff8c69', '#e9c46a', '#9bc53d']);
    // vertical neon sign hanging off the left pole
    c.save();
    c.shadowColor = '#ff4d6d'; c.shadowBlur = 16;
    c.fillStyle = '#4a1020'; c.beginPath(); c.roundRect(24, 212, 36, 122, 9); c.fill();
    c.strokeStyle = '#ff4d6d'; c.lineWidth = 2.4; c.beginPath(); c.roundRect(24, 212, 36, 122, 9); c.stroke();
    c.shadowBlur = 10; c.fillStyle = '#ffe9b0'; c.textAlign = 'center';
    c.font = '900 24px "Trebuchet MS",sans-serif';
    c.fillText('W', 42, 248); c.fillText('O', 42, 282); c.fillText('K', 42, 316);
    c.restore();
    c.restore();
  }
  counterFront(c) {
    // Counter front drawn OVER the chef's waist: she stands behind the
    // stall counter, in the scene, instead of floating in front of it.
    c.save();
    const g = c.createLinearGradient(0, 486, 0, 562);
    g.addColorStop(0, '#8fa8b5'); g.addColorStop(0.14, '#607d8b'); g.addColorStop(1, '#2c3e4a');
    c.fillStyle = g; c.beginPath(); c.roundRect(36, 486, 568, 76, 10); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.4)'; c.fillRect(44, 490, 552, 5);
    c.fillStyle = 'rgba(255,176,92,0.20)'; c.fillRect(44, 496, 552, 10); // flame light on steel
    c.strokeStyle = 'rgba(16,24,32,0.55)'; c.lineWidth = 3;
    for (const x of [178, 320, 462]) { c.beginPath(); c.moveTo(x, 500); c.lineTo(x, 556); c.stroke(); }
    // hand-written menu stickers on the counter front
    const stickers = [[64, '#f3e5c3'], [128, '#ffd9d2'], [192, '#d8efc0']];
    for (const [x, col] of stickers) {
      c.save(); c.translate(x + 24, 528); c.rotate((x % 3 - 1) * 0.05);
      c.fillStyle = col; c.beginPath(); c.roundRect(-24, -19, 48, 38, 5); c.fill();
      c.strokeStyle = 'rgba(90,58,28,0.7)'; c.lineWidth = 2.6; c.lineCap = 'round';
      c.beginPath(); c.moveTo(-15, -8); c.lineTo(9, -8); c.moveTo(-15, 1); c.lineTo(15, 1);
      c.moveTo(-15, 10); c.lineTo(4, 10); c.stroke();
      c.fillStyle = '#d93a2b'; c.beginPath(); c.arc(15, -10, 5, 0, 7); c.fill();
      c.restore();
    }
    c.restore();
  }
  crate(c, x, y, cols) {
    this.shadow(c, x + 46, y + 50, 52, 8, 0.3);
    c.fillStyle = '#7a5230'; c.beginPath(); c.roundRect(x, y, 92, 46, 5); c.fill();
    c.fillStyle = '#5d3d22'; c.fillRect(x, y + 14, 92, 5); c.fillRect(x, y + 30, 92, 5);
    cols.forEach((col, i) => { for (let j = 0; j < 4; j++) {
      c.fillStyle = col; c.beginPath(); c.arc(x + 16 + i * 30 + (j % 2) * 8, y + 4 - (j > 1 ? 9 : 0), 10, 0, 7); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.arc(x + 12 + i * 30 + (j % 2) * 8, y - (j > 1 ? 12 : 3), 3.4, 0, 7); c.fill();
    }});
  }
  cook(c) {
    const bob = Math.sin(this.t * 2.2) * 3, toss = Math.max(0, this.toss);
    const x = 118, y = 502 + bob;
    this.shadow(c, x + 6, 566, 92, 13, 0.42); // grounded at the counter base
    c.save(); c.translate(x, y);
    const squash = 1 - toss * 0.10;
    c.scale(1.28 * (1 + toss * 0.06), 1.28 * squash);
    // body: shirt + apron
    c.fillStyle = '#2ec4b6'; c.beginPath(); c.roundRect(-40, -118, 80, 122, 26); c.fill();
    const cg2 = c.createLinearGradient(-40, -118, 40, 4);
    cg2.addColorStop(0, 'rgba(255,255,255,0.30)'); cg2.addColorStop(0.5, 'rgba(255,255,255,0)'); cg2.addColorStop(1, 'rgba(0,40,40,0.34)');
    c.fillStyle = cg2; c.beginPath(); c.roundRect(-40, -118, 80, 122, 26); c.fill();
    c.fillStyle = '#f6efe0'; c.beginPath(); c.roundRect(-30, -102, 60, 104, 12); c.fill();
    c.fillStyle = '#d93a2b'; c.fillRect(-30, -102, 60, 10);
    c.fillStyle = '#8a6d4b'; c.font = '900 11.5px "Trebuchet MS",sans-serif'; c.textAlign = 'center';
    c.fillText('CHEF', 0, -62);
    // apron pocket, strap, neckerchief, sleeve cuffs
    c.strokeStyle = 'rgba(138,109,75,0.65)'; c.lineWidth = 2.4;
    c.beginPath(); c.roundRect(-17, -34, 34, 26, 5); c.stroke();
    c.beginPath(); c.moveTo(-30, -92); c.lineTo(30, -92); c.stroke();
    c.fillStyle = '#d93a2b'; c.beginPath(); c.moveTo(-15, -112); c.lineTo(15, -112); c.lineTo(0, -92); c.closePath(); c.fill();
    c.fillStyle = '#a8231a'; c.beginPath(); c.arc(0, -110, 5.5, 0, 7); c.fill();
    c.fillStyle = '#159a8c';
    c.beginPath(); c.roundRect(-52, -108, 24, 34, 10); c.fill();
    c.beginPath(); c.roundRect(28, -108, 24, 34, 10); c.fill();
    // head
    const sk = c.createRadialGradient(-11, -158, 6, 0, -146, 38);
    sk.addColorStop(0, '#ffe3c2'); sk.addColorStop(0.55, '#f2c9a0'); sk.addColorStop(1, '#d99a68');
    c.fillStyle = sk; c.beginPath(); c.arc(0, -146, 31, 0, 7); c.fill();
    c.strokeStyle = 'rgba(255,184,77,0.8)'; c.lineWidth = 3; c.beginPath(); c.arc(0, -146, 30, -0.9, 0.7); c.stroke();
    c.fillStyle = '#d93a2b'; c.beginPath(); c.arc(0, -158, 32, Math.PI, 0); c.fill(); // headscarf
    c.fillRect(-32, -162, 64, 10);
    c.beginPath(); c.moveTo(26, -160); c.lineTo(46, -146 + Math.sin(this.t * 3) * 3); c.lineTo(28, -142); c.fill();
    c.fillStyle = '#f2c9a0';
    c.beginPath(); c.arc(-31, -144, 6.5, 0, 7); c.arc(31, -144, 6.5, 0, 7); c.fill();
    c.strokeStyle = '#2b2b3a'; c.lineWidth = 2.8; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-17, -156); c.quadraticCurveTo(-11, -159, -5, -156);
    c.moveTo(5, -156); c.quadraticCurveTo(11, -159, 17, -156); c.stroke();
    c.strokeStyle = 'rgba(150,90,50,0.8)'; c.lineWidth = 2.4;
    c.beginPath(); c.moveTo(1, -144); c.quadraticCurveTo(4, -139, 0, -137); c.stroke();
    c.fillStyle = '#2b2b3a';
    c.beginPath(); c.arc(-11, -146, 3.4, 0, 7); c.arc(11, -146, 3.4, 0, 7); c.fill();
    c.fillStyle = '#fff';
    c.beginPath(); c.arc(-12.2, -147.4, 1.15, 0, 7); c.arc(9.8, -147.4, 1.15, 0, 7); c.fill();
    c.strokeStyle = '#2b2b3a'; c.lineWidth = 3; c.beginPath(); c.arc(0, -136, 10, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke();
    c.fillStyle = 'rgba(255,120,110,0.5)';
    c.beginPath(); c.arc(-19, -136, 6, 0, 7); c.arc(19, -136, 6, 0, 7); c.fill();
    c.fillStyle = '#3a2a22'; c.beginPath(); c.arc(24, -182, 13, 0, 7); c.fill();
    c.beginPath(); c.arc(-29, -152, 8, 0, 7); c.arc(29, -152, 8, 0, 7); c.fill();
    c.strokeStyle = 'rgba(138,109,75,0.5)'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(-22, -84); c.lineTo(-20, -8); c.moveTo(22, -84); c.lineTo(20, -8); c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(-28, -100, 7, 100);
    // arms at work, not dangling: right hand grips the wok handle where it
    // reaches the panel edge, left hand holds a prep bowl of greens
    const stir = Math.sin(this.t * 4.2) * 3;
    c.lineWidth = 17; c.lineCap = 'round';
    c.strokeStyle = '#159a8c'; c.beginPath(); c.moveTo(34, -96); c.lineTo(50, -84 + stir); c.stroke();
    c.strokeStyle = '#f2c9a0'; c.beginPath(); c.moveTo(50, -84 + stir); c.lineTo(41, -71 + stir); c.stroke();
    c.fillStyle = '#f2c9a0'; c.beginPath(); c.arc(40, -70 + stir, 9.5, 0, 7); c.fill();
    c.strokeStyle = 'rgba(150,90,50,0.7)'; c.lineWidth = 2.4;
    c.beginPath(); c.moveTo(34, -74 + stir); c.lineTo(46, -74 + stir); c.moveTo(34, -68 + stir); c.lineTo(46, -68 + stir); c.stroke();
    c.strokeStyle = '#159a8c'; c.lineWidth = 17;
    c.beginPath(); c.moveTo(-34, -96); c.lineTo(-52, -78); c.stroke();
    c.strokeStyle = '#f2c9a0'; c.beginPath(); c.moveTo(-52, -78); c.lineTo(-55, -63); c.stroke();
    // prep bowl in the left hand
    c.fillStyle = '#2e7f9e'; c.beginPath(); c.moveTo(-76, -62); c.lineTo(-34, -62);
    c.quadraticCurveTo(-38, -44, -55, -44); c.quadraticCurveTo(-72, -44, -76, -62); c.fill();
    c.fillStyle = '#58b368';
    for (const [bx, by] of [[-66, -64], [-55, -68], [-44, -64]]) { c.beginPath(); c.arc(bx, by, 7, 0, 7); c.fill(); }
    c.fillStyle = '#7fbf5a'; c.beginPath(); c.arc(-55, -66, 5, 0, 7); c.fill();
    if (toss > 0.15) { // seasoning specks flicked toward the wok on a toss
      c.fillStyle = '#ffcf5c';
      for (let i = 0; i < 7; i++) { const ph = (i * 0.37 + this.t * 1.4) % 1;
        c.globalAlpha = 1 - ph; c.beginPath();
        c.arc(48 + ph * 46, -78 - Math.sin(ph * Math.PI) * 20 + i * 2, 2.2, 0, 7); c.fill(); }
      c.globalAlpha = 1;
    }
    c.restore();
    this.toss = Math.max(0, this.toss - 0.045);
  }
  wok(c, dt) {
    const x = 352, y = 428, heat = this.heat;
    const lift = Math.max(0, this.toss) * 16;
    // burner + flames
    c.fillStyle = '#263238'; c.beginPath(); c.roundRect(x - 72, y + 18, 144, 34, 8); c.fill();
    const flameCols = heat >= 7 ? ['#ff3d00', '#ff9100', '#ffd54f'] : heat >= 5 ? ['#ff6d00', '#ffb300', '#ffe082']
      : heat >= 3 ? ['#fb8c00', '#ffca28', '#fff59d'] : ['#42a5f5', '#90caf9', '#e3f2fd'];
    const fh = 16 + heat * 7;
    for (let i = 0; i < 13; i++) {
      const fx = x - 62 + i * 10.5, wob = Math.sin(this.t * 17 + i * 2.3) * 5;
      const h = fh * (0.65 + 0.45 * Math.abs(Math.sin(this.t * 11 + i * 1.7)));
      for (let layer = 0; layer < 3; layer++) {
        c.fillStyle = flameCols[layer]; c.globalAlpha = 0.85 - layer * 0.18;
        c.beginPath();
        c.moveTo(fx - 8 + layer * 2.4, y + 22);
        c.quadraticCurveTo(fx + wob, y + 22 - h * (1 - layer * 0.26), fx + 8 - layer * 2.4, y + 22);
        c.fill();
      }
    }
    c.globalAlpha = 1;
    // wok body
    c.save(); c.translate(x, y - lift); c.rotate(Math.sin(this.t * 2.2) * 0.012 - this.toss * 0.05);
    const wg = c.createLinearGradient(0, -46, 0, 34);
    wg.addColorStop(0, '#546e7a'); wg.addColorStop(0.5, '#263238'); wg.addColorStop(1, '#10181d');
    c.fillStyle = wg;
    c.beginPath(); c.moveTo(-118, -34); c.quadraticCurveTo(-104, 30, 0, 34);
    c.quadraticCurveTo(104, 30, 118, -34); c.quadraticCurveTo(0, -8, -118, -34); c.fill();
    c.strokeStyle = '#90a4ae'; c.lineWidth = 5;
    c.beginPath(); c.ellipse(0, -34, 118, 21, 0, 0, 7); c.stroke();
    // sizzling contents
    const cg = c.createRadialGradient(-24, -40, 8, 0, -34, 112);
    cg.addColorStop(0, heat >= 7 ? '#5d2a16' : '#e8a34d'); cg.addColorStop(0.6, '#c65b2e'); cg.addColorStop(1, '#8a3b1e');
    c.fillStyle = cg; c.beginPath(); c.ellipse(0, -34, 110, 18, 0, 0, 7); c.fill();
    const bits = ['#e2483d', '#7fbf5a', '#f7c948', '#ff8c69', '#f3e5c3', '#9bc53d'];
    for (let i = 0; i < 26; i++) {
      const bx = Math.sin(i * 39.7) * 88, by = -34 + Math.cos(i * 23.3) * 11 + Math.sin(this.t * 9 + i) * 1.6;
      c.fillStyle = bits[i % bits.length];
      c.beginPath(); c.ellipse(bx, by, 7 + (i % 3) * 2.4, 4.2, i, 0, 7); c.fill();
    }
    // ingredients arcing out of the wok on a toss
    if (this.toss > 0.08) {
      const lift2 = Math.sin(Math.min(1, this.toss) * Math.PI);
      for (let i = 0; i < 16; i++) {
        const ph = (i * 0.618) % 1, bx = -78 + ph * 156;
        const by = -44 - lift2 * (46 + (i % 5) * 15) * Math.sin(ph * Math.PI);
        c.fillStyle = bits[i % bits.length];
        c.save(); c.translate(bx, by); c.rotate(this.t * 7 + i);
        c.beginPath(); c.ellipse(0, 0, 8, 4.6, 0, 0, 7); c.fill(); c.restore();
      }
    }
    c.strokeStyle = '#37474f'; c.lineWidth = 9; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-116, -30); c.lineTo(-184, -16); c.stroke(); // handle ends in the chef's grip
    c.beginPath(); c.moveTo(116, -30); c.lineTo(150, -22); c.stroke();
    c.restore();

    // flame tongues licking up the wok sides
    for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {
      const fx = x + side * (86 + i * 11), fh2 = (26 + heat * 6) * (0.7 + 0.4 * Math.abs(Math.sin(this.t * 13 + i * 2 + side)));
      c.fillStyle = flameCols[i % 3]; c.globalAlpha = 0.8;
      c.beginPath(); c.moveTo(fx - 8, y + 16);
      c.quadraticCurveTo(fx + Math.sin(this.t * 15 + i) * 5, y + 16 - fh2, fx + 8, y + 16); c.fill();
    }
    c.globalAlpha = 1;
    if (Math.random() < 0.55 * this.particleScale) this.steam(x, y - 58 - lift, 1);
    if (heat >= 5 && Math.random() < 0.7 * this.particleScale)
      this.burst(x + (Math.random() - 0.5) * 130, y - 44, 1, '#ffcf5c', 70, 0.45, 3, 220);
  }
  serveArc(c) {
    // Golden plating trajectory from wok to guest: the serve decision made visible.
    c.save();
    const x0 = 640, y0 = 330, x1 = 1010, y1 = 300, cx = 825, cy = 150;
    c.strokeStyle = 'rgba(255,207,92,0.42)'; c.lineWidth = 3.5;
    c.lineCap = 'round'; c.shadowColor = '#ffb84d'; c.shadowBlur = 10;
    c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(cx, cy, x1, y1); c.stroke();
    for (let i = 0; i < 5; i++) {
      const t = ((this.t * 0.16 + i / 5) % 1);
      const x = (1-t)*(1-t)*x0 + 2*(1-t)*t*cx + t*t*x1;
      const y = (1-t)*(1-t)*y0 + 2*(1-t)*t*cy + t*t*y1;
      const g = c.createRadialGradient(x, y, 1, x, y, 26);
      g.addColorStop(0, 'rgba(255,190,80,0.95)'); g.addColorStop(1, 'rgba(255,120,50,0)');
      c.fillStyle = g; c.beginPath(); c.arc(x, y, 26, 0, 7); c.fill();
      c.fillStyle = '#ffcf5c'; c.beginPath(); c.arc(x, y, 5.5, 0, 7); c.fill();
    }
    // Big wok-hei flame heart at the arc apex
    const fx = 825, fy = 266 + Math.sin(this.t * 3) * 5, fh = 78 + this.heat * 7;
    const cols = ['#e65100', '#ff9100', '#ffd54f', '#fff8e1'];
    for (const side of [-1, 1]) { // side tongues break the single-triangle silhouette
      const tw = 20, th = fh * (0.62 + 0.14 * Math.abs(Math.sin(this.t * 7 + side * 2)));
      c.fillStyle = '#ff6d00'; c.globalAlpha = 0.75;
      c.beginPath(); c.moveTo(fx + side * 30 - tw, fy + 46);
      c.bezierCurveTo(fx + side * 44, fy + 46 - th * 0.5, fx + side * 38, fy + 46 - th * 0.8, fx + side * (34 + Math.sin(this.t * 8 + side) * 5), fy + 46 - th);
      c.bezierCurveTo(fx + side * 22, fy + 46 - th * 0.55, fx + side * 30 + tw, fy + 46 - th * 0.3, fx + side * 30 + tw, fy + 46);
      c.fill(); c.globalAlpha = 1;
    }
    for (let layer = 0; layer < 4; layer++) {
      const w = 46 - layer * 11, h = fh * (1.18 - layer * 0.24);
      const wob = Math.sin(this.t * 9 + layer * 2) * 7;
      c.fillStyle = cols[layer]; c.globalAlpha = 0.92 - layer * 0.10;
      c.beginPath(); c.moveTo(fx - w, fy + 46);
      c.bezierCurveTo(fx - w * 1.15, fy + 46 - h * 0.4, fx - w * 0.25, fy + 46 - h * 0.62, fx + wob, fy + 46 - h);
      c.bezierCurveTo(fx + w * 0.55, fy + 46 - h * 0.66, fx + w * 1.05, fy + 46 - h * 0.34, fx + w, fy + 46);
      c.quadraticCurveTo(fx, fy + 64, fx - w, fy + 46); c.fill();
    }
    c.globalAlpha = 1;
    // embers spiralling up from the flame heart, filling the centre of the frame
    for (let i = 0; i < 16; i++) {
      const ph = (this.t * 0.22 + i / 16) % 1;
      const ex = fx + Math.sin(ph * 9 + i * 2.4) * (18 + ph * 46);
      const ey = fy + 40 - ph * 190;
      c.globalAlpha = (1 - ph) * 0.85;
      c.fillStyle = i % 3 ? '#ffb84d' : '#ffe082';
      c.beginPath(); c.arc(ex, ey, 3.2 - ph * 1.8, 0, 7); c.fill();
    }
    c.globalAlpha = 1;
    // wok pan grounding the flame heart: burner ring, pan, sizzling contents
    c.save(); c.translate(fx, fy + 52);
    c.fillStyle = 'rgba(0,0,0,0.4)'; c.beginPath(); c.ellipse(0, 34, 92, 13, 0, 0, 7); c.fill();
    c.fillStyle = '#263238'; c.beginPath(); c.roundRect(-56, 16, 112, 20, 7); c.fill();
    for (let i = 0; i < 9; i++) {
      const bx = -44 + i * 11, bh = 13 + 7 * Math.abs(Math.sin(this.t * 12 + i * 2.1));
      c.fillStyle = i % 2 ? '#ff9100' : '#ffb300'; c.globalAlpha = 0.9;
      c.beginPath(); c.moveTo(bx - 6, 20); c.quadraticCurveTo(bx, 20 - bh, bx + 6, 20); c.fill();
    }
    c.globalAlpha = 1;
    const pg = c.createLinearGradient(0, -16, 0, 24);
    pg.addColorStop(0, '#546e7a'); pg.addColorStop(0.55, '#263238'); pg.addColorStop(1, '#10181d');
    c.fillStyle = pg;
    c.beginPath(); c.moveTo(-88, -12); c.quadraticCurveTo(-76, 22, 0, 25);
    c.quadraticCurveTo(76, 22, 88, -12); c.quadraticCurveTo(0, 4, -88, -12); c.fill();
    c.strokeStyle = '#90a4ae'; c.lineWidth = 4;
    c.beginPath(); c.ellipse(0, -12, 88, 15, 0, 0, 7); c.stroke();
    const cont = c.createRadialGradient(-18, -16, 6, 0, -12, 84);
    cont.addColorStop(0, '#f0b45e'); cont.addColorStop(0.6, '#c65b2e'); cont.addColorStop(1, '#8a3b1e');
    c.fillStyle = cont; c.beginPath(); c.ellipse(0, -12, 80, 13, 0, 0, 7); c.fill();
    const bits2 = ['#e2483d', '#7fbf5a', '#f7c948', '#ff8c69', '#f3e5c3'];
    for (let i = 0; i < 20; i++) {
      const bx = Math.sin(i * 41.3) * 64, by = -12 + Math.cos(i * 27.7) * 8 + Math.sin(this.t * 8 + i) * 1.4;
      c.fillStyle = bits2[i % bits2.length];
      c.beginPath(); c.ellipse(bx, by, 6 + (i % 3) * 2, 3.6, i, 0, 7); c.fill();
    }
    c.strokeStyle = '#37474f'; c.lineWidth = 8; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-86, -8); c.lineTo(-124, 2); c.stroke();
    c.beginPath(); c.moveTo(86, -8); c.lineTo(118, -1); c.stroke();
    c.restore();
    c.restore();
  }
  backStalls(c) {
    // Textured mid-lane shopfronts: striped awnings, lit counters with
    // jars, hanging lanterns and vendor silhouettes - no flat blocks.
    c.save(); c.globalAlpha = this.mode === 'battle' ? 0.66 : 0.82;
    const stalls = [[620, 150, '#a83a4a', '#f3e5c3'], [800, 170, '#1f7a6e', '#ffe9b0'],
      [1000, 160, '#8a5a1f', '#ffd9d2'], [1180, 140, '#6b3a6e', '#d8efc0']];
    stalls.forEach(([x, w, col, stripe], si) => {
      this.shadow(c, x + w / 2, 716, w / 2 + 8, 12, 0.3);
      const wall = c.createLinearGradient(0, 548, 0, 720);
      wall.addColorStop(0, '#332a52'); wall.addColorStop(1, '#1c1838');
      c.fillStyle = wall; c.fillRect(x, 548, w, 172);
      // warm interior with shelf rows of jars
      const glowIn = c.createLinearGradient(0, 584, 0, 656);
      glowIn.addColorStop(0, 'rgba(255,205,120,0.92)'); glowIn.addColorStop(1, 'rgba(214,120,60,0.85)');
      c.fillStyle = glowIn; c.fillRect(x + 14, 584, w - 28, 72);
      c.fillStyle = 'rgba(90,50,24,0.85)';
      c.fillRect(x + 14, 606, w - 28, 4); c.fillRect(x + 14, 630, w - 28, 4);
      const jarCols = ['#d93a2b', '#f4b942', '#58b368', '#e4572e', '#2e7f9e', '#f3e5c3'];
      for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) {
        c.fillStyle = jarCols[(i + r * 3 + si) % jarCols.length];
        const jx = x + 22 + i * (w - 48) / 5;
        c.beginPath(); c.roundRect(jx, 590 + r * 24, 11, 15, 3); c.fill();
        c.fillStyle = 'rgba(255,255,255,0.45)'; c.fillRect(jx + 2, 592 + r * 24, 3, 9);
      }
      // vendor silhouette behind the counter
      c.fillStyle = 'rgba(24,18,40,0.88)';
      const vx = x + w * (0.32 + si * 0.11);
      c.beginPath(); c.arc(vx, 622, 11, 0, 7); c.fill();
      c.beginPath(); c.roundRect(vx - 15, 632, 30, 28, 9); c.fill();
      // counter with wood planks + front sign board
      c.fillStyle = '#5d4030'; c.fillRect(x + 8, 656, w - 16, 12);
      c.strokeStyle = 'rgba(30,18,10,0.6)'; c.lineWidth = 2;
      for (let i = 1; i < 5; i++) { c.beginPath(); c.moveTo(x + 8 + i * (w - 16) / 5, 656); c.lineTo(x + 8 + i * (w - 16) / 5, 668); c.stroke(); }
      c.fillStyle = 'rgba(20,16,40,0.9)'; c.beginPath(); c.roundRect(x + w / 2 - 46, 674, 92, 22, 5); c.fill();
      c.strokeStyle = 'rgba(255,207,92,0.55)'; c.lineWidth = 1.6;
      c.beginPath(); c.roundRect(x + w / 2 - 46, 674, 92, 22, 5); c.stroke();
      c.fillStyle = 'rgba(255,233,176,0.95)';
      c.font = '900 11.5px "Trebuchet MS",sans-serif'; c.textAlign = 'center';
      c.fillText(['NOODLES', 'TEA', 'SKEWERS', 'DUMPLINGS'][si], x + w / 2, 690);
      // striped awning with scalloped edge
      for (let i = 0; i < 7; i++) {
        c.fillStyle = i % 2 ? col : stripe;
        const ax = x - 10 + i * (w + 20) / 7;
        c.beginPath(); c.moveTo(ax, 548); c.lineTo(ax + (w + 20) / 7, 548);
        c.lineTo(ax + (w + 20) / 7 - 4, 578); c.lineTo(ax + 4, 578); c.closePath(); c.fill();
        c.beginPath(); c.arc(ax + (w + 20) / 14, 578, (w + 20) / 14, 0, Math.PI); c.fill();
      }
      const awnShade = c.createLinearGradient(0, 548, 0, 586);
      awnShade.addColorStop(0, 'rgba(255,255,255,0.16)'); awnShade.addColorStop(1, 'rgba(20,8,16,0.34)');
      c.fillStyle = awnShade; c.fillRect(x - 10, 548, w + 20, 38);
      // roof cap + hanging lantern
      c.fillStyle = '#241d42';
      c.beginPath(); c.moveTo(x - 14, 550); c.lineTo(x + w / 2, 518); c.lineTo(x + w + 14, 550); c.closePath(); c.fill();
      const lx = x + w - 22, ly = 596 + Math.sin(this.t * 1.7 + si * 2) * 2;
      c.strokeStyle = 'rgba(20,16,30,0.85)'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(lx, 580); c.lineTo(lx, ly - 14); c.stroke();
      const lg = c.createRadialGradient(lx, ly, 2, lx, ly, 26);
      lg.addColorStop(0, 'rgba(255,150,80,0.42)'); lg.addColorStop(1, 'rgba(255,100,60,0)');
      c.fillStyle = lg; c.beginPath(); c.arc(lx, ly, 26, 0, 7); c.fill();
      c.fillStyle = '#d93a2b'; c.beginPath(); c.ellipse(lx, ly, 11, 14, 0, 0, 7); c.fill();
      c.strokeStyle = 'rgba(120,20,16,0.65)'; c.lineWidth = 1.2;
      for (const dx of [-6, 0, 6]) { c.beginPath(); c.ellipse(lx + dx * 0.35, ly, Math.max(2, 11 - Math.abs(dx)), 14, 0, 0, 7); c.stroke(); }
      c.fillStyle = '#f7c948'; c.fillRect(lx - 5, ly - 17, 10, 4); c.fillRect(lx - 5, ly + 13, 10, 4);
    });
    c.restore();
  }
  foreground(c) {
    // Out-of-focus lanterns framing the shot: depth cue, kept at the edges.
    c.save();
    const blobs = [[-30, 120, 74, '255,90,70'], [1310, 190, 88, '255,120,80'], [-46, 560, 96, '255,150,80'], [1330, 620, 78, '255,90,90']];
    for (const [x, y, r, col] of blobs) {
      const g = c.createRadialGradient(x, y, 4, x, y, r);
      g.addColorStop(0, `rgba(${col},0.17)`); g.addColorStop(0.62, `rgba(${col},0.07)`); g.addColorStop(1, `rgba(${col},0)`);
      c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
      c.globalAlpha = 0.13; c.fillStyle = '#d93a2b';
      c.beginPath(); c.ellipse(x, y, r * 0.42, r * 0.52, 0, 0, 7); c.fill(); c.globalAlpha = 1;
    }
    // warm light pool spilling from the stall onto wet stone
    const pool = c.createRadialGradient(350, 560, 30, 350, 560, 430);
    pool.addColorStop(0, 'rgba(255,170,80,0.18)'); pool.addColorStop(1, 'rgba(255,170,80,0)');
    c.fillStyle = pool; c.save(); c.translate(350, 560); c.scale(1, 0.34); c.translate(-350, -560);
    c.beginPath(); c.arc(350, 560, 430, 0, 7); c.fill(); c.restore();
    c.restore();
  }
  updateParticles(c, dt) {
    this.particles = this.particles.filter(p => (p.life -= dt) > 0);
    for (const p of this.particles) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.grav || 0) * dt; p.vx *= 0.985;
      const a = Math.max(0, p.life / p.max);
      c.globalAlpha = p.puff ? a * 0.4 : a;
      c.fillStyle = p.color;
      if (p.confetti) {
        p.rot += (p.vr || 0) * dt;
        c.save(); c.translate(p.x, p.y); c.rotate(p.rot);
        c.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2); c.restore();
      } else { c.beginPath(); c.arc(p.x, p.y, p.puff ? p.size * (1.7 - a * 0.7) : p.size, 0, 7); c.fill(); }
    }
    c.globalAlpha = 1;
  }
}
