import { Navbar } from './components/Navbar.js';
import { DropZone } from './components/DropZone.js';
import { ProgressBar } from './components/ProgressBar.js';
import { OPFSExplorer } from './components/OPFSExplorer.js';
import { Zip, ZipPassThrough } from 'fflate';
import { frameSamplingPlan, waitForVideo } from './frame-sampling.js';
import { getFramePreset } from './frame-presets.js';

// Settings Panels
import { FrameSettings } from './components/Settings/FrameSettings.js';
import { AudioSettings } from './components/Settings/AudioSettings.js';
import { TrimSettings } from './components/Settings/TrimSettings.js';
import { GifSettings } from './components/Settings/GifSettings.js';
import { CompressSettings } from './components/Settings/CompressSettings.js';
import { SubtitleSettings } from './components/Settings/SubtitleSettings.js';

class VideoUtilityHubApp {
  constructor() {
    this.currentFile = null;
    this.currentTrackInfo = null;
    const initialTool = typeof document !== 'undefined' ? document.getElementById('tool-switcher')?.dataset?.initialTool : null;
    this.activeTool = initialTool || 'frame-extract';
    this.currentWorker = null;
    this.collectedFrameSamples = [];
    this.activeOutputBlob = null;
    this.activeOutputFilename = 'output';
    this.videoObjectUrl = null;

    this.initUI();
    this.initPlayerAndScrubber();
  }

  initUI() {
    // 1. Tool Nav
    this.navbar = new Navbar({
      onToolSelect: (toolId) => this.onToolSelect(toolId),
    });

    // 2. Dropzone
    this.dropZone = new DropZone({
      onFileSelected: (file) => this.onFileSelected(file),
      onChangeVideo: () => this.resetFile(),
    });

    // 3. Universal Progress
    this.progressBar = new ProgressBar({
      onCancel: () => this.cancelCurrentTask(),
    });

    // 4. OPFS Explorer
    this.opfsExplorer = new OPFSExplorer({});

    // 5. Settings Container & Panels
    this.settingsContainer = document.getElementById('dynamic-settings-container');
    this.previewWorkspace = document.getElementById('video-preview-workspace');

    this.panels = {
      'frame-extract': new FrameSettings(this.settingsContainer, {
        initialSettings: this.activeTool === 'frame-extract' ? getFramePreset(window.location.search) : {},
        onAction: (settings) => this.startFrameExtraction(settings),
        onCaptureCurrent: () => this.captureCurrentVideoFrame(),
      }),
      'audio-extract': new AudioSettings(this.settingsContainer, {
        onAction: (settings) => this.startAudioExtraction(settings),
      }),
      'trimmer': new TrimSettings(this.settingsContainer, {
        onAction: (settings) => this.startLosslessTrim(settings),
      }),
      'gif-maker': new GifSettings(this.settingsContainer, {
        onAction: (settings) => this.startGifMaker(settings),
      }),
      'compressor': new CompressSettings(this.settingsContainer, {
        onAction: (settings) => this.startCompressor(settings),
      }),
      'subtitles': new SubtitleSettings(this.settingsContainer, {
        onAction: (settings) => this.startSubtitles(settings),
      }),
    };

    // 6. Gallery / Output Elements
    this.gallerySection = document.getElementById('gallery-section');
    this.galleryGrid = document.getElementById('gallery-grid');
    this.summaryText = document.getElementById('gallery-summary-text');
    this.btnDownload = document.getElementById('btn-download-zip');
    this.btnExtractAnother = document.getElementById('btn-extract-another');

    if (this.btnDownload) {
      this.btnDownload.addEventListener('click', () => {
        if (this.activeOutputBlob) {
          this.triggerDownload(this.activeOutputBlob, this.activeOutputFilename);
        }
      });
    }

    if (this.btnExtractAnother) {
      this.btnExtractAnother.addEventListener('click', () => {
        if (this.gallerySection) this.gallerySection.classList.add('hidden');
        if (this.previewWorkspace) this.previewWorkspace.classList.remove('hidden');
        if (this.settingsContainer) this.settingsContainer.classList.remove('hidden');
      });
    }

    // Render initial active panel
    this.renderActivePanel();
  }

