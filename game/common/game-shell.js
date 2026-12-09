(function () {
  const EXPAND_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z"/></svg>`;
  const COMPRESS_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-14v3h3v2h-5V5h2z"/></svg>`;
  const BACK_ARROW_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"></polyline></svg>`;
  const FLOAT_BACK_ICON = `<svg viewBox="7 4 10 16" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"></polyline></svg>`;
  const PAUSE_ICON = `<svg viewBox="5 3 14 18" fill="currentColor" aria-hidden="true"><rect x="6" y="4" width="4" height="16" rx="1"></rect><rect x="14" y="4" width="4" height="16" rx="1"></rect></svg>`;
  const PLAY_ICON = `<svg viewBox="5 3 16 18" fill="currentColor" aria-hidden="true"><polygon points="6,4 20,12 6,20"></polygon></svg>`;

  let pauseToggleCallback = null;
  let pausedState = false;
  let pauseButtonEl = null;

  function updatePauseButtonUI() {
    if (!pauseButtonEl) return;
    pauseButtonEl.classList.toggle('is-paused', pausedState);
    pauseButtonEl.setAttribute('aria-pressed', pausedState ? 'true' : 'false');
    pauseButtonEl.setAttribute('title', pausedState ? 'Resume Game' : 'Pause Game');
    pauseButtonEl.setAttribute('aria-label', pausedState ? 'Resume Game' : 'Pause Game');
    pauseButtonEl.innerHTML = `${pausedState ? PLAY_ICON : PAUSE_ICON}<span>${pausedState ? 'Resume' : 'Pause'}</span>`;
  }

  window.PlayZShell = {
    setPauseHandler(fn) {
      pauseToggleCallback = typeof fn === 'function' ? fn : null;
    },
    setPaused(paused) {
      pausedState = !!paused;
      updatePauseButtonUI();
    },
    isPaused() {
      return pausedState;
    },
    setPauseVisible(visible) {
      if (!pauseButtonEl) return;
      pauseButtonEl.style.display = visible ? 'inline-flex' : 'none';
    }
  };

  function ensureShellFonts() {
    if (document.body.getAttribute('data-shell') === 'fullscreen') return;
    if (document.querySelector('link[data-playz-fonts]')) return;
    const hasOswald = Array.from(document.querySelectorAll('link[rel="stylesheet"]')).some(
      (link) => (link.getAttribute('href') || '').includes('Oswald')
    );
    if (!hasOswald) {
      const fontLink = document.createElement('link');
      fontLink.rel = 'stylesheet';
      fontLink.setAttribute('data-playz-fonts', 'true');
      fontLink.href =
        'https://fonts.googleapis.com/css2?family=Oswald:wght@500;600;700&family=Montserrat:wght@500;600;700&display=swap';
      document.head.appendChild(fontLink);
    }
  }

  function isFullscreen() {
    return !!(
      document.fullscreenElement ||
      document.webkitFullscreenElement ||
      document.mozFullScreenElement ||
      document.msFullscreenElement
    );
  }

  function dispatchResize() {
    requestAnimationFrame(() => {
      window.dispatchEvent(new Event('resize'));
    });
  }

  function toggleFullscreen(targetElement, toggleBtn) {
    if (!isFullscreen() && !targetElement.classList.contains('is-fullscreen')) {
      if (targetElement.requestFullscreen) {
        targetElement.requestFullscreen().catch(() => {
          targetElement.classList.add('is-fullscreen');
          updateFullscreenButtonState(toggleBtn, true);
          dispatchResize();
        });
      } else if (targetElement.webkitRequestFullscreen) {
        targetElement.webkitRequestFullscreen();
      } else if (targetElement.mozRequestFullScreen) {
        targetElement.mozRequestFullScreen();
      } else if (targetElement.msRequestFullscreen) {
        targetElement.msRequestFullscreen();
      } else {
        targetElement.classList.add('is-fullscreen');
        updateFullscreenButtonState(toggleBtn, true);
        dispatchResize();
      }
    } else if (isFullscreen()) {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      } else if (document.webkitExitFullscreen) {
        document.webkitExitFullscreen();
      } else if (document.mozCancelFullScreen) {
        document.mozCancelFullScreen();
      } else if (document.msExitFullscreen) {
        document.msExitFullscreen();
      }
    } else {
      targetElement.classList.remove('is-fullscreen');
      updateFullscreenButtonState(toggleBtn, false);
      dispatchResize();
    }
  }

  function updateFullscreenButtonState(toggleBtn, active) {
    if (!toggleBtn) return;
    toggleBtn.innerHTML = active ? COMPRESS_ICON : EXPAND_ICON;
    toggleBtn.setAttribute('title', active ? 'Exit Fullscreen' : 'Enter Fullscreen');
    toggleBtn.setAttribute('aria-label', active ? 'Exit Fullscreen' : 'Enter Fullscreen');
  }

  function initFullscreenShell(gameBox) {
    if (!document.getElementById('playz-back-button')) {
      const backBtn = document.createElement('a');
      backBtn.href = '../../';
      backBtn.id = 'playz-back-button';
      backBtn.className = 'playz-float-btn playz-float-back';
      backBtn.setAttribute('title', 'Back to Games');
      backBtn.setAttribute('aria-label', 'Back to Games');
      backBtn.innerHTML = `${FLOAT_BACK_ICON}<span>Back</span>`;
      document.body.appendChild(backBtn);
    }

    if (!document.getElementById('playz-pause-button')) {
      const pauseBtn = document.createElement('button');
      pauseBtn.type = 'button';
      pauseBtn.id = 'playz-pause-button';
      pauseBtn.className = 'playz-float-btn playz-float-pause';
      pauseBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (pauseToggleCallback) {
          pauseToggleCallback();
        } else {
          document.dispatchEvent(new CustomEvent('playz:pause-toggle'));
        }
      });
      document.body.appendChild(pauseBtn);
      pauseButtonEl = pauseBtn;
      updatePauseButtonUI();
    } else {
      pauseButtonEl = document.getElementById('playz-pause-button');
      updatePauseButtonUI();
    }

    if (gameBox) {
      dispatchResize();
    }
  }

  function initGameShell() {
    ensureShellFonts();

    const isFullscreenMode = document.body.getAttribute('data-shell') === 'fullscreen';
    const titleAttr = document.body.getAttribute('data-game-title');
    let title = titleAttr || document.title || 'PlayZ Game';
    title = title.replace(/[^\w\s-]/g, '').trim();

    let gameBox = document.querySelector('.playz-game-box');
    if (!gameBox) {
      const candidate =
        document.getElementById('game-container') ||
        document.getElementById('gameContainer') ||
        document.querySelector('.game-container') ||
        document.querySelector('.container') ||
        document.querySelector('.game-wrapper') ||
        document.querySelector('main');

      if (candidate) {
        gameBox = candidate;
        gameBox.classList.add('playz-game-box');
      } else {
        gameBox = document.createElement('div');
        gameBox.className = 'playz-game-box';
        const children = Array.from(document.body.childNodes);
        children.forEach((child) => {
          if (child.nodeType === 1 && !child.classList.contains('playz-top-bar')) {
            gameBox.appendChild(child);
          }
        });
        document.body.appendChild(gameBox);
      }
    }

    let stage = document.querySelector('.playz-stage');
    if (!stage && gameBox) {
      stage = document.createElement('main');
      stage.className = 'playz-stage';
      gameBox.parentNode.insertBefore(stage, gameBox);
      stage.appendChild(gameBox);
    }

    if (isFullscreenMode) {
      initFullscreenShell(gameBox);
    } else {
      if (gameBox && !gameBox.querySelector('.playz-exit-fullscreen-btn')) {
        const exitBtn = document.createElement('button');
        exitBtn.type = 'button';
        exitBtn.className = 'playz-exit-fullscreen-btn';
        exitBtn.innerHTML = COMPRESS_ICON;
        exitBtn.setAttribute('title', 'Exit Fullscreen');
        exitBtn.setAttribute('aria-label', 'Exit Fullscreen');
        exitBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (isFullscreen()) {
            if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
            else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
          } else {
            gameBox.classList.remove('is-fullscreen');
            const toggleBtn = document.getElementById('playz-fs-button');
            updateFullscreenButtonState(toggleBtn, false);
            dispatchResize();
          }
        });
        gameBox.appendChild(exitBtn);
      }

      if (!document.querySelector('.playz-top-bar')) {
        const topBar = document.createElement('header');
        topBar.className = 'playz-top-bar';
        topBar.innerHTML = `
          <div class="playz-top-bar-wrapper">
            <nav class="playz-top-bar-inner" aria-label="Game navigation">
              <a href="../../" class="playz-back-btn" id="playz-back-button" title="Back to Games">
                ${BACK_ARROW_ICON}
                <span>Back<span class="playz-back-text-extra"> to Games</span></span>
              </a>
              <div class="playz-title-group">
                <span class="playz-brand-tag">Play<span>Z</span></span>
                <h1 class="playz-game-title">${title}</h1>
              </div>
              <button type="button" class="playz-fullscreen-btn" id="playz-fs-button" title="Enter Fullscreen" aria-label="Enter Fullscreen">
                ${EXPAND_ICON}
              </button>
            </nav>
            <div class="playz-nav-indicator"></div>
          </div>
        `;

        document.body.insertBefore(topBar, document.body.firstChild);

        const fsBtn = document.getElementById('playz-fs-button');
        if (fsBtn && gameBox) {
          fsBtn.addEventListener('click', () => {
            toggleFullscreen(gameBox, fsBtn);
          });
        }
      }

      const onFullscreenChange = () => {
        const active = isFullscreen();
        const fsBtn = document.getElementById('playz-fs-button');
        updateFullscreenButtonState(fsBtn, active);
        if (gameBox) {
          gameBox.classList.toggle('is-fullscreen', active);
        }
        dispatchResize();
      };

      document.addEventListener('fullscreenchange', onFullscreenChange);
      document.addEventListener('webkitfullscreenchange', onFullscreenChange);
      document.addEventListener('mozfullscreenchange', onFullscreenChange);
      document.addEventListener('MSFullscreenChange', onFullscreenChange);
    }

    document.querySelectorAll('.back-button, div.back-button').forEach((el) => {
      if (!el.classList.contains('playz-back-btn') && !el.classList.contains('playz-float-back')) {
        el.style.display = 'none';
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initGameShell);
  } else {
    initGameShell();
  }
})();
