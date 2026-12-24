const IMAGE_NAME = /\.(?:png|jpe?g)$/i;
const FRAME_MAX = 999_999_999;
export const FRAME_CHECK_LIMIT = 65_000;
const ZIP_DIRECTORY_LIMIT = 16 * 1024 * 1024;
const ZIP_TRAILER_MAX = 22 + 65535;

function normalizePath(path) {
  if (typeof path !== 'string' || path.length > 2048 || path.includes('\0')) return null;
  const normalized = path.replace(/\\/g, '/');
  const parts = normalized.split('/');
  if (normalized.endsWith('/') || parts.some(part => !part || part === '.' || part === '..' || part === '__MACOSX')) return null;
  return normalized;
}

export function parseFramePath(path) {
  const normalized = normalizePath(path);
  if (!normalized || !IMAGE_NAME.test(normalized)) return null;
  const slash = normalized.lastIndexOf('/');
  const directory = normalized.slice(0, slash + 1);
  const file = normalized.slice(slash + 1);
  if (file.startsWith('.')) return null;
  const stem = file.replace(IMAGE_NAME, '');
  // FrameExtract writes frame_00001_0.000s.png. Keep the frame index, not the timestamp.
  const match = stem.match(/^(.*?)(\d+)(_[+-]?\d+(?:\.\d+)?s)?$/i);
  if (!match) return null;
  const frame = Number(match[2]);
  if (!Number.isInteger(frame) || frame > FRAME_MAX) return null;
  const prefix = match[1];
  const suffix = match[3] ? '_<time>s' : '';
  const key = JSON.stringify([directory, prefix, suffix]);
  return { key, label: directory + prefix + '#' + suffix, frame, padding: match[2].length, path: normalized };
}

export function groupFrameEntries(entries) {
  if (entries.length > FRAME_CHECK_LIMIT) throw new Error('Scan up to 65,000 filenames at a time.');
  const groups = new Map();
  let skipped = 0;
  for (const item of entries) {
    const parsed = parseFramePath(item.path);
    if (!parsed) { skipped++; continue; }
    let group = groups.get(parsed.key);
    if (!group) {
      group = { label: parsed.label, frames: new Map(), padding: parsed.padding, total: 0 };
      groups.set(parsed.key, group);
    }
    group.padding = Math.min(group.padding, parsed.padding, 9);
    let frame = group.frames.get(parsed.frame);
    if (!frame) {
      frame = { count: 0, paths: [], file: item.file || null };
      group.frames.set(parsed.frame, frame);
    }
    if (frame.paths.length < 3) frame.paths.push(parsed.path);
    frame.count++;
    group.total++;
  }
  return { groups: [...groups.values()].sort((a,b) => b.total - a.total || a.label.localeCompare(b.label)), skipped };
}

function validBound(value) {
  return Number.isInteger(value) && value >= 0 && value <= FRAME_MAX;
}

export function getFrameReport(group, expectedStart = null, expectedEnd = null) {
  const records = [...group.frames].sort(([a],[b]) => a-b);
  const first = records[0]?.[0];
  const last = records.at(-1)?.[0];
  const start = expectedStart ?? first;
  const end = expectedEnd ?? last;
  if (!validBound(start) || !validBound(end)) throw new Error('Use whole frame numbers from 0 to 999,999,999.');
  if (start > end) throw new Error('Expected start must not be after expected end.');
  let cursor = start;
  let missingCount = 0;
  let present = 0;
  let outside = 0;
  const ranges = [];
  const duplicates = [];
  const addMissing = (from,to) => {
    if (to < from) return;
    ranges.push([from,to]);
    missingCount += to - from + 1;
  };
  for (const [number,details] of records) {
    if (details.count > 1) duplicates.push({ number, count: details.count, paths: details.paths });
    if (number < start || number > end) { outside++; continue; }
    addMissing(cursor, number - 1);
    cursor = number + 1;
    present++;
  }
  addMissing(cursor, end);
  return { start, end, ranges, duplicates, present, missingCount, outside, records };
}

export function formatFrameRanges(ranges, padding = 0) {
  const pad = n => String(n).padStart(padding, '0');
  return ranges.map(([a,b]) => a === b ? pad(a) : pad(a) + '-' + pad(b)).join(', ');
}

