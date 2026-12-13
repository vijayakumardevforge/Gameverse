export class GamingQuiz {
  constructor({ mountEl, chapters, onAnswer }) {
    this.mount = mountEl;
    this.chapters = chapters.filter((c) => Boolean(c.quiz));
    this.onAnswer = onAnswer;
    this.activeIdx = 0;
    this.answers = new Map();
    this._render();
  }

  _render() {
    if (!this.mount || !this.chapters.length) return;
    const ch = this.chapters[this.activeIdx];
    const q = ch.quiz;
    const picked = this.answers.get(ch.id);
    const score = Array.from(this.answers.values()).filter((v) => v.correct).length;

    this.mount.innerHTML = `
      <div class="quiz-shell">
        <div class="quiz-chapter-pills">
          ${this.chapters
            .map((c, idx) => {
              const ans = this.answers.get(c.id);
              return `
                <button
                  type="button"
                  class="quiz-pill-btn ${idx === this.activeIdx ? 'is-active' : ''} ${ans ? 'is-answered' : ''}"
                  data-quiz-tab="${idx}"
                >Ch ${c.number}: ${c.period}</button>
              `;
            })
            .join('')}
          <span class="info-tag" style="margin-left:auto">SCORE: ${score}/${this.chapters.length}</span>
        </div>

        <div class="quiz-card">
          <div class="chapter-era-tag" style="margin-bottom:8px">${ch.eraTag} • ${ch.title}</div>
          <h3 class="quiz-q">${q.question}</h3>
          <div class="quiz-options">
            ${q.options
              .map((opt, oIdx) => {
                let cls = 'quiz-opt-btn';
                if (picked !== undefined) {
                  if (oIdx === q.correctIndex) cls += ' is-correct';
                  else if (oIdx === picked.selected) cls += ' is-wrong';
                }
                return `<button type="button" class="${cls}" data-quiz-opt="${oIdx}" ${picked !== undefined ? 'disabled' : ''}>${opt}</button>`;
              })
              .join('')}
          </div>
          ${
            picked !== undefined
              ? `<div class="quiz-feedback"><strong>${picked.correct ? 'Correct!' : 'Historical Note:'}</strong> ${q.explanation}</div>`
              : ''
          }
        </div>
      </div>
    `;

    this.mount.querySelectorAll('[data-quiz-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeIdx = Number(btn.dataset.quizTab);
        this._render();
      });
    });

    this.mount.querySelectorAll('[data-quiz-opt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const selected = Number(btn.dataset.quizOpt);
        const correct = selected === q.correctIndex;
        this.answers.set(ch.id, { selected, correct });
        if (this.onAnswer) this.onAnswer(correct);
        this._render();
      });
    });
  }
}
