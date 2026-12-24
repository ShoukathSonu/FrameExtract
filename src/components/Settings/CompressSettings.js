/**
 * CompressSettings Component (Tool 5: Video Compressor)
 */
export class CompressSettings {
  constructor(container, { onAction }) {
    this.container = container;
    this.onAction = onAction;
    this.fileSize = 0;
    this.state = {
      crf: 28,
      scale: '720',
      audioBitrate: '128k',
    };
  }

  render(trackInfo, file) {
    this.fileSize = file?.size || 0;

    this.container.innerHTML = `
      <div class="rounded-2xl border border-[#ebebeb] dark:border-[#262626] bg-white dark:bg-[#121212] p-5 sm:p-7 shadow-stack-2">
        <div class="flex items-center justify-between pb-4 border-b border-[#ebebeb] dark:border-[#262626] mb-6">
          <div class="flex items-center gap-2.5">
            <span class="text-xl">🗜️</span>
            <div>
              <h3 class="font-sans text-[17px] font-semibold text-[#171717] dark:text-white">Video Compressor</h3>
              <p class="text-[12px] text-[#888888] dark:text-[#737373]">Smart H.264 Constant Rate Factor (CRF) and Lanczos downscaling</p>
            </div>
          </div>
          <span class="rounded-full bg-[#ff0080]/10 border border-[#ff0080]/30 px-2.5 py-1 text-[11px] font-mono font-bold text-[#eb367f] dark:text-[#ff0080]">
            WASM Engine
          </span>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div class="space-y-4">
            <div>
              <div class="flex items-center justify-between mb-2">
                <label class="font-sans text-[13px] font-medium text-[#171717] dark:text-[#ededed]">Compression Level (CRF: <span id="crf-number-display">${this.state.crf}</span>)</label>
                <span id="crf-desc-display" class="font-mono text-[12px] font-semibold text-[#171717] dark:text-white">Balanced Size &amp; Quality</span>
              </div>
              <input type="range" id="comp-slider-crf" min="18" max="36" value="${this.state.crf}" step="1" class="w-full h-2 rounded-lg bg-[#ebebeb] dark:bg-[#262626] accent-[#171717] dark:accent-white cursor-pointer" />
            </div>
          </div>

          <div class="space-y-4">
            <div>
              <label class="block font-sans text-[13px] font-medium text-[#171717] dark:text-[#ededed] mb-2">Target Resolution</label>
              <div class="grid grid-cols-3 gap-2" id="comp-scale-chips">
                <button type="button" class="comp-scale-btn inactive-chip p-2.5 rounded-lg border text-center font-sans text-[13px] font-medium transition-all" data-scale="original">Original</button>
                <button type="button" class="comp-scale-btn active-chip p-2.5 rounded-lg border text-center font-sans text-[13px] font-medium transition-all" data-scale="720">720p HD</button>
                <button type="button" class="comp-scale-btn inactive-chip p-2.5 rounded-lg border text-center font-sans text-[13px] font-medium transition-all" data-scale="480">480p SD</button>
              </div>
            </div>

            <div>
              <label class="block font-sans text-[13px] font-medium text-[#171717] dark:text-[#ededed] mb-2">Audio Bitrate</label>
              <div class="grid grid-cols-3 gap-2" id="comp-audio-chips">
                <button type="button" class="comp-audio-btn inactive-chip p-2.5 rounded-lg border text-center font-sans text-[13px] font-medium transition-all" data-bitrate="64k">64 kbps</button>
                <button type="button" class="comp-audio-btn active-chip p-2.5 rounded-lg border text-center font-sans text-[13px] font-medium transition-all" data-bitrate="128k">128 kbps</button>
                <button type="button" class="comp-audio-btn inactive-chip p-2.5 rounded-lg border text-center font-sans text-[13px] font-medium transition-all" data-bitrate="192k">192 kbps</button>
              </div>
            </div>
          </div>
        </div>

        <div class="mt-6 pt-5 border-t border-[#ebebeb] dark:border-[#262626] flex justify-end">
          <button id="btn-run-compress" type="button" class="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#171717] dark:bg-white px-7 text-[14px] font-medium text-white dark:text-black shadow-sm transition-transform hover:opacity-90 active:scale-95">
            <span>🗜️</span>
            <span>Compress Video</span>
          </button>
        </div>
      </div>
    `;

    this.bindEvents();
  }

  bindEvents() {
    const activeChipClass = 'active-chip bg-[#171717] dark:bg-white text-white dark:text-black border-[#171717] dark:border-white shadow-sm';
    const inactiveChipClass = 'inactive-chip bg-[#fafafa] dark:bg-[#181818] text-[#171717] dark:text-white border-[#ebebeb] dark:border-[#262626] hover:border-[#a1a1a1]';

    const sCrf = this.container.querySelector('#comp-slider-crf');
    const numDisplay = this.container.querySelector('#crf-number-display');
    const descDisplay = this.container.querySelector('#crf-desc-display');

    if (sCrf) {
      sCrf.addEventListener('input', () => {
        const crf = parseInt(sCrf.value, 10);
        this.state.crf = crf;
        if (numDisplay) numDisplay.textContent = crf;
        if (descDisplay) {
          if (crf <= 22) descDisplay.textContent = 'High Quality (Larger File)';
          else if (crf <= 28) descDisplay.textContent = 'Balanced Size & Quality';
          else descDisplay.textContent = 'Max Compression (Smallest File)';
        }
      });
    }

    const scaleChips = this.container.querySelectorAll('#comp-scale-chips .comp-scale-btn');
    scaleChips.forEach((c) => {
      c.className = `comp-scale-btn ${c.dataset.scale === this.state.scale ? activeChipClass : inactiveChipClass} p-2.5 rounded-lg border text-center font-sans text-[13px] font-medium transition-all`;
      c.addEventListener('click', () => {
        this.state.scale = c.dataset.scale;
        scaleChips.forEach((x) => {
          x.className = `comp-scale-btn ${x.dataset.scale === this.state.scale ? activeChipClass : inactiveChipClass} p-2.5 rounded-lg border text-center font-sans text-[13px] font-medium transition-all`;
        });
      });
    });

    const audioChips = this.container.querySelectorAll('#comp-audio-chips .comp-audio-btn');
    audioChips.forEach((c) => {
      c.className = `comp-audio-btn ${c.dataset.bitrate === this.state.audioBitrate ? activeChipClass : inactiveChipClass} p-2.5 rounded-lg border text-center font-sans text-[13px] font-medium transition-all`;
      c.addEventListener('click', () => {
        this.state.audioBitrate = c.dataset.bitrate;
        audioChips.forEach((x) => {
          x.className = `comp-audio-btn ${x.dataset.bitrate === this.state.audioBitrate ? activeChipClass : inactiveChipClass} p-2.5 rounded-lg border text-center font-sans text-[13px] font-medium transition-all`;
        });
      });
    });

    const runBtn = this.container.querySelector('#btn-run-compress');
    if (runBtn) {
      runBtn.addEventListener('click', () => {
        if (this.onAction) this.onAction({ ...this.state });
      });
    }
  }
}
