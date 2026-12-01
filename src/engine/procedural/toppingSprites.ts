import type { IngredientId } from '../../types/ingredient';
import { createCanvas, get2d, organicPath } from '../canvas';
import { createRng, hashSeed, range, type Rng } from '../random';

/**
 * PLACEHOLDER PROCEDURAL — peças de ingredientes.
 * Cada função desenha UMA peça centrada em (0,0), cabendo num diâmetro `s`.
 * A sombra é aplicada depois, na composição do sprite.
 */

type Draw = (ctx: CanvasRenderingContext2D, s: number, rng: Rng, baked: boolean) => void;

const TAU = Math.PI * 2;

function speckles(ctx: CanvasRenderingContext2D, rng: Rng, n: number, radius: number, minR: number, maxR: number, colors: string[]) {
  for (let i = 0; i < n; i++) {
    const a = rng() * TAU;
    const d = Math.sqrt(rng()) * radius;
    ctx.fillStyle = colors[Math.floor(rng() * colors.length)];
    ctx.beginPath();
    ctx.ellipse(Math.cos(a) * d, Math.sin(a) * d, range(rng, minR, maxR), range(rng, minR, maxR) * range(rng, 0.6, 1), rng() * TAU, 0, TAU);
    ctx.fill();
  }
}

function sheen(ctx: CanvasRenderingContext2D, r: number, alpha: number) {
  const g = ctx.createRadialGradient(-r * 0.38, -r * 0.42, 0, -r * 0.3, -r * 0.3, r * 0.75);
  g.addColorStop(0, `rgba(255,250,240,${alpha})`);
  g.addColorStop(1, 'rgba(255,250,240,0)');
  ctx.fillStyle = g;
  ctx.fill();
}

const wob = (rng: Rng, amp: number) => {
  const p1 = rng() * TAU;
  const p2 = rng() * TAU;
  const p3 = rng() * TAU;
  return (a: number) => 1 + amp * (0.6 * Math.sin(a * 2 + p1) + 0.3 * Math.sin(a * 3 + p2) + 0.2 * Math.sin(a * 7 + p3));
};

const pepperoni: Draw = (ctx, s, rng, baked) => {
  const r = s * 0.48;
  const shape = wob(rng, 0.035);
  organicPath(ctx, 0, 0, r, shape, 64);
  const g = ctx.createRadialGradient(-r * 0.2, -r * 0.2, r * 0.1, 0, 0, r);
  g.addColorStop(0, baked ? '#a42a1e' : '#c33a2d');
  g.addColorStop(0.72, baked ? '#8b1d14' : '#ad2c22');
  g.addColorStop(1, baked ? '#4e0c07' : '#7a1912');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  ctx.clip();
  speckles(ctx, rng, 34, r * 0.86, r * 0.03, r * 0.075, baked ? ['rgba(220,126,96,0.7)', 'rgba(232,150,120,0.6)'] : ['rgba(240,184,166,0.82)', 'rgba(248,204,188,0.75)']);
  speckles(ctx, rng, 22, r * 0.9, r * 0.012, r * 0.03, ['rgba(70,10,6,0.55)', 'rgba(40,6,4,0.5)']);
  // Borda mais escura (tripa).
  ctx.lineWidth = r * (baked ? 0.16 : 0.08);
  ctx.strokeStyle = baked ? 'rgba(40,6,3,0.75)' : 'rgba(80,12,8,0.55)';
  organicPath(ctx, 0, 0, r, shape, 64);
  ctx.stroke();
  if (baked) {
    // Formato de "copinho" com óleo acumulado no centro.
    const cup = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r);
    cup.addColorStop(0, 'rgba(255,120,60,0.18)');
    cup.addColorStop(0.75, 'rgba(0,0,0,0)');
    cup.addColorStop(1, 'rgba(30,4,2,0.4)');
    ctx.fillStyle = cup;
    ctx.fillRect(-r, -r, r * 2, r * 2);
  }
  organicPath(ctx, 0, 0, r, shape, 64);
  sheen(ctx, r, baked ? 0.32 : 0.18);
  ctx.restore();
};

