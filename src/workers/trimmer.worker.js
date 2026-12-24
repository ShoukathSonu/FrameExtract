import { MP4LosslessTrimmer } from '../engines/native/mp4-muxer-trimmer.js';

self.onmessage = async (e) => {
  const { type, payload } = e.data;

  try {
    switch (type) {
      case 'TRIM_VIDEO':
        await handleTrimVideo(payload);
        break;
      default:
        console.warn('Unknown trimmer worker message:', type);
    }
  } catch (err) {
    console.error('Trimmer worker error:', err);
    self.postMessage({
      type: 'ERROR',
      payload: { message: err.message || 'Lossless trimming failed.' },
    });
  }
};

async function handleTrimVideo({ file, settings }) {
  const startTime = performance.now();
  const { startTimeSec = 0, endTimeSec = Infinity } = settings;

  self.postMessage({ type: 'STARTED' });

  const trimmer = new MP4LosslessTrimmer(file);
  const trimmedBlob = await trimmer.trim({
    startTimeSec,
    endTimeSec,
    onProgress: (bytesRead, totalBytes) => {
      const percent = Math.min(99, Math.round((bytesRead / totalBytes) * 100));
      self.postMessage({
        type: 'PROGRESS',
        payload: { percent, bytesRead, totalBytes },
      });
    },
  });

  const durationMs = Math.round(performance.now() - startTime);
  const baseName = file.name.replace(/\.[^/.]+$/, '');
  const outFilename = `${baseName}_trimmed_${startTimeSec.toFixed(1)}s-${endTimeSec.toFixed(1)}s.mp4`;

  self.postMessage({
    type: 'COMPLETE',
    payload: {
      videoBlob: trimmedBlob,
      filename: outFilename,
      durationMs,
      startTimeSec,
      endTimeSec,
    },
  });
}
