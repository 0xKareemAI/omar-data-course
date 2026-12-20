(() => {
  const deckStage = document.querySelector('.deck-stage');
  const slides = Array.from(document.querySelectorAll('.slide'));
  if (!deckStage || !slides.length) return;

  const prevBtn = document.getElementById('prev-slide');
  const nextBtn = document.getElementById('next-slide');
  const overviewBtn = document.getElementById('toggle-overview');
  const fullscreenBtn = document.getElementById('toggle-fullscreen');
  const counterEl = document.getElementById('slide-counter');
  const statusEl = document.getElementById('slide-live-status');
  const overviewOverlay = document.getElementById('overview-overlay');
  const overviewGrid = document.getElementById('overview-grid');
  const closeOverviewBtn = document.getElementById('close-overview');

  let current = 0;

  function parseInitialSlide() {
    const match = window.location.hash.match(/^#slide-(\d+)$/);
    if (!match) return 0;
    const idx = Number.parseInt(match[1], 10) - 1;
    if (Number.isInteger(idx) && idx >= 0 && idx < slides.length) {
      return idx;
    }
    return 0;
  }

  function buildOverview() {
    if (!overviewGrid) return;
    overviewGrid.innerHTML = '';
    slides.forEach((slide, idx) => {
      const title = slide.dataset.title || slide.querySelector('h1, h2')?.textContent?.trim() || `Slide ${idx + 1}`;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'overview-item';
      btn.dataset.slideIndex = String(idx);
      btn.innerHTML = `
        <span class="overview-num">SLIDE ${String(idx + 1).padStart(2, '0')}</span>
        <span class="overview-title">${escapeHtml(title)}</span>
      `;
      btn.addEventListener('click', () => {
        showSlide(idx);
        toggleOverview(false);
      });
      overviewGrid.appendChild(btn);
    });
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function showSlide(index, { updateHash = true } = {}) {
    const clamped = Math.max(0, Math.min(slides.length - 1, index));
    current = clamped;

    slides.forEach((slide, idx) => {
      const active = idx === clamped;
      slide.classList.toggle('is-active', active);
      slide.setAttribute('aria-hidden', active ? 'false' : 'true');
    });

    if (counterEl) {
      counterEl.textContent = `${clamped + 1} / ${slides.length}`;
    }

    if (statusEl) {
      const title = slides[clamped].dataset.title || `Slide ${clamped + 1}`;
      statusEl.textContent = `Slide ${clamped + 1} of ${slides.length}: ${title}`;
    }

    if (prevBtn) prevBtn.disabled = clamped === 0;
    if (nextBtn) nextBtn.disabled = clamped === slides.length - 1;

    if (overviewGrid) {
      overviewGrid.querySelectorAll('.overview-item').forEach((item, idx) => {
        item.classList.toggle('is-current', idx === clamped);
      });
    }

    if (updateHash) {
      const targetHash = `#slide-${clamped + 1}`;
      if (window.location.hash !== targetHash) {
        history.replaceState(null, '', targetHash);
      }
    }
  }

  function toggleOverview(force) {
    if (!overviewOverlay) return;
    const isHidden = overviewOverlay.hasAttribute('hidden');
    const shouldOpen = typeof force === 'boolean' ? force : isHidden;
    if (shouldOpen) {
      overviewOverlay.removeAttribute('hidden');
      overviewBtn?.classList.add('is-active');
      overviewBtn?.setAttribute('aria-expanded', 'true');
      overviewGrid?.querySelector('.overview-item.is-current')?.focus();
    } else {
      overviewOverlay.setAttribute('hidden', '');
      overviewBtn?.classList.remove('is-active');
      overviewBtn?.setAttribute('aria-expanded', 'false');
    }
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }

  function initStepTabs() {
    document.querySelectorAll('[data-step-group]').forEach((group) => {
      const tabs = Array.from(group.querySelectorAll('.step-tab-btn'));
      const panels = Array.from(group.querySelectorAll('[data-step-panel]'));
      if (!tabs.length || !panels.length) return;

      const selectTab = (targetId) => {
        tabs.forEach((tab) => {
          const isMatch = tab.dataset.stepTarget === targetId;
          tab.setAttribute('aria-selected', isMatch ? 'true' : 'false');
        });
        panels.forEach((panel) => {
          const isMatch = panel.dataset.stepPanel === targetId;
          if (isMatch) {
            panel.removeAttribute('hidden');
          } else {
            panel.setAttribute('hidden', '');
          }
        });
      };

      tabs.forEach((tab) => {
        tab.addEventListener('click', () => selectTab(tab.dataset.stepTarget));
      });
    });
  }

  function initQuizzes() {
    document.querySelectorAll('[data-quiz]').forEach((quiz) => {
      const options = Array.from(quiz.querySelectorAll('.quiz-option'));
      const feedbackEl = quiz.querySelector('.quiz-feedback');

      const markAnswer = (selectedBtn) => {
        options.forEach((btn) => {
          const isCorrect = btn.dataset.correct === 'true';
          btn.classList.remove('is-correct', 'is-wrong');
          if (isCorrect) {
            btn.classList.add('is-correct');
          } else if (btn === selectedBtn) {
            btn.classList.add('is-wrong');
          }
        });
      };

      options.forEach((btn) => {
        btn.addEventListener('click', () => {
          const isCorrect = btn.dataset.correct === 'true';
          markAnswer(btn);
          if (feedbackEl) {
            feedbackEl.removeAttribute('hidden');
            feedbackEl.classList.remove('is-success', 'is-error');
            if (isCorrect) {
              feedbackEl.classList.add('is-success');
              feedbackEl.textContent = btn.dataset.feedback || 'Correct! Great job identifying the analyst workflow.';
            } else {
              feedbackEl.classList.add('is-error');
              feedbackEl.textContent = btn.dataset.feedback || 'Not quite — check the highlighted correct option!';
            }
          }
        });
      });
    });
  }

  async function copyTextToClipboard(text) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      area.remove();
    }
  }

  function bindCopyButton(btn) {
    if (btn.dataset.copyBound === 'true') return;
    btn.dataset.copyBound = 'true';
    btn.addEventListener('click', async () => {
      const targetId = btn.dataset.copyTarget;
      const container = btn.closest('.code-card, .code-block');
      const codeEl = targetId
        ? document.getElementById(targetId)
        : container?.querySelector('code, pre');
      if (!codeEl) return;
      await copyTextToClipboard(codeEl.textContent || '');
      const original = btn.dataset.label || btn.textContent;
      btn.dataset.label = original;
      btn.textContent = 'Copied!';
      btn.classList.add('is-copied');
      window.setTimeout(() => {
        btn.textContent = original;
        btn.classList.remove('is-copied');
      }, 1600);
    });
  }

  function initCopyButtons() {
    document.querySelectorAll('.code-card, .code-block').forEach((card) => {
      const codeEl = card.querySelector('code, pre');
      if (!codeEl) return;
      if (!card.querySelector('.copy-code-btn')) {
        const autoBtn = document.createElement('button');
        autoBtn.type = 'button';
        autoBtn.className = 'copy-code-btn';
        autoBtn.textContent = 'Copy Code';
        const header = card.querySelector('.code-card-header, .code-block-header');
        if (header) {
          header.appendChild(autoBtn);
        } else {
          autoBtn.classList.add('is-floating');
          card.appendChild(autoBtn);
        }
      }
    });

    document.querySelectorAll('.copy-code-btn').forEach(bindCopyButton);
  }

  function initMissionChecklists() {
    document.querySelectorAll('[data-student-checklist]').forEach((list, listIdx) => {
      const storageKey = list.dataset.studentChecklist || `th_omar_mission_${window.location.pathname}_${listIdx}`;
      const checkboxes = Array.from(list.querySelectorAll('input[type="checkbox"]'));
      if (!checkboxes.length) return;

      const statusEl = list.querySelector('[data-checklist-status]');
      let saved = {};
      try {
        const parsed = JSON.parse(localStorage.getItem(storageKey) || '{}');
        if (parsed && typeof parsed === 'object') saved = parsed;
      } catch {
        saved = {};
      }

      const updateStatus = () => {
        const done = checkboxes.filter((cb) => cb.checked).length;
        if (statusEl) {
          statusEl.textContent = `${done} / ${checkboxes.length} completed`;
        }
        checkboxes.forEach((cb) => {
          cb.closest('.checklist-item')?.classList.toggle('is-checked', cb.checked);
        });
      };

      checkboxes.forEach((cb, idx) => {
        const key = cb.dataset.itemKey || String(idx);
        if (saved[key]) cb.checked = true;
        cb.addEventListener('change', () => {
          saved[key] = cb.checked;
          try {
            localStorage.setItem(storageKey, JSON.stringify(saved));
          } catch {
            // Ignore storage unavailability
          }
          updateStatus();
        });
      });

      updateStatus();
    });
  }

  prevBtn?.addEventListener('click', () => showSlide(current - 1));
  nextBtn?.addEventListener('click', () => showSlide(current + 1));
  overviewBtn?.addEventListener('click', () => toggleOverview());
  closeOverviewBtn?.addEventListener('click', () => toggleOverview(false));
  fullscreenBtn?.addEventListener('click', toggleFullscreen);

  overviewOverlay?.addEventListener('click', (e) => {
    if (e.target === overviewOverlay) {
      toggleOverview(false);
    }
  });

  document.addEventListener('fullscreenchange', () => {
    fullscreenBtn?.classList.toggle('is-active', Boolean(document.fullscreenElement));
  });

  window.addEventListener('hashchange', () => {
    showSlide(parseInitialSlide(), { updateHash: false });
  });

  document.addEventListener('keydown', (e) => {
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    if (e.key === 'Escape' && overviewOverlay && !overviewOverlay.hasAttribute('hidden')) {
      toggleOverview(false);
      return;
    }
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      showSlide(current + 1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      showSlide(current - 1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      showSlide(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      showSlide(slides.length - 1);
    } else if (e.key.toLowerCase() === 'o') {
      e.preventDefault();
      toggleOverview();
    } else if (e.key.toLowerCase() === 'f') {
      e.preventDefault();
      toggleFullscreen();
    }
  });

  buildOverview();
  initStepTabs();
  initQuizzes();
  initCopyButtons();
  initMissionChecklists();
  showSlide(parseInitialSlide(), { updateHash: false });
})();
