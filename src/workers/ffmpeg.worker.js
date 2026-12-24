import { getFFmpegInstance } from '../engines/wasm/ffmpeg-loader.js';

self.onmessage = async (e) => {
  const { type, payload } = e.data;

  try {
    switch (type) {
      case 'MAKE_GIF':
        await handleMakeGif(payload);
        break;
      case 'COMPRESS_VIDEO':
        await handleCompressVideo(payload);
        break;
      case 'BURN_SUBTITLES':
        await handleBurnSubtitles(payload);
        break;
      default:
        console.warn('Unknown FFmpeg worker task:', type);
    }
  } catch (err) {
    console.error('FFmpeg worker error:', err);
    self.postMessage({
      type: 'ERROR',
      payload: { message: err.message || 'WASM processing failed.' },
    });
  }
};

async function getReadyFFmpeg() {
  self.postMessage({ type: 'STATUS', payload: { text: 'Loading FFmpeg WASM Core...' } });

  const ffmpeg = await getFFmpegInstance({
    onLog: (msg) => {
      // Internal logs
    },
    onProgress: ({ progress }) => {
      self.postMessage({
        type: 'PROGRESS',
        payload: { percent: Math.min(100, progress) },
      });
    },
  });

  return ffmpeg;
}

/**
 * Tool 4: Video to GIF Maker
 */
async function handleMakeGif({ file, settings }) {
  const startTime = performance.now();
  const {
    startTimeSec = 0,
    durationSec = 5,
    fps = 15,
    width = 480,
  } = settings;

  const ffmpeg = await getReadyFFmpeg();
  const { fetchFile } = await import('@ffmpeg/util');

  self.postMessage({ type: 'STATUS', payload: { text: 'Writing input file to WASM memory...' } });
  const fileData = await fetchFile(file);
  await ffmpeg.writeFile('input.mp4', fileData);

  self.postMessage({ type: 'STATUS', payload: { text: 'Generating two-pass optimized GIF...' } });

  // Two-pass palette generation + palette utilization for crisp GIF quality
  const filterGraph = `fps=${fps},scale=${width}:-1:flags=lanczos,split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse`;

  await ffmpeg.exec([
    '-ss', String(startTimeSec),
    '-t', String(durationSec),
    '-i', 'input.mp4',
    '-vf', filterGraph,
    '-y',
    'output.gif',
  ]);

  const outputData = await ffmpeg.readFile('output.gif');
  const gifBlob = new Blob([outputData.buffer], { type: 'image/gif' });

  // Cleanup virtual files
  await ffmpeg.deleteFile('input.mp4');
  await ffmpeg.deleteFile('output.gif');

  const durationMs = Math.round(performance.now() - startTime);
  const baseName = file.name.replace(/\.[^/.]+$/, '');
  const outFilename = `${baseName}_${fps}fps.gif`;

  self.postMessage({
    type: 'COMPLETE',
    payload: {
      blob: gifBlob,
      filename: outFilename,
      durationMs,
      sizeBytes: gifBlob.size,
    },
  });
}

/**
 * Tool 5: Video Compressor
 */
async function handleCompressVideo({ file, settings }) {
  const startTime = performance.now();
  const {
    crf = 28,
    scale = '720', // '1080', '720', '480', or 'original'
    audioBitrate = '128k',
  } = settings;

  const ffmpeg = await getReadyFFmpeg();
  const { fetchFile } = await import('@ffmpeg/util');

  self.postMessage({ type: 'STATUS', payload: { text: 'Writing input file to WASM memory...' } });
  const fileData = await fetchFile(file);
  await ffmpeg.writeFile('input.mp4', fileData);

  self.postMessage({ type: 'STATUS', payload: { text: 'Compressing video via H.264 CRF encoding...' } });

  const args = ['-i', 'input.mp4', '-vcodec', 'libx264', '-crf', String(crf), '-preset', 'veryfast'];

  if (scale !== 'original') {
    args.push('-vf', `scale=-2:${scale}`);
  }

  args.push('-acodec', 'aac', '-b:a', audioBitrate, '-y', 'compressed.mp4');

  await ffmpeg.exec(args);

  const outputData = await ffmpeg.readFile('compressed.mp4');
  const compressedBlob = new Blob([outputData.buffer], { type: 'video/mp4' });

  await ffmpeg.deleteFile('input.mp4');
  await ffmpeg.deleteFile('compressed.mp4');

  const durationMs = Math.round(performance.now() - startTime);
  const baseName = file.name.replace(/\.[^/.]+$/, '');
  const outFilename = `${baseName}_compressed_crf${crf}.mp4`;

  self.postMessage({
    type: 'COMPLETE',
    payload: {
      blob: compressedBlob,
      filename: outFilename,
      durationMs,
      originalSize: file.size,
      compressedSize: compressedBlob.size,
      ratio: Math.round((1 - (compressedBlob.size / file.size)) * 100),
    },
  });
}

/**
 * Tool 6: Hardcoded Subtitle Burn-In
 */
async function handleBurnSubtitles({ videoFile, subtitleText, settings = {} }) {
  const startTime = performance.now();
  const { fontSize = 24, fontColor = 'white' } = settings;

  const ffmpeg = await getReadyFFmpeg();
  const { fetchFile } = await import('@ffmpeg/util');

  await ffmpeg.writeFile('input.mp4', await fetchFile(videoFile));
  await ffmpeg.writeFile('subtitles.srt', subtitleText);

  self.postMessage({ type: 'STATUS', payload: { text: 'Burning subtitles into video frames...' } });

  await ffmpeg.exec([
    '-i', 'input.mp4',
    '-vf', `subtitles=subtitles.srt:force_style='FontSize=${fontSize},PrimaryColour=${fontColor === 'yellow' ? '&H00FFFF&' : '&HFFFFFF&'}'`,
    '-c:a', 'copy',
    '-y',
    'subtitled.mp4',
  ]);

  const outputData = await ffmpeg.readFile('subtitled.mp4');
  const subtitledBlob = new Blob([outputData.buffer], { type: 'video/mp4' });

  await ffmpeg.deleteFile('input.mp4');
  await ffmpeg.deleteFile('subtitles.srt');
  await ffmpeg.deleteFile('subtitled.mp4');

  const durationMs = Math.round(performance.now() - startTime);
  const baseName = videoFile.name.replace(/\.[^/.]+$/, '');
  const outFilename = `${baseName}_with_subs.mp4`;

  self.postMessage({
    type: 'COMPLETE',
    payload: {
      blob: subtitledBlob,
      filename: outFilename,
      durationMs,
    },
  });
}
