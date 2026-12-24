/** Computes sample times lazily; never seeks to the end-of-video sentinel. */
export function frameSamplingPlan(settings, duration, nativeFps) {
  if (!Number.isFinite(duration) || duration <= 0) {
    throw new Error('This browser could not read the video duration.');
  }
  const positive = (value, fallback) => Number.isFinite(value) && value > 0 ? value : fallback;
  const { mode, rangeStart = 0, rangeEnd = Infinity } = settings;
  const start = mode === 'range' ? Math.max(0, rangeStart) : 0;
  const end = mode === 'range' ? Math.min(duration, rangeEnd) : duration;
  const step = mode === 'fps'
    ? 1 / positive(settings.fps, 1)
    : mode === 'interval'
      ? positive(settings.interval, 1)
      : 1 / positive(nativeFps, 30);
  const count = Math.max(0, Math.ceil((end - start) / step - 1e-9));
  if (!Number.isSafeInteger(count)) throw new Error('Invalid frame sampling range.');
  return { start, step, count };
}

/** Installs the listeners before changing video state and always removes them. */
export function waitForVideo(video, event, action, signal, timeoutMs = 15000) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    const finish = (error) => {
      clearTimeout(timer);
      video.removeEventListener(event, success);
      video.removeEventListener('error', failed);
      signal?.removeEventListener('abort', aborted);
      error ? reject(error) : resolve();
    };
    const success = () => finish();
    const failed = () => finish(new Error('This browser cannot decode the selected video.'));
    const aborted = () => finish(signal.reason || new Error('Cancelled.'));
    const timer = setTimeout(() => finish(new Error('The browser timed out while reading the video.')), timeoutMs);
    video.addEventListener(event, success);
    video.addEventListener('error', failed);
    signal?.addEventListener('abort', aborted, { once: true });
    try { action(); } catch (err) { finish(err); }
  });
}
