import { FRAME_CHECK_LIMIT, getFrameReport, getPreviewSize, groupFrameEntries, formatFrameRanges, readZipFrameEntries } from '../frame-checker.js';

const root = document.getElementById('frame-checker');
if (root) setup(root);

function setup(root) {
  const el = name => root.querySelector('#fc-' + name);
  const status = el('status');
  const result = el('result');
  const files = el('file');
  const folder = el('folder');
  const start = el('start');
  const end = el('end');
  const select = el('sequence');
  const error = el('error');
  const copy = el('copy');
  const text = el('ranges');
  const preview = el('preview');
  let groups = [];
  let task = 0;
  let previewTask = 0;
  let rangeCopy = '';
  let objectUrls = [];
  let previewGroup = null;
  const fmt = n => Number(n).toLocaleString();

  function clearPreview() {
    previewTask++;
    objectUrls.forEach(url => URL.revokeObjectURL(url));
    objectUrls = [];
    el('thumbs').replaceChildren();
    preview.hidden = true;
    previewGroup = null;
  }

  function reset() {
    task++;
    groups = [];
    result.hidden = true;
    files.value = '';
    folder.value = '';
    start.value = '';
    end.value = '';
    error.textContent = '';
    status.textContent = '';
    clearPreview();
  }

  async function scan(input) {
    const current = ++task;
    clearPreview();
    result.hidden = true;
    start.value = '';
    end.value = '';
    status.textContent = 'Checking filenames…';
    try {
      if (!input.length) { status.textContent = 'Choose some PNG or JPG files, or one ZIP.'; return; }
      if (input.length > FRAME_CHECK_LIMIT) throw new Error('Scan up to 65,000 filenames at a time.');
      const archiveCount = input.filter(file => /\.zip$/i.test(file.name)).length;
      if (archiveCount && input.length !== 1) throw new Error('Select one ZIP at a time, without loose images.');
      const { entries, skipped: archiveSkipped } = archiveCount
        ? await readZipFrameEntries(input[0])
        : { entries: input.map(file => ({ path: file.webkitRelativePath || file.name, file })), skipped: 0 };
      if (current !== task) return;
      show(entries, archiveSkipped, archiveCount ? 'ZIP scanned without extracting images. ' : '');
    } catch (e) {
      if (current === task) status.textContent = e.message || 'These files could not be checked.';
    }
  }

  function show(entries, archiveSkipped = 0, notice = '') {
    const analysis = groupFrameEntries(entries);
    groups = analysis.groups;
    const skipped = analysis.skipped + archiveSkipped;
    if (!groups.length) {
      status.textContent = 'No numbered PNG or JPG filenames found.' + (skipped ? ' ' + fmt(skipped) + ' entries skipped.' : '');
      return;
    }
    const shown = groups.slice(0, 500);
    select.replaceChildren(...shown.map((group, idx) => new Option(group.label + ' · ' + fmt(group.total) + ' files', String(idx))));
    status.textContent = notice + 'Found ' + fmt(groups.length) + (groups.length === 1 ? ' sequence.' : ' sequences.')
      + (skipped ? ' ' + fmt(skipped) + ' unsupported or unnumbered entries skipped.' : '')
      + (groups.length > shown.length ? ' Showing the 500 largest groups; choose a narrower folder to check the others.' : '');
    result.hidden = false;
    render();
  }

  function render() {
    const group = groups[Number(select.value)];
    if (!group) return;
    const shouldRefresh = group !== previewGroup;
    const numberFrom = input => input.value === '' && !input.validity.badInput ? null : input.valueAsNumber;
    try {
      const report = getFrameReport(group, numberFrom(start), numberFrom(end));
      error.textContent = '';
      el('present').textContent = fmt(report.present);
      el('missing').textContent = fmt(report.missingCount);
      el('duplicates').textContent = fmt(report.duplicates.length);
      el('bounds').textContent = 'Checked frames ' + fmt(report.start) + '–' + fmt(report.end) + '.'
        + (report.outside ? ' ' + fmt(report.outside) + ' unique frame numbers outside this range.' : '');
      rangeCopy = formatFrameRanges(report.ranges, group.padding);
      text.value = formatFrameRanges(report.ranges.slice(0,300), group.padding);
      copy.disabled = !rangeCopy;
      el('copy-note').textContent = '';
      el('range-note').textContent = report.ranges.length
        ? fmt(report.ranges.length) + ' missing ranges.' + (report.ranges.length > 300 ? ' First 300 shown; Copy includes all.' : '')
        : 'No gaps in the selected range.';
      const shown = report.duplicates.slice(0,50);
      el('duplicate-note').textContent = shown.length
        ? 'More than one file has the same frame number. Includes files outside the selected range.'
          + (report.duplicates.length > shown.length ? ' First 50 duplicates shown.' : '')
        : 'No duplicate frame numbers.';
      const duplicateRows = shown.map(item => {
        const li = document.createElement('li');
        li.textContent = String(item.number).padStart(group.padding,'0') + ' (' + fmt(item.count) + ' files): ' + item.paths.join(', ');
        return li;
      });
      el('duplicate-list').replaceChildren(...duplicateRows);
      if (shouldRefresh) void showPreview(group, report.records);
    } catch (e) {
      error.textContent = e.message;
      text.value = '';
      rangeCopy = '';
      copy.disabled = true;
      el('copy-note').textContent = '';
      el('range-note').textContent = 'Enter a valid range to check for gaps.';
      el('duplicate-note').textContent = '';
      el('duplicate-list').replaceChildren();
      for (const id of ['present','missing','duplicates']) el(id).textContent = '–';
      el('bounds').textContent = '';
      if (shouldRefresh) clearPreview();
    }
  }

  async function showPreview(group, records) {
    clearPreview();
    const current = previewTask;
    previewGroup = group;
    for (const [, data] of records.slice(0, 18)) {
      if (objectUrls.length >= 6) break;
      try {
        if (!data.file || !await getPreviewSize(data.file)) continue;
        if (current !== previewTask) return;
        const url = URL.createObjectURL(data.file);
        objectUrls.push(url);
        const figure = document.createElement('figure');
        figure.className = 'fc-thumbnail';
        const img = document.createElement('img');
        img.src = url;
        img.alt = '';
        img.loading = 'lazy';
        img.decoding = 'async';
        const label = document.createElement('figcaption');
        label.textContent = data.file.name;
        label.title = data.file.name;
        figure.append(img,label);
        el('thumbs').append(figure);
        preview.hidden = false;
      } catch { /* Skip preview if the file is not readable. The filename report remains valid. */ }
    }
  }

  el('choose-files').addEventListener('click', () => files.click());
  el('choose-folder').addEventListener('click', () => {
    if ('webkitdirectory' in folder) folder.click();
    else status.textContent = 'Folder selection is unavailable in this browser. Choose loose images or a ZIP instead.';
  });
  for (const input of [files,folder]) input.addEventListener('change', () => {
    const list = Array.from(input.files || []);
    input.value = '';
    void scan(list);
  });
  el('drop').addEventListener('dragover', event => { if (event.dataTransfer?.types.includes('Files')) event.preventDefault(); });
  el('drop').addEventListener('drop', event => {
    if (!event.dataTransfer?.types.includes('Files')) return;
    event.preventDefault();
    void scan(Array.from(event.dataTransfer.files));
  });
  el('demo').addEventListener('click', () => {
    reset();
    start.value = '0';
    end.value = '8';
    show(['shot_0000.png','shot_0001.png','shot_0004.png','shot_0004.jpg','shot_0007.png'].map(path => ({ path })),
      0, 'Example loaded: 5 files, with a duplicate at frame 4. ');
  });
  select.addEventListener('change', () => { start.value = ''; end.value = ''; render(); });
  el('update').addEventListener('click', render);
  for (const input of [start,end]) {
    input.addEventListener('change', render);
    input.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); render(); } });
  }
  copy.addEventListener('click', async () => {
    if (!rangeCopy) return;
    try {
      await navigator.clipboard.writeText(rangeCopy);
      el('copy-note').textContent = 'Copied all missing ranges.';
    } catch {
      text.value = rangeCopy;
      text.focus();
      text.select();
      el('copy-note').textContent = 'Use your browser’s Copy command to copy the selected ranges.';
    }
  });
  el('clear').addEventListener('click', () => { reset(); el('choose-files').focus(); });
}
