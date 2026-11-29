// Bộ máy hiệu ứng theo mùa — canvas thuần, không thư viện (tải lười: chỉ nạp khi mùa có hiệu ứng và người dùng để "Đầy đủ").
//  • 2 canvas phủ toàn màn hình (pointer-events: none, aria-hidden): lớp hạt + lớp pháo hoa (vệt mờ dần bằng destination-out).
//  • Số hạt = cơ sở × mức × diện tích (chặn 0,35–1,6) × mật độ trang (trang làm việc 0,5) × máy yếu (≤ 4 nhân: 0,6).
//  • Hình phức tạp vẽ sẵn ra canvas phụ (sprite) một lần; DPR tối đa 2; dt chặn 50 ms.
//  • Vòng vẽ DỪNG HẲN khi tab ẩn, khi mức "Nhẹ" chạy xong 20 giây, hoặc khi không còn hạt nào ⇒ 0% CPU.
import type { FxKind } from "./catalog";
import type { Intensity } from "@/lib/seasons/types";

type Level = Exclude<Intensity, "off">;
interface P { x: number; y: number; a: number; rot: number; vr: number; ph: number; flip: number; fl: number; f: number; sw: number; vx: number; vy: number; r: number; t?: number; c?: number; life?: number; age?: number; star?: boolean }
interface Star { x: number; y: number; r: number; ph: number; sp: number }
interface Rocket { x: number; y: number; vx: number; vy: number; c: string }
interface Spark { x: number; y: number; vx: number; vy: number; life: number; max: number; c: string }
interface Bird { x: number; y: number; vx: number; ph: number }
type Sprite = { c: HTMLCanvasElement; s: number };

const LV: Record<Level, number> = { nhe: 0.6, vua: 1, nhieu: 1.8 };
const BASE: Partial<Record<FxKind, number>> = { snow: 80, "snow+stars": 64, petals: 30, bokeh: 20, motes: 44, embers: 36, roses: 26, leaves: 16 };
const ROSEC: [string, string][] = [["#fecdd3", "#e11d48"], ["#fbcfe8", "#ec4899"], ["#ffffff", "#fecdd3"], ["#fda4af", "#be123c"]];
const LEAFC = ["#65a30d", "#4d7c0f", "#a16207", "#84cc16"];
const BOKC = ["rgba(255,210,122,0.9)", "rgba(255,190,90,0.9)", "rgba(196,150,255,0.9)", "rgba(240,160,200,0.9)"];
const EMBC = ["#ffb020", "#ff6a00", "#ff3b1f", "#ffd27a"];
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(a: T[]): T => a[Math.floor(Math.random() * a.length)];

export interface FxOptions { kind: FxKind; level: Level; dark: boolean; density: number; palette?: string[] }
export interface SeasonFx { configure(o: FxOptions): void; fireworks(sec?: number): void; burst(): void; destroy(): void }

