import { createFile, DataStream } from 'mp4box';

/**
 * Extracts codec extradata description box (avcC, hvcC, vpcC, av1C)
 * required for WebCodecs VideoDecoder.
 */
export function getTrackDescription(mp4boxfile, trackId) {
  try {
    const trak = mp4boxfile.getTrackById(trackId);
    if (!trak || !trak.mdia || !trak.mdia.minf || !trak.mdia.minf.stbl || !trak.mdia.minf.stbl.stsd) {
      return null;
    }
    const entries = trak.mdia.minf.stbl.stsd.entries;
    for (const entry of entries) {
      const box = entry.avcC || entry.hvcC || entry.vpcC || entry.av1C;
      if (box) {
        const stream = new DataStream(undefined, 0, DataStream.BIG_ENDIAN);
        box.write(stream);
        // The first 8 bytes contain box size (4 bytes) and box type (4 bytes)
        return new Uint8Array(stream.buffer.slice(8));
      }
    }
  } catch (err) {
    console.warn('Could not extract extradata box description:', err);
  }
  return null;
}

/**
 * Memory-safe streaming demuxer for MP4 / MOV containers using MP4Box.js.
 * Handles both video and audio tracks with chunked file reading.
 */
export class MP4Demuxer {
  constructor(file, options = {}) {
    this.file = file;
    this.chunkSize = options.chunkSize || 1024 * 1024 * 4; // 4MB chunks
    this.mp4boxfile = null;
    this.videoTrack = null;
    this.audioTrack = null;
    this.description = null;
    this.isAborted = false;
    this.fileOffset = 0;
    this.info = null;
  }

  /**
   * Initializes MP4Box and reads initial chunks until moov is parsed.
   */
  async init() {
    return new Promise((resolve, reject) => {
      try {
        this.mp4boxfile = createFile();
      } catch (err) {
        reject(new Error(`Failed to instantiate MP4Box: ${err.message}`));
        return;
      }

      this.mp4boxfile.onError = (err) => {
        console.error('MP4Box error event:', err);
        reject(new Error(typeof err === 'string' ? err : (err.message || 'MP4Box parsing error')));
      };

      this.mp4boxfile.onReady = (info) => {
        this.info = info;

        // Video Track
        if (info.videoTracks && info.videoTracks.length > 0) {
          const track = info.videoTracks[0];
          const durationSec = track.duration > 0 && track.timescale > 0 
            ? track.duration / track.timescale 
            : (info.duration / info.timescale || 0);

          const estimatedFps = track.nb_samples > 0 && durationSec > 0
            ? Math.round(track.nb_samples / durationSec)
            : 30;

          this.videoTrack = {
            id: track.id,
            codec: track.codec,
            width: track.video.width,
            height: track.video.height,
            timescale: track.timescale,
            duration: track.duration,
            durationSec,
            nbSamples: track.nb_samples,
            fps: estimatedFps,
            bitrate: track.bitrate,
          };

          this.description = getTrackDescription(this.mp4boxfile, track.id);
        }

        // Audio Track
        if (info.audioTracks && info.audioTracks.length > 0) {
          const aTrack = info.audioTracks[0];
          const durationSec = aTrack.duration > 0 && aTrack.timescale > 0
            ? aTrack.duration / aTrack.timescale
            : (info.duration / info.timescale || 0);

          this.audioTrack = {
            id: aTrack.id,
            codec: aTrack.codec,
            timescale: aTrack.timescale,
            duration: aTrack.duration,
            durationSec,
            nbSamples: aTrack.nb_samples,
            channelCount: aTrack.audio.channel_count,
            sampleRate: aTrack.audio.sample_rate,
            sampleSize: aTrack.audio.sample_size,
          };
        }

        resolve({
          videoTrack: this.videoTrack,
          audioTrack: this.audioTrack,
          description: this.description,
          info,
        });
      };

      // Pump initial chunks
      this._pumpUntilReady().then(() => {
        if (!this.info) reject(new Error('Not a readable MP4 or MOV container.'));
      }).catch(reject);
    });
  }

  async _pumpUntilReady() {
    while (!this.info && this.fileOffset < this.file.size && !this.isAborted) {
      await this._readNextChunk();
    }
  }

