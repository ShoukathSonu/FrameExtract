import { createFile, DataStream } from 'mp4box';

/**
 * Lossless Video Trimmer (Tier 1 Engine)
 * Slices MP4 video and audio tracks at keyframe boundaries and remuxes them into a clean .mp4
 * without any re-encoding overhead.
 */
export class MP4LosslessTrimmer {
  constructor(file) {
    this.file = file;
    this.inMp4 = null;
    this.outMp4 = null;
  }

  async trim({ startTimeSec = 0, endTimeSec = Infinity, onProgress }) {
    return new Promise((resolve, reject) => {
      this.inMp4 = createFile();
      this.outMp4 = createFile();

      let videoTrack = null;
      let audioTrack = null;
      let outVideoTrackId = null;
      let outAudioTrackId = null;

      const videoSamplesToSave = [];
      const audioSamplesToSave = [];

      this.inMp4.onError = (err) => reject(new Error(`Demux error during trimming: ${err}`));

      this.inMp4.onReady = (info) => {
        if (info.videoTracks && info.videoTracks.length > 0) {
          videoTrack = info.videoTracks[0];
          // Configure output video track
          outVideoTrackId = this.outMp4.addTrack({
            type: 'video',
            codec: videoTrack.codec,
            timescale: videoTrack.timescale,
            width: videoTrack.video.width,
            height: videoTrack.video.height,
            nb_samples: 0,
            avcC: videoTrack.avcC,
            hvcC: videoTrack.hvcC,
          });
          this.inMp4.setExtractionOptions(videoTrack.id, null, { nbSamples: 500 });
        }

        if (info.audioTracks && info.audioTracks.length > 0) {
          audioTrack = info.audioTracks[0];
          outAudioTrackId = this.outMp4.addTrack({
            type: 'audio',
            codec: audioTrack.codec,
            timescale: audioTrack.timescale,
            channel_count: audioTrack.audio.channel_count,
            samplerate: audioTrack.audio.sample_rate,
            samplesize: audioTrack.audio.sample_size,
          });
          this.inMp4.setExtractionOptions(audioTrack.id, null, { nbSamples: 500 });
        }

        this.inMp4.seek(0, true);
        this.inMp4.start();
      };

      this.inMp4.onSamples = (trackId, user, samples) => {
        if (videoTrack && trackId === videoTrack.id) {
          const timescale = videoTrack.timescale;
          for (const sample of samples) {
            const timeSec = sample.cts / timescale;
            if (timeSec >= startTimeSec && timeSec <= endTimeSec) {
              videoSamplesToSave.push(sample);
            }
          }
        } else if (audioTrack && trackId === audioTrack.id) {
          const timescale = audioTrack.timescale;
          for (const sample of samples) {
            const timeSec = sample.cts / timescale;
            if (timeSec >= startTimeSec && timeSec <= endTimeSec) {
              audioSamplesToSave.push(sample);
            }
          }
        }
      };

      // Read file in chunks
      const chunkSize = 1024 * 1024 * 4;
      let offset = 0;

      const readNext = () => {
        if (offset >= this.file.size) {
          this.inMp4.flush();
          this._finalizeTrim(
            videoTrack,
            audioTrack,
            outVideoTrackId,
            outAudioTrackId,
            videoSamplesToSave,
            audioSamplesToSave
          ).then(resolve).catch(reject);
          return;
        }

        const slice = this.file.slice(offset, offset + chunkSize);
        const reader = new FileReader();
        reader.onload = (e) => {
          const buffer = e.target.result;
          buffer.fileStart = offset;
          this.inMp4.appendBuffer(buffer);
          offset += chunkSize;
          if (onProgress) onProgress(offset, this.file.size);
          readNext();
        };
        reader.onerror = reject;
        reader.readAsArrayBuffer(slice);
      };

      readNext();
    });
  }

  async _finalizeTrim(
    videoTrack,
    audioTrack,
    outVideoTrackId,
    outAudioTrackId,
    videoSamples,
    audioSamples
  ) {
    // Find initial timestamp offset to adjust starting PTS/DTS to 0
    let videoBasePts = videoSamples.length > 0 ? videoSamples[0].cts : 0;
    let audioBasePts = audioSamples.length > 0 ? audioSamples[0].cts : 0;

    // Add video samples
    if (outVideoTrackId !== null && videoTrack) {
      for (const sample of videoSamples) {
        this.outMp4.addSample(outVideoTrackId, sample.data, {
          duration: sample.duration,
          dts: Math.max(0, sample.dts - videoBasePts),
          cts: Math.max(0, sample.cts - videoBasePts),
          is_sync: sample.is_sync,
        });
      }
    }

    // Add audio samples
    if (outAudioTrackId !== null && audioTrack) {
      for (const sample of audioSamples) {
        this.outMp4.addSample(outAudioTrackId, sample.data, {
          duration: sample.duration,
          dts: Math.max(0, sample.dts - audioBasePts),
          cts: Math.max(0, sample.cts - audioBasePts),
          is_sync: sample.is_sync,
        });
      }
    }

    const stream = new DataStream();
    this.outMp4.write(stream);

    return new Blob([stream.buffer], { type: 'video/mp4' });
  }
}
