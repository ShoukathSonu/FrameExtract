import { MP4Demuxer } from '../engines/native/mp4box-demuxer.js';
import { VideoFrameDecoder } from '../engines/native/webcodecs-decoder.js';
import { Zip, ZipPassThrough } from 'fflate';

let currentDemuxer = null;
let currentDecoder = null;
let isCancelled = false;

self.onmessage = async (e) => {
  const { type, payload } = e.data;

  try {
    switch (type) {
      case 'PROBE_FILE':
        await handleProbeFile(payload);
        break;
      case 'START_EXTRACTION':
        await handleStartExtraction(payload);
        break;
      case 'CANCEL_EXTRACTION':
        handleCancel();
        break;
      default:
        console.warn('Unknown worker message:', type);
    }
  } catch (err) {
    console.error('Frame extractor worker error:', err);
    self.postMessage({
      type: 'ERROR',
      payload: { message: err.message || 'Frame extraction failed.' },
    });
  }
};

async function handleProbeFile({ file }) {
  const demuxer = new MP4Demuxer(file);
  const { videoTrack, audioTrack } = await demuxer.init();
  demuxer.abort();

  self.postMessage({
    type: 'PROBE_COMPLETE',
    payload: { videoTrack, audioTrack },
  });
}

function handleCancel() {
  isCancelled = true;
  if (currentDemuxer) currentDemuxer.abort();
  if (currentDecoder) currentDecoder.close();
  self.postMessage({ type: 'CANCELLED' });
}