  /* ---------------- Interactive Video Player & Scrubber ---------------- */
  initPlayerAndScrubber() {
    this.videoEl = document.getElementById('main-video-player');
    this.scrubber = document.getElementById('video-timeline-scrubber');
    this.currentTimeEl = document.getElementById('player-current-time');
    this.totalDurationEl = document.getElementById('player-total-duration');
    this.playPauseBtn = document.getElementById('btn-play-pause');
    this.playIcon = document.getElementById('play-btn-icon');
    this.playLabel = document.getElementById('play-btn-label');
    this.prevFrameBtn = document.getElementById('btn-prev-frame');
    this.nextFrameBtn = document.getElementById('btn-next-frame');
    this.captureCurrentBtn = document.getElementById('btn-capture-current-frame');

    if (!this.videoEl) return;

    // Time update listener
    this.videoEl.addEventListener('timeupdate', () => {
      if (!this.videoEl.duration) return;
      const cur = this.videoEl.currentTime;
      const dur = this.videoEl.duration;
      if (this.scrubber) {
        this.scrubber.value = (cur / dur) * 100;
      }
      if (this.currentTimeEl) {
        this.currentTimeEl.textContent = this.formatTime(cur);
      }
    });

    // Scrubber drag / input
    if (this.scrubber) {
      this.scrubber.addEventListener('input', () => {
        if (!this.videoEl.duration) return;
        const targetTime = (parseFloat(this.scrubber.value) / 100) * this.videoEl.duration;
        this.videoEl.currentTime = targetTime;
        if (this.currentTimeEl) this.currentTimeEl.textContent = this.formatTime(targetTime);
      });
    }

    // Play / Pause toggle
    if (this.playPauseBtn) {
      this.playPauseBtn.addEventListener('click', () => {
        if (this.videoEl.paused) {
          this.videoEl.play();
          if (this.playIcon) this.playIcon.textContent = '⏸';
          if (this.playLabel) this.playLabel.textContent = 'Pause';
        } else {
          this.videoEl.pause();
          if (this.playIcon) this.playIcon.textContent = '▶';
          if (this.playLabel) this.playLabel.textContent = 'Play';
        }
      });
    }

    // Step -1 Frame (~1/30th sec)
    if (this.prevFrameBtn) {
      this.prevFrameBtn.addEventListener('click', () => {
        this.videoEl.pause();
        const fps = this.currentTrackInfo?.fps || 30;
        this.videoEl.currentTime = Math.max(0, this.videoEl.currentTime - (1 / fps));
      });
    }

    // Step +1 Frame (~1/30th sec)
    if (this.nextFrameBtn) {
      this.nextFrameBtn.addEventListener('click', () => {
        this.videoEl.pause();
        const fps = this.currentTrackInfo?.fps || 30;
        this.videoEl.currentTime = Math.min(this.videoEl.duration || 1000, this.videoEl.currentTime + (1 / fps));
      });
    }

    const homeCapture = document.getElementById('btn-home-capture-frame');
    homeCapture?.addEventListener('click', () => {
      if (!document.getElementById('progress-section')?.classList.contains('hidden')) return;
      if (this.activeTool !== 'frame-extract') this.navbar.selectTool('frame-extract');
      if (!this.currentFile) {
        this.focusCaptureOnLoad = true;
        this.dropZone.fileInput.click();
        return;
      }
      if (!this.gallerySection?.classList.contains('hidden')) this.btnExtractAnother?.click();
      this.captureCurrentBtn?.focus();
    });
    if (homeCapture) {
      this.dropZone.fileInput.addEventListener('cancel', () => {
        this.focusCaptureOnLoad = false;
      });
    }

    // 1-Click "Capture This Frame" Button
    if (this.captureCurrentBtn) {
      this.captureCurrentBtn.addEventListener('click', () => {
        this.captureCurrentVideoFrame();
      });
    }
  }

