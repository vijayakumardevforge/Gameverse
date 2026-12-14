export class LoadingScreen {
  constructor() {
    this.root = document.getElementById('loading-screen');
    this.barFill = document.getElementById('loading-bar-fill');
    this.statusEl = document.getElementById('loading-status');
    this.percentEl = document.getElementById('loading-percent');
  }

  setProgress(pct, message) {
    const clamped = Math.max(0, Math.min(100, Math.round(pct)));
    if (this.barFill) this.barFill.style.width = `${clamped}%`;
    if (this.percentEl) this.percentEl.textContent = `${clamped}%`;
    if (this.statusEl && message) this.statusEl.textContent = message;
  }

  finish(immediate = false) {
    this.setProgress(100, 'PIXEL WORLD READY');
    if (this.root) {
      if (immediate) {
        this.root.style.transition = 'none';
        this.root.classList.add('is-done');
        return;
      }
      requestAnimationFrame(() => {
        this.root.classList.add('is-done');
      });
    }
  }
}
