export class TimelineRail {
  constructor({ chapters, onJump }) {
    this.chapters = chapters;
    this.onJump = onJump;
    this.listEl = document.getElementById('timeline-nodes');
    this.fillEl = document.getElementById('timeline-progress-fill');
    this.buttons = new Map();
    this._render();
  }

  _render() {
    if (!this.listEl) return;
    this.listEl.innerHTML = '';

    const entries = [
      { id: 'opening', label: 'Start (Pixel)', target: '#opening' },
      ...this.chapters.map((ch) => ({
        id: ch.id,
        label: `${ch.number} • ${ch.period}`,
        target: `#chapter-${ch.id}`
      })),
      { id: 'then-vs-now', label: 'Then vs Now', target: '#then-vs-now' },
      { id: 'knowledge-quiz', label: 'Quiz & Credits', target: '#knowledge-quiz' }
    ];

    entries.forEach((item) => {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'timeline-node-btn';
      btn.dataset.nodeId = item.id;
      btn.innerHTML = `<span class="timeline-node-dot"></span><span class="timeline-node-label">${item.label}</span>`;
      btn.addEventListener('click', () => {
        if (this.onJump) this.onJump(item.target);
      });
      li.appendChild(btn);
      this.listEl.appendChild(li);
      this.buttons.set(item.id, btn);
    });
  }

  setActive(id) {
    this.buttons.forEach((btn, key) => {
      btn.classList.toggle('is-active', key === id);
    });
  }

  markVisited(visitedSet) {
    this.buttons.forEach((btn, key) => {
      btn.classList.toggle('is-visited', visitedSet.has(key));
    });
  }

  setProgress(progress) {
    if (this.fillEl) {
      this.fillEl.style.height = `${Math.round(progress * 100)}%`;
    }
  }
}