function zipError(message = 'This ZIP directory is invalid or uses an unsupported format.') {
  return new Error(message);
}

export async function readZipFrameEntries(file) {
  if (file.size < 22) throw zipError();
  const start = Math.max(0, file.size - ZIP_TRAILER_MAX);
  const trailer = new DataView(await file.slice(start).arrayBuffer());
  let eocd = -1;
  for (let n = trailer.byteLength - 22; n >= 0; n--) {
    if (trailer.getUint32(n, true) === 0x06054b50 && n + 22 + trailer.getUint16(n + 20, true) === trailer.byteLength) {
      eocd = n;
      break;
    }
  }
  if (eocd < 0) throw zipError();
  const disk = trailer.getUint16(eocd + 4, true);
  const directoryDisk = trailer.getUint16(eocd + 6, true);
  const diskCount = trailer.getUint16(eocd + 8, true);
  const count = trailer.getUint16(eocd + 10, true);
  const size = trailer.getUint32(eocd + 12, true);
  const offset = trailer.getUint32(eocd + 16, true);
  if (disk || directoryDisk || diskCount !== count || count === 65535 || size === 0xffffffff || offset === 0xffffffff) {
    throw zipError('ZIP64 and multi-part ZIP files are not supported. Select the extracted folder instead.');
  }
  if (count > FRAME_CHECK_LIMIT || size > ZIP_DIRECTORY_LIMIT) {
    throw zipError('This ZIP has too many entries or a directory larger than 16 MB. Select a smaller folder.');
  }
  if (offset + size > start + eocd || count * 46 > size) throw zipError();
  // Only read the bounded central directory. Never decompress or extract an entry.
  const bytes = await file.slice(offset, offset + size).arrayBuffer();
  const view = new DataView(bytes);
  let pos = 0;
  const decoder = new TextDecoder();
  const entries = [];
  let skipped = 0;
  for (let i = 0; i < count; i++) {
    if (pos + 46 > size || view.getUint32(pos, true) !== 0x02014b50) throw zipError();
    const nameLen = view.getUint16(pos + 28, true);
    const next = pos + 46 + nameLen + view.getUint16(pos + 30, true) + view.getUint16(pos + 32, true);
    if (next > size || nameLen === 0) throw zipError();
    if (nameLen > 2048) { skipped++; pos = next; continue; }
    const nameBytes = new Uint8Array(bytes, pos + 46, nameLen);
    const path = decoder.decode(nameBytes);
    const normalized = normalizePath(path);
    if (normalized && IMAGE_NAME.test(normalized)) entries.push({ path: normalized });
    else if (!path.endsWith('/') && !path.endsWith('\\')) skipped++;
    pos = next;
  }
  return { entries, skipped };
}

export async function getPreviewSize(file) {
  if (!file || file.size > 4 * 1024 * 1024) return null;
  const bytes = await file.slice(0, 128 * 1024).arrayBuffer();
  if (bytes.byteLength < 24) return null;
  const v = new DataView(bytes);
  const allow = (width,height) => width > 0 && height > 0 && width * height <= 1_500_000 ? {width,height} : null;
  if (v.getUint32(0) === 0x89504e47 && v.getUint32(4) === 0x0d0a1a0a && v.getUint32(12) === 0x49484452) {
    return allow(v.getUint32(16), v.getUint32(20));
  }
  if (v.getUint16(0) !== 0xffd8) return null;
  const sof = new Set([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf]);
  for (let i = 2; i + 3 < v.byteLength;) {
    if (v.getUint8(i++) !== 0xff) return null;
    while (i < v.byteLength && v.getUint8(i) === 0xff) i++;
    if (i + 2 >= v.byteLength) return null;
    const marker = v.getUint8(i++);
    if (marker === 0xda || marker === 0xd9) return null;
    const length = v.getUint16(i);
    if (length < 2 || i + length > v.byteLength) return null;
    if (sof.has(marker)) {
      if (length < 8) return null;
      return allow(v.getUint16(i + 5), v.getUint16(i + 3));
    }
    i += length;
  }
  return null;
}
