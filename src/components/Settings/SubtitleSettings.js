/**
 * SubtitleSettings Component (Tool 6: Subtitle Tool - Hybrid)
 */
export class SubtitleSettings {
  constructor(container, { onAction }) {
    this.container = container;
    this.onAction = onAction;
    this.subtitleFile = null;
    this.subtitleText = '';
    this.state = {
      mode: 'hardcoded',
      fontSize: 24,
      fontColor: 'white',
    };
  }

  render(trackInfo) {
    this.container.innerHTML = `
      <div class="rounded-2xl border border-[#ebebeb] dark:border-[#262626] bg-white dark:bg-[#121212] p-5 sm:p-7 shadow-stack-2">
        <div class="flex items-center justify-between pb-4 border-b border-[#ebebeb] dark:border-[#262626] mb-6">
          <div class="flex items-center gap-2.5">
            <span class="text-xl">💬</span>
            <div>
              <h3 class="font-sans text-[17px] font-semibold text-[#171717] dark:text-white">Subtitle Tool (Soft &amp; Hardcoded)</h3>
              <p class="text-[12px] text-[#888888] dark:text-[#737373]">Burn subtitles permanently into video pixels or embed soft tracks</p>
            </div>
          </div>
          <span class="rounded-full bg-[#7928ca]/10 border border-[#7928ca]/30 px-2.5 py-1 text-[11px] font-mono font-bold text-[#7928ca] dark:text-[#d8ccf1]">
            Hybrid Pipeline
          </span>
        </div>

        <div class="space-y-4">
          <div>
            <label class="block font-sans text-[13px] font-medium text-[#171717] dark:text-[#ededed] mb-2">Upload Subtitle File (.SRT or .VTT)</label>
            <div id="sub-dropzone" class="rounded-xl border-2 border-dashed border-[#ebebeb] dark:border-[#262626] bg-[#fafafa] dark:bg-[#141414] p-4 text-center cursor-pointer hover:border-[#171717] dark:hover:border-white transition-all">
              <input type="file" id="sub-file-input" accept=".srt,.vtt,text/plain" class="sr-only" />
              <div id="sub-drop-prompt" class="text-[13px] text-[#4d4d4d] dark:text-[#a1a1a1]">
                Drop .srt file here or <span class="font-semibold text-[#0070f3]">Browse</span>
              </div>
              <div id="sub-file-badge" class="hidden flex items-center justify-center gap-2">
                <span id="sub-file-name" class="font-mono text-[13px] font-semibold text-[#171717] dark:text-white">subtitles.srt</span>
                <button type="button" id="btn-remove-sub" class="text-red-500 font-bold text-sm hover:underline">Remove</button>
              </div>
            </div>
          </div>

          <div>
            <label class="block font-sans text-[13px] font-medium text-[#171717] dark:text-[#ededed] mb-2">Subtitle Processing Mode</label>
            <div class="grid grid-cols-2 gap-2" id="sub-mode-chips">
              <button type="button" class="sub-mode-btn active-chip p-3 rounded-lg border text-left transition-all" data-mode="hardcoded">
                <div class="font-sans text-[13px] font-semibold">🔥 Hardcoded Burn-In</div>
                <div class="text-[11px] opacity-70">Burned into video pixels (WASM)</div>
              </button>
              <button type="button" class="sub-mode-btn inactive-chip p-3 rounded-lg border text-left transition-all" data-mode="soft">
                <div class="font-sans text-[13px] font-semibold">⚡ Soft Subtitle Track</div>
                <div class="text-[11px] opacity-70">Muxed text track (Native)</div>
              </button>
            </div>
          </div>
        </div>

        <div class="mt-6 pt-5 border-t border-[#ebebeb] dark:border-[#262626] flex justify-end">
          <button id="btn-run-subtitles" type="button" class="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#171717] dark:bg-white px-7 text-[14px] font-medium text-white dark:text-black shadow-sm transition-transform hover:opacity-90 active:scale-95">
            <span>💬</span>
            <span>Process Subtitled Video</span>
          </button>
        </div>
      </div>
    `;

    this.bindEvents();
  }

  bindEvents() {
    const activeChipClass = 'active-chip bg-[#171717] dark:bg-white text-white dark:text-black border-[#171717] dark:border-white shadow-sm';
    const inactiveChipClass = 'inactive-chip bg-[#fafafa] dark:bg-[#181818] text-[#171717] dark:text-white border-[#ebebeb] dark:border-[#262626] hover:border-[#a1a1a1]';

    const subFileInput = this.container.querySelector('#sub-file-input');
    const subDropzone = this.container.querySelector('#sub-dropzone');
    const subPrompt = this.container.querySelector('#sub-drop-prompt');
    const subBadge = this.container.querySelector('#sub-file-badge');
    const subName = this.container.querySelector('#sub-file-name');
    const btnRemove = this.container.querySelector('#btn-remove-sub');

    if (subDropzone && subFileInput) {
      subDropzone.addEventListener('click', () => subFileInput.click());
    }

    const handleSubFile = (file) => {
      if (!file) return;
      this.subtitleFile = file;
      const reader = new FileReader();
      reader.onload = (e) => {
        this.subtitleText = e.target.result;
        if (subPrompt) subPrompt.classList.add('hidden');
        if (subBadge) subBadge.classList.remove('hidden');
        if (subName) subName.textContent = file.name;
      };
      reader.readAsText(file);
    };

    if (subFileInput) {
      subFileInput.addEventListener('change', (e) => {
        if (e.target.files && e.target.files.length > 0) handleSubFile(e.target.files[0]);
      });
    }

    if (btnRemove) {
      btnRemove.addEventListener('click', (e) => {
        e.stopPropagation();
        this.subtitleFile = null;
        this.subtitleText = '';
        if (subFileInput) subFileInput.value = '';
        if (subBadge) subBadge.classList.add('hidden');
        if (subPrompt) subPrompt.classList.remove('hidden');
      });
    }

    const modeChips = this.container.querySelectorAll('#sub-mode-chips .sub-mode-btn');
    modeChips.forEach((c) => {
      c.className = `sub-mode-btn ${c.dataset.mode === this.state.mode ? activeChipClass : inactiveChipClass} p-3 rounded-lg border text-left transition-all`;
      c.addEventListener('click', () => {
        this.state.mode = c.dataset.mode;
        modeChips.forEach((x) => {
          x.className = `sub-mode-btn ${x.dataset.mode === this.state.mode ? activeChipClass : inactiveChipClass} p-3 rounded-lg border text-left transition-all`;
        });
      });
    });

    const runBtn = this.container.querySelector('#btn-run-subtitles');
    if (runBtn) {
      runBtn.addEventListener('click', () => {
        if (!this.subtitleText && this.state.mode === 'hardcoded') {
          alert('Please upload an .SRT or .VTT subtitle file first.');
          return;
        }
        if (this.onAction) this.onAction({ ...this.state, subtitleText: this.subtitleText });
      });
    }
  }
}