const calabresa: Draw = (ctx, s, rng, baked) => {
  const r = s * 0.47;
  const shape = wob(rng, 0.03);
  organicPath(ctx, 0, 0, r, shape, 64);
  ctx.fillStyle = baked ? '#5d2010' : '#7b2c1a';
  ctx.fill();
  organicPath(ctx, 0, 0, r * 0.9, shape, 64);
  const g = ctx.createRadialGradient(-r * 0.2, -r * 0.2, r * 0.05, 0, 0, r * 0.9);
  g.addColorStop(0, baked ? '#b55a3d' : '#cf7d5f');
  g.addColorStop(1, baked ? '#8c3a24' : '#b2563c');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  ctx.clip();
  // Gordura e pedaços de carne moída.
  for (let i = 0; i < 16; i++) {
    const a = rng() * TAU;
    const d = Math.sqrt(rng()) * r * 0.75;
    ctx.fillStyle = baked ? 'rgba(236,190,160,0.75)' : 'rgba(246,222,204,0.92)';
    organicPath(ctx, Math.cos(a) * d, Math.sin(a) * d, range(rng, r * 0.05, r * 0.11), wob(rng, 0.25), 14);
    ctx.fill();
  }
  speckles(ctx, rng, 40, r * 0.85, r * 0.02, r * 0.05, ['rgba(120,40,22,0.6)', 'rgba(150,58,34,0.55)']);
  organicPath(ctx, 0, 0, r * 0.9, shape, 64);
  sheen(ctx, r, baked ? 0.28 : 0.16);
  ctx.restore();
};

const mussarela: Draw = (ctx, s, rng, baked) => {
  const r = s * (baked ? 0.48 : 0.42);
  const shape = wob(rng, baked ? 0.12 : 0.16);
  organicPath(ctx, 0, 0, r, shape, 56);
  const g = ctx.createRadialGradient(-r * 0.15, -r * 0.2, r * 0.05, 0, 0, r);
  g.addColorStop(0, baked ? '#fff6dc' : '#fffdf6');
  g.addColorStop(0.7, baked ? '#f8e8bf' : '#f7f0de');
  g.addColorStop(1, baked ? 'rgba(236,206,150,0.9)' : '#e6dbc1');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  ctx.clip();
  if (baked) {
    for (let i = 0; i < 5; i++) {
      const a = rng() * TAU;
      const d = Math.sqrt(rng()) * r * 0.7;
      const x = Math.cos(a) * d;
      const y = Math.sin(a) * d;
      const rad = range(rng, r * 0.12, r * 0.3);
      const b = ctx.createRadialGradient(x, y, 0, x, y, rad);
      b.addColorStop(0, 'rgba(196,128,52,0.62)');
      b.addColorStop(1, 'rgba(210,150,70,0)');
      ctx.fillStyle = b;
      ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  } else {
    // Textura de queijo rasgado.
    ctx.strokeStyle = 'rgba(200,186,150,0.35)';
    ctx.lineWidth = r * 0.04;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      const a = rng() * TAU;
      ctx.arc(range(rng, -r * 0.3, r * 0.3), range(rng, -r * 0.3, r * 0.3), range(rng, r * 0.2, r * 0.5), a, a + range(rng, 0.6, 1.4));
      ctx.stroke();
    }
  }
  const shadow = ctx.createRadialGradient(r * 0.3, r * 0.35, 0, r * 0.3, r * 0.35, r * 1.1);
  shadow.addColorStop(0, 'rgba(120,96,60,0)');
  shadow.addColorStop(1, 'rgba(120,96,60,0.25)');
  ctx.fillStyle = shadow;
  ctx.fillRect(-r * 1.3, -r * 1.3, r * 2.6, r * 2.6);
  ctx.restore();
};

