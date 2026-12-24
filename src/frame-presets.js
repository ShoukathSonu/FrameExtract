export const ONE_FPS_PRESET = '1fps';

export function getFramePreset(search) {
  return new URLSearchParams(search).get('preset') === ONE_FPS_PRESET
    ? { mode: 'fps', fps: 1, format: 'image/png' }
    : {};
}
