/**
 * FrameGallery Component
 * Displays completion summary, filmstrip previews of extracted frames, and single/batch download actions.
 */
export class FrameGallery {
  constructor({ onDownloadZip, onReset }) {
    this.onDownloadZip = onDownloadZip;
    this.onReset = onReset;

    this.section = document.getElementById('gallery-section');
    this.summaryText = document.getElementById('gallery-summary-text');
    this.galleryGrid = document.getElementById('gallery-grid');
    this.btnDownloadZip = document.getElementById('btn-download-zip');
    this.btnExtractAnother = document.getElementById('btn-extract-another');

    // Inspector Modal
    this.inspectorModal = document.getElementById('inspector-modal');
    this.inspectorImg = document.getElementById('inspector-img');
    this.inspectorTitle = document.getElementById('inspector-title');
    this.inspectorDownloadBtn = document.getElementById('inspector-download-btn');
    this.btnCloseInspector = document.getElementById('btn-close-inspector');

    this.previewUrls = [];
    this.currentZipBlob = null;
    this.currentFileName = 'frames.zip';

    this.initEvents();
  }

  initEvents() {
    this.btnDownloadZip.addEventListener('click', () => {
      if (this.currentZipBlob) {
        this.triggerBlobDownload(this.currentZipBlob, this.currentFileName);
      } else if (this.onDownloadZip) {
        this.onDownloadZip();
      }
    });

    this.btnExtractAnother.addEventListener('click', () => {
      this.reset();
      if (this.onReset) this.onReset();
    });

    this.btnCloseInspector.addEventListener('click', () => {
      this.inspectorModal.classList.add('hidden');
    });

    this.inspectorModal.addEventListener('click', (e) => {
      if (e.target === this.inspectorModal) {
        this.inspectorModal.classList.add('hidden');
      }
    });
  }

  showComplete({ zipBlob, savedCount, durationMs, filename, sampleBlobs = [] }) {
    this.section.classList.remove('hidden');
    this.currentZipBlob = zipBlob;

    const baseName = filename ? filename.replace(/\.[^/.]+$/, '') : 'video';
    this.currentFileName = `${baseName}_frames_${savedCount}.zip`;

    const seconds = (durationMs / 1000).toFixed(2);
    const avgFps = durationMs > 0 ? Math.round((savedCount / (durationMs / 1000))) : 0;
    this.summaryText.textContent = `Successfully extracted ${savedCount} frames in ${seconds}s (avg ${avgFps} frames/sec)`;

    this.populateGallery(sampleBlobs);
  }

  hide() {
    this.section.classList.add('hidden');
    this.reset();
  }

  addSampleFrame(blob, filename, timeSec) {
    const url = URL.createObjectURL(blob);
    this.previewUrls.push(url);

    const item = document.createElement('div');
    item.className = 'gallery-item';
    item.innerHTML = `
      <img src="${url}" alt="${filename}" loading="lazy" />
      <span class="gallery-item-time">${timeSec !== undefined ? timeSec.toFixed(2) + 's' : ''}</span>
    `;

    item.addEventListener('click', () => {
      this.openInspector(url, filename);
    });

    this.galleryGrid.appendChild(item);
  }

  populateGallery(samples) {
    this.clearGallery();
    samples.forEach(({ blob, filename, timeSec }) => {
      this.addSampleFrame(blob, filename, timeSec);
    });
  }

  openInspector(url, filename) {
    this.inspectorImg.src = url;
    this.inspectorTitle.textContent = filename || 'frame.jpg';
    this.inspectorDownloadBtn.href = url;
    this.inspectorDownloadBtn.download = filename || 'frame.jpg';
    this.inspectorModal.classList.remove('hidden');
  }

  triggerBlobDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  clearGallery() {
    this.previewUrls.forEach((url) => URL.revokeObjectURL(url));
    this.previewUrls = [];
    this.galleryGrid.innerHTML = '';
  }

  reset() {
    this.clearGallery();
    this.currentZipBlob = null;
    this.inspectorModal.classList.add('hidden');
  }
}
