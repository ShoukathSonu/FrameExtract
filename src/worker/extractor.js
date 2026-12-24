import { MP4Demuxer } from './demuxer.js';
import { VideoFrameDecoder } from './decoder.js';
import { ZipStreamExporter, OPFSExporter } from './exporter.js';

let currentDemuxer = null;
let currentDecoder = null;
let isCancelled = false;

/**
 * Worker message dispatcher
 */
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
        handleCancelExtraction();
        break;

      case 'LIST_OPFS_SESSIONS':
        await handleListOPFSSessions();
        break;

      case 'DELETE_OPFS_SESSION':
        await handleDeleteOPFSSession(payload);
        break;

      case 'EXPORT_OPFS_TO_ZIP':
        await handleExportOPFSToZip(payload);
        break;

      default:
        console.warn('Unknown message type:', type);
    }
  } catch (err) {
    console.error('Worker error processing message:', type, err);
    self.postMessage({
      type: 'ERROR',
      payload: {
        message: err.message || 'An unexpected error occurred during extraction.',
        stack: err.stack,
      },
    });
  }
};

/**
 * Probes the video header to extract metadata quickly without decoding.
 */
async function handleProbeFile({ file }) {
  const demuxer = new MP4Demuxer(file);
  const { trackInfo } = await demuxer.init();
  demuxer.abort();

  self.postMessage({
    type: 'PROBE_COMPLETE',
    payload: {
      trackInfo,
    },
  });
}

/**
 * Cancels the active extraction job and releases decoder resources.
 */
function handleCancelExtraction() {
  isCancelled = true;
  if (currentDemuxer) {
    currentDemuxer.abort();
  }
  if (currentDecoder) {
    currentDecoder.close();
  }
  self.postMessage({ type: 'CANCELLED' });
}