const parmesao: Draw = (ctx, s, rng, baked) => {
  const R = s * 0.45;
  const colors = baked ? ['#e8c070', '#f0d394', '#d9a552'] : ['#f6e9bd', '#efdb9f', '#fbf3d6', '#e9d18e'];
  for (let i = 0; i < 22; i++) {
    const a = rng() * TAU;
    const d = Math.sqrt(rng()) * R;
    ctx.save();
    ctx.translate(Math.cos(a) * d, Math.sin(a) * d);
    ctx.rotate(rng() * TAU);
    ctx.fillStyle = colors[Math.floor(rng() * colors.length)];
    const w = range(rng, s * 0.03, s * 0.05);
    const h = range(rng, s * 0.08, s * 0.16);
    ctx.beginPath();
    ctx.moveTo(-w / 2, -h / 2);
    ctx.lineTo(w / 2, -h / 2 + range(rng, 0, w));
    ctx.lineTo(w / 2, h / 2);
    ctx.lineTo(-w / 2, h / 2 - range(rng, 0, w));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
};

const bacon: Draw = (ctx, s, rng, baked) => {
  const L = s * 0.96;
  const W = s * range(rng, 0.3, 0.38);
  const f = range(rng, 2.2, 3.6);
  const p = rng() * TAU;
  const N = 28;
  const top: [number, number][] = [];
  const bot: [number, number][] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const x = -L / 2 + t * L;
    const wave = Math.sin(t * Math.PI * f + p) * W * 0.18;
    const taper = 0.85 + 0.15 * Math.sin(t * Math.PI);
    top.push([x, wave - (W / 2) * taper + range(rng, -1, 1) * W * 0.03]);
    bot.push([x, wave + (W / 2) * taper + range(rng, -1, 1) * W * 0.03]);
  }
  const path = (k0: number, k1: number) => {
    ctx.beginPath();
    top.forEach(([x, y], i) => {
      const yy = y + (bot[i][1] - y) * k0;
      if (i === 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    });
    for (let i = bot.length - 1; i >= 0; i--) ctx.lineTo(bot[i][0], top[i][1] + (bot[i][1] - top[i][1]) * k1);
    ctx.closePath();
  };
  path(0, 1);
  ctx.fillStyle = baked ? '#e3a979' : '#f1cfb8';
  ctx.fill();
  // Faixas de carne.
  const meat = baked ? ['#8a3820', '#702b17'] : ['#b8443a', '#9b3127'];
  path(0.08, 0.42);
  ctx.fillStyle = meat[0];
  ctx.fill();
  path(0.58, 0.9);
  ctx.fillStyle = meat[1];
  ctx.fill();
  // Veios de gordura.
  ctx.strokeStyle = baked ? 'rgba(240,190,140,0.5)' : 'rgba(250,224,210,0.6)';
  ctx.lineWidth = W * 0.05;
  ctx.beginPath();
  top.forEach(([x, y], i) => {
    const yy = y + (bot[i][1] - y) * 0.25 + Math.sin(i * 0.9) * W * 0.04;
    if (i === 0) ctx.moveTo(x, yy);
    else ctx.lineTo(x, yy);
  });
  ctx.stroke();
  if (baked) {
    path(0, 1);
    ctx.strokeStyle = 'rgba(60,20,8,0.6)';
    ctx.lineWidth = W * 0.08;
    ctx.stroke();
  }
  path(0, 1);
  const g = ctx.createLinearGradient(0, -W, 0, W);
  g.addColorStop(0, `rgba(255,240,230,${baked ? 0.25 : 0.15})`);
  g.addColorStop(0.5, 'rgba(255,240,230,0)');
  ctx.fillStyle = g;
  ctx.fill();
};

const cebola: Draw = (ctx, s, rng, baked) => {
  const rings = rng() > 0.45 ? 2 : 1;
  for (let k = 0; k < rings; k++) {
    const r = s * (k === 0 ? 0.42 : range(rng, 0.25, 0.3));
    const a0 = rng() * TAU;
    const span = range(rng, 2.6, 5.4);
    const cx = range(rng, -s * 0.03, s * 0.03);
    const cy = range(rng, -s * 0.03, s * 0.03);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy, r, a0, a0 + span);
    ctx.strokeStyle = baked ? 'rgba(128,52,82,0.85)' : 'rgba(142,58,118,0.9)';
    ctx.lineWidth = s * 0.075;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, r - s * 0.012, a0 + 0.05, a0 + span - 0.05);
    ctx.strokeStyle = baked ? 'rgba(226,186,170,0.85)' : 'rgba(246,230,240,0.9)';
    ctx.lineWidth = s * 0.042;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, r - s * 0.02, a0 + 0.2, a0 + span * 0.6);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = s * 0.01;
    ctx.stroke();
  }
};

