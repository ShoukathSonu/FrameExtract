/**
 * FrameSettings Component (Tool 1: Video Frame Extractor)
 * Interactive parameter controls with Tailwind v4 styling.
 */
export class FrameSettings {
  constructor(container, { onAction, onCaptureCurrent, initialSettings = {} }) {
    this.container = container;
    this.onAction = onAction;
    this.onCaptureCurrent = onCaptureCurrent;
    this.trackInfo = null;

    this.state = {
      mode: 'all', // 'all', 'fps', 'interval', 'range', 'current'
      fps: 1,
      interval: 1.0,
      rangeStart: 0,
      rangeEnd: 10,
      format: 'image/png',
      quality: 1.0,
      scale: 1.0,
      ...initialSettings,
    };
  }

  render(trackInfo) {
    this.trackInfo = trackInfo;
    const duration = Math.max(0.1, trackInfo?.durationSec || 10);
    this.state.rangeEnd = duration;

    const width = trackInfo?.width || 1920;
    const height = trackInfo?.height || 1080;

    this.container.innerHTML = `
      <div class="rounded-2xl border border-[#ebebeb] dark:border-[#262626] bg-white dark:bg-[#121212] p-5 sm:p-7 shadow-stack-2">
        
        <!-- Header -->
        <div class="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 pb-4 border-b border-[#ebebeb] dark:border-[#262626] mb-6">
          <div class="flex items-center gap-2.5">
            <span class="text-xl">📸</span>
            <div>
              <h3 class="font-sans text-[17px] font-semibold text-[#171717] dark:text-white">Frame Extraction Parameters</h3>
              <p class="text-[12px] text-[#888888] dark:text-[#737373]">Configure image export format, timing strategy, and output resolution</p>
            </div>
          </div>
          <span class="rounded-full bg-[#00dfd8]/10 border border-[#00dfd8]/30 px-2.5 py-1 text-[11px] font-mono font-bold text-[#0761d1] dark:text-[#00dfd8]">
            WebCodecs + OffscreenCanvas
          </span>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
          
          <!-- Column 1: Strategy -->
          <div class="space-y-4">
            <div>
              <label class="block font-sans text-[13px] font-medium text-[#171717] dark:text-[#ededed] mb-2">Extraction Strategy</label>
              <div class="grid grid-cols-2 gap-2" id="frame-mode-chips">
                <button type="button" class="mode-btn ${this.state.mode === 'all' ? 'active-mode' : 'inactive-mode'} p-3 rounded-xl border text-left transition-all" data-mode="all">
                  <div class="font-sans text-[13px] font-semibold">All Frames</div>
                  <div class="text-[11px] opacity-70">Every frame sequentially</div>
                </button>

                <button type="button" class="mode-btn ${this.state.mode === 'fps' ? 'active-mode' : 'inactive-mode'} p-3 rounded-xl border text-left transition-all" data-mode="fps">
                  <div class="font-sans text-[13px] font-semibold">Framerate (FPS)</div>
                  <div class="text-[11px] opacity-70">e.g. 1 FPS, 5 FPS, 24 FPS</div>
                </button>

                <button type="button" class="mode-btn ${this.state.mode === 'interval' ? 'active-mode' : 'inactive-mode'} p-3 rounded-xl border text-left transition-all" data-mode="interval">
                  <div class="font-sans text-[13px] font-semibold">Time Interval</div>
                  <div class="text-[11px] opacity-70">Every N seconds</div>
                </button>

                <button type="button" class="mode-btn ${this.state.mode === 'range' ? 'active-mode' : 'inactive-mode'} p-3 rounded-xl border text-left transition-all" data-mode="range">
                  <div class="font-sans text-[13px] font-semibold">Time Range</div>
                  <div class="text-[11px] opacity-70">From start to end time</div>
                </button>
              </div>
            </div>

            <!-- Dynamic Input: FPS -->
            <div id="group-frame-fps" class="${this.state.mode === 'fps' ? 'block' : 'hidden'} space-y-2">
              <div class="flex items-center justify-between">
                <label class="font-sans text-[13px] font-medium text-[#171717] dark:text-[#ededed]">Frames Per Second (FPS)</label>
                <span id="fps-val-badge" class="font-mono text-[12px] font-semibold text-[#0070f3] dark:text-[#00dfd8]">${this.state.fps} FPS</span>
              </div>
              <div class="flex items-center gap-2">
                <input type="number" id="frame-input-fps" min="0.1" max="60" step="0.5" value="${this.state.fps}" class="w-24 rounded-lg border border-[#ebebeb] dark:border-[#262626] bg-[#fafafa] dark:bg-[#141414] px-3 py-2 text-[13px] text-[#171717] dark:text-white" />
                <div class="flex gap-1">
                  <button type="button" class="fps-quick-btn rounded-md border border-[#ebebeb] dark:border-[#262626] bg-white dark:bg-[#181818] px-2.5 py-1 text-[11px] font-mono hover:bg-[#fafafa] dark:hover:bg-[#222222]" data-fps="1">1 FPS</button>
                  <button type="button" class="fps-quick-btn rounded-md border border-[#ebebeb] dark:border-[#262626] bg-white dark:bg-[#181818] px-2.5 py-1 text-[11px] font-mono hover:bg-[#fafafa] dark:hover:bg-[#222222]" data-fps="5">5 FPS</button>
                  <button type="button" class="fps-quick-btn rounded-md border border-[#ebebeb] dark:border-[#262626] bg-white dark:bg-[#181818] px-2.5 py-1 text-[11px] font-mono hover:bg-[#fafafa] dark:hover:bg-[#222222]" data-fps="24">24 FPS</button>
                  <button type="button" class="fps-quick-btn rounded-md border border-[#ebebeb] dark:border-[#262626] bg-white dark:bg-[#181818] px-2.5 py-1 text-[11px] font-mono hover:bg-[#fafafa] dark:hover:bg-[#222222]" data-fps="30">30 FPS</button>
                </div>
              </div>
            </div>

            <!-- Dynamic Input: Interval -->
            <div id="group-frame-interval" class="${this.state.mode === 'interval' ? 'block' : 'hidden'} space-y-2">
              <label class="block font-sans text-[13px] font-medium text-[#171717] dark:text-[#ededed]">Extract Frame Every</label>
              <div class="flex items-center gap-2">
                <input type="number" id="frame-input-interval" min="0.1" max="3600" step="0.5" value="${this.state.interval}" class="w-28 rounded-lg border border-[#ebebeb] dark:border-[#262626] bg-[#fafafa] dark:bg-[#141414] px-3 py-2 text-[13px] text-[#171717] dark:text-white" />
                <span class="text-[13px] text-[#888888]">seconds</span>
                <div class="flex gap-1 ml-2">
                  <button type="button" class="interval-quick-btn rounded-md border border-[#ebebeb] dark:border-[#262626] bg-white dark:bg-[#181818] px-2.5 py-1 text-[11px] font-mono hover:bg-[#fafafa] dark:hover:bg-[#222222]" data-val="0.5">0.5s</button>
                  <button type="button" class="interval-quick-btn rounded-md border border-[#ebebeb] dark:border-[#262626] bg-white dark:bg-[#181818] px-2.5 py-1 text-[11px] font-mono hover:bg-[#fafafa] dark:hover:bg-[#222222]" data-val="1">1.0s</button>
                  <button type="button" class="interval-quick-btn rounded-md border border-[#ebebeb] dark:border-[#262626] bg-white dark:bg-[#181818] px-2.5 py-1 text-[11px] font-mono hover:bg-[#fafafa] dark:hover:bg-[#222222]" data-val="2">2.0s</button>
                  <button type="button" class="interval-quick-btn rounded-md border border-[#ebebeb] dark:border-[#262626] bg-white dark:bg-[#181818] px-2.5 py-1 text-[11px] font-mono hover:bg-[#fafafa] dark:hover:bg-[#222222]" data-val="5">5.0s</button>
                </div>
              </div>
            </div>

            <!-- Dynamic Input: Range -->
            <div id="group-frame-range" class="${this.state.mode === 'range' ? 'block' : 'hidden'} space-y-2">
              <label class="block font-sans text-[13px] font-medium text-[#171717] dark:text-[#ededed]">Time Range (Seconds)</label>
              <div class="flex items-center gap-3">
                <div class="flex-1">
                  <span class="text-[11px] text-[#888888]">Start Time (s)</span>
                  <input type="number" id="frame-range-start" min="0" max="${duration}" step="0.1" value="0" class="w-full rounded-lg border border-[#ebebeb] dark:border-[#262626] bg-[#fafafa] dark:bg-[#141414] px-3 py-2 text-[13px] text-[#171717] dark:text-white" />
                </div>
                <span class="pt-4 text-[#888888]">→</span>
                <div class="flex-1">
                  <span class="text-[11px] text-[#888888]">End Time (s)</span>
                  <input type="number" id="frame-range-end" min="0" max="${duration}" step="0.1" value="${duration.toFixed(1)}" class="w-full rounded-lg border border-[#ebebeb] dark:border-[#262626] bg-[#fafafa] dark:bg-[#141414] px-3 py-2 text-[13px] text-[#171717] dark:text-white" />
                </div>
              </div>
            </div>

          </div>

          <!-- Column 2: Format, Quality, Scale -->
          <div class="space-y-4">
            
            <!-- Format -->
            <div>
              <label class="block font-sans text-[13px] font-medium text-[#171717] dark:text-[#ededed] mb-2">Export Image Format</label>
              <div class="grid grid-cols-3 gap-2" id="frame-format-chips">
                <button type="button" class="format-btn active-chip p-2.5 rounded-lg border text-center transition-all text-[13px] font-medium" data-format="image/png">
                  PNG (Lossless)
                </button>
                <button type="button" class="format-btn inactive-chip p-2.5 rounded-lg border text-center transition-all text-[13px] font-medium" data-format="image/jpeg">
                  JPEG
                </button>
                <button type="button" class="format-btn inactive-chip p-2.5 rounded-lg border text-center transition-all text-[13px] font-medium" data-format="image/webp">
                  WebP
                </button>
              </div>
            </div>

            <!-- Quality (For JPEG/WebP) -->
            <div id="frame-quality-group" class="space-y-2">
              <div class="flex items-center justify-between">
                <label class="font-sans text-[13px] font-medium text-[#171717] dark:text-[#ededed]">Compression Quality</label>
                <span id="frame-quality-val" class="font-mono text-[12px] font-semibold text-[#171717] dark:text-white">100%</span>
              </div>
              <input type="range" id="frame-input-quality" min="10" max="100" value="100" step="5" class="w-full h-2 rounded-lg bg-[#ebebeb] dark:bg-[#262626] accent-[#171717] dark:accent-white cursor-pointer" />
            </div>

            <!-- Resolution Scale -->
            <div>
              <div class="flex items-center justify-between mb-2">
                <label class="font-sans text-[13px] font-medium text-[#171717] dark:text-[#ededed]">Resolution Scale</label>
                <span id="frame-res-preview" class="font-mono text-[11px] text-[#888888] dark:text-[#737373]">${width}x${height}</span>
              </div>
              <div class="grid grid-cols-4 gap-2" id="frame-scale-chips">
                <button type="button" class="scale-btn active-chip p-2 rounded-lg border text-center transition-all text-[12px] font-mono font-medium" data-scale="1.0">100%</button>
                <button type="button" class="scale-btn inactive-chip p-2 rounded-lg border text-center transition-all text-[12px] font-mono font-medium" data-scale="0.75">75%</button>
                <button type="button" class="scale-btn inactive-chip p-2 rounded-lg border text-center transition-all text-[12px] font-mono font-medium" data-scale="0.5">50%</button>
                <button type="button" class="scale-btn inactive-chip p-2 rounded-lg border text-center transition-all text-[12px] font-mono font-medium" data-scale="0.25">25%</button>
              </div>
            </div>

          </div>

        </div>

        <!-- Action Row -->
        <div class="mt-6 pt-5 border-t border-[#ebebeb] dark:border-[#262626] flex flex-col sm:flex-row items-center justify-between gap-3">
          <div class="text-[12px] font-mono text-[#888888] dark:text-[#737373]">
            ⚡ Frames are streamed directly to ZIP in local memory
          </div>
          <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full sm:w-auto">
            <button
              id="btn-run-frame-extract"
              type="button"
              class="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#171717] dark:bg-white px-7 text-[14px] font-medium text-white dark:text-black shadow-sm transition-transform hover:opacity-90 active:scale-95"
            >
              <span>📸</span>
              <span>Extract Video Frames (.ZIP)</span>
            </button>
          </div>
        </div>

      </div>
    `;

    this.bindEvents(width, height);
  }