/**
 * Main extraction pipeline coordinating Demuxer -> Decoder -> OffscreenCanvas -> Exporters.
 */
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
    quality = 0.9,
    scale = 1.0,
    exportTarget = 'zip', // 'zip', 'opfs', 'both'
    sessionId = `extract_${Date.now()}`,
  } = settings;

  // Initialize Exporters
  let zipExporter = null;
  let opfsExporter = null;

  if (exportTarget === 'zip' || exportTarget === 'both') {
    zipExporter = new ZipStreamExporter();
  }

  if (exportTarget === 'opfs' || exportTarget === 'both') {
    try {
      opfsExporter = new OPFSExporter(sessionId);
      await opfsExporter.init();
    } catch (e) {
      console.warn('OPFS initialization failed, continuing with ZIP only:', e);
      if (exportTarget === 'opfs') {
        zipExporter = new ZipStreamExporter();
      }
    }
  }

  // Initialize Demuxer
  currentDemuxer = new MP4Demuxer(file);
  const { trackInfo, description } = await currentDemuxer.init();

  if (isCancelled) return;

  // Determine file extension
  const ext = format === 'image/png' ? 'png' : format === 'image/webp' ? 'webp' : 'jpg';

  // Create OffscreenCanvas for rendering
  const initialWidth = Math.max(1, Math.round(trackInfo.width * scale));
  const initialHeight = Math.max(1, Math.round(trackInfo.height * scale));
  const canvas = new OffscreenCanvas(initialWidth, initialHeight);
  const ctx = canvas.getContext('2d', {
    alpha: format === 'image/png',
    desynchronized: true,
    willReadFrequently: false,
  });

  let savedCount = 0;
  let decodedCount = 0;
  let lastSavedTimeSec = -Infinity;
  let lastProgressUpdate = 0;
  let lastSpeedCalcTime = startTime;
  let framesSinceLastSpeedCalc = 0;
  let currentSpeedFps = 0;

  const effectiveDuration = Math.min(trackInfo.durationSec, rangeEnd) - Math.max(0, rangeStart);
  let estimatedTotalToSave = trackInfo.nbSamples || 100;

  if (mode === 'fps') {
    estimatedTotalToSave = Math.max(1, Math.round(effectiveDuration * fps));
  } else if (mode === 'interval') {
    estimatedTotalToSave = Math.max(1, Math.round(effectiveDuration / interval));
  } else if (mode === 'nth') {
    estimatedTotalToSave = Math.max(1, Math.round((trackInfo.nbSamples || 100) / nth));
  }

  // Frame filter helper
  const shouldSaveFrame = (timeSec, frameIdx) => {
    if (timeSec < rangeStart) return false;
    if (timeSec > rangeEnd) return false;

    if (mode === 'all') {
      return true;
    } else if (mode === 'nth') {
      return frameIdx % nth === 0;
    } else if (mode === 'fps') {
      const step = 1 / fps;
      if (lastSavedTimeSec === -Infinity || timeSec >= lastSavedTimeSec + step - 0.005) {
        return true;
      }
      return false;
    } else if (mode === 'interval') {
      if (lastSavedTimeSec === -Infinity || timeSec >= lastSavedTimeSec + interval - 0.005) {
        return true;
      }
      return false;
    }
    return true;
  };

  // Promise queue for serial frame writing to maintain order & bounded memory
  let writeQueue = Promise.resolve();

  // Decoder onFrame handler
  const handleFrame = async (frame) => {
    if (isCancelled) return;

    decodedCount++;
    framesSinceLastSpeedCalc++;

    const timestampUs = frame.timestamp;
    const timeSec = timestampUs / 1_000_000;

    const matchesFilter = shouldSaveFrame(timeSec, decodedCount);

    if (matchesFilter) {
      lastSavedTimeSec = timeSec;
      savedCount++;
      const currentSavedIndex = savedCount;

      // Compute target dimensions
      const targetWidth = Math.max(1, Math.round((frame.displayWidth || trackInfo.width) * scale));
      const targetHeight = Math.max(1, Math.round((frame.displayHeight || trackInfo.height) * scale));

      const bitmap = await createImageBitmap(frame);

      // Convert canvas to Blob
      // Chain to writeQueue to process sequentially without accumulating Blobs
      writeQueue = writeQueue.then(async () => {
        if (isCancelled) {
          try { bitmap.close(); } catch (_) {}
          return;
        }

        if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
          canvas.width = targetWidth;
          canvas.height = targetHeight;
        }

        // Draw onto OffscreenCanvas
        ctx.drawImage(bitmap, 0, 0, targetWidth, targetHeight);
        try { bitmap.close(); } catch (_) {}

        const blob = await canvas.convertToBlob({
          type: format,
          quality: format === 'image/png' ? undefined : quality,
        });

        const paddedIndex = String(currentSavedIndex).padStart(5, '0');
        const filename = `frame_${paddedIndex}_${timeSec.toFixed(3)}s.${ext}`;

        // Stream into ZIP
        if (zipExporter) {
          await zipExporter.addFrame(filename, blob);
        }

        // Save into OPFS
        if (opfsExporter) {
          await opfsExporter.addFrame(filename, blob);
        }

        const now = performance.now();

        // Calculate speed every 500ms
        if (now - lastSpeedCalcTime >= 500) {
          const deltaSec = (now - lastSpeedCalcTime) / 1000;
          currentSpeedFps = Math.round(framesSinceLastSpeedCalc / deltaSec);
          framesSinceLastSpeedCalc = 0;
          lastSpeedCalcTime = now;
        }

        // Send progress and live preview every ~120ms or for the first few frames
        if (now - lastProgressUpdate > 120 || currentSavedIndex <= 3) {
          lastProgressUpdate = now;

          const progressPercent = Math.min(
            99,
            Math.round(
              trackInfo.durationSec > 0
                ? (Math.min(timeSec, trackInfo.durationSec) / trackInfo.durationSec) * 100
                : (decodedCount / (trackInfo.nbSamples || 1)) * 100
            )
          );

          const timeElapsedSec = (now - startTime) / 1000;
          const remainingFrames = Math.max(0, estimatedTotalToSave - currentSavedIndex);
          const etaSec = currentSpeedFps > 0 ? Math.round(remainingFrames / (currentSpeedFps * (estimatedTotalToSave / (trackInfo.nbSamples || 1)))) : null;

          self.postMessage({
            type: 'PROGRESS',
            payload: {
              savedCount: currentSavedIndex,
              decodedCount,
              estimatedTotal: estimatedTotalToSave,
              percent: progressPercent,
              currentTimeSec: timeSec,
              speedFps: currentSpeedFps,
              elapsedSec: Math.round(timeElapsedSec),
              etaSec,
              // Send preview blob for UI
              previewBlob: blob,
              previewFilename: filename,
            },
          });
        }
      });
    }
  };

  // Initialize Decoder
  currentDecoder = new VideoFrameDecoder({
    onFrame: handleFrame,
    onError: (err) => {
      console.error('VideoDecoder error in extractor worker:', err);
      self.postMessage({
        type: 'ERROR',
        payload: { message: `Video decoding error: ${err.message}` },
      });
    },
  });

  await currentDecoder.configure({
    codec: trackInfo.codec,
    codedWidth: trackInfo.width,
    codedHeight: trackInfo.height,
    description,
  });

  self.postMessage({
    type: 'STARTED',
    payload: {
      trackInfo,
      estimatedTotal: estimatedTotalToSave,
    },
  });

  // Start demuxing and feed chunks into decoder
  await currentDemuxer.startDemuxing({
    onChunk: async (chunk) => {
      if (isCancelled) return;
      await currentDecoder.decode(chunk);
    },
    onProgress: (bytesRead, totalBytes) => {
      // Demux progress
    },
  });

  if (isCancelled) return;

  // Flush decoder to ensure all remaining frames are processed
  await currentDecoder.flush();

  // Wait for all queued writes to complete
  await writeQueue;

  if (savedCount === 0) {
    throw new Error('No video frames could be extracted from this file.');
  }

  // Save OPFS metadata
  if (opfsExporter) {
    await opfsExporter.saveMetadata({
      sessionId,
      filename: file.name,
      savedCount,
      decodedCount,
      trackInfo,
      settings,
      timestamp: new Date().toISOString(),
    });
  }

  // Finalize ZIP
  let zipBlob = null;
  if (zipExporter) {
    zipBlob = await zipExporter.finalize();
  }

  const totalTimeMs = Math.round(performance.now() - startTime);

  currentDecoder.close();
  currentDecoder = null;
  currentDemuxer = null;

  self.postMessage({
    type: 'COMPLETE',
    payload: {
      zipBlob,
      opfsSession: opfsExporter ? opfsExporter.getSessionInfo() : null,
      savedCount,
      decodedCount,
      durationMs: totalTimeMs,
      filename: file.name,
    },
  });
}

