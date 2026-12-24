// Lighthouse loop — a deterministic Canvas 2D scene.
//
// drawFrame(ctx, w, h, t, scene) paints the frame at time t (seconds).
// Every moving part is a whole-number multiple of one loop's phase, so
// frame 0 and frame DURATION*FPS are identical and the video loops seamlessly.
// The same file runs in the browser (index.html) and in Node (render.mjs).

export const DURATION = 12; // seconds per seamless loop
export const FPS = 30;

const TAU = Math.PI * 2;

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Everything random is decided once, from the seed.
export function createScene(seed = 7) {
  const r = mulberry32(seed);
  const wave = () =>
    Array.from({ length: 4 }, (_, i) => ({ a: r() / (i + 1), f: 1 + i * 2 + r() * 2, p: r() * TAU }));
  return {
    seed,
    stars: Array.from({ length: 260 }, () => ({
      x: r(),
      y: r() ** 1.4 * 0.6,
      s: 0.5 + r() ** 3 * 2.2,
      k: 1 + Math.floor(r() * 3),
      p: r() * TAU,
    })),
    clouds: Array.from({ length: 5 }, () => ({ x: r() * 0.58, y: 0.1 + r() * 0.3, w: 0.16 + r() * 0.2, p: r() * TAU })),
    far: wave(),
    near: wave(),
    cliff: wave(),
    moon: { x: 0.12 + r() * 0.22, y: 0.13 + r() * 0.1 },
    boat: { x: 0.3 + r() * 0.12, p: r() * TAU },
  };
}

const ridge = (u, layers) => layers.reduce((s, l) => s + l.a * Math.sin(u * l.f * TAU + l.p), 0);

function hump(ctx, w, h, hz, x0, x1, height, layers, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x0 * w, hz + 1);
  for (let i = 0; i <= 80; i++) {
    const u = i / 80;
    const e = Math.sin(Math.PI * u) ** 0.7;
    ctx.lineTo((x0 + (x1 - x0) * u) * w, hz - height * h * e * (0.8 + 0.25 * ridge(u, layers)));
  }
  ctx.lineTo(x1 * w, hz + 1);
  ctx.closePath();
  ctx.fill();
}