const tomate: Draw = (ctx, s, rng, baked) => {
  const r = s * 0.47;
  const shape = wob(rng, 0.03);
  organicPath(ctx, 0, 0, r, shape, 64);
  ctx.fillStyle = baked ? '#a3200f' : '#c8301e';
  ctx.fill();
  organicPath(ctx, 0, 0, r * 0.9, shape, 64);
  const g = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r * 0.9);
  g.addColorStop(0, baked ? '#d0604a' : '#ef7a62');
  g.addColorStop(1, baked ? '#b0301e' : '#dc4630');
  ctx.fillStyle = g;
  ctx.fill();
  const lobes = 3 + Math.floor(rng() * 2);
  const off = rng() * TAU;
  for (let i = 0; i < lobes; i++) {
    const a = off + (i / lobes) * TAU;
    ctx.save();
    ctx.translate(Math.cos(a) * r * 0.47, Math.sin(a) * r * 0.47);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.27, r * (lobes === 3 ? 0.3 : 0.24), 0, 0, TAU);
    const lg = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.3);
    lg.addColorStop(0, baked ? 'rgba(230,140,80,0.85)' : 'rgba(250,170,90,0.95)');
    lg.addColorStop(1, baked ? 'rgba(200,80,50,0.8)' : 'rgba(236,110,70,0.9)');
    ctx.fillStyle = lg;
    ctx.fill();
    for (let k = 0; k < 4; k++) {
      ctx.beginPath();
      ctx.ellipse(range(rng, -r * 0.12, r * 0.12), range(rng, -r * 0.12, r * 0.12), r * 0.045, r * 0.03, rng() * TAU, 0, TAU);
      ctx.fillStyle = baked ? 'rgba(236,214,150,0.85)' : 'rgba(250,234,170,0.95)';
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.12, 0, TAU);
  ctx.fillStyle = baked ? 'rgba(220,110,90,0.7)' : 'rgba(250,150,130,0.75)';
  ctx.fill();
  organicPath(ctx, 0, 0, r, shape, 64);
  sheen(ctx, r, baked ? 0.25 : 0.3);
};

const azeitona: Draw = (ctx, s, rng) => {
  const r = s * 0.46;
  const shape = wob(rng, 0.05);
  const hx = range(rng, -r * 0.08, r * 0.08);
  const hy = range(rng, -r * 0.08, r * 0.08);
  ctx.beginPath();
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * TAU;
    const rr = r * shape(a);
    if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.moveTo(hx + r * 0.4, hy);
  ctx.arc(hx, hy, r * 0.4, 0, TAU, true);
  const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
  g.addColorStop(0, '#4a3a44');
  g.addColorStop(0.6, '#251a22');
  g.addColorStop(1, '#120c11');
  ctx.fillStyle = g;
  ctx.fill('evenodd');
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.72, Math.PI * 1.05, Math.PI * 1.55);
  ctx.strokeStyle = 'rgba(255,255,255,0.32)';
  ctx.lineWidth = r * 0.12;
  ctx.lineCap = 'round';
  ctx.stroke();
};

