import {
  HERO_CONTENT,
  AUDIENCE_MODES,
  EXPLORE_HUB_CONTENT,
  CHAPTERS,
  SAFETY_GUIDE_CONTENT,
  COMMUNITY_CONTENT,
  SAFETY_PROMISE_CONTENT,
} from '../data/chapters.js';
import {
  HERO_PILLARS_KN,
  AUDIENCE_MODES_KN,
  EXPLORE_HUB_CONTENT_KN,
  CHAPTERS_KN,
  SAFETY_GUIDE_CONTENT_KN,
  COMMUNITY_CONTENT_KN,
} from '../data/chapters-kn.js';
import { t } from '../data/translations.js';
import { announceToScreenReader, scrollToSection } from '../utils/accessibility.js';

function getLocalizedAudienceModes(lang) {
  if (lang !== 'kn') return AUDIENCE_MODES;
  return AUDIENCE_MODES_KN;
}

function getLocalizedChapters(lang) {
  if (lang !== 'kn') return CHAPTERS;
  const knMap = new Map(CHAPTERS_KN.map((c) => [c.id, c]));
  return CHAPTERS.map((ch) => {
    const kn = knMap.get(ch.id);
    if (!kn) return ch;
    return {
      ...ch,
      ...kn,
      media: {
        ...ch.media,
        alt: kn.alt || ch.media.alt,
      },
    };
  });
}
export function initChapterContent({
  state,
  getReducedMotion,
  onAudienceModeChange,
  onToggleChapterComplete,
  onExplainChapterWithLisa,
}) {
  // 1. Hero Content (supports EN / KN)
  function syncHeroText() {
    const lang = state.language;
    const heroTitleEl = document.getElementById('hero-title-main');
    const heroAccentEl = document.getElementById('hero-title-accent');
    const heroTaglineEl = document.getElementById('hero-tagline');
    const heroSupportingEl = document.getElementById('hero-supporting');
    const heroPrimaryCta = document.getElementById('hero-primary-cta');
    const heroSecondaryCta = document.getElementById('hero-secondary-cta');
    const heroPillarsEl = document.getElementById('hero-pillars');

    if (heroTitleEl) heroTitleEl.textContent = t('brand.title', lang, HERO_CONTENT.title);
    if (heroAccentEl) heroAccentEl.textContent = t('brand.accent', lang, HERO_CONTENT.titleAccent);
    if (heroTaglineEl) heroTaglineEl.textContent = t('hero.tagline', lang, HERO_CONTENT.tagline);
    if (heroSupportingEl) {
      heroSupportingEl.textContent = t('hero.supporting', lang, HERO_CONTENT.supporting);
    }
    if (heroPrimaryCta) {
      heroPrimaryCta.textContent = t('hero.ctaPrimary', lang, HERO_CONTENT.primaryCta);
    }
    if (heroSecondaryCta) {
      heroSecondaryCta.textContent = t('hero.ctaSecondary', lang, HERO_CONTENT.secondaryCta);
    }
    if (heroPillarsEl) {
      const pillars = lang === 'kn' ? HERO_PILLARS_KN : HERO_CONTENT.trustPillars;
      heroPillarsEl.innerHTML = pillars
        .map(
          (p) => `
        <div class="pillar-item">
          <strong>${p.label}</strong>
          <span>${p.detail}</span>
        </div>`
        )
        .join('');
    }
  }

  // 2. Explore Curriculum Hub (#explore) — Full-bleed subtle motion backdrop under Clean White Enterprise layout
  function renderExploreHub() {
    const exploreEl = document.getElementById('explore-content');
    if (!exploreEl) return;

    const lang = state.language;
    const modes = getLocalizedAudienceModes(lang);
    const chapters = getLocalizedChapters(lang);
    const hub = lang === 'kn' ? EXPLORE_HUB_CONTENT_KN : EXPLORE_HUB_CONTENT;

    const activeModeObj = modes.find((m) => m.id === state.audienceMode) || modes[1];
    const completedCount = state.completedChapters.length;

    exploreEl.innerHTML = `
      <div class="explore-header">
        <div class="explore-header__copy">
          <span class="eyebrow">${hub.eyebrow}</span>
          <h2 id="explore-heading" class="section-heading">${hub.heading}</h2>
          <p class="section-body">${hub.intro}</p>
        </div>
        <div class="explore-progress-pill" role="status">
          <span class="explore-progress-pill__label">${t('explore.progressLabel', lang)}</span>
          <strong>${completedCount} / ${chapters.length} ${t('explore.chaptersUnderstoodSuffix', lang)}</strong>
          <div class="explore-progress-track">
            <div class="explore-progress-fill" style="width: ${Math.round(
              (completedCount / chapters.length) * 100
            )}%"></div>
          </div>
        </div>
      </div>

      <div class="audience-bar" role="region" aria-label="Choose reading perspective">
        <div class="audience-bar__tabs" role="group" aria-label="Age group learning mode">
          ${modes.map(
            (m) => `
            <button
              type="button"
              class="audience-tab"
              data-audience-mode="${m.id}"
              aria-pressed="${state.audienceMode === m.id ? 'true' : 'false'}"
            >
              <strong>${m.label}</strong>
              <span>${m.ageRange}</span>
            </button>`
          ).join('')}
        </div>
        <p class="audience-bar__summary">${activeModeObj.summary}</p>
      </div>

      <div class="curriculum-index" aria-label="Eight cyber safety chapters">
        ${chapters.map((ch) => {
          const done = state.completedChapters.includes(ch.id);
          return `
            <a href="#${ch.id}" class="curriculum-item ${done ? 'is-done' : ''}" data-chapter-jump="${ch.id}">
              <span class="curriculum-item__num">${ch.number}</span>
              <span class="curriculum-item__body">
                <strong>${ch.title}</strong>
                <span>${ch.subtitle}</span>
              </span>
              <span class="curriculum-item__status" aria-label="${done ? t('chapter.completed', lang) : 'Pending'}">
                ${done ? '✓' : '→'}
              </span>
            </a>`;
        }).join('')}
      </div>
    `;

    exploreEl.querySelectorAll('[data-audience-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextMode = btn.getAttribute('data-audience-mode');
        onAudienceModeChange(nextMode);
        announceToScreenReader(`Switched guidance to ${nextMode} mode.`);
      });
    });

    exploreEl.querySelectorAll('[data-chapter-jump]').forEach((link) => {
      link.addEventListener('click', (event) => {
        event.preventDefault();
        const targetId = link.getAttribute('data-chapter-jump');
        scrollToSection(targetId, { reducedMotion: getReducedMotion() });
      });
    });
  }

  // 3. Render All 8 Chapters (Videos strictly as seamless full-bleed backgrounds; foreground shows Three.js 3D or crisp visual reference stage)
  function renderChapters() {
    const host = document.getElementById('chapters-host');
    if (!host) return;

    const lang = state.language;
    const chapters = getLocalizedChapters(lang);
    const modes = getLocalizedAudienceModes(lang);

    host.innerHTML = chapters.map((chapter, index) => {
      const isDark = chapter.theme === 'dark';
      const isReverse = index % 2 === 1;
      const isDone = state.completedChapters.includes(chapter.id);
      const prevChapter = index > 0 ? chapters[index - 1] : null;
      const nextChapter = index < chapters.length - 1 ? chapters[index + 1] : null;
      const modeLabel =
        modes.find((m) => m.id === state.audienceMode)?.label || modes[1].label;
      const modeTip = chapter.modeNotes[state.audienceMode] || chapter.modeNotes.student;

      // Full-bleed Google Flow background video (if chapter has video) behind every chapter environment
      const bgMediaHtml = chapter.media.video
        ? `
          <div class="chapter-band__bg ${isDark ? 'chapter-band__bg--dark' : 'chapter-band__bg--light'}" data-media-wrap aria-hidden="true">
            <img class="chapter-band__bg-poster" src="${chapter.media.poster}" alt="" loading="lazy" />
            <video
              class="chapter-band__bg-video"
              data-bg-video
              src="${chapter.media.video}"
              poster="${chapter.media.poster}"
              autoplay
              muted
              loop
              playsinline
              preload="metadata"
            ></video>
            <div class="chapter-band__bg-overlay"></div>
          </div>`
        : '';

      // Foreground stage: for 3D-featured chapters (01 Phishing, 02 UPI), leave open 3D breathing room + clean visual reference card; for others, show crisp reference artwork
      const visualImg = chapter.media.image || chapter.media.poster;
      const foregroundStageHtml = `
        <div class="chapter-visual-frame ${chapter.media.has3D ? 'chapter-visual-frame--3d-accent' : ''}">
          <img class="chapter-visual-frame__img" src="${visualImg}" alt="${chapter.media.alt}" loading="lazy" />
          ${
            chapter.media.secondaryImage
              ? `<img class="chapter-visual-frame__inset" src="${chapter.media.secondaryImage}" alt="${chapter.media.alt}" loading="lazy" />`
              : ''
          }
          <div class="chapter-visual-frame__badge">
            <span>${t('chapter.prefix', lang)} ${chapter.number} · ${chapter.media.has3D ? t('chapter.badge3d', lang) : t('chapter.badgeVisual', lang)}</span>
          </div>
        </div>`;

      return `
        <section
          id="${chapter.id}"
          class="chapter-band ${isDark ? 'chapter-band--dark' : 'chapter-band--light'}"
          data-section="${chapter.id}"
          data-theme="${isDark ? 'dark' : 'light'}"
          aria-labelledby="${chapter.id}-heading"
        >
          ${bgMediaHtml}

          <div class="chapter-shell ${isReverse ? 'chapter-shell--reverse' : ''}">
            <div class="chapter-editorial reveal-target">
              <span class="eyebrow">${chapter.eyebrow}</span>
              <h2 id="${chapter.id}-heading" class="section-heading">${chapter.title}</h2>
              <p class="section-subtitle">${chapter.subtitle}</p>
              <p class="section-body">${chapter.explanation}</p>

              <div class="mode-callout">
                <span class="mode-callout__label">${modeLabel} ${t('chapter.takeawaySuffix', lang)}</span>
                <p>${modeTip}</p>
              </div>

              <div class="sequence-strip" aria-label="How this threat unfolds">
                ${chapter.sequence
                  .map(
                    (s) => `
                  <div class="sequence-step">
                    <strong>${s.step}</strong>
                    <span>${s.detail}</span>
                  </div>`
                  )
                  .join('')}
              </div>

              <div class="chapter-columns">
                <div>
                  <h3 class="mini-heading">${t('chapter.warningSigns', lang)}</h3>
                  <ul class="bullet-list bullet-list--warning">
                    ${chapter.warningSigns.map((w) => `<li>${w}</li>`).join('')}
                  </ul>
                </div>
                <div>
                  <h3 class="mini-heading">${t('chapter.howToStaySafe', lang)}</h3>
                  <ul class="bullet-list bullet-list--safe">
                    ${chapter.protectionSteps.map((p) => `<li>${p}</li>`).join('')}
                  </ul>
                </div>
              </div>

              <div class="safety-rule">
                <span class="safety-rule__label">${t('chapter.keySafetyRule', lang)}</span>
                <p>${chapter.safetyTip}</p>
              </div>

              <div class="chapter-actions">
                <button
                  type="button"
                  class="complete-btn"
                  data-chapter-complete="${chapter.id}"
                  aria-pressed="${isDone ? 'true' : 'false'}"
                >
                  <span aria-hidden="true">${isDone ? '✓' : '○'}</span>
                  <span data-complete-label>${t(
                    isDone ? 'chapter.completed' : 'chapter.markComplete',
                    lang
                  )}</span>
                </button>

                <button
                  type="button"
                  class="chapter-lisa-btn"
                  data-chapter-lisa="${chapter.id}"
                  data-chapter-number="${chapter.number}"
                  data-chapter-title="${chapter.title}"
                >
                  <span aria-hidden="true">🎙</span>
                  <span>${t('chapter.askLisa', lang, 'Let Lisa Explain This Chapter')}</span>
                </button>

                <div class="chapter-pager">
                  ${
                    prevChapter
                      ? `<button type="button" class="pager-btn" data-pager-target="${prevChapter.id}">${t('chapter.prevPrefix', lang)} ${prevChapter.number}</button>`
                      : ''
                  }
                  ${
                    nextChapter
                      ? `<button type="button" class="pager-btn pager-btn--primary" data-pager-target="${nextChapter.id}">${t('chapter.nextPrefix', lang)} ${nextChapter.number} →</button>`
                      : `<button type="button" class="pager-btn pager-btn--primary" data-pager-target="scam-lab">${t('chapter.enterLab', lang)}</button>`
                  }
                </div>
              </div>
            </div>

            <div class="chapter-visual-col reveal-target">
              ${foregroundStageHtml}
            </div>
          </div>
        </section>
      `;
    }).join('');

    host.querySelectorAll('[data-chapter-complete]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-chapter-complete');
        const nextDone = onToggleChapterComplete(id);
        syncCompleteButtons();
        renderExploreHub();
        announceToScreenReader(nextDone ? 'Chapter marked complete.' : 'Chapter unmarked.');
      });
    });

    host.querySelectorAll('[data-pager-target]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.getAttribute('data-pager-target');
        scrollToSection(target, { reducedMotion: getReducedMotion() });
      });
    });

    host.querySelectorAll('[data-chapter-lisa]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const chapterId = btn.getAttribute('data-chapter-lisa');
        const chapterNumber = btn.getAttribute('data-chapter-number') || '';
        const chapterTitle = btn.getAttribute('data-chapter-title') || '';
        if (typeof onExplainChapterWithLisa === 'function') {
          onExplainChapterWithLisa({ chapterId, chapterNumber, chapterTitle });
        }
      });
    });
  }

  function syncCompleteButtons() {
    document.querySelectorAll('[data-chapter-complete]').forEach((btn) => {
      const id = btn.getAttribute('data-chapter-complete');
      const isDone = state.completedChapters.includes(id);
      btn.setAttribute('aria-pressed', isDone ? 'true' : 'false');
      const icon = btn.querySelector('span[aria-hidden="true"]');
      const label = btn.querySelector('[data-complete-label]');
      if (icon) icon.textContent = isDone ? '✓' : '○';
      if (label) {
        label.textContent = t(
          isDone ? 'chapter.completed' : 'chapter.markComplete',
          state.language
        );
      }
    });
  }

  // 4. Safety Guide, SurakshaNet (Cool Slate / White), Community & Closing
  function renderGuideCommunityClosing() {
    const lang = state.language;
    const guideData = lang === 'kn' ? SAFETY_GUIDE_CONTENT_KN : SAFETY_GUIDE_CONTENT;
    const communityData = lang === 'kn' ? COMMUNITY_CONTENT_KN : COMMUNITY_CONTENT;

    const guideEl = document.getElementById('safety-guide-content');
    if (guideEl) {
      guideEl.innerHTML = `
        <div class="guide-grid">
          <div class="guide-intro-col">
            <span class="eyebrow">${guideData.eyebrow}</span>
            <h2 id="safety-guide-heading" class="section-heading">${guideData.heading}</h2>
            <p class="section-body">${guideData.intro}</p>
            <div class="guide-image-frame">
              <img src="${SAFETY_GUIDE_CONTENT.image}" alt="Digital safety network horizon" loading="lazy" />
            </div>
          </div>

          <div class="guide-steps-col">
            <ol class="guide-step-list">
              ${guideData.steps
                .map(
                  (s) => `
                <li class="guide-step-item">
                  <span class="guide-step-item__num">${s.number}</span>
                  <div>
                    <strong>${s.title}</strong>
                    <p>${s.detail}</p>
                  </div>
                </li>`
                )
                .join('')}
            </ol>

            <div class="helpline-grid" aria-label="Official reporting helplines">
              ${guideData.helplines
                .map((h) => {
                  if (!h.href) {
                    return `
                  <div class="helpline-box">
                    <span class="helpline-box__title">${h.title}</span>
                    <strong class="helpline-box__value">${h.value}</strong>
                    <span class="helpline-box__detail">${h.detail}</span>
                  </div>`;
                  }
                  const isTel = h.href.startsWith('tel:');
                  return `
                  <a class="helpline-box helpline-box--link" href="${h.href}"${
                    isTel ? '' : ' target="_blank" rel="noopener noreferrer"'
                  }>
                    <span class="helpline-box__title">${h.title}</span>
                    <strong class="helpline-box__value"><span>${h.value}</span>${
                      isTel ? '' : '<span class="helpline-box__arrow" aria-hidden="true">↗</span>'
                    }</strong>
                    <span class="helpline-box__detail">${h.detail}</span>
                  </a>`;
                })
                .join('')}
            </div>
          </div>
        </div>
      `;
    }

    // SurakshaNet Featured Resource (White / Cool Slate + Connected 3D Security Visual)
    const surakshaEyebrow = document.getElementById('suraksha-eyebrow');
    const surakshaTitle = document.getElementById('surakshanet-title');
    const surakshaHeading = document.getElementById('surakshanet-heading');
    const surakshaDesc = document.getElementById('suraksha-desc');
    const surakshaCta = document.getElementById('suraksha-cta');
    if (surakshaEyebrow) surakshaEyebrow.textContent = t('suraksha.eyebrow', lang);
    if (surakshaTitle) surakshaTitle.textContent = t('suraksha.title', lang);
    if (surakshaHeading) surakshaHeading.textContent = t('suraksha.heading', lang);
    if (surakshaDesc) surakshaDesc.textContent = t('suraksha.desc', lang);
    if (surakshaCta) surakshaCta.textContent = t('suraksha.cta', lang);

    // Community
    const communityEl = document.getElementById('community-content');
    if (communityEl) {
      communityEl.innerHTML = `
        <div class="community-header">
          <span class="eyebrow">${communityData.eyebrow}</span>
          <h2 id="community-heading" class="section-heading">${communityData.heading}</h2>
          <p class="section-body">${communityData.intro}</p>
        </div>
        <div class="community-grid">
          ${communityData.programs
            .map(
              (p) => `
            <article class="community-item">
              <span class="community-item__tag">${p.audience}</span>
              <h3>${p.title}</h3>
              <p>${p.detail}</p>
            </article>`
            )
            .join('')}
        </div>
      `;
    }

    // Closing Safety Promise
    const spEyebrow = document.getElementById('sp-eyebrow');
    const spHeading = document.getElementById('sp-heading');
    const spSupporting = document.getElementById('sp-supporting');
    const spPillars = document.getElementById('sp-pillars');
    const spCta = document.getElementById('sp-cta');
    const spLabCta = document.getElementById('sp-lab-cta');

    if (spEyebrow) spEyebrow.textContent = t('closing.eyebrow', lang, SAFETY_PROMISE_CONTENT.eyebrow);
    if (spHeading) spHeading.textContent = t('closing.heading', lang, SAFETY_PROMISE_CONTENT.heading);
    if (spSupporting) {
      spSupporting.textContent = t('closing.supporting', lang, SAFETY_PROMISE_CONTENT.supporting);
    }
    if (spCta) spCta.textContent = t('closing.cta', lang, SAFETY_PROMISE_CONTENT.cta);
    if (spLabCta) spLabCta.textContent = t('closing.labCta', lang, SAFETY_PROMISE_CONTENT.secondaryCta);
    if (spPillars) {
      spPillars.innerHTML = SAFETY_PROMISE_CONTENT.pillars
        .map(
          (p, idx) => `
        <div class="promise-pillar">
          <strong>${t(`pledge.${idx}.title`, lang, p.title)}</strong>
          <span>${t(`pledge.${idx}.detail`, lang, p.detail)}</span>
        </div>`
        )
        .join('');
    }
  }

  syncHeroText();
  renderExploreHub();
  renderChapters();
  renderGuideCommunityClosing();

  return {
    rerenderForMode() {
      renderExploreHub();
      renderChapters();
    },
    syncLanguage() {
      syncHeroText();
      renderExploreHub();
      renderChapters();
      renderGuideCommunityClosing();
    },
    updateDigitalBeat() {},
  };
}
