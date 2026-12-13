// Custom era-evolving interactive cursor with GPU-accelerated lerp & magnetic hover hints

export class EraCursor {
  constructor() {
    this.isTouch = window.matchMedia('(pointer: coarse)').matches;
    if (this.isTouch) return;

    this.root = document.createElement('div');
    this.root.id = 'era-cursor';
    this.root.className = 'era-cursor';
    this.root.innerHTML = `
      <div class="era-cursor-ring"></div>
      <div class="era-cursor-dot"></div>
      <span class="era-cursor-tag"></span>
    `;
    document.body.appendChild(this.root);
    document.body.classList.add('has-custom-cursor');

    this.ring = this.root.querySelector('.era-cursor-ring');
    this.dot = this.root.querySelector('.era-cursor-dot');
    this.tagEl = this.root.querySelector('.era-cursor-tag');

    this.targetX = window.innerWidth * 0.5;
    this.targetY = window.innerHeight * 0.5;
    this.curX = this.targetX;
    this.curY = this.targetY;
    this.visible = false;
    this.reducedMotion = false;
    this.hovered3D = false;

    this._bindEvents();
  }

  _bindEvents() {
    window.addEventListener(
      'pointermove',
      (e) => {
        if (e.pointerType === 'touch') return;
        this.targetX = e.clientX;
        this.targetY = e.clientY;
        if (!this.visible) {
          this.curX = this.targetX;
          this.curY = this.targetY;
          this.visible = true;
          this.root.classList.add('is-visible');
        }
        this._checkInteractiveTarget(e.target);
      },
      { passive: true }
    );

    window.addEventListener('pointerdown', () => {
      if (!this.root) return;
      this.root.classList.add('is-down');
    });

    window.addEventListener('pointerup', () => {
      if (!this.root) return;
      this.root.classList.remove('is-down');
    });

    document.addEventListener('mouseleave', () => {
      if (!this.root) return;
      this.visible = false;
      this.root.classList.remove('is-visible');
    });
  }

  _checkInteractiveTarget(el) {
    if (!this.root || this.hovered3D) return;
    const interactive = el?.closest?.('button, a, input, [role="slider"], .comparison-viewport');
    if (interactive) {
      this.root.classList.add('is-hover');
      const isSlider = interactive.matches('[role="slider"], .comparison-viewport');
      this.setTag(isSlider ? 'DRAG' : '');
    } else {
      this.root.classList.remove('is-hover');
      this.setTag('');
    }
  }

  set3DHover(active, label = 'INSPECT') {
    if (!this.root) return;
    this.hovered3D = Boolean(active);
    this.root.classList.toggle('is-hover', this.hovered3D);
    this.root.classList.toggle('is-3d-target', this.hovered3D);
    this.setTag(this.hovered3D ? label : '');
  }

  setTag(text) {
    if (!this.tagEl) return;
    this.tagEl.textContent = text || '';
    this.root.classList.toggle('has-tag', Boolean(text));
  }

  update(dt) {
    if (!this.root || !this.visible) return;
    const ease = this.reducedMotion ? 1 : Math.min(1, dt * 22);
    this.curX += (this.targetX - this.curX) * ease;
    this.curY += (this.targetY - this.curY) * ease;

    this.dot.style.transform = `translate3d(${this.targetX}px, ${this.targetY}px, 0)`;
    this.ring.style.transform = `translate3d(${this.curX}px, ${this.curY}px, 0)`;
    if (this.tagEl.textContent) {
      this.tagEl.style.transform = `translate3d(${this.curX + 20}px, ${this.curY - 8}px, 0)`;
    }
  }
}
