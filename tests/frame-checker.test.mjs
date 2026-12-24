import { test } from 'node:test';
import assert from 'node:assert/strict';
import { zipSync } from 'fflate';
import { parseFramePath, groupFrameEntries, getFrameReport, formatFrameRanges, readZipFrameEntries, getPreviewSize } from '../src/frame-checker.js';

const paths = files => files.map(path => ({ path }));

test('group by folder and basename, preserve mixed extension duplicates and FrameExtract indexes', () => {
  const source = paths(['A/shot_000.png', 'A/shot_002.jpg', 'A/shot_002.png', 'B/shot_001.jpg', 'A/other_002.jpg', 'hero/frame_00001_0.000s.png', 'hero/frame_00003_2.500s.png','note.txt','../missing_1.png']);
  const { groups, skipped } = groupFrameEntries(source);
  assert.equal(skipped, 2);
  assert.equal(groups.length, 4);
  const group = groups.find(g => g.label === 'A/shot_#');
  const report = getFrameReport(group,0,4);
  assert.equal(report.present, 2);
  assert.equal(report.missingCount, 3);
  assert.equal(formatFrameRanges(report.ranges,group.padding),'001, 003-004');
  assert.deepEqual(report.duplicates.map(({number,count}) => [number,count]), [[2,2]]);
  assert.equal(parseFramePath('hero/frame_00003_2.500s.png').frame, 3);
  assert.equal(parseFramePath('C:\\seq\\file_01.JPG').frame, 1);
});

test('gap calculation detects boundary omissions without expanding large ranges', () => {
  const {groups:[group]} = groupFrameEntries(paths(['shot_0005.png','shot_0006.jpg']));
  assert.deepEqual(getFrameReport(group).ranges, []);
  const large = getFrameReport(group,0,999_999_999);
  assert.deepEqual(large.ranges, [[0,4],[7,999_999_999]]);
  assert.equal(large.missingCount, 999_999_998);
  assert.equal(getFrameReport(group,7,8).outside, 2);
  assert.throws(() => getFrameReport(group,6,5), /start/);
  assert.throws(() => getFrameReport(group,-1,5), /whole frame/);
});

test('ZIP reads directory filenames without reading or inflating a payload', async () => {
  const raw = zipSync({'sequence/frame_0000.png':new Uint8Array([10]),'sequence/frame_0002.jpg':new Uint8Array([20]),'readme.txt':new Uint8Array([1])});
  const archive = new Blob([raw]);
  const indexes = await readZipFrameEntries(archive);
  assert.equal(indexes.skipped,1);
  const [{ ranges }] = groupFrameEntries(indexes.entries).groups.map(group => getFrameReport(group));
  assert.equal(formatFrameRanges(ranges,4),'0001');
  // A corrupt local-data record does not affect the central-directory name scan.
  raw[0] = 0;
  assert.equal((await readZipFrameEntries(new Blob([raw]))).entries.length, 2);
});

test('ZIP validation rejects truncated, split, oversized and ZIP64 directories', async () => {
  const raw = zipSync({'frame_0001.png':new Uint8Array([1])});
  const bad = raw.slice();
  const p = bad.byteLength-22;
  const dv = new DataView(bad.buffer);
  dv.setUint16(p+4,1,true);
  await assert.rejects(readZipFrameEntries(new Blob([bad])), /multi-part/);
  dv.setUint16(p+4,0,true);
  dv.setUint32(p+12,0xffffffff,true);
  await assert.rejects(readZipFrameEntries(new Blob([bad])), /ZIP64/);
  dv.setUint32(p+12,16*1024*1024+1,true);
  await assert.rejects(readZipFrameEntries(new Blob([bad])), /16 MB/);
  await assert.rejects(readZipFrameEntries(new Blob([raw.slice(0,-3)])), /invalid/);
});

test('PNG previews are limited using the dimensions from the file header', async () => {
  const bytes = new Uint8Array(24);
  const v = new DataView(bytes.buffer);
  v.setUint32(0,0x89504e47);v.setUint32(4,0x0d0a1a0a);v.setUint32(12,0x49484452);
  v.setUint32(16,100);v.setUint32(20,50);
  assert.deepEqual(await getPreviewSize(new Blob([bytes])), {width:100,height:50});
  v.setUint32(16,40_000);v.setUint32(20,40_000);
  assert.equal(await getPreviewSize(new Blob([bytes])), null);
});