const cogumelos: Draw = (ctx, s, rng, baked) => {
  const k = range(rng, 0.92, 1.06);
  ctx.save();
  ctx.translate(0, -s * 0.07);
  ctx.scale(k, 1 / k);
  const capW = s * 0.48;
  const stemW = s * range(rng, 0.11, 0.15);
  const pathShape = () => {
    ctx.beginPath();
    ctx.moveTo(-capW, s * 0.06);
    ctx.bezierCurveTo(-capW * 1.04, -s * 0.44, capW * 1.04, -s * 0.44, capW, s * 0.06);
    ctx.quadraticCurveTo(capW * 0.6, s * 0.16, stemW, s * 0.1);
    ctx.lineTo(stemW * 1.05, s * 0.4);
    ctx.quadraticCurveTo(0, s * 0.47, -stemW * 1.05, s * 0.4);
    ctx.lineTo(-stemW, s * 0.1);
    ctx.quadraticCurveTo(-capW * 0.6, s * 0.16, -capW, s * 0.06);
    ctx.closePath();
  };
  pathShape();
  const g = ctx.createLinearGradient(0, -s * 0.35, 0, s * 0.45);
  g.addColorStop(0, baked ? '#d9b78a' : '#efe2c8');
  g.addColorStop(1, baked ? '#c9a274' : '#e6d4b2');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  ctx.clip();
  // Lamelas sob o chapéu.
  ctx.fillStyle = baked ? 'rgba(130,90,52,0.55)' : 'rgba(170,132,92,0.45)';
  ctx.beginPath();
  ctx.ellipse(0, s * 0.08, capW * 0.92, s * 0.05, 0, 0, TAU);
  ctx.fill();
  speckles(ctx, rng, 26, s * 0.32, s * 0.006, s * 0.016, ['rgba(140,100,60,0.35)']);
  ctx.restore();
  pathShape();
  ctx.strokeStyle = baked ? '#5c3a1e' : '#8a6440';
  ctx.lineWidth = s * 0.04;
  ctx.stroke();
  pathShape();
  const sh = ctx.createRadialGradient(-s * 0.15, -s * 0.2, 0, -s * 0.15, -s * 0.2, s * 0.35);
  sh.addColorStop(0, `rgba(255,255,255,${baked ? 0.22 : 0.15})`);
  sh.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sh;
  ctx.fill();
  ctx.restore();
};

const milho: Draw = (ctx, s, rng, baked) => {
  const w = s * range(rng, 0.78, 0.9);
  const h = s * range(rng, 0.66, 0.78);
  const rad = Math.min(w, h) * 0.38;
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, rad);
  const g = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
  g.addColorStop(0, baked ? '#f4c048' : '#ffdb58');
  g.addColorStop(1, baked ? '#c88418' : '#e9a51c');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-w * 0.15, -h * 0.18, w * 0.18, h * 0.12, -0.5, 0, TAU);
  ctx.fillStyle = 'rgba(255,255,240,0.55)';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, h * 0.32, w * 0.3, h * 0.12, 0, 0, TAU);
  ctx.fillStyle = baked ? 'rgba(150,90,20,0.35)' : 'rgba(250,236,180,0.5)';
  ctx.fill();
};

function leafPath(ctx: CanvasRenderingContext2D, L: number, W: number, tilt: number) {
  ctx.beginPath();
  ctx.moveTo(-L / 2, 0);
  ctx.bezierCurveTo(-L * 0.2, -W * (1.2 + tilt), L * 0.25, -W * (1.0 + tilt), L / 2, 0);
  ctx.bezierCurveTo(L * 0.25, W * (1.0 - tilt), -L * 0.2, W * (1.2 - tilt), -L / 2, 0);
  ctx.closePath();
}

const manjericao: Draw = (ctx, s, rng, baked) => {
  const L = s * 0.95;
  const W = s * range(rng, 0.25, 0.31);
  const tilt = range(rng, -0.15, 0.15);
  leafPath(ctx, L, W, tilt);
  const g = ctx.createLinearGradient(0, -W, 0, W);
  g.addColorStop(0, baked ? '#3a6a24' : '#5aa63c');
  g.addColorStop(1, baked ? '#1e3e12' : '#2f6d1f');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.save();
  ctx.clip();
  // Dobra central: metade de baixo um pouco mais escura.
  ctx.fillStyle = 'rgba(0,30,0,0.12)';
  ctx.fillRect(-L / 2, 0, L, W * 1.5);
  ctx.strokeStyle = baked ? 'rgba(140,170,90,0.45)' : 'rgba(170,220,130,0.6)';
  ctx.lineWidth = s * 0.018;
  ctx.beginPath();
  ctx.moveTo(-L * 0.48, 0);
  ctx.quadraticCurveTo(0, -W * 0.08, L * 0.46, 0);
  ctx.stroke();
  ctx.lineWidth = s * 0.009;
  for (let i = 1; i <= 4; i++) {
    const x = -L * 0.4 + i * L * 0.17;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.quadraticCurveTo(x + L * 0.06, side * W * 0.35, x + L * 0.14, side * W * 0.7);
      ctx.stroke();
    }
  }
  const sh = ctx.createRadialGradient(-L * 0.1, -W * 0.4, 0, -L * 0.1, -W * 0.4, L * 0.4);
  sh.addColorStop(0, `rgba(255,255,255,${baked ? 0.12 : 0.25})`);
  sh.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sh;
  ctx.fillRect(-L, -W * 2, L * 2, W * 4);
  if (baked) {
    leafPath(ctx, L, W, tilt);
    ctx.strokeStyle = 'rgba(20,30,8,0.6)';
    ctx.lineWidth = s * 0.04;
    ctx.stroke();
  }
  ctx.restore();
  // Talo.
  ctx.strokeStyle = baked ? '#2c4a18' : '#4d8a32';
  ctx.lineWidth = s * 0.025;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-L / 2, 0);
  ctx.lineTo(-L / 2 - s * 0.04, s * 0.01);
  ctx.stroke();
};

