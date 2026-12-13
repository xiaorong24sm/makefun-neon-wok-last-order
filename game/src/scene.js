// Procedural night-market scene: dim neon street behind, one bright stall in front.
// Canvas only, no assets. Drawn every frame with time-based animation + particles.
export class Scene {
  constructor(canvas) {
    this.cv = canvas; this.ctx = canvas.getContext('2d');
    this.particles = []; this.t = 0; this.heat = 1; this.toss = 0; this.shake = 0;
    this.mode = 'battle'; this.stars = [];
    for (let i = 0; i < 90; i++) this.stars.push([Math.random() * 1280, Math.random() * 240, Math.random() * 1.6 + 0.4]);
    this.crowd = Array.from({ length: 14 }, (_, i) => ({ x: (i * 97) % 1280, s: 0.7 + (i % 5) * 0.12, v: 6 + (i % 4) * 3, ph: i * 1.7 }));
  }
  burst(x, y, n, color, speed = 160, life = 0.7, size = 4, grav = -60) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = speed * (0.3 + Math.random() * 0.9);
      this.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60,
        life: life * (0.5 + Math.random()), max: life, color, size: size * (0.5 + Math.random()), grav });
    }
  }
  confetti(x, y, n = 18) {
    const cols = ['#ffcf5c', '#ff4d6d', '#2ec4b6', '#8fe3a8', '#ffb84d'];
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.7, v = 190 + Math.random() * 220;
      this.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        life: 0.9 + Math.random() * 0.5, max: 1.3, color: cols[i % cols.length],
        size: 5 + Math.random() * 5, grav: 330, confetti: true, rot: Math.random() * 7, vr: (Math.random() - 0.5) * 14 });
    }
  }
  steam(x, y, n = 3) {
    for (let i = 0; i < n; i++) this.particles.push({ x: x + (Math.random() - 0.5) * 90, y,
      vx: (Math.random() - 0.5) * 24, vy: -46 - Math.random() * 40, life: 1.6, max: 1.6,
      color: 'rgba(235,242,245,0.5)', size: 13 + Math.random() * 16, grav: -14, puff: true });
  }
  frame(dt) {
    this.t += dt;
    const c = this.ctx, W = 1280, H = 720;
    c.save();
    if (this.shake > 0.01) {
      const s = this.shake * this.shake * 14;
      c.translate(Math.sin(this.t * 61) * s, Math.cos(this.t * 53) * s * 0.7);
      this.shake = Math.max(0, this.shake - dt * 1.6);
    }
    this.sky(c, W, H); this.street(c, W, H); this.signs(c); if (this.mode === 'title') this.arch(c); this.lanterns(c);
    this.crowdLayer(c, dt);
    const hz = c.createLinearGradient(0, 150, 0, 560);
    hz.addColorStop(0, 'rgba(90,110,190,0)'); hz.addColorStop(0.55, 'rgba(90,110,190,0.10)'); hz.addColorStop(1, 'rgba(20,16,44,0)');
    c.fillStyle = hz; c.fillRect(0, 150, W, 410);
    if (this.mode === 'battle') this.laneProps(c);
    if (this.mode === 'battle' || this.mode === 'title') { this.stall(c); this.cook(c); this.wok(c, dt); }
    else if (this.mode !== 'map') { c.save(); c.globalAlpha = 0.72; this.laneProps(c); this.stall(c); this.cook(c); c.restore(); }
    if (this.mode === 'battle') this.serveArc(c);
    this.updateParticles(c, dt);
    this.foreground(c);
    const vg = c.createRadialGradient(640, 340, 380, 640, 360, 860);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(4,6,18,0.55)');
    c.fillStyle = vg; c.fillRect(0, 0, W, H);
    c.restore();
  }
  sky(c, W, H) {
    const g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0b1026'); g.addColorStop(0.45, '#1a1e3d'); g.addColorStop(0.72, '#33233d'); g.addColorStop(1, '#1c1426');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    if (this.mode === 'title') { c.fillStyle = 'rgba(245,236,215,0.14)'; c.beginPath(); c.arc(640, 104, 58, 0, 7); c.fill(); c.fillStyle = '#f5ecd7'; c.beginPath(); c.arc(640, 104, 27, 0, 7); c.fill(); }
    c.fillStyle = 'rgba(255,255,255,0.75)';
    for (const [x, y, r] of this.stars) { c.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(this.t + x)); c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
    c.globalAlpha = 1;
    // far rooftops
    c.fillStyle = '#141832';
    const roofs = [[0,190,180],[150,150,150],[290,205,190],[460,140,160],[600,185,210],[790,145,170],[940,200,180],[1100,160,190]];
    for (const [x, y, w] of roofs) { c.fillRect(x, y, w, 400); c.beginPath(); c.moveTo(x - 8, y); c.lineTo(x + w / 2, y - 34); c.lineTo(x + w + 8, y); c.fill(); }
    c.fillStyle = 'rgba(255,196,96,0.34)';
    for (let i = 0; i < 46; i++) { const x = (i * 173) % 1260 + 8, y = 190 + (i * 67) % 210; if ((i * 7) % 3) c.fillRect(x, y, 6, 9); }
  }
  street(c, W, H) {
    const g = c.createLinearGradient(0, 470, 0, H);
    g.addColorStop(0, '#241b33'); g.addColorStop(1, '#120e1e');
    c.fillStyle = g; c.fillRect(0, 470, W, H - 470);
    // wet reflections: smeared neon streaks
    const streaks = [['#ff4d6d', 150], ['#2ec4b6', 380], ['#ffb84d', 640], ['#ff4d6d', 900], ['#2ec4b6', 1120]];
    for (const [col, x] of streaks) {
      const rg = c.createLinearGradient(0, 480, 0, 700);
      rg.addColorStop(0, col + '55'); rg.addColorStop(1, col + '00');
      c.fillStyle = rg;
      for (let i = 0; i < 9; i++) { const w = 26 - i * 2 + Math.sin(this.t * 2 + i + x) * 4;
        c.fillRect(x - w / 2 + Math.sin(i * 2.4 + x) * 7, 486 + i * 24, w, 13); }
    }
    c.strokeStyle = 'rgba(255,255,255,0.05)'; c.lineWidth = 2;
    for (let i = 0; i < 7; i++) { c.beginPath(); c.moveTo(0, 492 + i * 34); c.lineTo(W, 486 + i * 36); c.stroke(); }
  }
  signs(c) {
    // Background signage stays dim and at the edges so UI subjects own the frame.
    const all = [
      ['TEA', 1120, 250, '#ffb84d', 22], ['MALA', 1106, 404, '#ff4d6d', 22],
      ['BBQ', 96, 262, '#2ec4b6', 20], ['DUMPLING', 118, 352, '#ffb84d', 17]];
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
    c.save(); c.globalAlpha = this.mode === 'title' ? 1 : 0.72;
    for (let row = 0; row < 2; row++) {
      const y0 = 34 + row * 58, sag = 42 - row * 8;
      c.strokeStyle = 'rgba(20,16,30,0.8)'; c.lineWidth = 2.5; c.beginPath();
      for (let x = -20; x <= 1300; x += 40) { const y = y0 + Math.sin((x / 1280) * Math.PI) * sag; x === -20 ? c.moveTo(x, y) : c.lineTo(x, y); }
      c.stroke();
      for (let i = 0; i < 11; i++) {
        const x = 56 + i * 118 + row * 52, y = y0 + Math.sin((x / 1280) * Math.PI) * sag + 22;
        const sway = Math.sin(this.t * 1.3 + i * 1.9 + row) * 4;
        const g = c.createRadialGradient(x + sway, y, 2, x + sway, y, 34);
        g.addColorStop(0, 'rgba(255,120,80,0.55)'); g.addColorStop(1, 'rgba(255,80,60,0)');
        c.fillStyle = g; c.beginPath(); c.arc(x + sway, y, 34, 0, 7); c.fill();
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
    // dining tables with bowls + seated silhouettes, right of centre
    for (const [tx, ty, sc] of [[858, 502, 1], [972, 540, 0.82]]) {
      c.save(); c.translate(tx, ty); c.scale(sc, sc);
      c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.ellipse(0, 58, 86, 13, 0, 0, 7); c.fill();
      // seated guest silhouette
      c.fillStyle = 'rgba(14,13,32,0.88)';
      c.beginPath(); c.arc(-58, -34, 17, 0, 7); c.fill();
      c.beginPath(); c.roundRect(-80, -20, 44, 62, 16); c.fill();
      c.strokeStyle = 'rgba(14,13,32,0.88)'; c.lineWidth = 11; c.lineCap = 'round';
      c.beginPath(); c.moveTo(-42, 2); c.lineTo(-8, -12 + Math.sin(this.t * 3 + tx) * 3); c.stroke();
      // table
      const tg = c.createLinearGradient(0, -18, 0, 44);
      tg.addColorStop(0, '#7a5a3c'); tg.addColorStop(1, '#463322');
      c.fillStyle = tg; c.beginPath(); c.roundRect(-72, -16, 144, 15, 6); c.fill();
      c.fillStyle = '#38291a'; c.fillRect(-60, 0, 10, 48); c.fillRect(50, 0, 10, 48);
      // bowls + cups on table
      for (const bx of [-34, 22]) {
        c.fillStyle = '#f6efe0'; c.beginPath(); c.moveTo(bx - 19, -18); c.quadraticCurveTo(bx, 2, bx + 19, -18); c.closePath(); c.fill();
        c.fillStyle = '#e8a34d'; c.beginPath(); c.ellipse(bx, -18, 19, 5, 0, 0, 7); c.fill();
        c.strokeStyle = 'rgba(235,242,245,0.5)'; c.lineWidth = 3;
        c.beginPath(); c.moveTo(bx - 5, -26); c.quadraticCurveTo(bx - 10, -40, bx - 4, -52); c.stroke();
      }
      c.fillStyle = '#2ec4b6'; c.beginPath(); c.roundRect(52, -30, 13, 15, 3); c.fill();
      // stools
      for (const sx of [-96, 84]) {
        c.fillStyle = '#7fbf5a'; c.beginPath(); c.ellipse(sx, 26, 21, 7, 0, 0, 7); c.fill();
        c.strokeStyle = '#3d5c2a'; c.lineWidth = 5;
        c.beginPath(); c.moveTo(sx - 12, 30); c.lineTo(sx - 16, 56); c.moveTo(sx + 12, 30); c.lineTo(sx + 16, 56); c.stroke();
      }
      c.restore();
    }
    c.restore();
  }
  stall(c) {
    // canopy
    c.save();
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
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.ellipse(310, 552, 300, 22, 0, 0, 7); c.fill();
    for (const x of [66, 542]) { c.fillStyle = '#5b4636'; c.fillRect(x, 196, 10, 300); }
    // string bulbs under canopy
    for (let i = 0; i < 9; i++) {
      const x = 84 + i * 58, y = 206 + Math.sin(i * 1.1) * 5;
      const g = c.createRadialGradient(x, y, 1, x, y, 20);
      g.addColorStop(0, 'rgba(255,207,92,0.85)'); g.addColorStop(1, 'rgba(255,207,92,0)');
      c.fillStyle = g; c.beginPath(); c.arc(x, y, 20, 0, 7); c.fill();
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
    c.restore();
  }
  crate(c, x, y, cols) {
    c.fillStyle = '#7a5230'; c.beginPath(); c.roundRect(x, y, 92, 46, 5); c.fill();
    c.fillStyle = '#5d3d22'; c.fillRect(x, y + 14, 92, 5); c.fillRect(x, y + 30, 92, 5);
    cols.forEach((col, i) => { for (let j = 0; j < 4; j++) {
      c.fillStyle = col; c.beginPath(); c.arc(x + 16 + i * 30 + (j % 2) * 8, y + 4 - (j > 1 ? 9 : 0), 10, 0, 7); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.arc(x + 12 + i * 30 + (j % 2) * 8, y - (j > 1 ? 12 : 3), 3.4, 0, 7); c.fill();
    }});
  }
  cook(c) {
    const bob = Math.sin(this.t * 2.2) * 3, toss = Math.max(0, this.toss);
    const x = 104, y = 486 + bob;
    c.save(); c.translate(x, y);
    const squash = 1 - toss * 0.10;
    c.scale(1 + toss * 0.06, squash);
    // body: shirt + apron
    c.fillStyle = '#2ec4b6'; c.beginPath(); c.roundRect(-40, -118, 80, 122, 26); c.fill();
    const cg2 = c.createLinearGradient(-40, -118, 40, 4);
    cg2.addColorStop(0, 'rgba(255,255,255,0.30)'); cg2.addColorStop(0.5, 'rgba(255,255,255,0)'); cg2.addColorStop(1, 'rgba(0,40,40,0.34)');
    c.fillStyle = cg2; c.beginPath(); c.roundRect(-40, -118, 80, 122, 26); c.fill();
    c.fillStyle = '#f6efe0'; c.beginPath(); c.roundRect(-30, -102, 60, 104, 12); c.fill();
    c.fillStyle = '#d93a2b'; c.fillRect(-30, -102, 60, 10);
    c.fillStyle = '#8a6d4b'; c.font = '900 13px "Trebuchet MS",sans-serif'; c.textAlign = 'center';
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
    // arms: left holds wok handle, right ladle stirring
    const stir = Math.sin(this.t * 4.2) * 12;
    c.strokeStyle = '#f2c9a0'; c.lineWidth = 15; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-34, -96); c.lineTo(-72, -52); c.stroke();
    c.beginPath(); c.moveTo(34, -96); c.lineTo(84, -70 + stir * 0.4); c.stroke();
    c.strokeStyle = '#90a4ae'; c.lineWidth = 6;
    c.beginPath(); c.moveTo(84, -70 + stir * 0.4); c.lineTo(118, -34 + stir); c.stroke();
    c.fillStyle = '#cfd8dc'; c.beginPath(); c.ellipse(122, -30 + stir, 13, 8, 0.5, 0, 7); c.fill();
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
    // fire glow breathing
    const glow = c.createRadialGradient(x, y - 6, 10, x, y - 6, 210 + heat * 16);
    const gc = heat >= 3 ? '255,140,50' : '90,160,255';
    glow.addColorStop(0, `rgba(${gc},${0.30 + 0.07 * Math.sin(this.t * 6)})`); glow.addColorStop(1, `rgba(${gc},0)`);
    c.fillStyle = glow; c.beginPath(); c.arc(x, y - 6, 230, 0, 7); c.fill();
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
    c.beginPath(); c.moveTo(-116, -30); c.lineTo(-168, -16); c.stroke();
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
    if (Math.random() < 0.55) this.steam(x, y - 58 - lift, 1);
    if (heat >= 5 && Math.random() < 0.7)
      this.burst(x + (Math.random() - 0.5) * 130, y - 44, 1, '#ffcf5c', 70, 0.45, 3, 220);
  }
  serveArc(c) {
    // Golden plating trajectory from wok to guest: the serve decision made visible.
    c.save();
    const x0 = 640, y0 = 330, x1 = 1010, y1 = 300, cx = 825, cy = 150;
    c.strokeStyle = 'rgba(255,207,92,0.95)'; c.lineWidth = 5; c.setLineDash([1, 16]);
    c.lineCap = 'round'; c.shadowColor = '#ffb84d'; c.shadowBlur = 12;
    c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(cx, cy, x1, y1); c.stroke();
    c.setLineDash([]);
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
    const fx = 825, fy = 268 + Math.sin(this.t * 3) * 5, fh = 74 + this.heat * 7;
    const glow = c.createRadialGradient(fx, fy, 8, fx, fy, 150);
    glow.addColorStop(0, 'rgba(255,140,50,0.42)'); glow.addColorStop(1, 'rgba(255,140,50,0)');
    c.fillStyle = glow; c.beginPath(); c.arc(fx, fy, 150, 0, 7); c.fill();
    const cols = ['#ff6d00', '#ffb300', '#ffe082'];
    for (let layer = 0; layer < 3; layer++) {
      const w = 40 - layer * 11, h = fh * (1.25 - layer * 0.3);
      const wob = Math.sin(this.t * 9 + layer * 2) * 7;
      c.fillStyle = cols[layer]; c.globalAlpha = 0.92 - layer * 0.14;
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
    // ingredient tokens orbiting the flame heart
    const toks = [['#e2483d', 0], ['#7fbf5a', 1], ['#f7c948', 2], ['#ff8c69', 3], ['#9bc53d', 4], ['#ef8fb5', 5]];
    for (const [col, i] of toks) {
      const a = this.t * 0.55 + i * (Math.PI * 2 / 6);
      const tx = fx + Math.cos(a) * 94, ty = fy - 18 + Math.sin(a) * 58;
      const sc = 0.78 + 0.3 * (Math.sin(a) * 0.5 + 0.5);
      c.save(); c.translate(tx, ty); c.scale(sc, sc); c.rotate(Math.sin(a * 2) * 0.5);
      c.fillStyle = 'rgba(12,12,30,0.72)'; c.beginPath(); c.arc(0, 0, 17, 0, 7); c.fill();
      c.strokeStyle = 'rgba(255,207,92,0.65)'; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, 17, 0, 7); c.stroke();
      c.fillStyle = col;
      if (i % 3 === 0) { c.beginPath(); c.ellipse(0, 2, 6, 11, 0.6, 0, 7); c.fill();
        c.fillStyle = '#2f7d46'; c.beginPath(); c.ellipse(5, -8, 5, 3, 0.6, 0, 7); c.fill(); }
      else if (i % 3 === 1) { c.beginPath(); c.ellipse(0, 0, 11, 6.5, -0.5, 0, 7); c.fill();
        c.strokeStyle = 'rgba(0,0,0,0.3)'; c.lineWidth = 1.8;
        c.beginPath(); c.moveTo(-8, 3); c.quadraticCurveTo(0, -3, 8, -4); c.stroke(); }
      else { c.beginPath(); c.arc(0, 0, 8.5, 0, 7); c.fill();
        c.fillStyle = 'rgba(255,255,255,0.55)'; c.beginPath(); c.arc(-3, -3, 3, 0, 7); c.fill(); }
      c.restore();
    }
    for (let i = 0; i < 7; i++) { const a = this.t * 0.7 + i * 0.9;
      c.globalAlpha = 0.16; c.fillStyle = '#e8f2f2';
      c.beginPath(); c.arc(fx + Math.cos(a) * 86, fy - 6 + Math.sin(a) * 58, 17, 0, 7); c.fill(); }
    c.globalAlpha = 1;
    c.fillStyle = 'rgba(10,12,30,0.78)'; c.beginPath(); c.roundRect(fx - 62, fy + 96, 124, 30, 15); c.fill();
    c.strokeStyle = 'rgba(255,207,92,0.7)'; c.lineWidth = 1.6; c.beginPath(); c.roundRect(fx - 62, fy + 96, 124, 30, 15); c.stroke();
    c.fillStyle = '#fff3d6'; c.font = '900 17px "Trebuchet MS",sans-serif'; c.textAlign = 'center';
    c.shadowColor = '#ff6d00'; c.shadowBlur = 14;
    c.fillText('WOK HEI', fx, fy + 117);
    c.restore();
  }
  foreground(c) {
    // Out-of-focus lanterns framing the shot: depth cue, kept at the edges.
    c.save();
    const blobs = [[-30, 120, 74, '255,90,70'], [1310, 190, 88, '255,120,80'], [-46, 560, 96, '255,150,80'], [1330, 620, 78, '255,90,90']];
    for (const [x, y, r, col] of blobs) {
      const g = c.createRadialGradient(x, y, 4, x, y, r);
      g.addColorStop(0, `rgba(${col},0.34)`); g.addColorStop(0.62, `rgba(${col},0.13)`); g.addColorStop(1, `rgba(${col},0)`);
      c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
      c.globalAlpha = 0.20; c.fillStyle = '#d93a2b';
      c.beginPath(); c.ellipse(x, y, r * 0.42, r * 0.52, 0, 0, 7); c.fill(); c.globalAlpha = 1;
    }
    // warm light pool spilling from the stall onto wet stone
    const pool = c.createRadialGradient(350, 560, 30, 350, 560, 430);
    pool.addColorStop(0, 'rgba(255,170,80,0.20)'); pool.addColorStop(1, 'rgba(255,170,80,0)');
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
