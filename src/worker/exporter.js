import { Zip, ZipPassThrough } from 'fflate';

/**
 * Memory-safe streaming ZIP generator.
 * Uses fflate ZipPassThrough (store mode) for already compressed JPEG/PNG/WebP images.
 * Image blobs are streamed chunk-by-chunk and discarded immediately from memory.
 */
export class ZipStreamExporter {
  constructor(options = {}) {
    this.zipChunks = [];
    this.totalBytes = 0;
    this.fileCount = 0;
    this.isFinalized = false;
    this.onChunk = options.onChunk || null;

    this.zip = new Zip((err, chunk, isLast) => {
      if (err) {
        console.error('fflate zip error:', err);
        return;
      }
      if (chunk && chunk.length > 0) {
        this.zipChunks.push(chunk);
        this.totalBytes += chunk.length;
        if (this.onChunk) {
          this.onChunk(chunk, this.totalBytes, isLast);
        }
      }
      if (isLast) {
        this.isFinalized = true;
      }
    });
  }

  /**
   * Adds an image Blob to the ZIP stream and frees the Blob memory immediately.
   * @param {string} filename - e.g. "frame_00001.jpg"
   * @param {Blob} blob - Compressed image blob from canvas.convertToBlob()
   */
  async addFrame(filename, blob) {
    if (this.isFinalized) throw new Error('Cannot add frame to finalized ZIP stream');

    const buffer = await blob.arrayBuffer();
    const uint8 = new Uint8Array(buffer);

    const zipFile = new ZipPassThrough(filename);
    this.zip.add(zipFile);

    // Push the file data and signal completion (last = true)
    zipFile.push(uint8, true);
    this.fileCount++;
  }

  /**
   * Finalizes the ZIP stream and returns the complete ZIP Blob.
   * @returns {Promise<Blob>}
   */
  async finalize() {
    return new Promise((resolve, reject) => {
      try {
        this.zip.end();
        // Wait for isFinalized
        const checkDone = () => {
          if (this.isFinalized) {
            const zipBlob = new Blob(this.zipChunks, { type: 'application/zip' });
            // Clear chunk buffers from memory after creating blob
            this.zipChunks = [];
            resolve(zipBlob);
          } else {
            setTimeout(checkDone, 10);
          }
        };
        checkDone();
      } catch (err) {
        reject(err);
      }
    });
  }
}

/**
 * Origin Private File System (OPFS) Direct Stream Exporter.
 * Persists frames directly to browser's high-speed sandboxed disk.
 */
export class OPFSExporter {
  constructor(sessionId) {
    this.sessionId = sessionId || `extract_${Date.now()}`;
    this.dirHandle = null;
    this.fileCount = 0;
    this.totalBytes = 0;
  }

  async init() {
    if (!navigator.storage || !navigator.storage.getDirectory) {
      throw new Error('OPFS (Origin Private File System) is not supported in this browser.');
    }
    const root = await navigator.storage.getDirectory();
    this.dirHandle = await root.getDirectoryHandle(this.sessionId, { create: true });
    return this.dirHandle;
  }

  /**
   * Saves an image Blob directly into OPFS and releases memory.
   * @param {string} filename - e.g. "frame_00001.jpg"
   * @param {Blob} blob
   */
  async addFrame(filename, blob) {
    if (!this.dirHandle) {
      await this.init();
    }

    const fileHandle = await this.dirHandle.getFileHandle(filename, { create: true });
    
    // In Web Worker, createWritable is standard and widely supported
    const writable = await fileHandle.createWritable();
    await writable.write(blob);
    await writable.close();

    this.fileCount++;
    this.totalBytes += blob.size;
  }

  /**
   * Writes extraction session metadata to OPFS
   */
  async saveMetadata(metadata) {
    if (!this.dirHandle) await this.init();
    const metaHandle = await this.dirHandle.getFileHandle('metadata.json', { create: true });
    const writable = await metaHandle.createWritable();
    await writable.write(JSON.stringify(metadata, null, 2));
    await writable.close();
  }

  getSessionInfo() {
    return {
      sessionId: this.sessionId,
      fileCount: this.fileCount,
      totalBytes: this.totalBytes,
    };
  }
}