const rucula: Draw = (ctx, s, rng, baked) => {
  const L = s * 0.95;
  const N = 44;
  const lobes = range(rng, 3.5, 5);
  const ph = rng() * TAU;
  const bend = range(rng, -0.08, 0.08) * s;
  const base = s * 0.13;
  const top: [number, number][] = [];
  const bot: [number, number][] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const x = -L / 2 + t * L;
    const spineY = Math.sin(t * Math.PI) * bend;
    const taper = Math.pow(Math.sin(Math.min(1, t * 1.05) * Math.PI), 0.7) * (0.45 + t * 0.75);
    const lobe = 0.35 + 0.65 * Math.pow(Math.abs(Math.sin(t * Math.PI * lobes + ph)), 0.55);
    const w = base * taper * lobe * (t < 0.12 ? t / 0.12 : 1);
    top.push([x, spineY - w]);
    bot.push([x, spineY + w * range(rng, 0.85, 1.1)]);
  }
  ctx.beginPath();
  top.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  for (let i = bot.length - 1; i >= 0; i--) ctx.lineTo(bot[i][0], bot[i][1]);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, -base, 0, base);
  g.addColorStop(0, baked ? '#3b6422' : '#5d9a38');
  g.addColorStop(1, baked ? '#22401a' : '#33661f');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = baked ? 'rgba(150,170,100,0.5)' : 'rgba(196,226,160,0.7)';
  ctx.lineWidth = s * 0.016;
  ctx.beginPath();
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const x = -L / 2 + t * L;
    const y = Math.sin(t * Math.PI) * bend;
    if (i === 0) ctx.moveTo(x - s * 0.05, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
};

const DRAWERS: Record<IngredientId, Draw> = {
  pepperoni,
  calabresa,
  mussarela,
  parmesao,
  bacon,
  cebola,
  tomate,
  azeitona,
  cogumelos,
  milho,
  manjericao,
  rucula,
};

/** Intensidade da sombra projetada por ingrediente (folhas e queijo ficam mais rentes). */
const SHADOW: Record<IngredientId, number> = {
  pepperoni: 0.5,
  calabresa: 0.5,
  mussarela: 0.35,
  parmesao: 0.25,
  bacon: 0.45,
  cebola: 0.3,
  tomate: 0.45,
  azeitona: 0.5,
  cogumelos: 0.45,
  milho: 0.4,
  manjericao: 0.35,
  rucula: 0.35,
};

/** Padding do sprite em relação ao diâmetro da peça (espaço para a sombra). */
export const SPRITE_PAD = 1.35;

/**
 * Gera o sprite de uma peça, já com sombra suave embutida
 * (desenhar sombras por peça a cada quadro seria caro).
 */
export function renderToppingSprite(id: IngredientId, variant: number, baked: boolean, diameterPx: number): HTMLCanvasElement {
  const s = Math.max(8, Math.round(diameterPx));
  const size = Math.ceil(s * SPRITE_PAD);
  const piece = createCanvas(size, size);
  const pctx = get2d(piece);
  pctx.translate(size / 2, size / 2);
  DRAWERS[id](pctx, s, createRng(hashSeed(id, variant)), baked);

  const out = createCanvas(size, size);
  const ctx = get2d(out);
  const k = SHADOW[id];
  ctx.shadowColor = `rgba(45,14,4,${k})`;
  ctx.shadowBlur = s * 0.07;
  ctx.shadowOffsetX = s * 0.03;
  ctx.shadowOffsetY = s * 0.05;
  ctx.drawImage(piece, 0, 0);
  return out;
}
