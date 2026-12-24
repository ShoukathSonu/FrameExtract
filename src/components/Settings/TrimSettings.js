/**
 * TrimSettings Component (Tool 3: Lossless Trimmer)
 * Bidirectional Slider + HH:MM:SS Time inputs for start and end times.
 */
export class TrimSettings {
  constructor(container, { onAction }) {
    this.container = container;
    this.onAction = onAction;
    this.trackInfo = null;
    this.state = {
      startTimeSec: 0,
      endTimeSec: 10,
    };
  }

  render(trackInfo) {
    this.trackInfo = trackInfo;
    const duration = Math.max(1, trackInfo?.durationSec || 10);
    this.state.startTimeSec = 0;
    this.state.endTimeSec = Math.min(duration, 10);

    const formattedStart = this.formatHHMMSS(this.state.startTimeSec);
    const formattedEnd = this.formatHHMMSS(this.state.endTimeSec);
    const clipDur = (this.state.endTimeSec - this.state.startTimeSec).toFixed(1);

    this.container.innerHTML = `
      <div class="rounded-2xl border border-[#ebebeb] dark:border-[#262626] bg-white dark:bg-[#121212] p-5 sm:p-7 shadow-stack-2">
        <div class="flex items-center justify-between pb-4 border-b border-[#ebebeb] dark:border-[#262626] mb-6">
          <div class="flex items-center gap-2.5">
            <span class="text-xl">✂️</span>
            <div>
              <h3 class="font-sans text-[17px] font-semibold text-[#171717] dark:text-white">Lossless Video Trimmer</h3>
              <p class="text-[12px] text-[#888888] dark:text-[#737373]">Slices MP4 container at keyframes with 100% original quality in seconds</p>
            </div>
          </div>
          <span class="rounded-full bg-[#00dfd8]/10 border border-[#00dfd8]/30 px-2.5 py-1 text-[11px] font-mono font-bold text-[#0761d1] dark:text-[#00dfd8]">
            Zero Re-encoding
          </span>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
          
          <!-- Start Time (Slider + HH:MM:SS Input) -->
          <div class="space-y-2">
            <div class="flex items-center justify-between">
              <label class="font-sans text-[13px] font-medium text-[#171717] dark:text-[#ededed]">Start Time (HH:MM:SS)</label>
              <span class="font-mono text-[11px] text-[#888888] dark:text-[#737373]">Min: 00:00:00.0</span>
            </div>

            <div class="flex items-center gap-2">
              <input
                type="text"
                id="trim-time-input-start"
                value="${formattedStart}"
                placeholder="00:00:00.0"
                class="w-36 font-mono text-[13px] font-semibold rounded-lg border border-[#ebebeb] dark:border-[#262626] bg-[#fafafa] dark:bg-[#141414] px-3 py-2 text-[#171717] dark:text-white focus:outline-none focus:border-[#171717] dark:focus:border-white transition-colors"
              />
              <span class="text-[12px] font-mono text-[#888888] dark:text-[#737373]" id="trim-start-sec-display">(${this.state.startTimeSec.toFixed(1)}s)</span>
            </div>

            <input
              type="range"
              id="trim-slider-start"
              min="0"
              max="${duration}"
              value="${this.state.startTimeSec}"
              step="0.1"
              class="w-full h-2 rounded-lg bg-[#ebebeb] dark:bg-[#262626] accent-[#171717] dark:accent-white cursor-pointer"
            />
          </div>

          <!-- End Time (Slider + HH:MM:SS Input) -->
          <div class="space-y-2">
            <div class="flex items-center justify-between">
              <label class="font-sans text-[13px] font-medium text-[#171717] dark:text-[#ededed]">End Time (HH:MM:SS)</label>
              <span class="font-mono text-[11px] text-[#888888] dark:text-[#737373]">Video Total: ${this.formatHHMMSS(duration)}</span>
            </div>

            <div class="flex items-center gap-2">
              <input
                type="text"
                id="trim-time-input-end"
                value="${formattedEnd}"
                placeholder="00:00:10.0"
                class="w-36 font-mono text-[13px] font-semibold rounded-lg border border-[#ebebeb] dark:border-[#262626] bg-[#fafafa] dark:bg-[#141414] px-3 py-2 text-[#171717] dark:text-white focus:outline-none focus:border-[#171717] dark:focus:border-white transition-colors"
              />
              <span class="text-[12px] font-mono text-[#888888] dark:text-[#737373]" id="trim-end-sec-display">(${this.state.endTimeSec.toFixed(1)}s)</span>
            </div>

            <input
              type="range"
              id="trim-slider-end"
              min="0"
              max="${duration}"
              value="${this.state.endTimeSec}"
              step="0.1"
              class="w-full h-2 rounded-lg bg-[#ebebeb] dark:bg-[#262626] accent-[#171717] dark:accent-white cursor-pointer"
            />
          </div>

        </div>

        <!-- Duration Summary Row -->
        <div class="mt-5 rounded-lg border border-[#ebebeb] dark:border-[#262626] bg-[#fafafa] dark:bg-[#141414] px-4 py-3 flex items-center justify-between">
          <span class="text-[13px] text-[#4d4d4d] dark:text-[#a1a1a1]">Selected Trimmed Clip Length:</span>
          <span class="font-mono text-[14px] font-bold text-[#171717] dark:text-white" id="trim-dur-val">${clipDur}s</span>
        </div>

        <div class="mt-6 pt-5 border-t border-[#ebebeb] dark:border-[#262626] flex justify-end">
          <button id="btn-run-trim" type="button" class="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#171717] dark:bg-white px-7 text-[14px] font-medium text-white dark:text-black shadow-sm transition-transform hover:opacity-90 active:scale-95">
            <span>✂️</span>
            <span>Cut &amp; Export Lossless MP4</span>
          </button>
        </div>
      </div>
    `;

    this.bindEvents(duration);
  }

