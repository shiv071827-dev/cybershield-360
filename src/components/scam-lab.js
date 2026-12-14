import { SCAM_SCENARIOS, SCAM_VERDICTS } from '../data/scam-scenarios.js';
import { SCAM_SCENARIOS_KN } from '../data/scam-scenarios-kn.js';
import { t } from '../data/translations.js';
import { announceToScreenReader } from '../utils/accessibility.js';
import { playVerdictAudio, stopVerdictAudio } from '../utils/sound.js';

function getLocalizedScenario(scenario, lang) {
  if (lang !== 'kn') return scenario;
  const kn = SCAM_SCENARIOS_KN[scenario.id];
  return kn ? { ...scenario, ...kn } : scenario;
}

/**
 * SentinelX-Inspired Scam Lab Investigation Workspace
 */
export function initScamLab({ state, onAnswerSaved, onDiagnosticStateChange }) {
  const root = document.getElementById('scam-lab-widget');
  if (!root) return null;

  let currentIndex = 0;

  function computeMetrics() {
    const total = SCAM_SCENARIOS.length;
    let answered = 0;
    let correct = 0;
    SCAM_SCENARIOS.forEach((sc) => {
      const ans = state.labAnswers[sc.id];
      if (ans) {
        answered += 1;
        if (ans === sc.correctVerdict) correct += 1;
      }
    });
    return { total, answered, correct };
  }

  function render() {
    const lang = state.language;
    const scenario = getLocalizedScenario(SCAM_SCENARIOS[currentIndex], lang);
    const savedVerdict = state.labAnswers[scenario.id] || null;
    const isAnswered = Boolean(savedVerdict);
    const isCorrect = savedVerdict === scenario.correctVerdict;
    const { total, answered, correct } = computeMetrics();
    const progressPct = Math.round((answered / total) * 100);
    const verdictLabel = t(`verdict.${scenario.correctVerdict}`, lang, scenario.correctVerdict.toUpperCase());

    const headingEl = document.getElementById('scam-lab-heading');
    if (headingEl) headingEl.textContent = t('lab.heading', lang);

    if (onDiagnosticStateChange) {
      onDiagnosticStateChange(isAnswered ? (isCorrect ? 'correct' : 'incorrect') : 'neutral');
    }

    root.innerHTML = `
      <div class="lab-topbar">
        <div class="lab-progress-meta">
          <span>${t('lab.investigated', lang)} <strong>${answered} / ${total}</strong></span>
          <span>${t('lab.score', lang)} <strong>${correct} / ${total}</strong></span>
        </div>
        <div class="lab-progress-track" role="progressbar" aria-valuenow="${progressPct}" aria-valuemin="0" aria-valuemax="100" aria-label="Scam Lab completion">
          <div class="lab-progress-fill" style="width: ${progressPct}%"></div>
        </div>
      </div>

      <div class="lab-case-tabs" role="tablist" aria-label="Scam Lab cases">
        ${SCAM_SCENARIOS.map((sc, idx) => {
          const ans = state.labAnswers[sc.id];
          const statusClass = !ans
            ? ''
            : ans === sc.correctVerdict
            ? 'is-correct'
            : 'is-wrong';
          return `
            <button
              type="button"
              role="tab"
              aria-selected="${idx === currentIndex ? 'true' : 'false'}"
              class="lab-case-tab ${idx === currentIndex ? 'is-active' : ''} ${statusClass}"
              data-case-index="${idx}"
            >
              ${t('lab.case', lang)} ${idx + 1}
            </button>`;
        }).join('')}
      </div>

      <div class="lab-workspace-grid">
        <article class="lab-inspector-card" aria-label="Suspected message inspection view">
          <div class="lab-inspector-header">
            <span class="lab-channel-badge">${scenario.channel}</span>
            <span class="lab-category-label">${scenario.category}</span>
          </div>

          <div class="lab-envelope-meta">
            <div><span class="meta-key">${t('lab.sender', lang)}</span> <strong>${scenario.sender}</strong></div>
            <div><span class="meta-key">${t('lab.received', lang)}</span> <span>${scenario.timestamp}</span></div>
          </div>

          <h3 class="lab-message-title">${scenario.messageTitle}</h3>
          <p class="lab-message-body">${scenario.messageBody}</p>
          <div class="lab-message-link">${scenario.messageLink}</div>

          ${
            isAnswered
              ? `
            <div class="lab-redflag-row" aria-label="Detected indicators">
              ${scenario.redFlagTags.map((tag) => `<span class="redflag-pill">${tag}</span>`).join('')}
            </div>`
              : ''
          }
        </article>

        <div class="lab-decision-col">
          <p class="lab-question" id="lab-question-label">${t('lab.prompt', lang)}</p>

          <div class="lab-options" role="group" aria-labelledby="lab-question-label">
            ${SCAM_VERDICTS.map(
              (v) => `
              <button
                type="button"
                class="lab-option-btn"
                data-verdict="${v.id}"
                aria-pressed="${savedVerdict === v.id ? 'true' : 'false'}"
              >
                ${t(`verdict.${v.id}`, lang, v.label)}
              </button>`
            ).join('')}
          </div>

          <div
            class="lab-feedback ${
              isAnswered ? (isCorrect ? 'lab-feedback--correct' : 'lab-feedback--incorrect') : ''
            }"
            ${isAnswered ? '' : 'hidden'}
            aria-live="polite"
          >
            ${
              isAnswered
                ? `
              <p class="lab-feedback__verdict">
                ${
                  isCorrect
                    ? `${t('lab.correctPrefix', lang)} ${verdictLabel}.`
                    : `${t('lab.reviewPrefix', lang)} ${verdictLabel}.`
                }
              </p>
              <p class="lab-feedback__sub">${t('lab.warningSigns', lang)}</p>
              <ul class="lab-feedback__signs">
                ${scenario.warningSigns.map((sign) => `<li>${sign}</li>`).join('')}
              </ul>
              <p class="lab-feedback__sub">${t('lab.whyItMatters', lang)}</p>
              <p class="lab-feedback__text">${scenario.whyDangerous}</p>
              <p class="lab-feedback__sub">${t('lab.recommendedAction', lang)}</p>
              <p class="lab-feedback__text">${scenario.whatToDo}</p>

              <div class="lab-actions-row">
                <button type="button" class="btn btn--hero-secondary lab-btn-sm" data-retry-case>
                  ${t('lab.tryAgain', lang)}
                </button>
                <button type="button" class="btn btn--primary lab-btn-sm" data-next-scenario>
                  ${t('lab.nextScenario', lang)} →
                </button>
              </div>`
                : ''
            }
          </div>

          ${
            answered === total
              ? `
            <div class="lab-summary-banner" role="status">
              <strong>${t('lab.completeTitle', lang)} — ${correct} ${t('lab.completeOf', lang)} ${total} ${t('lab.completeCorrect', lang)}</strong>
              <span>${t('lab.completeDescPrefix', lang)} ${total} ${t('lab.completeDescSuffix', lang)}</span>
            </div>`
              : ''
          }
        </div>
      </div>
    `;

    root.querySelectorAll('[data-case-index]').forEach((tab) => {
      tab.addEventListener('click', () => {
        stopVerdictAudio();
        currentIndex = Number(tab.getAttribute('data-case-index'));
        render();
      });
    });

    root.querySelectorAll('[data-verdict]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const verdict = btn.getAttribute('data-verdict');
        onAnswerSaved(scenario.id, verdict);
        const correctNow = verdict === scenario.correctVerdict;
        playVerdictAudio(verdict, state.soundEnabled);
        announceToScreenReader(
          correctNow
            ? `Correct. This message is ${scenario.correctVerdict}.`
            : `Not quite. This message is ${scenario.correctVerdict}. Review the warning signs.`
        );
        render();
      });
    });

    const retryBtn = root.querySelector('[data-retry-case]');
    if (retryBtn) {
      retryBtn.addEventListener('click', () => {
        stopVerdictAudio();
        onAnswerSaved(scenario.id, null);
        render();
      });
    }

    const nextBtn = root.querySelector('[data-next-scenario]');
    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        stopVerdictAudio();
        currentIndex = (currentIndex + 1) % SCAM_SCENARIOS.length;
        render();
      });
    }
  }

  render();

  return {
    rerender: render,
  };
}