  bindEvents(width, height) {
    const activeModeClass = 'active-mode bg-[#171717] dark:bg-white text-white dark:text-black border-[#171717] dark:border-white shadow-sm';
    const inactiveModeClass = 'inactive-mode bg-[#fafafa] dark:bg-[#181818] text-[#171717] dark:text-white border-[#ebebeb] dark:border-[#262626] hover:border-[#a1a1a1]';

    const activeChipClass = 'active-chip bg-[#171717] dark:bg-white text-white dark:text-black border-[#171717] dark:border-white shadow-sm';
    const inactiveChipClass = 'inactive-chip bg-[#fafafa] dark:bg-[#181818] text-[#171717] dark:text-white border-[#ebebeb] dark:border-[#262626] hover:border-[#a1a1a1]';

    // Strategy Chips
    const modeBtns = this.container.querySelectorAll('#frame-mode-chips .mode-btn');
    const fpsGroup = this.container.querySelector('#group-frame-fps');
    const intervalGroup = this.container.querySelector('#group-frame-interval');
    const rangeGroup = this.container.querySelector('#group-frame-range');

    modeBtns.forEach((btn) => {
      btn.className = `mode-btn ${btn.dataset.mode === this.state.mode ? activeModeClass : inactiveModeClass} p-3 rounded-xl border text-left transition-all`;
      btn.addEventListener('click', () => {
        this.state.mode = btn.dataset.mode;
        modeBtns.forEach((b) => {
          b.className = `mode-btn ${b.dataset.mode === this.state.mode ? activeModeClass : inactiveModeClass} p-3 rounded-xl border text-left transition-all`;
        });

        if (fpsGroup) fpsGroup.className = this.state.mode === 'fps' ? 'block space-y-2' : 'hidden';
        if (intervalGroup) intervalGroup.className = this.state.mode === 'interval' ? 'block space-y-2' : 'hidden';
        if (rangeGroup) rangeGroup.className = this.state.mode === 'range' ? 'block space-y-2' : 'hidden';
      });
    });

    // FPS Quick Buttons & Input
    const fpsInput = this.container.querySelector('#frame-input-fps');
    const fpsBadge = this.container.querySelector('#fps-val-badge');
    if (fpsInput) {
      fpsInput.addEventListener('input', () => {
        this.state.fps = parseFloat(fpsInput.value) || 1;
        if (fpsBadge) fpsBadge.textContent = `${this.state.fps} FPS`;
      });
    }

    const fpsQuickBtns = this.container.querySelectorAll('.fps-quick-btn');
    fpsQuickBtns.forEach((qb) => {
      qb.addEventListener('click', () => {
        const val = parseFloat(qb.dataset.fps);
        this.state.fps = val;
        if (fpsInput) fpsInput.value = val;
        if (fpsBadge) fpsBadge.textContent = `${val} FPS`;
      });
    });

    // Interval Quick Buttons & Input
    const intervalInput = this.container.querySelector('#frame-input-interval');
    if (intervalInput) {
      intervalInput.addEventListener('input', () => {
        this.state.interval = parseFloat(intervalInput.value) || 1;
      });
    }

    const intervalQuickBtns = this.container.querySelectorAll('.interval-quick-btn');
    intervalQuickBtns.forEach((qb) => {
      qb.addEventListener('click', () => {
        const val = parseFloat(qb.dataset.val);
        this.state.interval = val;
        if (intervalInput) intervalInput.value = val;
      });
    });

    // Range Inputs
    const rangeStartInput = this.container.querySelector('#frame-range-start');
    const rangeEndInput = this.container.querySelector('#frame-range-end');
    if (rangeStartInput) {
      rangeStartInput.addEventListener('input', () => {
        this.state.rangeStart = parseFloat(rangeStartInput.value) || 0;
      });
    }
    if (rangeEndInput) {
      rangeEndInput.addEventListener('input', () => {
        this.state.rangeEnd = parseFloat(rangeEndInput.value) || 10;
      });
    }

    // Format Chips
    const formatBtns = this.container.querySelectorAll('#frame-format-chips .format-btn');
    formatBtns.forEach((btn) => {
      btn.className = `format-btn ${btn.dataset.format === this.state.format ? activeChipClass : inactiveChipClass} p-2.5 rounded-lg border text-center transition-all text-[13px] font-medium`;
      btn.addEventListener('click', () => {
        this.state.format = btn.dataset.format;
        formatBtns.forEach((b) => {
          b.className = `format-btn ${b.dataset.format === this.state.format ? activeChipClass : inactiveChipClass} p-2.5 rounded-lg border text-center transition-all text-[13px] font-medium`;
        });
      });
    });

    // Quality Slider
    const qualityInput = this.container.querySelector('#frame-input-quality');
    const qualityVal = this.container.querySelector('#frame-quality-val');
    if (qualityInput) {
      qualityInput.addEventListener('input', () => {
        this.state.quality = parseInt(qualityInput.value, 10) / 100;
        if (qualityVal) qualityVal.textContent = `${qualityInput.value}%`;
      });
    }

    // Scale Chips
    const scaleBtns = this.container.querySelectorAll('#frame-scale-chips .scale-btn');
    const resPreview = this.container.querySelector('#frame-res-preview');
    scaleBtns.forEach((btn) => {
      btn.className = `scale-btn ${parseFloat(btn.dataset.scale) === this.state.scale ? activeChipClass : inactiveChipClass} p-2 rounded-lg border text-center transition-all text-[12px] font-mono font-medium`;
      btn.addEventListener('click', () => {
        const sc = parseFloat(btn.dataset.scale);
        this.state.scale = sc;
        scaleBtns.forEach((b) => {
          b.className = `scale-btn ${parseFloat(b.dataset.scale) === this.state.scale ? activeChipClass : inactiveChipClass} p-2 rounded-lg border text-center transition-all text-[12px] font-mono font-medium`;
        });
        if (resPreview) {
          const rw = Math.round(width * sc);
          const rh = Math.round(height * sc);
          resPreview.textContent = `${rw}x${rh}`;
        }
      });
    });

    // Extract Action
    const runBtn = this.container.querySelector('#btn-run-frame-extract');
    if (runBtn) {
      runBtn.addEventListener('click', () => {
        if (this.onAction) {
          this.onAction({ ...this.state });
        }
      });
    }
  }
}
