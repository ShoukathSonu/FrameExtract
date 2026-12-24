/**
 * Lazy-loaded FFmpeg WASM Engine Loader (Tier 2 Engine)
 * Strictly dynamic: 0KB initial page weight, loaded ONLY on user demand.
 */

let ffmpegInstance = null;
let isLoaded = false;
let loadPromise = null;

const CORE_VERSION = '0.12.6';
const CORE_BASE_URL = `https://unpkg.com/@ffmpeg/core@${CORE_VERSION}/dist/esm`;

/**
 * Dynamically imports and loads FFmpeg WASM.
 * @param {Function} onLog - Log callback
 * @param {Function} onProgress - Progress callback
 */
export async function getFFmpegInstance({ onLog, onProgress } = {}) {
  if (isLoaded && ffmpegInstance) {
    return ffmpegInstance;
  }

  if (loadPromise) {
    return loadPromise;
  }

  loadPromise = (async () => {
    // Dynamic import to avoid bundling in main bundle
    const { FFmpeg } = await import('@ffmpeg/ffmpeg');
    const { toBlobURL } = await import('@ffmpeg/util');

    const ffmpeg = new FFmpeg();

    if (onLog) {
      ffmpeg.on('log', ({ message }) => onLog(message));
    }

    if (onProgress) {
      ffmpeg.on('progress', ({ progress, time }) => {
        onProgress({ progress: Math.round(progress * 100), time });
      });
    }

    // Load multi-threaded or single-threaded core
    const coreURL = await toBlobURL(`${CORE_BASE_URL}/ffmpeg-core.js`, 'text/javascript');
    const wasmURL = await toBlobURL(`${CORE_BASE_URL}/ffmpeg-core.wasm`, 'application/wasm');

    await ffmpeg.load({
      coreURL,
      wasmURL,
    });

    ffmpegInstance = ffmpeg;
    isLoaded = true;
    return ffmpegInstance;
  })();

  return loadPromise;
}

/**
 * Checks if FFmpeg is already loaded in memory
 */
export function isFFmpegLoaded() {
  return isLoaded;
}