async function handleStartExtraction({ file, settings }) {
  isCancelled = false;
  const startTime = performance.now();

  const {
    mode = 'all',
    fps = 1,
    interval = 1.0,
    nth = 2,
    rangeStart = 0,
    rangeEnd = Infinity,
    format = 'image/jpeg',
    quality = 1.0,
    scale = 1.0,
  } = settings;

  // Streaming ZIP generator (Store Mode for 0% CPU recompression overhead)
  const zipChunks = [];
  let isZipFinalized = false;
  const zip = new Zip((err, chunk, isLast) => {
    if (err) throw err;
    if (chunk && chunk.length > 0) zipChunks.push(chunk);
    if (isLast) isZipFinalized = true;
  });

  currentDemuxer = new MP4Demuxer(file);
  const { videoTrack, description } = await currentDemuxer.init();
  if (isCancelled) return;
  if (!videoTrack) throw new Error('No video track found in file.');

  const ext = format === 'image/png' ? 'png' : format === 'image/webp' ? 'webp' : 'jpg';
  const initialWidth = Math.max(1, Math.round(videoTrack.width * scale));
  const initialHeight = Math.max(1, Math.round(videoTrack.height * scale));
  const canvas = new OffscreenCanvas(initialWidth, initialHeight);
  const ctx = canvas.getContext('2d', { alpha: format === 'image/png', desynchronized: true });

  let savedCount = 0;
  let decodedCount = 0;
  let lastSavedTimeSec = -Infinity;
  let lastProgressTime = 0;
  let lastSpeedCalcTime = startTime;
  let framesSinceLastCalc = 0;
  let currentSpeedFps = 0;

  const effectiveDuration = Math.min(videoTrack.durationSec, rangeEnd) - Math.max(0, rangeStart);
  let estimatedTotal = videoTrack.nbSamples || 100;
  if (mode === 'fps') estimatedTotal = Math.max(1, Math.round(effectiveDuration * fps));
  else if (mode === 'interval') estimatedTotal = Math.max(1, Math.round(effectiveDuration / interval));
  else if (mode === 'nth') estimatedTotal = Math.max(1, Math.round((videoTrack.nbSamples || 100) / nth));

  const shouldSaveFrame = (timeSec, frameIdx) => {
    if (timeSec < rangeStart || timeSec > rangeEnd) return false;
    if (mode === 'all') return true;
    if (mode === 'nth') return frameIdx % nth === 0;
    if (mode === 'fps') {
      const step = 1 / fps;
      return lastSavedTimeSec === -Infinity || timeSec >= lastSavedTimeSec + step - 0.005;
    }
    if (mode === 'interval') {
      return lastSavedTimeSec === -Infinity || timeSec >= lastSavedTimeSec + interval - 0.005;
    }
    return true;
  };

  let writeQueue = Promise.resolve();

  const handleFrame = async (frame) => {
    if (isCancelled) return;

    decodedCount++;
    framesSinceLastCalc++;

    const timeSec = frame.timestamp / 1_000_000;
    const matches = shouldSaveFrame(timeSec, decodedCount);

    if (matches) {
      lastSavedTimeSec = timeSec;
      savedCount++;
      const currentIdx = savedCount;

      const targetWidth = Math.max(1, Math.round((frame.displayWidth || videoTrack.width) * scale));
      const targetHeight = Math.max(1, Math.round((frame.displayHeight || videoTrack.height) * scale));

      const bitmap = await createImageBitmap(frame);

      writeQueue = writeQueue.then(async () => {
        if (isCancelled) {
          try { bitmap.close(); } catch (_) {}
          return;
        }

        if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
          canvas.width = targetWidth;
          canvas.height = targetHeight;
        }

        ctx.drawImage(bitmap, 0, 0, targetWidth, targetHeight);
        try { bitmap.close(); } catch (_) {}

        const blob = await canvas.convertToBlob({
          type: format,
          quality: format === 'image/png' ? undefined : quality,
        });

        const paddedIndex = String(currentIdx).padStart(5, '0');
        const filename = `frame_${paddedIndex}_${timeSec.toFixed(3)}s.${ext}`;

        // Stream into fflate ZIP
        const buffer = await blob.arrayBuffer();
        const zipFile = new ZipPassThrough(filename);
        zip.add(zipFile);
        zipFile.push(new Uint8Array(buffer), true);

        const now = performance.now();
        if (now - lastSpeedCalcTime >= 500) {
          const delta = (now - lastSpeedCalcTime) / 1000;
          currentSpeedFps = Math.round(framesSinceLastCalc / delta);
          framesSinceLastCalc = 0;
          lastSpeedCalcTime = now;
        }

        if (now - lastProgressTime > 100 || currentIdx <= 3) {
          lastProgressTime = now;
          const percent = Math.min(
            99,
            Math.round(
              videoTrack.durationSec > 0
                ? (Math.min(timeSec, videoTrack.durationSec) / videoTrack.durationSec) * 100
                : (decodedCount / (videoTrack.nbSamples || 1)) * 100
            )
          );

          self.postMessage({
            type: 'PROGRESS',
            payload: {
              savedCount: currentIdx,
              decodedCount,
              estimatedTotal,
              percent,
              currentTimeSec: timeSec,
              speedFps: currentSpeedFps,
              elapsedSec: Math.round((now - startTime) / 1000),
              previewBlob: blob,
              previewFilename: filename,
            },
          });
        }
      });
    }
  };

  currentDecoder = new VideoFrameDecoder({
    onFrame: handleFrame,
    onError: (err) => {
      self.postMessage({ type: 'ERROR', payload: { message: err.message } });
    },
  });

  await currentDecoder.configure({
    codec: videoTrack.codec,
    codedWidth: videoTrack.width,
    codedHeight: videoTrack.height,
    description,
  });

  self.postMessage({
    type: 'STARTED',
    payload: { videoTrack, estimatedTotal },
  });

  await currentDemuxer.startVideoDemuxing({
    onChunk: async (chunk) => {
      if (isCancelled) return;
      await currentDecoder.decode(chunk);
    },
  });

  if (isCancelled) return;

  await currentDecoder.flush();
  await writeQueue;

  if (savedCount === 0) {
    throw new Error('No video frames could be extracted from this file.');
  }

  // Finalize ZIP
  zip.end();
  await new Promise((resolve) => {
    const check = () => (isZipFinalized ? resolve() : setTimeout(check, 10));
    check();
  });

  const zipBlob = new Blob(zipChunks, { type: 'application/zip' });
  const totalTimeMs = Math.round(performance.now() - startTime);

  currentDecoder.close();
  currentDecoder = null;
  currentDemuxer = null;

  self.postMessage({
    type: 'COMPLETE',
    payload: {
      zipBlob,
      savedCount,
      decodedCount,
      durationMs: totalTimeMs,
      filename: file.name,
    },
  });
}
