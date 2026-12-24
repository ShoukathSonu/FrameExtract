/**
 * Navbar Component
 * Connects tool tab switcher without destroying Astro DOM elements.
 */
export class Navbar {
  constructor({ onToolSelect }) {
    this.onToolSelect = onToolSelect;
    this.container = document.getElementById('tool-switcher');
    this.activeTool = this.container?.dataset?.initialTool || 'frame-extract';

    this.tools = [
      { id: 'frame-extract', name: 'Frame Extractor' },
      { id: 'audio-extract', name: 'Audio Ripper' },
      { id: 'trimmer', name: 'Lossless Trimmer' },
      { id: 'gif-maker', name: 'Video to GIF' },
      { id: 'compressor', name: 'Video Compressor' },
      { id: 'subtitles', name: 'Subtitle Tool' },
    ];

    this.initEvents();
  }

  initEvents() {
    if (!this.container) return;

    const tabs = this.container.querySelectorAll('.tool-tab-btn');
    tabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        const toolId = tab.dataset.tool;
        if (toolId) {
          this.selectTool(toolId);
        }
      });
    });

    if (this.activeTool && this.activeTool !== 'frame-extract') {
      this.selectTool(this.activeTool);
    }
  }

  selectTool(toolId) {
    this.activeTool = toolId;
    if (!this.container) return;

    const tabs = this.container.querySelectorAll('.tool-tab-btn');
    tabs.forEach((tab) => {
      const isActive = tab.dataset.tool === toolId;
      if (isActive) {
        tab.classList.add('active', 'bg-[#fafafa]', 'dark:bg-[#1f1f1f]', 'border-[#171717]/10', 'dark:border-white/15', 'text-[#171717]', 'dark:text-white', 'shadow-sm');
        tab.classList.remove('text-[#4d4d4d]', 'dark:text-[#a1a1a1]', 'border-transparent');
      } else {
        tab.classList.remove('active', 'bg-[#fafafa]', 'dark:bg-[#1f1f1f]', 'border-[#171717]/10', 'dark:border-white/15', 'text-[#171717]', 'dark:text-white', 'shadow-sm');
        tab.classList.add('text-[#4d4d4d]', 'dark:text-[#a1a1a1]', 'border-transparent');
      }
    });

    if (this.onToolSelect) {
      this.onToolSelect(toolId);
    }
  }

  getActiveTool() {
    return this.activeTool;
  }
}