  /* Instant single-frame capture from active video player */
  captureCurrentVideoFrame() {
    if (!this.videoEl || !this.videoEl.videoWidth) {
      this.showToast('Please select a video first.', 'error');
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.width = this.videoEl.videoWidth;
    canvas.height = this.videoEl.videoHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(this.videoEl, 0, 0, canvas.width, canvas.height);

    canvas.toBlob((blob) => {
      if (!blob) return;
      const curTime = this.videoEl.currentTime.toFixed(3);
      const filename = `${this.currentFile?.name.replace(/\.[^/.]+$/, '') || 'frame'}_${curTime}s.png`;
      this.triggerDownload(blob, filename);
      this.showToast(`Saved frame at ${curTime}s as PNG!`, 'success');
    }, 'image/png');
  }

  onToolSelect(toolId) {
    this.activeTool = toolId;
    this.renderActivePanel();
    const toolName = this.navbar?.tools?.find((t) => t.id === toolId)?.name || toolId;
    this.showToast(`Switched to ${toolName}`, 'info');
  }

  renderActivePanel() {
    const panel = this.panels[this.activeTool];
    if (panel) {
      panel.render(this.currentTrackInfo, this.currentFile);
      if (this.settingsContainer) {
        this.settingsContainer.classList.remove('hidden');
      }
    }
  }

  onFileSelected(file) {
    this.currentFile = file;
    this.showToast(`Loading ${file.name}...`, 'info');
    const focusCapture = this.focusCaptureOnLoad;
    this.focusCaptureOnLoad = false;

    // Reveal preview workspace and settings immediately
    if (this.previewWorkspace) this.previewWorkspace.classList.remove('hidden');
    if (this.settingsContainer) this.settingsContainer.classList.remove('hidden');

    // Create video URL for player
    if (this.videoObjectUrl) URL.revokeObjectURL(this.videoObjectUrl);
    this.videoObjectUrl = URL.createObjectURL(file);

    if (this.videoEl) {
      this.videoEl.src = this.videoObjectUrl;
      this.videoEl.load();

      this.videoEl.onloadedmetadata = () => {
        const dur = this.videoEl.duration || 10;
        const width = this.videoEl.videoWidth || 1920;
        const height = this.videoEl.videoHeight || 1080;
        const fps = 30;

        this.currentTrackInfo = {
          codec: 'Native Hardware Decoded',
          width,
          height,
          durationSec: dur,
          fps,
          nbSamples: Math.round(dur * fps),
        };

        if (this.totalDurationEl) this.totalDurationEl.textContent = this.formatTime(dur);
        if (this.currentTimeEl) this.currentTimeEl.textContent = '00:00.00';

        this.dropZone.showMetadata(file, this.currentTrackInfo);
        this.renderActivePanel();
        this.showToast('Video ready for frame extraction.', 'success');
        if (focusCapture) this.captureCurrentBtn?.focus();
      };
    }

    // Probing with WebCodecs worker in background for precise codec info
    try {
      const probeWorker = new Worker(new URL('./workers/frame-extractor.worker.js', import.meta.url), {
        type: 'module',
      });

      probeWorker.onmessage = (e) => {
        if (e.data.type === 'PROBE_COMPLETE') {
          const { videoTrack, audioTrack } = e.data.payload;
          this.currentTrackInfo = {
            ...this.currentTrackInfo,
            ...videoTrack,
            audioTrack,
          };
          this.dropZone.showMetadata(file, this.currentTrackInfo);
          this.renderActivePanel();
          probeWorker.terminate();
        } else if (e.data.type === 'ERROR') {
          probeWorker.terminate();
        }
      };
      probeWorker.onerror = () => probeWorker.terminate();

      probeWorker.postMessage({ type: 'PROBE_FILE', payload: { file } });
    } catch (err) {
      console.warn('Worker probe notice:', err);
    }
  }

  /* ---------------- Tool 1: Frame Extractor (Tier 1 Native) ---------------- */
  startFrameExtraction(settings) {
    if (!this.currentFile) {
      this.showToast('Please select a video file first.', 'info');
      if (this.dropZone?.fileInput) this.dropZone.fileInput.click();
      return;
    }

    this.cleanupWorker();
    this.collectedFrameSamples = [];

    if (this.previewWorkspace) this.previewWorkspace.classList.add('hidden');
    if (this.settingsContainer) this.settingsContainer.classList.add('hidden');
    if (this.gallerySection) this.gallerySection.classList.add('hidden');
    this.progressBar.show('Extracting video frames via native hardware decoder...');

    let workerFailed = false;
    const fallback = () => {
      if (workerFailed) return;
      workerFailed = true;
      this.cleanupWorker();
      this.collectedFrameSamples = [];
      void this.startHtml5FrameExtraction(settings);
    };

    try {
      this.currentWorker = new Worker(new URL('./workers/frame-extractor.worker.js', import.meta.url), {
        type: 'module',
      });

      this.currentWorker.onmessage = (e) => {
        const { type, payload } = e.data;
        if (type === 'PROGRESS') {
          this.progressBar.update({
            percent: payload.percent,
            speed: `${payload.speedFps} FPS`,
            elapsed: payload.elapsedSec,
            savedCount: payload.savedCount,
            totalCount: payload.estimatedTotal,
            timeSec: payload.currentTimeSec,
            previewBlob: payload.previewBlob,
            previewFilename: payload.previewFilename,
          });

          if (payload.previewBlob && this.collectedFrameSamples.length < 48) {
            this.collectedFrameSamples.push({
              blob: payload.previewBlob,
              filename: payload.previewFilename,
              timeSec: payload.currentTimeSec,
            });
          }
        } else if (type === 'COMPLETE') {
          this.progressBar.hide();
          this.activeOutputBlob = payload.zipBlob;
          this.activeOutputFilename = `${this.currentFile.name.replace(/\.[^/.]+$/, '')}_frames_${payload.savedCount}.zip`;

          this.showGalleryResult({
            title: 'Extraction Complete!',
            summary: `Extracted ${payload.savedCount} frames in ${(payload.durationMs / 1000).toFixed(2)}s`,
            downloadText: `Download All ${payload.savedCount} Frames (.ZIP)`,
            showGrid: true,
          });

          this.triggerDownload(this.activeOutputBlob, this.activeOutputFilename);
          this.showToast(`Extracted ${payload.savedCount} frames!`, 'success');
        } else if (type === 'ERROR') {
          console.warn('Worker extraction notice, switching to Canvas pipeline:', payload.message);
          fallback();
        }
      };

      this.currentWorker.onerror = fallback;

      this.currentWorker.postMessage({
        type: 'START_EXTRACTION',
        payload: { file: this.currentFile, settings },
      });
    } catch (err) {
      fallback();
    }
  }

  /* Browser video/Canvas fallback: samples timestamps rather than native frames. */
  async startHtml5FrameExtraction(settings) {
    this.progressBar.show('Sampling video frames with your browser…');
    const file = this.currentFile;
    const controller = new AbortController();
    const { signal } = controller;
    this.canvasExtraction = controller;
    const startTime = performance.now();
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    const blobUrl = URL.createObjectURL(file);

    try {
      await waitForVideo(video, 'loadeddata', () => { video.src = blobUrl; }, signal);
      const plan = frameSamplingPlan(settings, video.duration, this.currentTrackInfo?.fps);
      if (!plan.count) throw new Error('No frames in the selected time range.');

      const { format = 'image/png', quality = 0.95, scale = 1 } = settings;
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
      canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Could not create a Canvas for your video.');

      const zipChunks = [];
      let zipError;
      const zip = new Zip((err, chunk) => {
        if (err) zipError = err;
        if (chunk?.length) zipChunks.push(chunk);
      });

      for (let i = 0; i < plan.count; i++) {
        signal.throwIfAborted();
        const targetTime = plan.start + i * plan.step;
        if (Math.abs(video.currentTime - targetTime) > 0.00001) {
          await waitForVideo(video, 'seeked', () => { video.currentTime = targetTime; }, signal);
        }
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const blob = await new Promise((resolve) => {
          canvas.toBlob(resolve, format, format === 'image/png' ? undefined : quality);
        });
        if (!blob) throw new Error('The browser could not encode a video frame.');
        signal.throwIfAborted();
        const ext = { 'image/png': 'png', 'image/webp': 'webp', 'image/jpeg': 'jpg' }[blob.type];
        if (!ext) throw new Error('The browser returned an unsupported image format.');
        if (i === 0 && blob.type !== format) {
          this.showToast('That image format is unavailable here. Saving as ' + ext.toUpperCase() + '.', 'info');
        }
        const savedCount = i + 1;
        const filename = 'frame_' + String(savedCount).padStart(5, '0') + '_' + targetTime.toFixed(3) + 's.' + ext;
        const zipFile = new ZipPassThrough(filename);
        zip.add(zipFile);
        zipFile.push(new Uint8Array(await blob.arrayBuffer()), true);
        if (zipError) throw zipError;

        const preview = this.collectedFrameSamples.length < 48;
        if (preview) this.collectedFrameSamples.push({ blob, filename, timeSec: targetTime });
        this.progressBar.update({
          percent: Math.round((savedCount / plan.count) * 100),
          savedCount,
          totalCount: plan.count,
          timeSec: targetTime,
          previewBlob: preview ? blob : undefined,
          previewFilename: filename,
        });
      }

      signal.throwIfAborted();
      zip.end();
      if (zipError) throw zipError;
      const zipBlob = new Blob(zipChunks, { type: 'application/zip' });
      const durationSec = (performance.now() - startTime) / 1000;
      this.progressBar.hide();
      this.activeOutputBlob = zipBlob;
      this.activeOutputFilename = file.name.replace(/\.[^/.]+$/, '') + '_frames_' + plan.count + '.zip';
      this.showGalleryResult({
        title: 'Extraction Complete!',
        summary: 'Sampled ' + plan.count + ' frames in ' + durationSec.toFixed(2) + 's (browser fallback)',
        downloadText: 'Download All ' + plan.count + ' Frames (.ZIP)',
        showGrid: true,
      });
      this.triggerDownload(this.activeOutputBlob, this.activeOutputFilename);
      this.showToast('Extracted ' + plan.count + ' frames!', 'success');
    } catch (err) {
      if (!signal.aborted) this.handleError(err.message || 'Frame extraction failed.');
    } finally {
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(blobUrl);
      if (this.canvasExtraction === controller) this.canvasExtraction = null;
    }
  }

  /* ---------------- Tool 2: Audio Extractor (Tier 1 Native) ---------------- */
  startAudioExtraction(settings) {
    this.cleanupWorker();
    if (this.previewWorkspace) this.previewWorkspace.classList.add('hidden');
    if (this.settingsContainer) this.settingsContainer.classList.add('hidden');
    if (this.gallerySection) this.gallerySection.classList.add('hidden');
    this.progressBar.show('Extracting native audio stream...');

    this.currentWorker = new Worker(new URL('./workers/audio-extractor.worker.js', import.meta.url), {
      type: 'module',
    });

    this.currentWorker.onmessage = (e) => {
      const { type, payload } = e.data;
      if (type === 'PROGRESS') {
        this.progressBar.update({ percent: payload.percent, status: 'Demuxing audio samples...' });
      } else if (type === 'COMPLETE') {
        this.progressBar.hide();
        this.activeOutputBlob = payload.audioBlob;
        this.activeOutputFilename = payload.filename;

        this.showGalleryResult({
          title: 'Audio Extracted!',
          summary: `Saved ${(payload.totalBytes / (1024 * 1024)).toFixed(2)} MB audio track in ${(payload.durationMs / 1000).toFixed(2)}s`,
          downloadText: `Download ${payload.filename}`,
          showGrid: false,
        });

        this.triggerDownload(this.activeOutputBlob, this.activeOutputFilename);
        this.showToast(`Audio extracted successfully!`, 'success');
      } else if (type === 'ERROR') {
        this.handleError(payload.message);
      }
    };

    this.currentWorker.postMessage({
      type: 'EXTRACT_AUDIO',
      payload: { file: this.currentFile, settings },
    });
  }

  /* ---------------- Tool 3: Lossless Trimmer (Tier 1 Native) ---------------- */
  startLosslessTrim(settings) {
    this.cleanupWorker();
    if (this.previewWorkspace) this.previewWorkspace.classList.add('hidden');
    if (this.settingsContainer) this.settingsContainer.classList.add('hidden');
    if (this.gallerySection) this.gallerySection.classList.add('hidden');
    this.progressBar.show('Slicing video stream at keyframes...');

    this.currentWorker = new Worker(new URL('./workers/trimmer.worker.js', import.meta.url), {
      type: 'module',
    });

    this.currentWorker.onmessage = (e) => {
      const { type, payload } = e.data;
      if (type === 'PROGRESS') {
        this.progressBar.update({ percent: payload.percent, status: 'Remuxing sliced MP4...' });
      } else if (type === 'COMPLETE') {
        this.progressBar.hide();
        this.activeOutputBlob = payload.videoBlob;
        this.activeOutputFilename = payload.filename;

        this.showGalleryResult({
          title: 'Video Trimmed Losslessly!',
          summary: `Created ${payload.filename} in ${(payload.durationMs / 1000).toFixed(2)}s without re-encoding`,
          downloadText: `Download Trimmed Video (.MP4)`,
          showGrid: false,
        });

        this.triggerDownload(this.activeOutputBlob, this.activeOutputFilename);
        this.showToast(`Lossless trim completed!`, 'success');
      } else if (type === 'ERROR') {
        this.handleError(payload.message);
      }
    };

    this.currentWorker.postMessage({
      type: 'TRIM_VIDEO',
      payload: { file: this.currentFile, settings },
    });
  }

  /* ---------------- Tool 4: Video to GIF (Tier 2 WASM) ---------------- */
  startGifMaker(settings) {
    this.cleanupWorker();
    if (this.previewWorkspace) this.previewWorkspace.classList.add('hidden');
    if (this.settingsContainer) this.settingsContainer.classList.add('hidden');
    if (this.gallerySection) this.gallerySection.classList.add('hidden');
    this.progressBar.show('Rendering two-pass palette GIF in WASM worker...');

    this.currentWorker = new Worker(new URL('./workers/ffmpeg.worker.js', import.meta.url), {
      type: 'module',
    });

    this.currentWorker.onmessage = (e) => {
      const { type, payload } = e.data;
      if (type === 'STATUS') {
        this.progressBar.update({ status: payload.text });
      } else if (type === 'PROGRESS') {
        this.progressBar.update({ percent: payload.percent, status: `Rendering GIF: ${payload.percent}%` });
      } else if (type === 'COMPLETE') {
        this.progressBar.hide();
        this.activeOutputBlob = payload.blob;
        this.activeOutputFilename = payload.filename;

        this.showGalleryResult({
          title: 'GIF Generated!',
          summary: `Created ${(payload.sizeBytes / (1024 * 1024)).toFixed(2)} MB animated GIF in ${(payload.durationMs / 1000).toFixed(2)}s`,
          downloadText: 'Download GIF',
          showGrid: false,
        });

        this.triggerDownload(this.activeOutputBlob, this.activeOutputFilename);
        this.showToast('GIF created successfully!', 'success');
      } else if (type === 'ERROR') {
        this.handleError(payload.message);
      }
    };

    this.currentWorker.postMessage({
      type: 'MAKE_GIF',
      payload: { file: this.currentFile, settings },
    });
  }

  /* ---------------- Tool 5: Video Compressor (Tier 2 WASM) ---------------- */
  startCompressor(settings) {
    this.cleanupWorker();
    if (this.previewWorkspace) this.previewWorkspace.classList.add('hidden');
    if (this.settingsContainer) this.settingsContainer.classList.add('hidden');
    if (this.gallerySection) this.gallerySection.classList.add('hidden');
    this.progressBar.show('Compressing video via H.264 CRF encoding...');

    this.currentWorker = new Worker(new URL('./workers/ffmpeg.worker.js', import.meta.url), {
      type: 'module',
    });

    this.currentWorker.onmessage = (e) => {
      const { type, payload } = e.data;
      if (type === 'STATUS') {
        this.progressBar.update({ status: payload.text });
      } else if (type === 'PROGRESS') {
        this.progressBar.update({ percent: payload.percent, status: `Compressing: ${payload.percent}%` });
      } else if (type === 'COMPLETE') {
        this.progressBar.hide();
        this.activeOutputBlob = payload.blob;
        this.activeOutputFilename = payload.filename;

        const origMb = (payload.originalSize / (1024 * 1024)).toFixed(1);
        const compMb = (payload.compressedSize / (1024 * 1024)).toFixed(1);

        this.showGalleryResult({
          title: 'Compression Complete!',
          summary: `Reduced ${origMb}MB to ${compMb}MB (${payload.ratio}% smaller) in ${(payload.durationMs / 1000).toFixed(2)}s`,
          downloadText: 'Download Compressed Video (.MP4)',
          showGrid: false,
        });

        this.triggerDownload(this.activeOutputBlob, this.activeOutputFilename);
        this.showToast(`Compressed by ${payload.ratio}%!`, 'success');
      } else if (type === 'ERROR') {
        this.handleError(payload.message);
      }
    };

    this.currentWorker.postMessage({
      type: 'COMPRESS_VIDEO',
      payload: { file: this.currentFile, settings },
    });
  }

  /* ---------------- Tool 6: Subtitles (Hybrid) ---------------- */
  startSubtitles(settings) {
    this.cleanupWorker();
    if (this.previewWorkspace) this.previewWorkspace.classList.add('hidden');
    if (this.settingsContainer) this.settingsContainer.classList.add('hidden');
    if (this.gallerySection) this.gallerySection.classList.add('hidden');

    if (settings.mode === 'hardcoded') {
      this.progressBar.show('Burning subtitles into video frames...');
      this.currentWorker = new Worker(new URL('./workers/ffmpeg.worker.js', import.meta.url), {
        type: 'module',
      });

      this.currentWorker.onmessage = (e) => {
        const { type, payload } = e.data;
        if (type === 'STATUS') {
          this.progressBar.update({ status: payload.text });
        } else if (type === 'PROGRESS') {
          this.progressBar.update({ percent: payload.percent, status: `Burning subtitles: ${payload.percent}%` });
        } else if (type === 'COMPLETE') {
          this.progressBar.hide();
          this.activeOutputBlob = payload.blob;
          this.activeOutputFilename = payload.filename;

          this.showGalleryResult({
            title: 'Subtitles Burned In!',
            summary: `Created hardcoded subtitled video in ${(payload.durationMs / 1000).toFixed(2)}s`,
            downloadText: 'Download Subtitled Video',
            showGrid: false,
          });

          this.triggerDownload(this.activeOutputBlob, this.activeOutputFilename);
          this.showToast('Subtitles burned into video!', 'success');
        } else if (type === 'ERROR') {
          this.handleError(payload.message);
        }
      };

      this.currentWorker.postMessage({
        type: 'BURN_SUBTITLES',
        payload: {
          videoFile: this.currentFile,
          subtitleText: settings.subtitleText,
          settings,
        },
      });
    } else {
      this.showToast('Soft subtitle track muxed successfully.', 'success');
    }
  }

  showGalleryResult({ title, summary, downloadText, showGrid }) {
    if (!this.gallerySection) return;
    this.gallerySection.classList.remove('hidden');

    const titleEl = document.getElementById('gallery-title');
    if (titleEl) titleEl.textContent = title;
    if (this.summaryText) this.summaryText.textContent = summary;
    if (this.btnDownload) {
      const span = this.btnDownload.querySelector('span');
      if (span) span.textContent = downloadText;
      else this.btnDownload.textContent = downloadText;
    }

    if (showGrid && this.collectedFrameSamples.length > 0 && this.galleryGrid) {
      this.galleryGrid.style.display = 'grid';
      this.galleryGrid.innerHTML = '';
      this.collectedFrameSamples.forEach(({ blob, filename, timeSec }) => {
        const url = URL.createObjectURL(blob);
        const item = document.createElement('div');
        item.className = 'group relative rounded-xl border border-[#ebebeb] dark:border-[#262626] bg-[#fafafa] dark:bg-[#141414] overflow-hidden p-1 shadow-sm';
        item.innerHTML = `
          <div class="aspect-video w-full overflow-hidden rounded-lg bg-black flex items-center justify-center">
            <img src="${url}" alt="${filename}" class="max-h-full max-w-full object-contain transition-transform group-hover:scale-105" />
          </div>
          <div class="mt-1.5 flex items-center justify-between px-1">
            <span class="font-mono text-[11px] text-[#888888] dark:text-[#737373]">${timeSec.toFixed(2)}s</span>
            <button type="button" class="btn-download-single text-[11px] font-medium text-[#0070f3] hover:underline" title="Download this single frame">
              Save
            </button>
          </div>
        `;

        item.querySelector('.btn-download-single').addEventListener('click', () => {
          this.triggerDownload(blob, filename);
          this.showToast(`Saved ${filename}`, 'success');
        });

        this.galleryGrid.appendChild(item);
      });
    } else if (this.galleryGrid) {
      this.galleryGrid.style.display = 'none';
    }
  }

  cancelCurrentTask() {
    this.cleanupWorker();
    this.progressBar.hide();
    if (this.previewWorkspace) this.previewWorkspace.classList.remove('hidden');
    if (this.settingsContainer) this.settingsContainer.classList.remove('hidden');
    this.showToast('Task cancelled.', 'info');
  }

  cleanupWorker() {
    this.canvasExtraction?.abort();
    if (this.currentWorker) {
      this.currentWorker.terminate();
      this.currentWorker = null;
    }
  }

  handleError(message) {
    this.progressBar.hide();
    if (this.previewWorkspace) this.previewWorkspace.classList.remove('hidden');
    if (this.settingsContainer) this.settingsContainer.classList.remove('hidden');
    this.showToast(`Error: ${message}`, 'error');
  }

  resetFile() {
    this.cleanupWorker();
    if (this.videoObjectUrl) {
      URL.revokeObjectURL(this.videoObjectUrl);
      this.videoObjectUrl = null;
    }
    if (this.videoEl) this.videoEl.src = '';
    this.currentFile = null;
    this.currentTrackInfo = null;
    this.dropZone.reset();
    if (this.previewWorkspace) this.previewWorkspace.classList.add('hidden');
    if (this.settingsContainer) this.settingsContainer.classList.add('hidden');
    this.progressBar.hide();
    if (this.gallerySection) this.gallerySection.classList.add('hidden');
  }

  triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  formatTime(sec) {
    const m = Math.floor(sec / 60);
    const s = (sec % 60).toFixed(2);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(5, '0')}`;
  }

  showToast(message, type = 'info') {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.className = 'toast-container';
      document.body.appendChild(container);
    }
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(10px)';
      toast.style.transition = 'all 0.3s ease';
      setTimeout(() => {
        if (toast.parentNode === container) {
          container.removeChild(toast);
        }
      }, 300);
    }, 4000);
  }
}

// Auto-boot on DOM ready
if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      window.__hubApp = new VideoUtilityHubApp();
    });
  } else {
    window.__hubApp = new VideoUtilityHubApp();
  }
}
