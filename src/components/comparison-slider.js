export class ComparisonSlider {
  constructor({ mountEl, comparisons, onInteract }) {
    this.mount = mountEl;
    this.comparisons = comparisons || [];
    this.onInteract = onInteract;
    this.activeIndex = 0;
    this.percent = 50;
    this.isDragging = false;
    this._render();
  }

  _render() {
    if (!this.mount || !this.comparisons.length) return;
    this.mount.innerHTML = `
      <div class="comparison-tabs" role="tablist" aria-label="Comparison categories">
        ${this.comparisons
          .map(
            (c, i) => `
          <button
            type="button"
            class="comparison-tab-btn ${i === this.activeIndex ? 'is-active' : ''}"
            data-comp-idx="${i}"
            role="tab"
            aria-selected="${i === this.activeIndex}"
          >${c.label}</button>
        `
          )
          .join('')}
      </div>
      <div class="comparison-viewport" id="comparison-viewport" tabindex="0" role="slider" aria-label="Drag to compare Then vs Now" aria-valuemin="8" aria-valuemax="92" aria-valuenow="50">
        <div class="comp-pane comp-pane--now" id="comp-pane-now"></div>
        <div class="comp-pane comp-pane--then" id="comp-pane-then"></div>
        <div class="comp-slider-handle" id="comp-slider-handle">
          <div class="comp-slider-knob" aria-hidden="true">⇄</div>
        </div>
      </div>
    `;

    this.viewport = this.mount.querySelector('#comparison-viewport');
    this.thenPane = this.mount.querySelector('#comp-pane-then');
    this.nowPane = this.mount.querySelector('#comp-pane-now');
    this.handle = this.mount.querySelector('#comp-slider-handle');

    this.mount.querySelectorAll('[data-comp-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeIndex = Number(btn.dataset.compIdx);
        this.mount.querySelectorAll('[data-comp-idx]').forEach((b, idx) => {
          b.classList.toggle('is-active', idx === this.activeIndex);
          b.setAttribute('aria-selected', String(idx === this.activeIndex));
        });
        this._updateContent();
        if (this.onInteract) this.onInteract();
      });
    });

    this._bindDrag();
    this._updateContent();
    this._applySplit(this.percent);
  }

  _updateContent() {
    const item = this.comparisons[this.activeIndex];
    if (!item) return;

    this.thenPane.innerHTML = `
      ${item.thenImage ? `<img class="comp-bg-img" src="${item.thenImage}" alt="${item.thenTitle}" draggable="false" />` : ''}
      <div class="comp-scrim"></div>
      <span class="comp-era-badge">THEN // ${item.thenYear}</span>
      <div class="comp-content-box">
        <h3 class="comp-title">${item.thenTitle}</h3>
        <p class="comp-desc">${item.thenDesc}</p>
        <ul class="comp-specs">
          ${item.thenSpecs.map((s) => `<li>▸ ${s}</li>`).join('')}
        </ul>
      </div>
    `;

    this.nowPane.innerHTML = `
      ${item.nowImage ? `<img class="comp-bg-img" src="${item.nowImage}" alt="${item.nowTitle}" draggable="false" />` : ''}
      <div class="comp-scrim"></div>
      <span class="comp-era-badge">NOW // ${item.nowYear}</span>
      <div class="comp-content-box">
        <h3 class="comp-title">${item.nowTitle}</h3>
        <p class="comp-desc">${item.nowDesc}</p>
        <ul class="comp-specs">
          ${item.nowSpecs.map((s) => `<li>◆ ${s}</li>`).join('')}
        </ul>
      </div>
    `;
  }

  _applySplit(pct) {
    this.percent = Math.max(8, Math.min(92, pct));
    const rightClip = 100 - this.percent;
    this.thenPane.style.clipPath = `inset(0 ${rightClip}% 0 0)`;
    this.nowPane.style.clipPath = `inset(0 0 0 ${this.percent}%)`;
    this.handle.style.left = `${this.percent}%`;
    this.viewport.setAttribute('aria-valuenow', String(Math.round(this.percent)));
  }

  _bindDrag() {
    const updateFromClientX = (clientX) => {
      const rect = this.viewport.getBoundingClientRect();
      const pct = ((clientX - rect.left) / Math.max(1, rect.width)) * 100;
      this._applySplit(pct);
    };

    this.viewport.addEventListener('pointerdown', (e) => {
      this.isDragging = true;
      this.viewport.setPointerCapture(e.pointerId);
      updateFromClientX(e.clientX);
    });

    this.viewport.addEventListener('pointermove', (e) => {
      if (!this.isDragging) return;
      updateFromClientX(e.clientX);
    });

    const endDrag = () => {
      this.isDragging = false;
    };
    this.viewport.addEventListener('pointerup', endDrag);
    this.viewport.addEventListener('pointercancel', endDrag);

    this.viewport.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        this._applySplit(this.percent - 5);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        this._applySplit(this.percent + 5);
      }
    });
  }
}
