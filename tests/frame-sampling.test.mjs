import assert from 'node:assert/strict';
import { test } from 'node:test';
import { frameSamplingPlan, waitForVideo } from '../src/frame-sampling.js';

test('Canvas fallback never seeks to the exact end of a video', () => {
  const { start, step, count } = frameSamplingPlan({ mode: 'fps', fps: 2 }, 2);
  assert.deepEqual(Array.from({ length: count }, (_, i) => start + i * step), [0, 0.5, 1, 1.5]);
});

test('time range samples at source FPS if known; all mode ignores hidden range fields', () => {
  assert.deepEqual(frameSamplingPlan({ mode: 'range', rangeStart: 1, rangeEnd: 2 }, 3, 24),
    { start: 1, step: 1 / 24, count: 24 });
  assert.deepEqual(frameSamplingPlan({ mode: 'all', rangeStart: 1, rangeEnd: 2 }, 3, 24),
    { start: 0, step: 1 / 24, count: 72 });
  assert.throws(() => frameSamplingPlan({}, NaN), /video duration/);
});

test('video metadata/seek listener is attached before the action', async () => {
  const video = new EventTarget();
  await waitForVideo(video, 'seeked', () => video.dispatchEvent(new Event('seeked')));
});

test('decode errors, blocked seeks, and cancellation reject instead of hanging', async () => {
  const video = new EventTarget();
  await assert.rejects(waitForVideo(video, 'loadeddata', () => video.dispatchEvent(new Event('error'))), /cannot decode/);
  await assert.rejects(waitForVideo(video, 'seeked', () => {}, undefined, 10), /timed out/);
  const controller = new AbortController();
  const pending = waitForVideo(video, 'seeked', () => {}, controller.signal);
  controller.abort();
  await assert.rejects(pending, { name: 'AbortError' });
});
