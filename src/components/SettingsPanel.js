/**
 * SettingsPanel Component
 * Manages extraction parameters: mode, fps, interval, nth, time trim range, format, quality, scale, and export target.
 */
export class SettingsPanel {
  constructor({ onStartExtract }) {
    this.onStartExtract = onStartExtract;
    this.trackInfo = null;

    this.section = document.getElementById('settings-section');
    this.estimatedBadge = document.getElementById('estimated-frame-count');
    this.btnStart = document.getElementById('btn-start-extract');

    // Mode chips
    this.modeChips = document.querySelectorAll('#mode-chips .mode-chip');
    this.groupFps = document.getElementById('group-fps-input');
    this.groupInterval = document.getElementById('group-interval-input');
    this.groupNth = document.getElementById('group-nth-input');

    // Inputs
    this.inputFps = document.getElementById('input-fps');
    this.inputInterval = document.getElementById('input-interval');
    this.inputNth = document.getElementById('input-nth');

    // Range sliders
    this.sliderRangeStart = document.getElementById('slider-range-start');
    this.sliderRangeEnd = document.getElementById('slider-range-end');
    this.rangeStartText = document.getElementById('range-start-text');
    this.rangeEndText = document.getElementById('range-end-text');
    this.rangeDurText = document.getElementById('range-dur-text');
    this.rangeTrackHighlight = document.getElementById('range-track-highlight');

    // Format & Quality
    this.formatChips = document.querySelectorAll('#format-chips .format-chip');
    this.groupQuality = document.getElementById('group-quality');
    this.inputQuality = document.getElementById('input-quality');
    this.qualityValueBubble = document.getElementById('quality-value-bubble');

    // Scale & Export
    this.scaleChips = document.querySelectorAll('#scale-chips .scale-chip');
    this.exportChips = document.querySelectorAll('#export-chips .export-chip');

    // Current State
    this.state = {
      mode: 'all',
      fps: 1,
      interval: 1.0,
      nth: 2,
      rangeStart: 0,
      rangeEnd: 0,
      format: 'image/jpeg',
      quality: 0.9,
      scale: 1.0,
      exportTarget: 'zip',
    };

    this.initEvents();
  }

  initEvents() {
    // Mode Switcher
    this.modeChips.forEach((chip) => {
      chip.addEventListener('click', () => {
        this.modeChips.forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');
        this.state.mode = chip.dataset.mode;
        this.updateModeUI();
        this.recalcEstimates();
      });
    });

    // Preset Buttons
    const bindPresets = (containerSelector, inputElem, stateProp) => {
      const buttons = document.querySelectorAll(`${containerSelector} .preset-btn`);
      buttons.forEach((btn) => {
        btn.addEventListener('click', () => {
          buttons.forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          const val = parseFloat(btn.dataset.val);
          inputElem.value = val;
          this.state[stateProp] = val;
          this.recalcEstimates();
        });
      });
    };

    bindPresets('#group-fps-input', this.inputFps, 'fps');
    bindPresets('#group-interval-input', this.inputInterval, 'interval');
    bindPresets('#group-nth-input', this.inputNth, 'nth');

    // Manual input listeners
    this.inputFps.addEventListener('input', () => {
      this.state.fps = Math.max(0.1, parseFloat(this.inputFps.value) || 1);
      this.recalcEstimates();
    });

    this.inputInterval.addEventListener('input', () => {
      this.state.interval = Math.max(0.01, parseFloat(this.inputInterval.value) || 1);
      this.recalcEstimates();
    });

    this.inputNth.addEventListener('input', () => {
      this.state.nth = Math.max(1, parseInt(this.inputNth.value, 10) || 1);
      this.recalcEstimates();
    });

    // Range Trim Slider
    const handleRangeChange = () => {
      let startVal = parseFloat(this.sliderRangeStart.value);
      let endVal = parseFloat(this.sliderRangeEnd.value);

      if (startVal > endVal) {
        // Swap or clamp
        startVal = endVal;
        this.sliderRangeStart.value = startVal;
      }

      this.state.rangeStart = startVal;
      this.state.rangeEnd = endVal;

      this.rangeStartText.textContent = this.formatTime(startVal);
      this.rangeEndText.textContent = this.formatTime(endVal);
      this.rangeDurText.textContent = `(${(endVal - startVal).toFixed(1)}s)`;

      this.recalcEstimates();
    };

    this.sliderRangeStart.addEventListener('input', handleRangeChange);
    this.sliderRangeEnd.addEventListener('input', handleRangeChange);

    // Format Chips
    this.formatChips.forEach((chip) => {
      chip.addEventListener('click', () => {
        this.formatChips.forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');
        this.state.format = chip.dataset.format;

        // Hide quality slider for PNG (lossless)
        if (this.state.format === 'image/png') {
          this.groupQuality.style.opacity = '0.4';
          this.groupQuality.style.pointerEvents = 'none';
        } else {
          this.groupQuality.style.opacity = '1';
          this.groupQuality.style.pointerEvents = 'auto';
        }
      });
    });

    // Quality Slider
    this.inputQuality.addEventListener('input', () => {
      const q = parseInt(this.inputQuality.value, 10);
      this.state.quality = q / 100;
      this.qualityValueBubble.textContent = `${q}%`;
    });

    // Scale Chips
    this.scaleChips.forEach((chip) => {
      chip.addEventListener('click', () => {
        this.scaleChips.forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');
        this.state.scale = parseFloat(chip.dataset.scale);
      });
    });

    // Export Chips
    this.exportChips.forEach((chip) => {
      chip.addEventListener('click', () => {
        this.exportChips.forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');
        this.state.exportTarget = chip.dataset.target;
      });
    });

    // Start Button
    this.btnStart.addEventListener('click', () => {
      if (this.onStartExtract) {
        this.onStartExtract({ ...this.state });
      }
    });
  }

