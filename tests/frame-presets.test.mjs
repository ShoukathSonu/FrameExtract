import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getFramePreset } from '../src/frame-presets.js';
import { FrameSettings } from '../src/components/Settings/FrameSettings.js';
import { frameSamplingPlan } from '../src/frame-sampling.js';

test('1 FPS link configures PNG output and one timestamp per second', () => {
  const panel = new FrameSettings(null, { initialSettings: getFramePreset('?preset=1fps') });
  assert.equal(panel.state.mode, 'fps');
  assert.equal(panel.state.fps, 1);
  assert.equal(panel.state.format, 'image/png');
  assert.deepEqual(frameSamplingPlan(panel.state, 3), { start: 0, step: 1, count: 3 });
});

test('plain and unrecognized URLs keep the existing default', () => {
  for (const query of ['', '?preset=5fps', '?mode=fps&fps=1']) {
    assert.equal(new FrameSettings(null, { initialSettings: getFramePreset(query) }).state.mode, 'all');
  }
});