export function createSeasonFx(): SeasonFx {
  const mk = (z: number) => {
    const c = document.createElement("canvas");
    c.setAttribute("aria-hidden", "true");
    c.dataset.seasonFx = "";
    Object.assign(c.style, { position: "fixed", inset: "0", pointerEvents: "none", zIndex: String(z), width: "100vw", height: "100vh" });
    document.body.appendChild(c);
    return c;
  };
  const cv = mk(35), cw = mk(36);
  const ctx = cv.getContext("2d")!, wctx = cw.getContext("2d")!;
  let W = 0, H = 0, raf = 0, last = 0, warm = false;
  let o: FxOptions = { kind: "none", level: "vua", dark: false, density: 1 };
  let parts: P[] = [], stars: Star[] = [], rockets: Rocket[] = [], sparks: Spark[] = [], birds: Bird[] = [];
  let spawnStop = Infinity, fwUntil = 0, fwNext = 0, rayT = 0, birdNext = 0, starFade = 1;
  const lowEnd = (navigator.hardwareConcurrency || 8) <= 4;
  const sprites = new Map<string, Sprite>();

  function spr(key: string, size: number, draw: (g: CanvasRenderingContext2D, r: number) => void): Sprite {
    const k = `${key}|${size}`;
    let s = sprites.get(k);
    if (s) return s;
    const px = Math.ceil(size * 2.6 + 4);
    const c = document.createElement("canvas");
    c.width = c.height = px * 2;
    const g = c.getContext("2d")!;
    g.scale(2, 2);
    g.translate(px / 2, px / 2);
    draw(g, size);
    s = { c, s: px };
    sprites.set(k, s);
    return s;
  }
  const D = {
    snowD: (g: CanvasRenderingContext2D, r: number) => {
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, r);
      gr.addColorStop(0, "rgba(255,255,255,1)");
      gr.addColorStop(0.55, "rgba(255,255,255,.9)");
      gr.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = gr;
      g.beginPath();
      g.arc(0, 0, r, 0, 7);
      g.fill();
    },
    // Giao diện sáng: tuyết trắng trên nền trắng sẽ "tàng hình" ⇒ viền xanh xám
    snowL: (g: CanvasRenderingContext2D, r: number) => {
      g.fillStyle = "rgba(255,255,255,.98)";
      g.strokeStyle = "rgba(90,115,170,.55)";
      g.lineWidth = 0.9;
      g.beginPath();
      g.arc(0, 0, r * 0.8, 0, 7);
      g.fill();
      g.stroke();
    },
    mai: (g: CanvasRenderingContext2D, r: number) => {
      for (let i = 0; i < 5; i++) {
        g.save();
        g.rotate((i * Math.PI * 2) / 5);
        g.beginPath();
        g.ellipse(0, -r * 0.55, r * 0.42, r * 0.58, 0, 0, 7);
        g.fillStyle = "#ffd21f";
        g.fill();
        g.strokeStyle = "#e9a400";
        g.lineWidth = 0.6;
        g.stroke();
        g.restore();
      }
      g.beginPath();
      g.arc(0, 0, r * 0.28, 0, 7);
      g.fillStyle = "#e07b00";
      g.fill();
    },
    petal: (c1: string, c2: string) => (g: CanvasRenderingContext2D, r: number) => {
      g.beginPath();
      g.moveTo(0, -r);
      g.bezierCurveTo(r * 0.95, -r * 0.55, r * 0.7, r * 0.75, 0, r);
      g.bezierCurveTo(-r * 0.7, r * 0.75, -r * 0.95, -r * 0.55, 0, -r);
      const gr = g.createLinearGradient(0, -r, 0, r);
      gr.addColorStop(0, c1);
      gr.addColorStop(1, c2);
      g.fillStyle = gr;
      g.fill();
    },
    leaf: (c: string) => (g: CanvasRenderingContext2D, r: number) => {
      g.beginPath();
      g.moveTo(0, -r);
      g.quadraticCurveTo(r * 0.8, 0, 0, r);
      g.quadraticCurveTo(-r * 0.8, 0, 0, -r);
      g.fillStyle = c;
      g.fill();
      g.strokeStyle = "rgba(0,0,0,.18)";
      g.lineWidth = 0.7;
      g.beginPath();
      g.moveTo(0, -r * 0.9);
      g.lineTo(0, r * 0.9);
      g.stroke();
    },
    blob: (c: string) => (g: CanvasRenderingContext2D, r: number) => {
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, r);
      gr.addColorStop(0, c);
      gr.addColorStop(0.5, c.replace(/[\d.]+\)$/, "0.45)"));
      gr.addColorStop(1, c.replace(/[\d.]+\)$/, "0)"));
      g.fillStyle = gr;
      g.beginPath();
      g.arc(0, 0, r, 0, 7);
      g.fill();
    },
  };

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    for (const [c, x] of [[cv, ctx], [cw, wctx]] as const) {
      c.width = Math.round(W * dpr);
      c.height = Math.round(H * dpr);
      x.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    if (hasStars()) seedStars();
  }
  const hasSnow = () => o.kind === "snow" || o.kind === "snow+stars";
  const hasStars = () => o.kind === "stars" || o.kind === "snow+stars";
  const canSpawn = () => o.kind !== "none" && o.kind !== "fireworks" && performance.now() < spawnStop;
  const fwOn = () => (o.kind === "fireworks" && performance.now() < spawnStop) || performance.now() < fwUntil;
  const areaK = () => Math.max(0.35, Math.min(1.6, (W * H) / (1280 * 760)));
  function target() {
    const b = BASE[o.kind];
    return b ? Math.round(b * LV[o.level] * areaK() * o.density * (lowEnd ? 0.6 : 1)) : 0;
  }
  function seedStars() {
    const n = Math.round(22 * areaK() * Math.min(1.4, LV[o.level]) * Math.max(0.6, o.density));
    stars = Array.from({ length: n }, () => ({ x: rnd(0, W), y: rnd(H * 0.02, H * 0.42), r: rnd(1.4, 3.4), ph: rnd(0, 6.28), sp: rnd(0.6, 1.6) }));
  }

  function make(initial: boolean): P {
    const p: P = { x: rnd(-W * 0.15, W), y: initial ? rnd(-H * 0.1, H) : -20, a: 1, rot: rnd(0, 6.28), vr: rnd(-1.2, 1.2), ph: rnd(0, 6.28), flip: rnd(0, 6.28), fl: 0, f: 1, sw: 0, vx: 0, vy: 0, r: 2 };
    switch (o.kind) {
      case "snow":
      case "snow+stars":
        Object.assign(p, { x: rnd(0, W), r: rnd(1.2, 3.8), vx: rnd(-6, 6), sw: rnd(8, 24), f: rnd(0.4, 1.1), a: rnd(0.55, 1) });
        p.vy = 14 + p.r * 12;
        break;
      case "petals":
        p.t = Math.random() < 0.6 ? 0 : 1;
        Object.assign(p, { r: p.t === 0 ? rnd(5, 8) : rnd(4, 7), vy: rnd(26, 50), vx: rnd(8, 26), sw: rnd(10, 28), f: rnd(0.5, 1.2), fl: rnd(1.5, 3.5) });
        break;
      case "roses":
        Object.assign(p, { c: Math.floor(rnd(0, ROSEC.length)), r: rnd(4, 7.5), vy: rnd(22, 44), vx: rnd(-8, 14), sw: rnd(10, 26), f: rnd(0.5, 1.1), fl: rnd(1.5, 3) });
        break;
      case "leaves":
        Object.assign(p, { c: Math.floor(rnd(0, LEAFC.length)), r: rnd(6, 10), vy: rnd(24, 44), vx: rnd(-6, 20), sw: rnd(14, 32), f: rnd(0.4, 0.9), fl: rnd(1, 2.4) });
        break;
      case "bokeh":
        Object.assign(p, { x: rnd(0, W), y: initial ? rnd(0, H) : H + 30, r: rnd(7, 22), c: Math.floor(rnd(0, BOKC.length)), vy: -rnd(5, 13), vx: rnd(-4, 4), a: rnd(0.12, 0.3), f: rnd(0.3, 0.8) });
        break;
      case "motes":
        Object.assign(p, { x: rnd(0, W), y: initial ? rnd(0, H) : H + 10, r: rnd(0.9, 2.4), vy: -rnd(10, 26), vx: rnd(-5, 5), f: rnd(1, 3), star: Math.random() < 0.18 });
        break;
      case "embers":
        Object.assign(p, { x: rnd(0, W), y: initial ? rnd(H * 0.4, H) : H + 10, r: rnd(1.2, 3), vy: -rnd(18, 42), vx: rnd(-8, 8), f: rnd(2, 5), life: rnd(3, 7), c: Math.floor(rnd(0, EMBC.length)) });
        p.age = initial ? rnd(0, p.life!) : 0;
        break;
    }
    return p;
  }
  function launch() {
    const ty = rnd(H * 0.12, H * 0.42);
    rockets.push({ x: rnd(W * 0.15, W * 0.85), y: H + 5, vx: rnd(-30, 30), vy: -Math.sqrt(2 * 240 * (H - ty)), c: pick(o.palette ?? ["#fde68a", "#ffffff", "#c4b5fd", "#f9a8d4"]) });
  }
  function explode(r: Rocket) {
    const n = Math.round(rnd(46, 72) * (W < 500 ? 0.6 : 1));
    const k = Math.min(W, H) / 700 + 0.45;
    for (let i = 0; i < n; i++) {
      const a = rnd(0, Math.PI * 2), sp = rnd(50, 165) * k, life = rnd(0.9, 1.6);
      sparks.push({ x: r.x, y: r.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life, max: life, c: Math.random() < 0.2 ? "#ffffff" : r.c });
    }
  }
  const rising = () => o.kind === "bokeh" || o.kind === "motes" || o.kind === "embers";

  function update(dt: number) {
    const now = performance.now();
    const n = target();
    if (canSpawn()) {
      while (parts.length < n) parts.push(make(!warm));
      warm = true;
      if (parts.length > n) parts.length = n;
    }
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.ph += p.f * dt;
      p.flip += p.fl * dt;
      p.rot += p.vr * dt;
      if (rising()) {
        p.x += (p.vx + Math.sin(p.ph) * 4) * dt;
        p.y += p.vy * dt;
        if (o.kind === "embers") p.age! += dt;
      } else {
        p.x += (p.vx + Math.cos(p.ph) * p.sw) * dt;
        p.y += p.vy * dt;
      }
      const out = p.y > H + 24 || p.y < -34 || p.x < -W * 0.2 || p.x > W + 40 || (o.kind === "embers" && p.age! > p.life!);
      if (out) {
        if (canSpawn()) parts[i] = make(false);
        else parts.splice(i, 1);
      }
    }
    if (hasStars()) starFade = canSpawn() ? Math.min(1, starFade + dt) : Math.max(0, starFade - dt / 2);
    if (o.kind === "leaves" && canSpawn() && now > birdNext) {
      const y = rnd(H * 0.08, H * 0.3), sp = rnd(55, 85);
      for (let i = 0; i < 3; i++) birds.push({ x: -20 - i * 22, y: y + i * 9 - (i === 1 ? 14 : 0), vx: sp, ph: rnd(0, 6) });
      birdNext = now + rnd(7000, 11000);
    }
    for (let i = birds.length - 1; i >= 0; i--) {
      const b = birds[i];
      b.x += b.vx * dt;
      b.ph += dt * 9;
      if (b.x > W + 30) birds.splice(i, 1);
    }
    if (fwOn() && now >= fwNext) {
      launch();
      fwNext = now + (now < fwUntil ? rnd(260, 600) : rnd(900, 1700) / LV[o.level]);
    }
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.vy += 240 * dt;
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      if (r.vy >= -30) {
        explode(r);
        rockets.splice(i, 1);
      }
    }
    const drag = Math.pow(0.28, dt);
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.vx *= drag;
      s.vy = s.vy * drag + 90 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
      if (s.life <= 0) sparks.splice(i, 1);
    }
    if (rayT > 0) rayT = Math.max(0, rayT - dt / 5);
  }

  function draw(t: number) {
    ctx.clearRect(0, 0, W, H);
    const dark = o.dark;
    if (rayT > 0) {
      const R = Math.hypot(W, H);
      ctx.save();
      ctx.translate(W * 0.5, -H * 0.18);
      ctx.rotate(t * 0.00004);
      for (let i = 0; i < 18; i++) {
        const a = (i * Math.PI * 2) / 18;
        const gr = ctx.createLinearGradient(0, 0, Math.cos(a) * R, Math.sin(a) * R);
        gr.addColorStop(0, `rgba(255,226,140,${0.34 * rayT})`);
        gr.addColorStop(1, "rgba(255,226,140,0)");
        ctx.fillStyle = gr;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a - 0.06) * R, Math.sin(a - 0.06) * R);
        ctx.lineTo(Math.cos(a + 0.06) * R, Math.sin(a + 0.06) * R);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
    if (hasStars() && starFade > 0) {
      ctx.fillStyle = dark ? "#fff6d0" : "#d4a017";
      for (const s of stars) {
        s.ph += 0.016 * s.sp;
        const tw = 0.25 + 0.75 * Math.abs(Math.sin(s.ph));
        ctx.globalAlpha = tw * starFade * (dark ? 0.9 : 0.75);
        const k = s.r * (0.7 + 0.5 * tw);
        ctx.beginPath();
        ctx.moveTo(s.x, s.y - k * 2.2);
        ctx.lineTo(s.x + k * 0.35, s.y - k * 0.35);
        ctx.lineTo(s.x + k * 2.2, s.y);
        ctx.lineTo(s.x + k * 0.35, s.y + k * 0.35);
        ctx.lineTo(s.x, s.y + k * 2.2);
        ctx.lineTo(s.x - k * 0.35, s.y + k * 0.35);
        ctx.lineTo(s.x - k * 2.2, s.y);
        ctx.lineTo(s.x - k * 0.35, s.y - k * 0.35);
        ctx.closePath();
        ctx.fill();
      }
    }
    if (o.kind === "bokeh" && dark) ctx.globalCompositeOperation = "lighter";
    for (const p of parts) {
      if (hasSnow()) {
        const s = spr(dark ? "snD" : "snL", Math.round(p.r * 2) / 2, dark ? D.snowD : D.snowL);
        ctx.globalAlpha = p.a;
        ctx.drawImage(s.c, p.x - s.s / 2, p.y - s.s / 2, s.s, s.s);
      } else if (o.kind === "petals" || o.kind === "roses" || o.kind === "leaves") {
        const s =
          o.kind === "petals"
            ? p.t === 0
              ? spr("mai", Math.round(p.r), D.mai)
              : spr("dao", Math.round(p.r), D.petal("#fbcfe0", "#f472b6"))
            : o.kind === "roses"
              ? spr(`rose${p.c}`, Math.round(p.r), D.petal(ROSEC[p.c!][0], ROSEC[p.c!][1]))
              : spr(`leaf${p.c}`, Math.round(p.r), D.leaf(LEAFC[p.c!]));
        const cs = Math.cos(p.flip);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.scale(cs * 0.85 + (cs >= 0 ? 0.15 : -0.15), 1);
        ctx.globalAlpha = 0.95;
        ctx.drawImage(s.c, -s.s / 2, -s.s / 2, s.s, s.s);
        ctx.restore();
      } else if (o.kind === "bokeh") {
        const s = spr(`bk${p.c}`, Math.round(p.r), D.blob(BOKC[p.c!]));
        ctx.globalAlpha = p.a * (0.6 + 0.4 * Math.sin(p.ph * 2));
        ctx.drawImage(s.c, p.x - s.s / 2, p.y - s.s / 2, s.s, s.s);
      } else if (o.kind === "motes") {
        ctx.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(p.ph));
        ctx.fillStyle = dark ? "#ffe9a8" : "#d9a520";
        ctx.beginPath();
        if (p.star) {
          const k = p.r * 3.2;
          ctx.moveTo(p.x, p.y - k);
          ctx.lineTo(p.x + k * 0.22, p.y - k * 0.22);
          ctx.lineTo(p.x + k, p.y);
          ctx.lineTo(p.x + k * 0.22, p.y + k * 0.22);
          ctx.lineTo(p.x, p.y + k);
          ctx.lineTo(p.x - k * 0.22, p.y + k * 0.22);
          ctx.lineTo(p.x - k, p.y);
          ctx.lineTo(p.x - k * 0.22, p.y - k * 0.22);
          ctx.closePath();
        } else ctx.arc(p.x, p.y, p.r, 0, 7);
        ctx.fill();
      } else if (o.kind === "embers") {
        const l = 1 - p.age! / p.life!;
        ctx.globalAlpha = Math.max(0, l) * (0.6 + 0.4 * Math.sin(p.ph * 3));
        ctx.fillStyle = EMBC[p.c!];
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * (0.6 + l * 0.6), 0, 7);
        ctx.fill();
      }
    }
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    if (birds.length) {
      ctx.strokeStyle = dark ? "rgba(240,230,210,.85)" : "rgba(70,50,30,.75)";
      ctx.lineWidth = 1.6;
      ctx.lineCap = "round";
      for (const b of birds) {
        const fl = Math.sin(b.ph) * 4 + 1;
        ctx.beginPath();
        ctx.moveTo(b.x - 7, b.y);
        ctx.quadraticCurveTo(b.x - 3.5, b.y - fl, b.x, b.y);
        ctx.quadraticCurveTo(b.x + 3.5, b.y - fl, b.x + 7, b.y);
        ctx.stroke();
      }
    }
    if (rockets.length || sparks.length) {
      wctx.globalCompositeOperation = "destination-out";
      wctx.fillStyle = "rgba(0,0,0,.2)";
      wctx.fillRect(0, 0, W, H);
      wctx.globalCompositeOperation = dark ? "lighter" : "source-over";
      for (const r of rockets) {
        wctx.globalAlpha = 1;
        wctx.fillStyle = "#ffe8a8";
        wctx.beginPath();
        wctx.arc(r.x, r.y, 1.8, 0, 7);
        wctx.fill();
      }
      for (const s of sparks) {
        const l = s.life / s.max;
        wctx.globalAlpha = Math.min(1, l * 1.3);
        wctx.fillStyle = s.c;
        wctx.beginPath();
        wctx.arc(s.x, s.y, 0.5 + 1.6 * l, 0, 7);
        wctx.fill();
      }
      wctx.globalAlpha = 1;
      wctx.globalCompositeOperation = "source-over";
    } else wctx.clearRect(0, 0, W, H);
  }

  const alive = () => parts.length > 0 || rockets.length > 0 || sparks.length > 0 || rayT > 0 || birds.length > 0 || canSpawn() || fwOn() || (hasStars() && starFade > 0);
  function frame(t: number) {
    raf = 0;
    const dt = Math.min(0.05, (t - (last || t)) / 1000);
    last = t;
    update(dt);
    draw(t);
    if (alive() && !document.hidden) raf = requestAnimationFrame(frame);
    else if (!alive()) {
      ctx.clearRect(0, 0, W, H);
      wctx.clearRect(0, 0, W, H);
    }
  }
  function start() {
    if (document.hidden || raf || !alive()) return;
    last = 0;
    raf = requestAnimationFrame(frame);
  }
  function stop() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }
  const onVis = () => (document.hidden ? stop() : start());
  let rz = 0;
  const onResize = () => {
    clearTimeout(rz);
    rz = window.setTimeout(resize, 150);
  };
  document.addEventListener("visibilitychange", onVis);
  window.addEventListener("resize", onResize);
  resize();

  return {
    configure(next) {
      const changed = next.kind !== o.kind || next.dark !== o.dark;
      const lv = next.level !== o.level || next.density !== o.density;
      o = next;
      if (changed) {
        parts = [];
        birds = [];
        warm = false;
        starFade = 0;
      }
      if (changed || lv) {
        spawnStop = o.level === "nhe" ? performance.now() + 20_000 : Infinity;
        fwNext = performance.now() + 400;
        if (hasStars()) seedStars();
      }
      if (o.kind === "none") {
        parts = [];
        birds = [];
        stars = [];
        if (!rockets.length && !sparks.length && rayT <= 0) ctx.clearRect(0, 0, W, H);
      }
      start();
    },
    fireworks(sec = 6) {
      fwUntil = performance.now() + sec * 1000;
      fwNext = 0;
      start();
    },
    burst() {
      rayT = 1;
      if (o.kind === "motes")
        for (let i = 0; i < 60; i++) {
          const p = make(true);
          p.y = rnd(H * 0.3, H);
          p.vy *= 1.8;
          parts.push(p);
        }
      start();
    },
    destroy() {
      stop();
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("resize", onResize);
      cv.remove();
      cw.remove();
    },
  };
}
