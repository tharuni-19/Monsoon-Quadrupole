(function (global) {
  'use strict';

  const STORAGE_KEY = 'g0703_monsoon_quadrupole_progress_v1';

  class MonsoonGame {
    constructor() {
      this.levels = global.MonsoonLevels;
      this.audio = global.MonsoonAudio;
      this.canvas = document.getElementById('game-canvas');
      this.renderer = new global.MonsoonRenderer(this.canvas);

      this.currentLevelIdx = 0;
      this.sim = null;
      this.paused = true; // Starts on Title overlay
      this.started = false;
      this.lastTimestamp = 0;

      this.progress = this.loadProgress();
      this.bindDOM();
      this.loadLevel(0, true);
      this.startLoop();
    }

    loadProgress() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        return raw ? JSON.parse(raw) : {};
      } catch {
        return {};
      }
    }

    saveProgress(levelId, score, rank) {
      const rankOrder = { S: 4, A: 3, B: 2, C: 1 };
      const prev = this.progress[levelId];
      const bestScore = prev ? Math.max(prev.score, score) : score;
      const bestRank =
        prev && (rankOrder[prev.rank] || 0) > (rankOrder[rank] || 0) ? prev.rank : rank;
      this.progress[levelId] = { score: bestScore, rank: bestRank };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.progress));
      } catch {
        // Ignore storage quota errors
      }
    }

    bindDOM() {
      this.elSubtitle = document.getElementById('hud-level-subtitle');
      this.elIons = document.getElementById('hud-ions');
      this.elHearts = document.getElementById('hud-hearts');
      this.elTideText = document.getElementById('hud-tide-text');
      this.elTideFill = document.getElementById('hud-tide-fill');
      this.elScore = document.getElementById('hud-score');
      this.elCombo = document.getElementById('hud-combo');
      this.elTip = document.getElementById('hud-tip');
      this.elChipDiverter = document.getElementById('chip-diverter');

      this.overlayStart = document.getElementById('overlay-start');
      this.overlayState = document.getElementById('overlay-state');
      this.overlayLevels = document.getElementById('overlay-levels');

      this.elStateEyebrow = document.getElementById('state-eyebrow');
      this.elStateTitle = document.getElementById('state-title');
      this.elStateDesc = document.getElementById('state-desc');
      this.elStateMetrics = document.getElementById('state-metrics');
      this.btnStatePrimary = document.getElementById('btn-state-primary');
      this.btnStateRetry = document.getElementById('btn-state-retry');
      this.btnStateLevels = document.getElementById('btn-state-levels');

      // Top HUD buttons
      document.getElementById('btn-levels').addEventListener('click', () => this.openLevelSelect());
      document.getElementById('btn-restart').addEventListener('click', () => this.restartLevel());
      document.getElementById('btn-pause').addEventListener('click', () => this.togglePause());
      document.getElementById('btn-mute').addEventListener('click', (e) => {
        const muted = this.audio.toggleMute();
        e.currentTarget.textContent = muted ? '🔇' : '🔊';
      });

      // Start modal buttons
      document.getElementById('btn-play-start').addEventListener('click', () => {
        this.overlayStart.classList.add('hidden');
        this.started = true;
        this.paused = false;
        this.audio.ensureContext();
      });
      document.getElementById('btn-open-levels-start').addEventListener('click', () => {
        this.openLevelSelect();
      });

      // State overlay buttons
      this.btnStatePrimary.addEventListener('click', () => this.handlePrimaryStateAction());
      this.btnStateRetry.addEventListener('click', () => this.restartLevel());
      this.btnStateLevels.addEventListener('click', () => this.openLevelSelect());

      document.getElementById('btn-close-levels').addEventListener('click', () => {
        this.overlayLevels.classList.add('hidden');
        if (this.started && this.sim.status === 'playing') {
          this.paused = false;
        }
      });

      // Canvas pointer controls
      this.canvas.addEventListener('pointerdown', (e) => {
        if (!this.started || this.paused || this.sim.status !== 'playing') return;
        this.audio.ensureContext();

        if (e.button === 2) {
          this.sim.alternateAllDry();
          return;
        }

        const rect = this.canvas.getBoundingClientRect();
        const scaleX = this.canvas.width / rect.width;
        const scaleY = this.canvas.height / rect.height;
        const cx = (e.clientX - rect.left) * scaleX;
        const cy = (e.clientY - rect.top) * scaleY;

        const target = this.renderer.pickTarget(cx, cy);
        if (target) {
          if (target.type === 'lever') {
            this.sim.toggleQuadrupole(target.index);
          } else if (target.type === 'gate') {
            this.sim.toggleGateControl();
          }
        } else {
          // Clicking open canvas alternates all dry quadrupoles for snappy arcade sports play
          this.sim.alternateAllDry();
        }
      });

      this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

      // Keyboard controls
      window.addEventListener('keydown', (e) => {
        if (e.repeat) return;
        const code = e.code;

        if (code === 'KeyM') {
          const muted = this.audio.toggleMute();
          document.getElementById('btn-mute').textContent = muted ? '🔇' : '🔊';
          return;
        }

        if (code === 'KeyR' && this.started) {
          e.preventDefault();
          this.restartLevel();
          return;
        }

        if (code === 'KeyP' && this.started && this.sim.status === 'playing') {
          e.preventDefault();
          this.togglePause();
          return;
        }

        if (code === 'Enter') {
          if (!this.overlayStart.classList.contains('hidden')) {
            document.getElementById('btn-play-start').click();
            return;
          }
          if (!this.overlayState.classList.contains('hidden')) {
            this.handlePrimaryStateAction();
            return;
          }
        }

        if (!this.started || this.paused || this.sim.status !== 'playing') return;

        if (code === 'Space') {
          e.preventDefault();
          this.sim.alternateAllDry();
        } else if (code === 'Digit1' || code === 'Numpad1') {
          this.sim.toggleQuadrupole(0);
        } else if (code === 'Digit2' || code === 'Numpad2') {
          this.sim.toggleQuadrupole(1);
        } else if (code === 'Digit3' || code === 'Numpad3') {
          this.sim.toggleQuadrupole(2);
        } else if (code === 'Digit4' || code === 'Numpad4') {
          this.sim.toggleQuadrupole(3);
        } else if (code === 'KeyF') {
          this.sim.toggleGateControl();
        }
      });
    }

    loadLevel(idx, keepPaused = false) {
      this.currentLevelIdx = idx;
      const levelDef = this.levels[idx];
      this.sim = new global.MonsoonPhysics.PhysicsSimulation(levelDef, {
        onToggle: (pol) => this.audio.playToggle(pol),
        onBlocked: () => this.audio.playBlocked(),
        onCapture: (combo) => this.audio.playCapture(combo),
        onLoss: () => this.audio.playLoss(),
        onSurgeWarning: () => this.audio.playSurgeWarning(),
        onWin: () => this.handleLevelWon(),
        onLose: (reason) => this.handleLevelLost(reason)
      });

      this.paused = keepPaused;
      this.overlayState.classList.add('hidden');
      this.overlayLevels.classList.add('hidden');

      this.elSubtitle.textContent = `Level ${levelDef.id} / ${this.levels.length}: ${levelDef.name}`;
      this.elTip.textContent = levelDef.tip;

      if (levelDef.hasSplitter || levelDef.hasSpillway) {
        this.elChipDiverter.classList.remove('hidden');
      } else {
        this.elChipDiverter.classList.add('hidden');
      }

      this.updateHUD();
    }

    restartLevel() {
      this.started = true;
      this.overlayStart.classList.add('hidden');
      this.loadLevel(this.currentLevelIdx, false);
    }

    togglePause() {
      if (this.sim.status !== 'playing') return;
      this.paused = !this.paused;
      if (this.paused) {
        this.showStateModal(
          'PAUSED',
          `Level ${this.sim.level.id}: ${this.sim.level.name}`,
          'Monsoon sluice simulation paused.',
          [],
          'Resume (Enter)'
        );
      } else {
        this.overlayState.classList.add('hidden');
      }
    }

    handleLevelWon() {
      this.audio.playWin();
      const lvl = this.sim.level;
      const rank = this.sim.getRank();
      this.saveProgress(lvl.id, this.sim.score, rank);

      const isFinal = this.currentLevelIdx === this.levels.length - 1;
      this.showStateModal(
        isFinal ? 'CHAMPIONSHIP COMPLETE!' : `LEVEL ${lvl.id} CLEARED`,
        isFinal ? 'Grand Monsoon Master!' : `${lvl.name} Stabilized!`,
        isFinal
          ? 'You conquered all 10 hillside paddy sluices and mastered the Monsoon Quadrupole!'
          : `All ${lvl.targetIons} ions focused through the winding terrace sluice.`,
        [
          { label: 'SCORE', val: this.sim.score },
          { label: 'MAX COMBO', val: `x${this.sim.maxCombo}` },
          { label: 'RANK', val: rank }
        ],
        isFinal ? 'Replay Level 10' : `Next: Level ${lvl.id + 1} (Enter)`
      );
    }

    handleLevelLost(reason) {
      this.showStateModal(
        'SLUICE OVERLOADED',
        `Level ${this.sim.level.id} Failed`,
        reason,
        [
          { label: 'FOCUSED', val: `${this.sim.focusedCount}/${this.sim.level.targetIons}` },
          { label: 'SCORE', val: this.sim.score },
          { label: 'MAX COMBO', val: `x${this.sim.maxCombo}` }
        ],
        'Instant Retry (Enter)'
      );
    }

    showStateModal(eyebrow, title, desc, metrics, primaryLabel) {
      this.elStateEyebrow.textContent = eyebrow;
      this.elStateTitle.textContent = title;
      this.elStateDesc.textContent = desc;
      this.btnStatePrimary.textContent = primaryLabel;

      this.elStateMetrics.innerHTML = metrics
        .map(
          (m) => `
          <div class="metric-box">
            <div class="m-label">${m.label}</div>
            <div class="m-val">${m.val}</div>
          </div>`
        )
        .join('');

      this.overlayState.classList.remove('hidden');
    }

    handlePrimaryStateAction() {
      if (this.paused && this.sim.status === 'playing') {
        this.togglePause();
        return;
      }
      if (this.sim.status === 'won') {
        if (this.currentLevelIdx < this.levels.length - 1) {
          this.loadLevel(this.currentLevelIdx + 1, false);
        } else {
          this.restartLevel();
        }
        return;
      }
      this.restartLevel();
    }

    openLevelSelect() {
      this.paused = true;
      const grid = document.getElementById('levels-grid');
      grid.innerHTML = this.levels
        .map((lvl, idx) => {
          const rec = this.progress[lvl.id];
          const isCurrent = idx === this.currentLevelIdx;
          const classes = ['level-tile'];
          if (isCurrent) classes.push('current');
          if (rec) classes.push('cleared');
          return `
            <button class="${classes.join(' ')}" data-idx="${idx}">
              <div class="lt-top">
                <span>LVL ${lvl.id}</span>
                <span class="lt-rank">${rec ? rec.rank : lvl.badge}</span>
              </div>
              <div class="lt-name">${lvl.name}</div>
              <div class="lt-meta">${lvl.targetIons} ions • ${lvl.quadrupoles.length} poles</div>
            </button>`;
        })
        .join('');

      grid.querySelectorAll('.level-tile').forEach((btn) => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.dataset.idx);
          this.started = true;
          this.overlayStart.classList.add('hidden');
          this.loadLevel(idx, false);
          this.audio.ensureContext();
        });
      });

      this.overlayLevels.classList.remove('hidden');
    }

    updateHUD() {
      const sim = this.sim;
      const lvl = sim.level;

      this.elIons.textContent = `${sim.focusedCount} / ${lvl.targetIons}`;
      this.elScore.textContent = sim.score.toLocaleString();
      this.elCombo.textContent = `x${sim.combo}`;

      // Stability pips
      const remaining = Math.max(0, lvl.maxLosses - sim.lostCount);
      let pipsHtml = '';
      for (let i = 0; i < lvl.maxLosses; i++) {
        pipsHtml += `<span class="heart-pip ${i < remaining ? '' : 'lost'}"></span>`;
      }
      this.elHearts.innerHTML = pipsHtml;

      // 10s Monsoon Tide countdown & bar
      const pct = ((lvl.tidePeriod - sim.tideRemaining) / lvl.tidePeriod) * 100;
      this.elTideFill.style.width = `${Math.min(100, Math.max(0, pct))}%`;

      if (sim.tidePhase === 'crest') {
        this.elTideText.textContent = `SUBMERGED (${sim.tideRemaining.toFixed(1)}s)`;
        this.elTideText.classList.add('danger');
        this.elTideFill.classList.add('surge');
      } else if (sim.tidePhase === 'rising') {
        this.elTideText.textContent = `RISING! ${sim.tideRemaining.toFixed(1)}s`;
        this.elTideText.classList.add('danger');
        this.elTideFill.classList.add('surge');
      } else {
        this.elTideText.textContent = `SURGE IN ${sim.tideRemaining.toFixed(1)}s`;
        this.elTideText.classList.remove('danger');
        this.elTideFill.classList.remove('surge');
      }
    }

    startLoop() {
      const frame = (ts) => {
        if (!this.lastTimestamp) this.lastTimestamp = ts;
        const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastTimestamp) / 1000));
        this.lastTimestamp = ts;

        if (this.started && !this.paused) {
          this.sim.step(dt);
          this.updateHUD();
        }
        this.renderer.draw(this.sim, this.paused ? 0 : dt);
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    global.MonsoonGameInstance = new MonsoonGame();
  });
})(window);