  updateModeUI() {
    this.groupFps.style.display = this.state.mode === 'fps' ? 'flex' : 'none';
    this.groupInterval.style.display = this.state.mode === 'interval' ? 'flex' : 'none';
    this.groupNth.style.display = this.state.mode === 'nth' ? 'flex' : 'none';
  }

  show(trackInfo) {
    this.trackInfo = trackInfo;
    this.section.classList.remove('hidden');

    const duration = trackInfo.durationSec || 0;
    this.sliderRangeStart.min = 0;
    this.sliderRangeStart.max = duration;
    this.sliderRangeStart.value = 0;

    this.sliderRangeEnd.min = 0;
    this.sliderRangeEnd.max = duration;
    this.sliderRangeEnd.value = duration;

    this.state.rangeStart = 0;
    this.state.rangeEnd = duration;

    this.rangeStartText.textContent = '00:00.00';
    this.rangeEndText.textContent = this.formatTime(duration);
    this.rangeDurText.textContent = `(${duration.toFixed(1)}s)`;

    this.recalcEstimates();
  }

  hide() {
    this.section.classList.add('hidden');
  }

  recalcEstimates() {
    if (!this.trackInfo) return;

    const durationSec = Math.max(0, this.state.rangeEnd - this.state.rangeStart);
    const totalSamples = this.trackInfo.nbSamples || Math.round(this.trackInfo.durationSec * (this.trackInfo.fps || 30));
    let estCount = 0;

    switch (this.state.mode) {
      case 'all':
        estCount = this.trackInfo.durationSec > 0
          ? Math.round(totalSamples * (durationSec / this.trackInfo.durationSec))
          : totalSamples;
        break;
      case 'fps':
        estCount = Math.round(durationSec * this.state.fps);
        break;
      case 'interval':
        estCount = this.state.interval > 0 ? Math.round(durationSec / this.state.interval) : 0;
        break;
      case 'nth':
        estCount = this.state.nth > 0 ? Math.round(totalSamples / this.state.nth) : 0;
        break;
    }

    this.estimatedBadge.textContent = Math.max(1, estCount);
  }

  formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = (seconds % 60).toFixed(2);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(5, '0')}`;
  }
}