  bindEvents(duration) {
    const sStart = this.container.querySelector('#trim-slider-start');
    const inputStart = this.container.querySelector('#trim-time-input-start');
    const startSecDisplay = this.container.querySelector('#trim-start-sec-display');

    const sEnd = this.container.querySelector('#trim-slider-end');
    const inputEnd = this.container.querySelector('#trim-time-input-end');
    const endSecDisplay = this.container.querySelector('#trim-end-sec-display');

    const tDur = this.container.querySelector('#trim-dur-val');

    const updateDuration = () => {
      let st = this.state.startTimeSec;
      let en = this.state.endTimeSec;

      if (st > en) {
        en = Math.min(duration, st + 1);
        this.state.endTimeSec = en;
        if (sEnd) sEnd.value = en;
        if (inputEnd) inputEnd.value = this.formatHHMMSS(en);
        if (endSecDisplay) endSecDisplay.textContent = `(${en.toFixed(1)}s)`;
      }

      const dur = Math.max(0.1, en - st);
      if (tDur) tDur.textContent = `${dur.toFixed(1)}s`;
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
        const parsedSec = this.parseHHMMSS(inputStart.value, duration);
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
        const parsedSec = this.parseHHMMSS(inputEnd.value, duration);
        this.state.endTimeSec = parsedSec;
        if (sEnd) sEnd.value = parsedSec;
        if (endSecDisplay) endSecDisplay.textContent = `(${parsedSec.toFixed(1)}s)`;
        updateDuration();
      });

      inputEnd.addEventListener('blur', () => {
        inputEnd.value = this.formatHHMMSS(this.state.endTimeSec);
      });
    }

    const runBtn = this.container.querySelector('#btn-run-trim');
    if (runBtn) {
      runBtn.addEventListener('click', () => {
        if (this.onAction) {
          this.onAction({ ...this.state });
        }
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
