export class InfoPanel {
  constructor({ onClose }) {
    this.onClose = onClose;
    this.root = document.getElementById('info-panel');
    this.backdrop = document.getElementById('info-panel-backdrop');
    this.closeBtn = document.getElementById('info-panel-close');
    this.continueBtn = document.getElementById('info-panel-continue');

    this.eraEl = document.getElementById('info-panel-era');
    this.yearEl = document.getElementById('info-panel-year');
    this.titleEl = document.getElementById('info-panel-title');
    this.makerEl = document.getElementById('info-panel-maker');
    this.importanceEl = document.getElementById('info-panel-importance');
    this.factsEl = document.getElementById('info-panel-facts');
    this.gamesEl = document.getElementById('info-panel-games');

    this._bindEvents();
  }

  _bindEvents() {
    const closeHandler = () => this.close();
    if (this.closeBtn) this.closeBtn.addEventListener('click', closeHandler);
    if (this.continueBtn) this.continueBtn.addEventListener('click', closeHandler);
    if (this.backdrop) this.backdrop.addEventListener('click', closeHandler);

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.root && !this.root.classList.contains('hidden')) {
        this.close();
      }
    });
  }

  open(meta) {
    if (!this.root || !meta) return;
    if (this.eraEl) this.eraEl.textContent = meta.category || 'ARTIFACT';
    if (this.yearEl) this.yearEl.textContent = meta.year || '';
    if (this.titleEl) this.titleEl.textContent = meta.name || 'Historical Hardware';
    if (this.makerEl) this.makerEl.textContent = meta.manufacturer || '';
    if (this.importanceEl) this.importanceEl.textContent = meta.importance || '';

    if (this.factsEl) {
      this.factsEl.innerHTML = '';
      (meta.facts || []).forEach((fact) => {
        const li = document.createElement('li');
        li.textContent = fact;
        this.factsEl.appendChild(li);
      });
    }

    if (this.gamesEl) {
      this.gamesEl.innerHTML = '';
      (meta.relatedGames || []).forEach((g) => {
        const span = document.createElement('span');
        span.className = 'info-game-chip';
        span.textContent = g;
        this.gamesEl.appendChild(span);
      });
    }

    this.root.classList.remove('hidden');
  }

  close() {
    if (!this.root || this.root.classList.contains('hidden')) return;
    this.root.classList.add('hidden');
    if (this.onClose) this.onClose();
  }
}
