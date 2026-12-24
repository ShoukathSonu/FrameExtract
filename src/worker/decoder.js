/**
 * WebCodecs VideoDecoder wrapper.
 * Processes EncodedVideoChunk streams into native VideoFrame objects with strict memory management.
 */
export class VideoFrameDecoder {
  constructor({ onFrame, onError }) {
    this.onFrame = onFrame;
    this.onError = onError;
    this.decoder = null;
    this.isConfigured = false;
    this.decodedFrames = 0;
    this.isFlushing = false;
  }

  /**
   * Tests and configures VideoDecoder with track parameters.
   */
  async configure({ codec, codedWidth, codedHeight, description }) {
    this.decoder = new VideoDecoder({
      output: (frame) => {
        this.decodedFrames++;
        let handled = false;
        try {
          if (this.onFrame) {
            this.onFrame(frame);
            handled = true;
          }
        } catch (err) {
          console.error('Error in VideoDecoder onFrame callback:', err);
        } finally {
          // Rule 4: WebCodecs Cleanup - ALWAYS close the frame to release GPU memory
          try {
            if (frame && frame.format !== null) {
              frame.close();
            }
          } catch (_) {}
        }
      },
      error: (err) => {
        console.error('VideoDecoder internal error:', err);
        if (this.onError) {
          this.onError(err);
        }
      },
    });

    const primaryConfig = {
      codec,
      codedWidth,
      codedHeight,
    };

    if (description && description.byteLength > 0) {
      primaryConfig.description = description;
    }

    try {
      const support = await VideoDecoder.isConfigSupported(primaryConfig);
      if (support.supported) {
        this.decoder.configure(primaryConfig);
        this.isConfigured = true;
        return;
      }
    } catch (err) {
      console.warn('Primary VideoDecoder config check failed:', err);
    }

    // Fallback attempt: if description was present, try without it (or vice-versa)
    if (primaryConfig.description) {
      const fallbackConfig = {
        codec,
        codedWidth,
        codedHeight,
      };
      const fallbackSupport = await VideoDecoder.isConfigSupported(fallbackConfig);
      if (fallbackSupport.supported) {
        this.decoder.configure(fallbackConfig);
        this.isConfigured = true;
        return;
      }
    }

    throw new Error(`VideoDecoder does not support video configuration for codec: ${codec} (${codedWidth}x${codedHeight})`);
  }

  /**
   * Enqueues an EncodedVideoChunk for hardware-accelerated decoding.
   * Employs backpressure when decodeQueueSize exceeds threshold.
   */
  async decode(chunk) {
    if (!this.isConfigured || !this.decoder || this.decoder.state !== 'configured') {
      throw new Error('VideoDecoder is not in configured state');
    }

    // Backpressure management: keep queue manageable to avoid RAM spikes
    if (this.decoder.decodeQueueSize > 24) {
      await this.flush();
    }

    this.decoder.decode(chunk);
  }

  /**
   * Flushes any remaining pending frames from the hardware decoder pipeline.
   */
  async flush() {
    if (this.decoder && this.decoder.state === 'configured') {
      try {
        await this.decoder.flush();
      } catch (err) {
        // Ignored if aborted
      }
    }
  }

  /**
   * Closes and releases VideoDecoder resources.
   */
  close() {
    if (this.decoder) {
      try {
        if (this.decoder.state !== 'closed') {
          this.decoder.close();
        }
      } catch (_) {}
      this.decoder = null;
      this.isConfigured = false;
    }
  }
}
