/**
 * ProgressDashboard Component
 * Renders real-time extraction telemetry, animated progress bar, live frame visualizer, and cancel trigger.
 */
export class ProgressDashboard {
  constructor({ onCancel }) {
    this.onCancel = onCancel;

    this.section = document.getElementById('progress-section');
    this.statusText = document.getElementById('extraction-status-text');
    this.telemetrySpeed = document.getElementById('telemetry-speed');
    this.telemetryElapsed = document.getElementById('telemetry-elapsed');
    this.telemetryEta = document.getElementById('telemetry-eta');

    this.progressBarFill = document.getElementById('progress-bar-fill');
    this.counterSaved = document.getElementById('counter-saved');
    this.counterTotal = document.getElementById('counter-total');
    this.counterPercent = document.getElementById('counter-percent');
    this.counterTime = document.getElementById('counter-time');

    this.livePreviewImg = document.getElementById('live-preview-img');
    this.liveFrameOverlay = document.getElementById('live-frame-overlay');
    this.btnCancel = document.getElementById('btn-cancel-extract');

    this.currentPreviewUrl = null;

    this.initEvents();
  }

  initEvents() {
    this.btnCancel.addEventListener('click', () => {
      if (this.onCancel) {
        this.onCancel();
      }
    });
  }

  show({ estimatedTotal }) {
    this.section.classList.remove('hidden');
    this.reset(estimatedTotal);
  }

  hide() {
    this.section.classList.add('hidden');
    this.cleanupPreview();
  }

  reset(estimatedTotal = 0) {
    this.progressBarFill.style.width = '0%';
    this.counterSaved.textContent = '0';
    this.counterTotal.textContent = `~${estimatedTotal}`;
    this.counterPercent.textContent = '0%';
    this.counterTime.textContent = '00:00.00';
    this.telemetrySpeed.textContent = '0 FPS';
    this.telemetryElapsed.textContent = '0s';
    this.telemetryEta.textContent = '--';
    this.statusText.textContent = 'Extracting frames via WebCodecs...';
    this.liveFrameOverlay.textContent = 'Active';
    this.cleanupPreview();
  }

  updateProgress(payload) {
    const {
      savedCount,
      estimatedTotal,
      percent,
      currentTimeSec,
      speedFps,
      elapsedSec,
      etaSec,
      previewBlob,
      previewFilename,
    } = payload;

    this.progressBarFill.style.width = `${Math.min(100, Math.max(1, percent))}%`;
    this.counterSaved.textContent = savedCount;
    this.counterTotal.textContent = estimatedTotal ? `~${estimatedTotal}` : '';
    this.counterPercent.textContent = `${percent}%`;

    const mins = Math.floor(currentTimeSec / 60);
    const secs = (currentTimeSec % 60).toFixed(2);
    this.counterTime.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(5, '0')}`;

    if (speedFps !== undefined) {
      this.telemetrySpeed.textContent = `${speedFps} FPS`;
    }

    if (elapsedSec !== undefined) {
      this.telemetryElapsed.textContent = `${elapsedSec}s`;
    }

    if (etaSec !== null && etaSec !== undefined && etaSec >= 0) {
      this.telemetryEta.textContent = etaSec > 60 ? `${Math.ceil(etaSec / 60)}m` : `${etaSec}s`;
    } else {
      this.telemetryEta.textContent = '--';
    }

    // Update live frame preview image
    if (previewBlob) {
      this.cleanupPreview();
      this.currentPreviewUrl = URL.createObjectURL(previewBlob);
      this.livePreviewImg.src = this.currentPreviewUrl;
      if (previewFilename) {
        this.liveFrameOverlay.textContent = previewFilename;
      }
    }
  }

  cleanupPreview() {
    if (this.currentPreviewUrl) {
      URL.revokeObjectURL(this.currentPreviewUrl);
      this.currentPreviewUrl = null;
    }
  }
}