export function drawFrame(ctx, w, h, t, sc) {
  const p = (((t % DURATION) + DURATION) % DURATION) / DURATION;
  const th = p * TAU; // loop phase, 0..2π
  const s = h / 1080; // size unit: 1px at 1080p
  const hz = h * 0.64; // horizon
  let g;

  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;

  // Sky
  g = ctx.createLinearGradient(0, 0, 0, hz);
  g.addColorStop(0, '#040a1c');
  g.addColorStop(0.6, '#0d1f47');
  g.addColorStop(1, '#2b4a7d');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, hz + 2);

  // Stars, twinkling at whole-number rates
  ctx.fillStyle = '#eaf0ff';
  for (const st of sc.stars) {
    const y = st.y * h;
    if (y > hz - 12 * s) continue;
    ctx.globalAlpha = (0.25 + 0.75 * (0.5 + 0.5 * Math.sin(st.k * th + st.p))) * (1 - (y / hz) * 0.7);
    ctx.beginPath();
    ctx.arc(st.x * w, y, st.s * s, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Moon
  const mx = sc.moon.x * w;
  const my = sc.moon.y * h;
  const mr = 46 * s;
  g = ctx.createRadialGradient(mx, my, mr * 0.8, mx, my, mr * 7);
  g.addColorStop(0, 'rgba(200,215,255,0.30)');
  g.addColorStop(1, 'rgba(200,215,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(mx - mr * 7, my - mr * 7, mr * 14, mr * 14);
  g = ctx.createRadialGradient(mx - mr * 0.3, my - mr * 0.3, mr * 0.1, mx, my, mr);
  g.addColorStop(0, '#fbf9f1');
  g.addColorStop(1, '#d9dbe4');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(mx, my, mr, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(150,158,180,0.35)';
  for (const [dx, dy, rr] of [[-0.3, -0.2, 0.18], [0.25, 0.1, 0.24], [-0.05, 0.4, 0.12], [0.35, -0.35, 0.1]]) {
    ctx.beginPath();
    ctx.arc(mx + dx * mr, my + dy * mr, rr * mr, 0, TAU);
    ctx.fill();
  }

  // Clouds drifting back and forth
  for (const c of sc.clouds) {
    const cx = c.x * w + Math.sin(th + c.p) * 26 * s;
    const cy = c.y * h;
    const cw = c.w * w;
    for (let i = 0; i < 5; i++) {
      const k = Math.abs(i - 2);
      ctx.fillStyle = 'rgba(120,145,200,0.11)';
      ctx.beginPath();
      ctx.ellipse(cx + (i - 2) * cw * 0.18, cy + k * 6 * s, cw * 0.22, cw * 0.07 * (1 - k * 0.15), 0, 0, TAU);
      ctx.fill();
    }
  }

  // Distant headlands, paler with distance
  hump(ctx, w, h, hz, -0.06, 0.52, 0.085, sc.far, '#1f3a6c');
  hump(ctx, w, h, hz, -0.12, 0.3, 0.12, sc.near, '#112650');

  // Sea
  g = ctx.createLinearGradient(0, hz, 0, h);
  g.addColorStop(0, '#22406f');
  g.addColorStop(0.3, '#0e1f44');
  g.addColorStop(1, '#030817');
  ctx.fillStyle = g;
  ctx.fillRect(0, hz, w, h - hz);
  g = ctx.createLinearGradient(0, hz - 14 * s, 0, hz + 14 * s);
  g.addColorStop(0, 'rgba(120,150,210,0)');
  g.addColorStop(0.5, 'rgba(120,150,210,0.25)');
  g.addColorStop(1, 'rgba(120,150,210,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, hz - 14 * s, w, 28 * s);

  // Wave lines, denser near the horizon
  const rows = 34;
  for (let i = 0; i < rows; i++) {
    const d = (i + 1) / rows;
    const y = hz + (h - hz) * d ** 1.9;
    const amp = (1 + d * 7) * s;
    const f = (3 + (i % 4)) / (0.25 + d);
    const m = 1 + (i % 3);
    ctx.strokeStyle = `rgba(150,180,235,${0.05 + 0.1 * d})`;
    ctx.lineWidth = (0.6 + d * 2) * s;
    ctx.beginPath();
    for (let x = 0; x <= w + 12 * s; x += 12 * s) {
      const yy = y + amp * Math.sin((x / w) * TAU * f + th * m + i * 1.3);
      x === 0 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }

  // Moon glitter on the water
  ctx.fillStyle = '#e8eeff';
  for (let i = 0; i < rows; i++) {
    const d = (i + 1) / rows;
    const y = hz + (h - hz) * d ** 1.9;
    for (let j = 0; j < 3; j++) {
      const off = Math.sin(i * 12.9898 + j * 78.233) * (8 + d * 70) * s;
      const cx = mx + off + Math.sin(th * (1 + ((i + j) % 3)) + i * 1.7 + j) * (6 + d * 26) * s;
      const ww = (8 + d * 110) * s * (0.5 + 0.5 * Math.sin(th * (2 + j) + i * 2.3));
      ctx.globalAlpha = 0.5 * (1 - d * 0.55);
      ctx.fillRect(cx - ww / 2, y - (0.5 + d) * s, ww, (1 + d * 2.5) * s);
    }
  }
  ctx.globalAlpha = 1;

  // Sailboat bobbing on the swell
  {
    const bx = sc.boat.x * w + Math.sin(th + sc.boat.p) * 0.025 * w;
    const by = hz + 0.075 * h + Math.sin(3 * th + sc.boat.p) * 3 * s;
    const k = 0.75 * s;
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(Math.sin(2 * th + sc.boat.p) * 0.05);
    // reflection
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = '#c9d4ef';
    ctx.beginPath();
    ctx.moveTo(-4 * k, 10 * k);
    ctx.lineTo(-4 * k, 110 * k);
    ctx.lineTo(-48 * k, 14 * k);
    ctx.fill();
    ctx.globalAlpha = 1;
    // sails, lit by the moon on the left
    g = ctx.createLinearGradient(-50 * k, 0, 40 * k, 0);
    g.addColorStop(0, '#e4ebfb');
    g.addColorStop(1, '#7c8bb0');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-4 * k, -118 * k);
    ctx.quadraticCurveTo(-30 * k, -60 * k, -50 * k, -10 * k);
    ctx.lineTo(-4 * k, -10 * k);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(2 * k, -108 * k);
    ctx.quadraticCurveTo(22 * k, -60 * k, 36 * k, -14 * k);
    ctx.lineTo(2 * k, -14 * k);
    ctx.fill();
    ctx.fillStyle = '#0b1636';
    ctx.fillRect(-2.5 * k, -122 * k, 4 * k, 116 * k);
    // hull
    ctx.beginPath();
    ctx.moveTo(-62 * k, -8 * k);
    ctx.lineTo(56 * k, -8 * k);
    ctx.quadraticCurveTo(46 * k, 8 * k, 30 * k, 10 * k);
    ctx.lineTo(-48 * k, 10 * k);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffe3a3';
    ctx.beginPath();
    ctx.arc(20 * k, -14 * k, 3 * k, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  // Cliff
  const top = hz - 0.2 * h;
  const Lx = 0.8 * w;
  ctx.fillStyle = '#060d1f';
  ctx.beginPath();
  ctx.moveTo(0.56 * w, h);
  ctx.lineTo(0.585 * w, hz + 0.03 * h);
  ctx.bezierCurveTo(0.62 * w, hz - 0.04 * h, 0.64 * w, top + 0.04 * h, 0.7 * w, top + 0.01 * h);
  for (let i = 0; i <= 30; i++) {
    const u = i / 30;
    const x = 0.7 + 0.32 * u;
    const flat = Math.abs(x * w - Lx) < 0.09 * h ? 0 : 1;
    ctx.lineTo(x * w, top + flat * ridge(u, sc.cliff) * 0.012 * h);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
  // moonlit edge
  ctx.strokeStyle = 'rgba(140,170,230,0.35)';
  ctx.lineWidth = 2 * s;
  ctx.beginPath();
  ctx.moveTo(0.585 * w, hz + 0.03 * h);
  ctx.bezierCurveTo(0.62 * w, hz - 0.04 * h, 0.64 * w, top + 0.04 * h, 0.7 * w, top + 0.01 * h);
  ctx.stroke();
  // surf at the foot of the cliff
  for (let i = 0; i < 3; i++) {
    ctx.strokeStyle = `rgba(220,232,255,${0.15 + 0.25 * (0.5 + 0.5 * Math.sin(3 * th + i * 2))})`;
    ctx.lineWidth = (2 - i * 0.5) * s;
    ctx.beginPath();
    ctx.ellipse(0.585 * w, hz + 0.035 * h + i * 8 * s, (30 + i * 26) * s, (4 + i * 2) * s, 0, Math.PI * 0.85, Math.PI * 1.25);
    ctx.stroke();
  }

  // Keeper's cottage
  {
    const cx = Lx + 0.07 * h;
    const cw = 0.09 * h;
    const ch = 0.045 * h;
    ctx.fillStyle = '#c9cfdc';
    ctx.fillRect(cx, top - ch, cw, ch);
    ctx.fillStyle = '#7d8599';
    ctx.fillRect(cx + cw * 0.6, top - ch, cw * 0.4, ch);
    ctx.fillStyle = '#3a1a22';
    ctx.beginPath();
    ctx.moveTo(cx - 6 * s, top - ch);
    ctx.lineTo(cx + cw / 2, top - ch - 0.03 * h);
    ctx.lineTo(cx + cw + 6 * s, top - ch);
    ctx.fill();
    ctx.fillStyle = '#ffe3a3';
    ctx.fillRect(cx + cw * 0.18, top - ch * 0.7, cw * 0.18, ch * 0.35);
    g = ctx.createRadialGradient(cx + cw * 0.27, top - ch * 0.52, 0, cx + cw * 0.27, top - ch * 0.52, 40 * s);
    g.addColorStop(0, 'rgba(255,227,163,0.25)');
    g.addColorStop(1, 'rgba(255,227,163,0)');
    ctx.fillStyle = g;
    ctx.fillRect(cx + cw * 0.27 - 40 * s, top - ch * 0.52 - 40 * s, 80 * s, 80 * s);
  }

  // Lighthouse tower
  const Ht = 0.3 * h;
  const bw = 0.036 * h;
  const tw = 0.024 * h;
  const tt = top - Ht;
  const tower = () => {
    ctx.beginPath();
    ctx.moveTo(Lx - bw, top);
    ctx.lineTo(Lx - tw, tt);
    ctx.lineTo(Lx + tw, tt);
    ctx.lineTo(Lx + bw, top);
    ctx.closePath();
  };
  g = ctx.createLinearGradient(Lx - bw, 0, Lx + bw, 0);
  g.addColorStop(0, '#f4f1ea');
  g.addColorStop(0.55, '#c3c7d3');
  g.addColorStop(1, '#69708a');
  ctx.fillStyle = g;
  tower();
  ctx.fill();
  ctx.save();
  tower();
  ctx.clip();
  g = ctx.createLinearGradient(Lx - bw, 0, Lx + bw, 0);
  g.addColorStop(0, '#e2525b');
  g.addColorStop(0.55, '#a9303b');
  g.addColorStop(1, '#5c1a25');
  ctx.fillStyle = g;
  for (let i = 0; i < 3; i++) ctx.fillRect(Lx - bw, tt + Ht * (0.12 + i * 0.3), bw * 2, Ht * 0.14);
  ctx.restore();
  ctx.fillStyle = '#141a2b';
  ctx.beginPath();
  ctx.moveTo(Lx - 9 * s, top);
  ctx.lineTo(Lx - 9 * s, top - 26 * s);
  ctx.arc(Lx, top - 26 * s, 9 * s, Math.PI, 0);
  ctx.lineTo(Lx + 9 * s, top);
  ctx.fill();
  for (const f of [0.35, 0.65]) ctx.fillRect(Lx - 3 * s, tt + Ht * f, 6 * s, 14 * s);

  // Gallery, lamp room, dome
  const gy = tt - 0.012 * h;
  ctx.fillStyle = '#1b2233';
  ctx.fillRect(Lx - tw * 1.45, gy, tw * 2.9, 0.012 * h);
  ctx.strokeStyle = '#1b2233';
  ctx.lineWidth = 2 * s;
  ctx.strokeRect(Lx - tw * 1.45, gy - 0.016 * h, tw * 2.9, 0.016 * h);
  const lh = 0.05 * h;
  const lw = tw * 0.85;
  const ly = gy - lh;
  const Ly = ly + lh / 2;
  ctx.fillStyle = '#fff2cf';
  ctx.fillRect(Lx - lw, ly, lw * 2, lh);
  ctx.fillStyle = '#1b2233';
  for (const f of [-1, -0.33, 0.33, 1]) ctx.fillRect(Lx + f * lw - 1.5 * s, ly, 3 * s, lh);
  ctx.fillStyle = '#5a1820';
  ctx.beginPath();
  ctx.ellipse(Lx, ly, lw * 1.15, 0.026 * h, 0, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(Lx - 2 * s, ly - 0.04 * h, 4 * s, 0.016 * h);

  // Beams: two lamps back to back, two turns per loop
  ctx.globalCompositeOperation = 'lighter';
  const phi = 2 * th;
  let flash = 0;
  for (const b of [phi, phi + Math.PI]) {
    const c = Math.cos(b);
    const toward = Math.sin(b); // >0: beam swings towards the viewer
    flash = Math.max(flash, Math.max(0, toward) ** 14);
    const dir = Math.sign(c) || 1;
    const len = w * 1.15 * Math.abs(c) + 30 * s;
    const spread = 16 * s + len * 0.075;
    const a = 0.14 + 0.32 * Math.max(0, toward) + 0.06 * Math.abs(c);
    const ex = Lx + dir * len;
    const ey = Ly + len * 0.035;
    g = ctx.createLinearGradient(Lx, Ly, ex, ey);
    g.addColorStop(0, `rgba(255,243,212,${a})`);
    g.addColorStop(1, 'rgba(255,243,212,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(Lx, Ly - 7 * s);
    ctx.lineTo(ex, ey - spread);
    ctx.lineTo(ex, ey + spread);
    ctx.lineTo(Lx, Ly + 7 * s);
    ctx.closePath();
    ctx.fill();
    // where the beam grazes the sea
    const sx = Lx - len * 0.55;
    if (dir < 0 && sx < 0.55 * w) {
      const sy = hz + 0.05 * h;
      g = ctx.createRadialGradient(sx, sy, 0, sx, sy, len * 0.35);
      g.addColorStop(0, `rgba(200,215,250,${a * 0.35})`);
      g.addColorStop(1, 'rgba(200,215,250,0)');
      ctx.fillStyle = g;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.scale(1, 0.12);
      ctx.translate(-sx, -sy);
      ctx.fillRect(sx - len * 0.35, sy - len * 0.35, len * 0.7, len * 0.7);
      ctx.restore();
    }
  }
  // Lamp glow, flaring when a beam faces us
  const gr = (50 + 520 * flash) * s;
  g = ctx.createRadialGradient(Lx, Ly, 0, Lx, Ly, gr);
  g.addColorStop(0, `rgba(255,246,222,${0.55 + 0.45 * flash})`);
  g.addColorStop(0.25, `rgba(255,236,196,${0.2 + 0.3 * flash})`);
  g.addColorStop(1, 'rgba(255,236,196,0)');
  ctx.fillStyle = g;
  ctx.fillRect(Lx - gr, Ly - gr, gr * 2, gr * 2);
  ctx.globalCompositeOperation = 'source-over';

  // Foreground rocks
  ctx.fillStyle = '#02050f';
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, h - 0.13 * h);
  ctx.bezierCurveTo(0.05 * w, h - 0.16 * h, 0.09 * w, h - 0.09 * h, 0.13 * w, h - 0.07 * h);
  ctx.bezierCurveTo(0.17 * w, h - 0.05 * h, 0.2 * w, h - 0.03 * h, 0.24 * w, h);
  ctx.fill();
  ctx.strokeStyle = 'rgba(140,170,230,0.25)';
  ctx.lineWidth = 2 * s;
  ctx.beginPath();
  ctx.moveTo(0, h - 0.13 * h);
  ctx.bezierCurveTo(0.05 * w, h - 0.16 * h, 0.09 * w, h - 0.09 * h, 0.13 * w, h - 0.07 * h);
  ctx.stroke();

  // Vignette
  g = ctx.createRadialGradient(w / 2, h * 0.45, h * 0.35, w / 2, h * 0.45, Math.hypot(w, h) * 0.6);
  g.addColorStop(0, 'rgba(0,2,12,0)');
  g.addColorStop(1, 'rgba(0,2,12,0.55)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  ctx.restore();
}
