/**
 * DropZone Component
 * Manages video file drag & drop, file selection, and probe metadata display.
 */
export class DropZone {
  constructor({ onFileSelected, onChangeVideo }) {
    this.onFileSelected = onFileSelected;
    this.onChangeVideo = onChangeVideo;

    this.card = document.getElementById('dropzone-container');
    this.trigger = document.getElementById('dropzone-trigger');
    this.fileInput = document.getElementById('video-file-input');
    this.metaBanner = document.getElementById('video-meta-banner');
    this.btnChange = document.getElementById('btn-change-video');

    // Meta elements
    this.metaFileName = document.getElementById('meta-file-name');
    this.metaCodec = document.getElementById('meta-codec');
    this.metaResolution = document.getElementById('meta-resolution');
    this.metaDuration = document.getElementById('meta-duration');
    this.metaFps = document.getElementById('meta-fps');
    this.metaSamples = document.getElementById('meta-samples');
    this.metaSize = document.getElementById('meta-size');

    this.initEvents();
  }

  initEvents() {
    // Click to select
    if (this.trigger && this.fileInput) {
      this.trigger.addEventListener('click', () => {
        this.fileInput.click();
      });
    }

    // File input change
    if (this.fileInput) {
      this.fileInput.addEventListener('change', (e) => {
        if (e.target.files && e.target.files.length > 0) {
          this.handleFile(e.target.files[0]);
        }
      });
    }

    // Drag & Drop
    if (this.card) {
      ['dragenter', 'dragover'].forEach((eventName) => {
        this.card.addEventListener(eventName, (e) => {
          e.preventDefault();
          e.stopPropagation();
          this.card.classList.add('drag-active');
        });
      });

      ['dragleave', 'drop'].forEach((eventName) => {
        this.card.addEventListener(eventName, (e) => {
          e.preventDefault();
          e.stopPropagation();
          this.card.classList.remove('drag-active');
        });
      });

      this.card.addEventListener('drop', (e) => {
        const files = e.dataTransfer.files;
        if (files && files.length > 0) {
          this.handleFile(files[0]);
        }
      });
    }

    // Change video button
    if (this.btnChange) {
      this.btnChange.addEventListener('click', () => {
        this.reset();
        if (this.onChangeVideo) this.onChangeVideo();
      });
    }
  }

  handleFile(file) {
    if (!file) return;

    if (this.onFileSelected) {
      this.onFileSelected(file);
    }
  }

  /**
   * Displays probed video metadata in the header banner.
   */
  showMetadata(file, trackInfo) {
    if (this.trigger) this.trigger.classList.add('hidden');
    if (this.metaBanner) this.metaBanner.classList.remove('hidden');

    if (this.metaFileName) this.metaFileName.textContent = file.name;
    if (this.metaSize) this.metaSize.textContent = this.formatFileSize(file.size);

    if (trackInfo) {
      if (this.metaCodec) this.metaCodec.textContent = trackInfo.codec || 'H.264 / AVC';
      if (this.metaResolution) this.metaResolution.textContent = `${trackInfo.width || 1920}x${trackInfo.height || 1080}`;

      const dur = trackInfo.durationSec || 0;
      const mins = Math.floor(dur / 60);
      const secs = (dur % 60).toFixed(2);
      if (this.metaDuration) this.metaDuration.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(5, '0')}`;

      if (this.metaFps) this.metaFps.textContent = `~${trackInfo.fps || 30} FPS`;
      if (this.metaSamples) this.metaSamples.textContent = `${trackInfo.nbSamples || '~'} Total Frames`;
    }
  }

  reset() {
    if (this.fileInput) this.fileInput.value = '';
    if (this.metaBanner) this.metaBanner.classList.add('hidden');
    if (this.trigger) this.trigger.classList.remove('hidden');
  }

  formatFileSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    else if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    else if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    else return (bytes / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
  }
}
