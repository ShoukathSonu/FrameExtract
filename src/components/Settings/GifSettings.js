/**
 * GifSettings Component (Tool 4: Video to GIF Maker)
 * Bidirectional Slider + HH:MM:SS Time inputs for both Start Time and End Time.
 */
export class GifSettings {
  constructor(container, { onAction }) {
    this.container = container;
    this.onAction = onAction;
    this.trackInfo = null;
    this.state = {
      startTimeSec: 0,
      endTimeSec: 5,
      durationSec: 5,
      fps: 15,
      width: 480,
    };
  }

  render(trackInfo) {
    this.trackInfo = trackInfo;
    const totalVideoDur = Math.max(1, trackInfo?.durationSec || 10);
    this.state.startTimeSec = 0;
    this.state.endTimeSec = Math.min(totalVideoDur, 5);
    this.state.durationSec = this.state.endTimeSec - this.state.startTimeSec;

    const formattedStart = this.formatHHMMSS(this.state.startTimeSec);
    const formattedEnd = this.formatHHMMSS(this.state.endTimeSec);

    this.container.innerHTML = `
      <div class="rounded-2xl border border-[#ebebeb] dark:border-[#262626] bg-white dark:bg-[#121212] p-5 sm:p-7 shadow-stack-2">
        <div class="flex items-center justify-between pb-4 border-b border-[#ebebeb] dark:border-[#262626] mb-6">
          <div class="flex items-center gap-2.5">
            <span class="text-xl">🎞️</span>
            <div>
              <h3 class="font-sans text-[17px] font-semibold text-[#171717] dark:text-white">Video to Animated GIF Maker</h3>
              <p class="text-[12px] text-[#888888] dark:text-[#737373]">Two-pass dynamic 256-color palette optimization via WASM FFmpeg</p>
            </div>
          </div>
          <span class="rounded-full bg-[#ff0080]/10 border border-[#ff0080]/30 px-2.5 py-1 text-[11px] font-mono font-bold text-[#eb367f] dark:text-[#ff0080]">
            WASM Engine
          </span>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
          
          <!-- Column 1: Start Time & End Time -->
          <div class="space-y-5">
            
            <!-- Start Time (Slider + HH:MM:SS Input) -->
            <div>
              <div class="flex items-center justify-between mb-1.5">
                <label class="font-sans text-[13px] font-medium text-[#171717] dark:text-[#ededed]">Start Time (HH:MM:SS)</label>
                <span class="font-mono text-[11px] text-[#888888] dark:text-[#737373]">Min: 00:00:00.0</span>
              </div>

              <div class="flex items-center gap-2 mb-2">
                <input
                  type="text"
                  id="gif-time-input-start"
                  value="${formattedStart}"
                  placeholder="00:00:00.0"
                  class="w-36 font-mono text-[13px] font-semibold rounded-lg border border-[#ebebeb] dark:border-[#262626] bg-[#fafafa] dark:bg-[#141414] px-3 py-2 text-[#171717] dark:text-white focus:outline-none focus:border-[#171717] dark:focus:border-white transition-colors"
                />
                <span class="text-[12px] font-mono text-[#888888] dark:text-[#737373]" id="gif-start-sec-display">(${this.state.startTimeSec.toFixed(1)}s)</span>
              </div>

              <input
                type="range"
                id="gif-slider-start"
                min="0"
                max="${totalVideoDur}"
                value="${this.state.startTimeSec}"
                step="0.1"
                class="w-full h-2 rounded-lg bg-[#ebebeb] dark:bg-[#262626] accent-[#171717] dark:accent-white cursor-pointer"
              />
            </div>

            <!-- End Time (Slider + HH:MM:SS Input) -->
            <div>
              <div class="flex items-center justify-between mb-1.5">
                <label class="font-sans text-[13px] font-medium text-[#171717] dark:text-[#ededed]">End Time (HH:MM:SS)</label>
                <span class="font-mono text-[11px] text-[#888888] dark:text-[#737373]">Video Total: ${this.formatHHMMSS(totalVideoDur)}</span>
              </div>

              <div class="flex items-center gap-2 mb-2">
                <input
                  type="text"
                  id="gif-time-input-end"
                  value="${formattedEnd}"
                  placeholder="00:00:05.0"
                  class="w-36 font-mono text-[13px] font-semibold rounded-lg border border-[#ebebeb] dark:border-[#262626] bg-[#fafafa] dark:bg-[#141414] px-3 py-2 text-[#171717] dark:text-white focus:outline-none focus:border-[#171717] dark:focus:border-white transition-colors"
                />
                <span class="text-[12px] font-mono text-[#888888] dark:text-[#737373]" id="gif-end-sec-display">(${this.state.endTimeSec.toFixed(1)}s)</span>
              </div>

              <input
                type="range"
                id="gif-slider-end"
                min="0"
                max="${totalVideoDur}"
                value="${this.state.endTimeSec}"
                step="0.1"
                class="w-full h-2 rounded-lg bg-[#ebebeb] dark:bg-[#262626] accent-[#171717] dark:accent-white cursor-pointer"
              />
            </div>

            <!-- Live Calculated Duration Badge -->
            <div class="rounded-lg border border-[#ebebeb] dark:border-[#262626] bg-[#fafafa] dark:bg-[#141414] px-3.5 py-2.5 flex items-center justify-between">
              <span class="text-[12px] text-[#4d4d4d] dark:text-[#a1a1a1]">Selected GIF Duration:</span>
              <span class="font-mono text-[13px] font-bold text-[#171717] dark:text-white" id="gif-dur-val">${this.state.durationSec.toFixed(1)}s</span>
            </div>

          </div>

          <!-- Column 2: Framerate & Resolution -->
          <div class="space-y-4">
            <div>
              <label class="block font-sans text-[13px] font-medium text-[#171717] dark:text-[#ededed] mb-2">GIF Framerate</label>
              <div class="grid grid-cols-3 gap-2" id="gif-fps-chips">
                <button type="button" class="gif-fps-btn inactive-chip p-2.5 rounded-lg border text-center font-sans text-[13px] font-medium transition-all" data-fps="10">10 FPS</button>
                <button type="button" class="gif-fps-btn active-chip p-2.5 rounded-lg border text-center font-sans text-[13px] font-medium transition-all" data-fps="15">15 FPS</button>
                <button type="button" class="gif-fps-btn inactive-chip p-2.5 rounded-lg border text-center font-sans text-[13px] font-medium transition-all" data-fps="24">24 FPS</button>
              </div>
            </div>

            <div>
              <label class="block font-sans text-[13px] font-medium text-[#171717] dark:text-[#ededed] mb-2">Resolution Width</label>
              <div class="grid grid-cols-3 gap-2" id="gif-width-chips">
                <button type="button" class="gif-width-btn inactive-chip p-2.5 rounded-lg border text-center font-sans text-[13px] font-medium transition-all" data-width="320">320px</button>
                <button type="button" class="gif-width-btn active-chip p-2.5 rounded-lg border text-center font-sans text-[13px] font-medium transition-all" data-width="480">480px</button>
                <button type="button" class="gif-width-btn inactive-chip p-2.5 rounded-lg border text-center font-sans text-[13px] font-medium transition-all" data-width="640">640px</button>
              </div>
            </div>

            <div class="text-[11px] text-[#888888] dark:text-[#737373] space-y-1 pt-2">
              <div>💡 <strong>Tip:</strong> Keep GIF length between 1–15 seconds for fast loading and optimal file sizes.</div>
            </div>
          </div>

        </div>

        <div class="mt-6 pt-5 border-t border-[#ebebeb] dark:border-[#262626] flex justify-end">
          <button id="btn-run-gif" type="button" class="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#171717] dark:bg-white px-7 text-[14px] font-medium text-white dark:text-black shadow-sm transition-transform hover:opacity-90 active:scale-95">
            <span>🎞️</span>
            <span>Generate Animated GIF</span>
          </button>
        </div>
      </div>
    `;

    this.bindEvents(totalVideoDur);
  }

