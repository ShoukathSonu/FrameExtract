import { createFile, DataStream } from 'mp4box';

/**
 * Extracts the codec extradata description box (avcC, hvcC, vpcC, av1C)
 * required to initialize WebCodecs VideoDecoder.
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
 * Reads the video File in bounded chunks to avoid loading gigabytes into RAM.
 */
export class MP4Demuxer {
  constructor(file, options = {}) {
    this.file = file;
    this.chunkSize = options.chunkSize || 1024 * 1024 * 4; // 4MB chunks
    this.mp4boxfile = null;
    this.trackInfo = null;
    this.description = null;
    this.isAborted = false;
    this.fileOffset = 0;
  }

  /**
   * Initializes MP4Box and reads initial chunks until moov is found and onReady is fired.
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
        if (!info.videoTracks || info.videoTracks.length === 0) {
          reject(new Error('No video track found in the input container.'));
          return;
        }

        const track = info.videoTracks[0];
        const durationSec = track.duration > 0 && track.timescale > 0 
          ? track.duration / track.timescale 
          : (info.duration / info.timescale || 0);

        const estimatedFps = track.nb_samples > 0 && durationSec > 0
          ? Math.round(track.nb_samples / durationSec)
          : 30;

        this.trackInfo = {
          id: track.id,
          codec: track.codec,
          width: track.video.width,
          height: track.video.height,
          timescale: track.timescale,
          duration: track.duration,
          durationSec,
          nbSamples: track.nb_samples,
          fps: estimatedFps,
          brand: info.brand,
          created: info.created,
        };

        this.description = getTrackDescription(this.mp4boxfile, track.id);

        resolve({
          trackInfo: this.trackInfo,
          description: this.description,
        });
      };

      // Read initial chunks until header is resolved
      this._pumpUntilReady().catch(reject);
    });
  }

  async _pumpUntilReady() {
    while (!this.trackInfo && this.fileOffset < this.file.size && !this.isAborted) {
      await this._readNextChunk();
    }
  }

  async _readNextChunk() {
    if (this.fileOffset >= this.file.size || this.isAborted) return false;

    const sliceEnd = Math.min(this.fileOffset + this.chunkSize, this.file.size);
    const slice = this.file.slice(this.fileOffset, sliceEnd);
    const arrayBuffer = await slice.arrayBuffer();

    // Attach fileStart offset for MP4Box
    arrayBuffer.fileStart = this.fileOffset;
    this.mp4boxfile.appendBuffer(arrayBuffer);

    this.fileOffset = sliceEnd;
    return true;
  }

  /**
   * Starts extracting EncodedVideoChunks from the video track.
   * @param {Object} callbacks
   * @param {Function} callbacks.onChunk - Called with (EncodedVideoChunk, sample)
   * @param {Function} callbacks.onProgress - Called with (bytesRead, totalBytes)
   */
  async startDemuxing({ onChunk, onProgress }) {
    if (!this.trackInfo) {
      await this.init();
    }

    const trackId = this.trackInfo.id;
    const timescale = this.trackInfo.timescale;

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

        if (onChunk) {
          onChunk(chunk, sample);
        }
      }
    };

    // Configure extraction batch size
    this.mp4boxfile.setExtractionOptions(trackId, null, { nbSamples: 100 });
    this.mp4boxfile.seek(0, true);
    this.mp4boxfile.start();

    // Stream entire file sequentially from start
    let offset = 0;
    while (offset < this.file.size && !this.isAborted) {
      const sliceEnd = Math.min(offset + this.chunkSize, this.file.size);
      const slice = this.file.slice(offset, sliceEnd);
      const arrayBuffer = await slice.arrayBuffer();

      arrayBuffer.fileStart = offset;
      offset = sliceEnd;

      this.mp4boxfile.appendBuffer(arrayBuffer);
      if (onProgress) {
        onProgress(offset, this.file.size);
      }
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
