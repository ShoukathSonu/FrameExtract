/**
 * Universal ProgressBar Component
 * Tracks progress, telemetry (speed, time, eta), and status across all 6 tools.
 */
export class ProgressBar {
  constructor({ onCancel }) {
    this.onCancel = onCancel;
    this.container = document.getElementById('progress-section');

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

    if (this.btnCancel) {
      this.btnCancel.addEventListener('click', () => {
        if (this.onCancel) this.onCancel();
      });
    }
  }

  show(initialStatus = 'Processing video task...') {
    if (!this.container) return;
    this.container.classList.remove('hidden');
    this.reset(initialStatus);
  }

  hide() {
    if (!this.container) return;
    this.container.classList.add('hidden');
    this.cleanupPreview();
  }

  reset(status = 'Processing...') {
    if (this.progressBarFill) this.progressBarFill.style.width = '0%';
    if (this.counterSaved) this.counterSaved.textContent = '0';
    if (this.counterTotal) this.counterTotal.textContent = '';
    if (this.counterPercent) this.counterPercent.textContent = '0%';
    if (this.counterTime) this.counterTime.textContent = '00:00.00';
    if (this.telemetrySpeed) this.telemetrySpeed.textContent = '--';
    if (this.telemetryElapsed) this.telemetryElapsed.textContent = '0s';
    if (this.telemetryEta) this.telemetryEta.textContent = '--';
    if (this.statusText) this.statusText.textContent = status;
    if (this.liveFrameOverlay) this.liveFrameOverlay.textContent = 'Active';
    this.cleanupPreview();
  }

  update({
    percent = 0,
    status = null,
    speed = null,
    elapsed = null,
    eta = null,
    savedCount = null,
    totalCount = null,
    timeSec = null,
    previewBlob = null,
    previewFilename = null,
  }) {
    if (this.progressBarFill) {
      this.progressBarFill.style.width = `${Math.min(100, Math.max(1, percent))}%`;
    }
    if (this.counterPercent) {
      this.counterPercent.textContent = `${percent}%`;
    }
    if (status && this.statusText) {
      this.statusText.textContent = status;
    }
    if (speed && this.telemetrySpeed) {
      this.telemetrySpeed.textContent = speed;
    }
    if (elapsed !== null && elapsed !== undefined && this.telemetryElapsed) {
      this.telemetryElapsed.textContent = `${elapsed}s`;
    }
    if (eta !== null && eta !== undefined && this.telemetryEta) {
      this.telemetryEta.textContent = eta;
    }
    if (savedCount !== null && this.counterSaved) {
      this.counterSaved.textContent = savedCount;
    }
    if (totalCount !== null && this.counterTotal) {
      this.counterTotal.textContent = `~${totalCount}`;
    }
    if (timeSec !== null && this.counterTime) {
      const mins = Math.floor(timeSec / 60);
      const secs = (timeSec % 60).toFixed(2);
      this.counterTime.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(5, '0')}`;
    }

    if (previewBlob && this.livePreviewImg) {
      this.cleanupPreview();
      this.currentPreviewUrl = URL.createObjectURL(previewBlob);
      this.livePreviewImg.src = this.currentPreviewUrl;
      if (previewFilename && this.liveFrameOverlay) {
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