  async _readNextChunk() {
    if (this.fileOffset >= this.file.size || this.isAborted) return false;

    const sliceEnd = Math.min(this.fileOffset + this.chunkSize, this.file.size);
    const slice = this.file.slice(this.fileOffset, sliceEnd);
    const arrayBuffer = await slice.arrayBuffer();

    arrayBuffer.fileStart = this.fileOffset;
    this.mp4boxfile.appendBuffer(arrayBuffer);

    this.fileOffset = sliceEnd;
    return true;
  }

  /**
   * Demuxes video samples as EncodedVideoChunk objects.
   */
  async startVideoDemuxing({ onChunk, onProgress }) {
    if (!this.videoTrack) await this.init();
    if (!this.videoTrack) throw new Error('No video track found in file.');

    const trackId = this.videoTrack.id;
    const timescale = this.videoTrack.timescale;

    this.mp4boxfile.onSamples = (id, user, samples) => {
      if (id !== trackId || this.isAborted) return;

      for (const sample of samples) {
        if (this.isAborted) break;

        const type = sample.is_sync ? 'key' : 'delta';
        const timestamp = Math.round((sample.cts * 1_000_000) / timescale); // microseconds
        const duration = Math.round((sample.duration * 1_000_000) / timescale);

        const chunk = new EncodedVideoChunk({
          type,
          timestamp,
          duration,
          data: sample.data,
        });

        if (onChunk) onChunk(chunk, sample);
      }

      if (samples && samples.length > 0 && typeof samples[samples.length - 1].number === 'number') {
        this.mp4boxfile.releaseUsedSamples(id, samples[samples.length - 1].number + 1);
      }
    };

    this.mp4boxfile.setExtractionOptions(trackId, null, { nbSamples: 100 });
    this.mp4boxfile.seek(0, true);
    this.mp4boxfile.start();

    // Stream file sequentially from start to ensure all samples are processed
    let offset = 0;
    while (offset < this.file.size && !this.isAborted) {
      const sliceEnd = Math.min(offset + this.chunkSize, this.file.size);
      const slice = this.file.slice(offset, sliceEnd);
      const arrayBuffer = await slice.arrayBuffer();

      arrayBuffer.fileStart = offset;
      offset = sliceEnd;

      this.mp4boxfile.appendBuffer(arrayBuffer);
      if (onProgress) onProgress(offset, this.file.size);
    }

    if (!this.isAborted && this.mp4boxfile) {
      this.mp4boxfile.flush();
    }
  }

  /**
   * Demuxes raw audio samples for fast native audio extraction.
   */
  async startAudioDemuxing({ onSample, onProgress }) {
    if (!this.audioTrack) await this.init();
    if (!this.audioTrack) throw new Error('No audio track found in file.');

    const trackId = this.audioTrack.id;

    this.mp4boxfile.onSamples = (id, user, samples) => {
      if (id !== trackId || this.isAborted) return;
      for (const sample of samples) {
        if (this.isAborted) break;
        if (onSample) onSample(sample);
      }

      if (samples && samples.length > 0 && typeof samples[samples.length - 1].number === 'number') {
        this.mp4boxfile.releaseUsedSamples(id, samples[samples.length - 1].number + 1);
      }
    };

    this.mp4boxfile.setExtractionOptions(trackId, null, { nbSamples: 250 });
    this.mp4boxfile.seek(0, true);
    this.mp4boxfile.start();

    // Stream file sequentially from start
    let offset = 0;
    while (offset < this.file.size && !this.isAborted) {
      const sliceEnd = Math.min(offset + this.chunkSize, this.file.size);
      const slice = this.file.slice(offset, sliceEnd);
      const arrayBuffer = await slice.arrayBuffer();

      arrayBuffer.fileStart = offset;
      offset = sliceEnd;

      this.mp4boxfile.appendBuffer(arrayBuffer);
      if (onProgress) onProgress(offset, this.file.size);
    }

    if (!this.isAborted && this.mp4boxfile) {
      this.mp4boxfile.flush();
    }
  }

  abort() {
    this.isAborted = true;
    if (this.mp4boxfile) {
      try {
        this.mp4boxfile.stop();
      } catch (_) {}
    }
  }
}