  bindEvents(totalVideoDur) {
    const activeChipClass = 'active-chip bg-[#171717] dark:bg-white text-white dark:text-black border-[#171717] dark:border-white shadow-sm';
    const inactiveChipClass = 'inactive-chip bg-[#fafafa] dark:bg-[#181818] text-[#171717] dark:text-white border-[#ebebeb] dark:border-[#262626] hover:border-[#a1a1a1]';

    // Start Time elements
    const sStart = this.container.querySelector('#gif-slider-start');
    const inputStart = this.container.querySelector('#gif-time-input-start');
    const startSecDisplay = this.container.querySelector('#gif-start-sec-display');

    // End Time elements
    const sEnd = this.container.querySelector('#gif-slider-end');
    const inputEnd = this.container.querySelector('#gif-time-input-end');
    const endSecDisplay = this.container.querySelector('#gif-end-sec-display');

    // Duration display
    const vDur = this.container.querySelector('#gif-dur-val');

    const updateDuration = () => {
      let st = this.state.startTimeSec;
      let en = this.state.endTimeSec;

      if (st > en) {
        en = Math.min(totalVideoDur, st + 1);
        this.state.endTimeSec = en;
        if (sEnd) sEnd.value = en;
        if (inputEnd) inputEnd.value = this.formatHHMMSS(en);
        if (endSecDisplay) endSecDisplay.textContent = `(${en.toFixed(1)}s)`;
      }

      this.state.durationSec = Math.max(0.1, en - st);
      if (vDur) vDur.textContent = `${this.state.durationSec.toFixed(1)}s`;
    };

    // Start Slider -> Text
    if (sStart) {
      sStart.addEventListener('input', () => {
        const val = parseFloat(sStart.value) || 0;
        this.state.startTimeSec = val;
        if (inputStart) inputStart.value = this.formatHHMMSS(val);
        if (startSecDisplay) startSecDisplay.textContent = `(${val.toFixed(1)}s)`;
        updateDuration();
      });
    }

    // Start Text -> Slider
    if (inputStart) {
      inputStart.addEventListener('input', () => {
        const parsedSec = this.parseHHMMSS(inputStart.value, totalVideoDur);
        this.state.startTimeSec = parsedSec;
        if (sStart) sStart.value = parsedSec;
        if (startSecDisplay) startSecDisplay.textContent = `(${parsedSec.toFixed(1)}s)`;
        updateDuration();
      });

      inputStart.addEventListener('blur', () => {
        inputStart.value = this.formatHHMMSS(this.state.startTimeSec);
      });
    }

    // End Slider -> Text
    if (sEnd) {
      sEnd.addEventListener('input', () => {
        const val = parseFloat(sEnd.value) || 0;
        this.state.endTimeSec = val;
        if (inputEnd) inputEnd.value = this.formatHHMMSS(val);
        if (endSecDisplay) endSecDisplay.textContent = `(${val.toFixed(1)}s)`;
        updateDuration();
      });
    }

    // End Text -> Slider
    if (inputEnd) {
      inputEnd.addEventListener('input', () => {
        const parsedSec = this.parseHHMMSS(inputEnd.value, totalVideoDur);
        this.state.endTimeSec = parsedSec;
        if (sEnd) sEnd.value = parsedSec;
        if (endSecDisplay) endSecDisplay.textContent = `(${parsedSec.toFixed(1)}s)`;
        updateDuration();
      });

      inputEnd.addEventListener('blur', () => {
        inputEnd.value = this.formatHHMMSS(this.state.endTimeSec);
      });
    }

    // Framerate chips
    const fpsChips = this.container.querySelectorAll('#gif-fps-chips .gif-fps-btn');
    fpsChips.forEach((c) => {
      c.className = `gif-fps-btn ${parseInt(c.dataset.fps, 10) === this.state.fps ? activeChipClass : inactiveChipClass} p-2.5 rounded-lg border text-center font-sans text-[13px] font-medium transition-all`;
      c.addEventListener('click', () => {
        this.state.fps = parseInt(c.dataset.fps, 10);
        fpsChips.forEach((x) => {
          x.className = `gif-fps-btn ${parseInt(x.dataset.fps, 10) === this.state.fps ? activeChipClass : inactiveChipClass} p-2.5 rounded-lg border text-center font-sans text-[13px] font-medium transition-all`;
        });
      });
    });

    // Resolution width chips
    const widthChips = this.container.querySelectorAll('#gif-width-chips .gif-width-btn');
    widthChips.forEach((c) => {
      c.className = `gif-width-btn ${parseInt(c.dataset.width, 10) === this.state.width ? activeChipClass : inactiveChipClass} p-2.5 rounded-lg border text-center font-sans text-[13px] font-medium transition-all`;
      c.addEventListener('click', () => {
        this.state.width = parseInt(c.dataset.width, 10);
        widthChips.forEach((x) => {
          x.className = `gif-width-btn ${parseInt(x.dataset.width, 10) === this.state.width ? activeChipClass : inactiveChipClass} p-2.5 rounded-lg border text-center font-sans text-[13px] font-medium transition-all`;
        });
      });
    });

    // Action button
    const runBtn = this.container.querySelector('#btn-run-gif');
    if (runBtn) {
      runBtn.addEventListener('click', () => {
        if (this.onAction) this.onAction({ ...this.state });
      });
    }
  }

  formatHHMMSS(seconds) {
    const s = Math.max(0, seconds || 0);
    const hrs = Math.floor(s / 3600);
    const mins = Math.floor((s % 3600) / 60);
    const secs = (s % 60).toFixed(1);
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(4, '0')}`;
  }

  parseHHMMSS(str, maxSec = Infinity) {
    if (!str) return 0;
    const parts = str.trim().split(':').map((p) => parseFloat(p));
    let totalSec = 0;
    if (parts.length === 3) {
      totalSec = (parts[0] || 0) * 3600 + (parts[1] || 0) * 60 + (parts[2] || 0);
    } else if (parts.length === 2) {
      totalSec = (parts[0] || 0) * 60 + (parts[1] || 0);
    } else if (parts.length === 1) {
      totalSec = parts[0] || 0;
    }
    if (isNaN(totalSec) || totalSec < 0) return 0;
    return Math.min(totalSec, maxSec);
  }
}
