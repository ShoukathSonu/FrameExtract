/**
 * WebCodecs VideoDecoder wrapper with strict memory management.
 * Enforces frame.close() immediately after canvas processing.
 */
export class VideoFrameDecoder {
  constructor({ onFrame, onError }) {
    this.onFrame = onFrame;
    this.onError = onError;
    this.decoder = null;
    this.isConfigured = false;
    this.decodedFrames = 0;
  }

  async configure({ codec, codedWidth, codedHeight, description }) {
    this.decoder = new VideoDecoder({
      output: (frame) => {
        this.decodedFrames++;
        try {
          if (this.onFrame) {
            this.onFrame(frame);
          }
        } catch (err) {
          console.error('Error handling frame:', err);
        } finally {
          // Rule 4: WebCodecs Cleanup - ALWAYS close the frame immediately!
          try {
            if (frame && frame.format !== null) {
              frame.close();
            }
          } catch (_) {}
        }
      },
      error: (err) => {
        console.error('VideoDecoder error:', err);
        if (this.onError) this.onError(err);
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
      console.warn('Primary VideoDecoder config test failed:', err);
    }

    // Fallback: retry without description if present
    if (primaryConfig.description) {
      const fallbackConfig = { codec, codedWidth, codedHeight };
      const fallbackSupport = await VideoDecoder.isConfigSupported(fallbackConfig);
      if (fallbackSupport.supported) {
        this.decoder.configure(fallbackConfig);
        this.isConfigured = true;
        return;
      }
    }

    throw new Error(`VideoDecoder does not support codec: ${codec} (${codedWidth}x${codedHeight})`);
  }

  async decode(chunk) {
    if (!this.isConfigured || !this.decoder || this.decoder.state !== 'configured') {
      throw new Error('VideoDecoder is not configured');
    }

    // Backpressure queue throttling
    if (this.decoder.decodeQueueSize > 24) {
      await this.flush();
    }

    this.decoder.decode(chunk);
  }

  async flush() {
    if (this.decoder && this.decoder.state === 'configured') {
      try {
        await this.decoder.flush();
      } catch (_) {}
    }
  }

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
