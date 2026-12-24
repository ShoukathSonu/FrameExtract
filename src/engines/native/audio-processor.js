/**
 * Native Audio Processor (Tier 1 Engine)
 * Extracts raw audio tracks directly from video containers with 0% CPU overhead,
 * generating standalone .aac files (with ADTS headers) or lossless .wav files.
 */

const SAMPLE_RATES = [
  96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350
];

/**
 * Generates a 7-byte ADTS header for raw AAC-LC audio samples.
 */
export function createAdtsHeader(dataLength, sampleRate = 44100, channelCount = 2, profile = 2) {
  let sampleRateIndex = SAMPLE_RATES.indexOf(sampleRate);
  if (sampleRateIndex === -1) sampleRateIndex = 4; // Default to 44.1kHz

  const packetLength = dataLength + 7;
  const header = new Uint8Array(7);

  header[0] = 0xFF; // Syncword 8 bits
  header[1] = 0xF1; // Syncword 4 bits + MPEG-4 (0) + Layer (00) + No CRC (1)
  header[2] = (((profile - 1) & 0x3) << 6) | ((sampleRateIndex & 0xF) << 2) | (((channelCount & 0x4) >> 2) & 0x1);
  header[3] = ((channelCount & 0x3) << 6) | ((packetLength >> 11) & 0x3);
  header[4] = (packetLength >> 3) & 0xFF;
  header[5] = ((packetLength & 0x7) << 5) | 0x1F;
  header[6] = 0xFC; // 0 raw data blocks in frame

  return header;
}

/**
 * Generates a 44-byte standard RIFF WAV header for uncompressed PCM audio.
 */
export function createWavHeader(dataByteLength, sampleRate = 44100, numChannels = 2, bitsPerSample = 16) {
  const buffer = new ArrayBuffer(44);
  const view = new DataView(buffer);

  const writeString = (offset, string) => {
    for (let i = 0; i < string.length; i++) {
      view.setUint8(offset + i, string.charCodeAt(i));
    }
  };

  const blockAlign = (numChannels * bitsPerSample) / 8;
  const byteRate = sampleRate * blockAlign;

  /* RIFF chunk descriptor */
  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataByteLength, true); // ChunkSize
  writeString(8, 'WAVE');

  /* "fmt " sub-chunk */
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true); // Subchunk1Size (16 for PCM)
  view.setUint16(20, 1, true); // AudioFormat (1 for PCM)
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);

  /* "data" sub-chunk */
  writeString(36, 'data');
  view.setUint32(40, dataByteLength, true);

  return new Uint8Array(buffer);
}

/**
 * Converts AudioBuffer/PCM Float32Array channels to 16-bit PCM WAV Blob.
 */
export function pcmToWavBlob(channelData, sampleRate = 44100) {
  const numChannels = channelData.length;
  const sampleCount = channelData[0].length;
  const bytesPerSample = 2; // 16-bit
  const dataByteLength = sampleCount * numChannels * bytesPerSample;

  const wavHeader = createWavHeader(dataByteLength, sampleRate, numChannels, 16);
  const pcmBytes = new Int16Array(sampleCount * numChannels);

  let offset = 0;
  for (let i = 0; i < sampleCount; i++) {
    for (let channel = 0; channel < numChannels; channel++) {
      const sample = Math.max(-1, Math.min(1, channelData[channel][i]));
      pcmBytes[offset++] = sample < 0 ? sample * 0x8000 : sample * 0x7FFF;
    }
  }

  return new Blob([wavHeader, pcmBytes.buffer], { type: 'audio/wav' });
}