/**
 * List existing OPFS extraction sessions
 */
async function handleListOPFSSessions() {
  if (!navigator.storage || !navigator.storage.getDirectory) {
    self.postMessage({ type: 'OPFS_SESSIONS_LIST', payload: { sessions: [] } });
    return;
  }

  const root = await navigator.storage.getDirectory();
  const sessions = [];

  for await (const [name, handle] of root.entries()) {
    if (handle.kind === 'directory' && name.startsWith('extract_')) {
      let metadata = null;
      let frameCount = 0;
      try {
        const metaHandle = await handle.getFileHandle('metadata.json');
        const metaFile = await metaHandle.getFile();
        const text = await metaFile.text();
        metadata = JSON.parse(text);
      } catch (_) {}

      // Count files
      for await (const [fileName, fileHandle] of handle.entries()) {
        if (fileName !== 'metadata.json') frameCount++;
      }

      sessions.push({
        id: name,
        frameCount,
        metadata,
      });
    }
  }

  self.postMessage({
    type: 'OPFS_SESSIONS_LIST',
    payload: { sessions },
  });
}

/**
 * Delete an OPFS session
 */
async function handleDeleteOPFSSession({ sessionId }) {
  if (!navigator.storage || !navigator.storage.getDirectory) return;
  const root = await navigator.storage.getDirectory();
  await root.removeEntry(sessionId, { recursive: true });
  await handleListOPFSSessions();
}

/**
 * Zip up an OPFS session on demand
 */
async function handleExportOPFSToZip({ sessionId }) {
  if (!navigator.storage || !navigator.storage.getDirectory) return;
  const root = await navigator.storage.getDirectory();
  const dirHandle = await root.getDirectoryHandle(sessionId);
  const zipExporter = new ZipStreamExporter();

  for await (const [fileName, fileHandle] of dirHandle.entries()) {
    if (fileName.startsWith('frame_')) {
      const file = await fileHandle.getFile();
      await zipExporter.addFrame(fileName, file);
    }
  }

  const zipBlob = await zipExporter.finalize();
  self.postMessage({
    type: 'OPFS_ZIP_EXPORTED',
    payload: { sessionId, zipBlob },
  });
}
