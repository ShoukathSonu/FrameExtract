import { MP4Demuxer } from '../engines/native/mp4box-demuxer.js';
import { createAdtsHeader, createWavHeader } from '../engines/native/audio-processor.js';

let currentDemuxer = null;

self.onmessage = async (e) => {
  const { type, payload } = e.data;

  try {
    switch (type) {
      case 'EXTRACT_AUDIO':
        await handleExtractAudio(payload);
        break;
      default:
        console.warn('Unknown audio extractor message:', type);
    }
  } catch (err) {
    console.error('Audio extractor error:', err);
    self.postMessage({
      type: 'ERROR',
      payload: { message: err.message || 'Audio extraction failed.' },
    });
  }
};

async function handleExtractAudio({ file, settings }) {
  const startTime = performance.now();
  const { format = 'aac' } = settings;

  currentDemuxer = new MP4Demuxer(file);
  const { audioTrack } = await currentDemuxer.init();

  if (!audioTrack) {
    throw new Error('No audio track found in the provided video file.');
  }

  const sampleRate = audioTrack.sampleRate || 44100;
  const channelCount = audioTrack.channelCount || 2;
  const audioChunks = [];
  let totalBytes = 0;
  let sampleCount = 0;

  self.postMessage({
    type: 'STARTED',
    payload: { audioTrack },
  });

  await currentDemuxer.startAudioDemuxing({
    onSample: (sample) => {
      sampleCount++;

      if (format === 'aac' || audioTrack.codec.startsWith('mp4a')) {
        // Wrap with ADTS header for standalone AAC playback
        const adtsHeader = createAdtsHeader(sample.data.byteLength, sampleRate, channelCount);
        audioChunks.push(adtsHeader);
        audioChunks.push(sample.data);
        totalBytes += 7 + sample.data.byteLength;
      } else {
        // Raw audio data
        audioChunks.push(sample.data);
        totalBytes += sample.data.byteLength;
      }

      if (sampleCount % 50 === 0) {
        const percent = Math.min(99, Math.round((sampleCount / (audioTrack.nbSamples || 100)) * 100));
        self.postMessage({
          type: 'PROGRESS',
          payload: {
            percent,
            sampleCount,
            totalBytes,
          },
        });
      }
    },
  });

  let audioBlob;
  let outExt = format;

  if (format === 'wav') {
    // If WAV requested, prepend WAV header
    const wavHeader = createWavHeader(totalBytes, sampleRate, channelCount, 16);
    audioBlob = new Blob([wavHeader, ...audioChunks], { type: 'audio/wav' });
    outExt = 'wav';
  } else {
    audioBlob = new Blob(audioChunks, { type: 'audio/aac' });
    outExt = 'aac';
  }

  const durationMs = Math.round(performance.now() - startTime);
  const baseName = file.name.replace(/\.[^/.]+$/, '');
  const outFilename = `${baseName}_audio.${outExt}`;

  self.postMessage({
    type: 'COMPLETE',
    payload: {
      audioBlob,
      filename: outFilename,
      durationMs,
      sampleCount,
      totalBytes,
      sampleRate,
      channelCount,
    },
  });
}
