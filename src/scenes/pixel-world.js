// Full-screen nostalgic 8-bit pixel-art world rendered onto #pixel-stage

export class PixelWorld {
  constructor(canvas, onSecretClick) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: true });
    this.onSecretClick = onSecretClick;

    this.logicalWidth = 320;
    this.logicalHeight = 180;
    this.opacity = 1;
    this.evolution = 0; // 0 = opening 8-bit, grows slightly as early chapters enter
    this.time = 0;
    this.reducedMotion = false;

    this.mascot = {
      x: 230,
      y: 138,
      dir: 1,
      walkPhase: 0,
      jumpOffset: 0,
      isHappy: false,
      happyTimer: 0
    };

    this.secretCoin = {
      x: 274,
      y: 88,
      collected: false
    };

    this.stars = Array.from({ length: 48 }, (_, i) => ({
      x: (i * 47 + 19) % 316 + 2,
      y: (i * 29 + 11) % 86 + 6,
      phase: i * 0.7,
      size: i % 5 === 0 ? 2 : 1
    }));

    this.clouds = [
      { x: 42, y: 26, w: 34, speed: 3.2 },
      { x: 162, y: 18, w: 44, speed: 2.1 },
      { x: 258, y: 34, w: 28, speed: 2.7 }
    ];

    this.resize();
    this._bindEvents();
  }

  _bindEvents() {
    this.canvas.addEventListener('click', (e) => {
      if (this.opacity < 0.25) return;
      const rect = this.canvas.getBoundingClientRect();
      const px = ((e.clientX - rect.left) / rect.width) * this.logicalWidth;
      const py = ((e.clientY - rect.top) / rect.height) * this.logicalHeight;

      // Hit test mascot ("Bit")
      if (Math.abs(px - this.mascot.x) < 18 && Math.abs(py - (this.mascot.y - 10)) < 18) {
        this.mascot.isHappy = true;
        this.mascot.happyTimer = 1.4;
        if (this.onSecretClick) this.onSecretClick('mascot');
        return;
      }

      // Hit test hidden floating pixel coin
      if (Math.abs(px - this.secretCoin.x) < 14 && Math.abs(py - this.secretCoin.y) < 14) {
        this.secretCoin.collected = true;
        if (this.onSecretClick) this.onSecretClick('coin');
      }
    });
  }

  resize() {
    const mobile = window.innerWidth <= 768;
    this.logicalWidth = mobile ? 220 : 320;
    this.logicalHeight = Math.max(135, Math.round((this.logicalWidth * window.innerHeight) / Math.max(1, window.innerWidth)));
    this.canvas.width = this.logicalWidth;
    this.canvas.height = this.logicalHeight;
    this.mascot.y = Math.round(this.logicalHeight * 0.78);
    this.mascot.x = Math.round(this.logicalWidth * 0.72);
    this.secretCoin.x = Math.round(this.logicalWidth * 0.86);
    this.secretCoin.y = Math.round(this.logicalHeight * 0.48);
  }

  setOpacity(val) {
    this.opacity = Math.max(0, Math.min(1, val));
    this.canvas.style.opacity = String(this.opacity);
    this.canvas.style.pointerEvents = this.opacity > 0.25 ? 'auto' : 'none';
  }

  setEvolution(val) {
    this.evolution = Math.max(0, Math.min(1, val));
  }

  update(dt) {
    if (this.opacity <= 0.01) return;
    this.time += dt;

    if (!this.reducedMotion) {
      for (const c of this.clouds) {
        c.x += c.speed * dt;
        if (c.x - c.w > this.logicalWidth + 10) c.x = -c.w - 10;
      }

      // Mascot walks gently on right half of the pixel horizon
      const minX = this.logicalWidth * 0.54;
      const maxX = this.logicalWidth * 0.86;
      this.mascot.x += this.mascot.dir * 16 * dt;
      if (this.mascot.x >= maxX) {
        this.mascot.x = maxX;
        this.mascot.dir = -1;
      } else if (this.mascot.x <= minX) {
        this.mascot.x = minX;
        this.mascot.dir = 1;
      }
      this.mascot.walkPhase += dt * 7;

      if (this.mascot.happyTimer > 0) {
        this.mascot.happyTimer -= dt;
        this.mascot.jumpOffset = Math.abs(Math.sin(this.mascot.happyTimer * 9)) * 9;
      } else {
        this.mascot.jumpOffset = 0;
        this.mascot.isHappy = false;
      }
    }

    this.render();
  }

  render() {
    const ctx = this.ctx;
    const W = this.logicalWidth;
    const H = this.logicalHeight;
    const groundY = Math.round(H * 0.78);

    ctx.imageSmoothingEnabled = false;

    // 1. Stepped retro blue/purple sky bands
    const skyBands = ['#0b0a28', '#151242', '#24195e', '#3b2278', '#56298b'];
    const bandH = Math.ceil(groundY / skyBands.length);
    for (let i = 0; i < skyBands.length; i++) {
      ctx.fillStyle = skyBands[i];
      ctx.fillRect(0, i * bandH, W, bandH + 1);
    }

    // 2. Twinkling pixel stars & retro pixel moon
    for (const s of this.stars) {
      const blink = Math.sin(this.time * 2.5 + s.phase);
      ctx.fillStyle = blink > 0.35 ? '#fef08a' : blink > -0.2 ? '#93c5fd' : '#475569';
      ctx.fillRect(s.x % W, s.y % (groundY - 36), s.size, s.size);
    }

    // Pixel Moon in upper right sky
    const moonX = Math.round(W * 0.82);
    const moonY = Math.round(H * 0.16);
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(moonX - 7, moonY - 7, 14, 14);
    ctx.fillStyle = '#fef9c3';
    ctx.fillRect(moonX - 5, moonY - 5, 8, 8);
    ctx.fillStyle = '#151242';
    ctx.fillRect(moonX + 1, moonY - 6, 6, 7);

    // 3. Pixel clouds
    for (const c of this.clouds) {
      const cx = Math.round(c.x);
      const cy = Math.round(c.y);
      ctx.fillStyle = '#6366f1';
      ctx.fillRect(cx, cy + 4, c.w, 6);
      ctx.fillStyle = '#a5b4fc';
      ctx.fillRect(cx + 4, cy, c.w - 8, 7);
      ctx.fillStyle = '#e0e7ff';
      ctx.fillRect(cx + 8, cy - 3, c.w - 16, 4);
    }

    // 4. Pixel-art mountains (distant + midground)
    this._drawMountains(ctx, W, groundY, '#1e1b4b', 42, 0.04, 18);
    this._drawMountains(ctx, W, groundY, '#312e81', 28, 0.07, 45);

    // 5. Pixelated Retro Horizon Grid & Checkered Ground
    ctx.fillStyle = '#1e1b4b';
    ctx.fillRect(0, groundY, W, H - groundY);

    // Top turf pixel edge
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(0, groundY, W, 3);
    ctx.fillStyle = '#a855f7';
    ctx.fillRect(0, groundY + 3, W, 2);

    // Pixel brick blocks on ground
    const tile = 8;
    for (let y = groundY + 6; y < H; y += tile) {
      const rowOffset = ((y / tile) | 0) % 2 === 0 ? 0 : 4;
      for (let x = -tile; x < W + tile; x += tile * 2) {
        ctx.fillStyle = '#2e1065';
        ctx.fillRect(x + rowOffset, y, tile - 1, tile - 1);
      }
    }

    // Retro pixel arcade pillars / pine trees on right side
    this._drawPixelTree(ctx, Math.round(W * 0.61), groundY);
    this._drawPixelTree(ctx, Math.round(W * 0.91), groundY);

    // Floating hidden pixel coin
    if (!this.secretCoin.collected) {
      const bob = Math.round(Math.sin(this.time * 4) * 2);
      const sx = this.secretCoin.x;
      const sy = this.secretCoin.y + bob;
      ctx.fillStyle = '#facc15';
      ctx.fillRect(sx - 3, sy - 4, 6, 8);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(sx - 1, sy - 3, 2, 6);
    }

    // 6. Animated Pixel Mascot ("Bit")
    this._drawMascot(ctx, Math.round(this.mascot.x), Math.round(groundY - this.mascot.jumpOffset));
  }

  _drawMountains(ctx, W, baseY, color, peakHeight, freq, seed) {
    ctx.fillStyle = color;
    const step = 4;
    for (let x = 0; x < W; x += step) {
      const n = Math.abs(Math.sin((x + seed) * freq) * 0.65 + Math.cos((x + seed) * freq * 1.9) * 0.35);
      const h = Math.round(n * peakHeight) + 8;
      ctx.fillRect(x, baseY - h, step, h);
    }
  }

  _drawPixelTree(ctx, x, groundY) {
    ctx.fillStyle = '#78350f';
    ctx.fillRect(x - 2, groundY - 8, 4, 8);
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(x - 7, groundY - 16, 14, 8);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(x - 5, groundY - 22, 10, 6);
    ctx.fillStyle = '#7dd3fc';
    ctx.fillRect(x - 3, groundY - 26, 6, 4);
  }

  _drawMascot(ctx, x, groundY) {
    const bob = Math.sin(this.mascot.walkPhase) > 0 ? 1 : 0;
    const legShift = Math.sin(this.mascot.walkPhase) > 0 ? 1 : -1;
    const top = groundY - 16 - bob;

    // Shadow on pixel turf
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(x - 6, groundY, 12, 2);

    // Antenna
    ctx.fillStyle = '#facc15';
    ctx.fillRect(x - 1, top - 3, 2, 3);

    // Visor Helmet
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(x - 5, top, 10, 7);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(x - 4, top + 2, 8, 4);

    // Glowing eyes shifted toward walk direction
    const eyeShift = this.mascot.dir > 0 ? 1 : -1;
    ctx.fillStyle = '#facc15';
    ctx.fillRect(x - 3 + eyeShift, top + 3, 2, 2);
    ctx.fillRect(x + 1 + eyeShift, top + 3, 2, 2);

    // Body armor
    ctx.fillStyle = '#a855f7';
    ctx.fillRect(x - 4, top + 7, 8, 5);
    ctx.fillStyle = '#c084fc';
    ctx.fillRect(x - 2, top + 8, 4, 3);

    // Arms
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(x - 6, top + 7 + (legShift > 0 ? 1 : 0), 2, 3);
    ctx.fillRect(x + 4, top + 7 + (legShift < 0 ? 1 : 0), 2, 3);

    // Boots
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(x - 4, groundY - 4 - (legShift > 0 ? 1 : 0), 3, 4);
    ctx.fillRect(x + 1, groundY - 4 - (legShift < 0 ? 1 : 0), 3, 4);
  }
}
