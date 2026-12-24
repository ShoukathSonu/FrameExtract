/**
 * AudioSettings Component (Tool 2: Audio Extractor)
 */
export class AudioSettings {
  constructor(container, { onAction }) {
    this.container = container;
    this.onAction = onAction;
    this.state = {
      format: 'aac',
    };
  }

  render(trackInfo) {
    const audioTrack = trackInfo?.audioTrack;
    const channelText = audioTrack ? `${audioTrack.channelCount || 2} Channels (${audioTrack.sampleRate || 48000} Hz)` : 'Original Stereo AAC Stream';

    this.container.innerHTML = `
      <div class="rounded-2xl border border-[#ebebeb] dark:border-[#262626] bg-white dark:bg-[#121212] p-5 sm:p-7 shadow-stack-2">
        <div class="flex items-center justify-between pb-4 border-b border-[#ebebeb] dark:border-[#262626] mb-6">
          <div class="flex items-center gap-2.5">
            <span class="text-xl">🎵</span>
            <div>
              <h3 class="font-sans text-[17px] font-semibold text-[#171717] dark:text-white">Video to Audio Stream Extractor</h3>
              <p class="text-[12px] text-[#888888] dark:text-[#737373]">Lossless zero-CPU native stream demuxing directly from container</p>
            </div>
          </div>
          <span class="rounded-full bg-[#00dfd8]/10 border border-[#00dfd8]/30 px-2.5 py-1 text-[11px] font-mono font-bold text-[#0761d1] dark:text-[#00dfd8]">
            Instant Stream Copy
          </span>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label class="block font-sans text-[13px] font-medium text-[#171717] dark:text-[#ededed] mb-2">Detected Audio Stream</label>
            <div class="rounded-lg border border-[#ebebeb] dark:border-[#262626] bg-[#fafafa] dark:bg-[#141414] p-3 font-mono text-[13px] text-[#171717] dark:text-white">
              ${channelText}
            </div>
          </div>

          <div>
            <label class="block font-sans text-[13px] font-medium text-[#171717] dark:text-[#ededed] mb-2">Output Format</label>
            <div class="grid grid-cols-2 gap-2" id="audio-format-chips">
              <button type="button" class="audio-format-btn active-chip p-3 rounded-lg border text-center font-sans text-[13px] font-medium transition-all" data-format="aac">
                .AAC (Original Stream)
              </button>
              <button type="button" class="audio-format-btn inactive-chip p-3 rounded-lg border text-center font-sans text-[13px] font-medium transition-all" data-format="wav">
                .WAV (Uncompressed PCM)
              </button>
            </div>
          </div>
        </div>

        <div class="mt-6 pt-5 border-t border-[#ebebeb] dark:border-[#262626] flex justify-end">
          <button id="btn-run-audio-extract" type="button" class="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#171717] dark:bg-white px-7 text-[14px] font-medium text-white dark:text-black shadow-sm transition-transform hover:opacity-90 active:scale-95">
            <span>🎵</span>
            <span>Extract Audio Track</span>
          </button>
        </div>
      </div>
    `;

    this.bindEvents();
  }

  bindEvents() {
    const activeChipClass = 'active-chip bg-[#171717] dark:bg-white text-white dark:text-black border-[#171717] dark:border-white shadow-sm';
    const inactiveChipClass = 'inactive-chip bg-[#fafafa] dark:bg-[#181818] text-[#171717] dark:text-white border-[#ebebeb] dark:border-[#262626] hover:border-[#a1a1a1]';

    const chips = this.container.querySelectorAll('#audio-format-chips .audio-format-btn');
    chips.forEach((c) => {
      c.className = `audio-format-btn ${c.dataset.format === this.state.format ? activeChipClass : inactiveChipClass} p-3 rounded-lg border text-center font-sans text-[13px] font-medium transition-all`;
      c.addEventListener('click', () => {
        this.state.format = c.dataset.format;
        chips.forEach((x) => {
          x.className = `audio-format-btn ${x.dataset.format === this.state.format ? activeChipClass : inactiveChipClass} p-3 rounded-lg border text-center font-sans text-[13px] font-medium transition-all`;
        });
      });
    });

    const runBtn = this.container.querySelector('#btn-run-audio-extract');
    if (runBtn) {
      runBtn.addEventListener('click', () => {
        if (this.onAction) this.onAction({ ...this.state });
      });
    }
  }
}
