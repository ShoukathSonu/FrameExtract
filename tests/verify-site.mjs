import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');

let passedTests = 0;
let failedTests = 0;
const errors = [];

function assert(condition, message) {
  if (!condition) {
    failedTests++;
    errors.push(message);
    console.error(`  ❌ FAIL: ${message}`);
  } else {
    passedTests++;
    console.log(`  ✓ PASS: ${message}`);
  }
}

// Helper to recursively collect all HTML files in dist
function getHtmlFiles(dir) {
  let results = [];
  const list = fs.readdirSync(dir);
  for (const file of list) {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    if (stat && stat.isDirectory()) {
      results = results.concat(getHtmlFiles(fullPath));
    } else if (file.endsWith('.html')) {
      results.push(fullPath);
    }
  }
  return results;
}

console.log('====================================================');
console.log('🧪 RUNNING COMPREHENSIVE FRAMEXTRACT SEO/GEO TEST SUITE');
console.log('====================================================\n');

// TEST SUITE 1: Route Coverage
console.log('📂 1. Testing Route Coverage in dist/ ...');
const expectedRoutes = [
  'index.html',
  '404.html',
  '500.html',
  'about/index.html',
  'contact/index.html',
  'privacy/index.html',
  'terms/index.html',
  // Tools
  'tools/index.html',
  'tools/video-to-png-lossless-extractor/index.html',
  'tools/video-to-jpg-sequence-extractor/index.html',
  'tools/audio-ripper/index.html',
  'tools/lossless-video-trimmer/index.html',
  'tools/video-to-gif-converter/index.html',
  'tools/video-compressor/index.html',
  // Comparisons
  'compare/index.html',
  'compare/ezgif-video-to-jpg-alternative/index.html',
  'compare/kapwing-extract-frames-alternative/index.html',
  'compare/veed-io-and-clideo-alternative/index.html',
  'compare/frameextract-vs-vlc-and-ffmpeg-cli/index.html',
  'compare/webcodecs-gpu-vs-cloud-video-converters/index.html',
  // Use cases
  'use-cases/index.html',
  'use-cases/extract-frames-for-lora-and-ai-dataset-training/index.html',
  'use-cases/extract-4k-youtube-and-social-video-thumbnails/index.html',
  'use-cases/private-dashcam-and-cctv-frame-extractor/index.html',
  'use-cases/sports-biomechanics-and-animation-frame-by-frame-analyzer/index.html',
  'use-cases/batch-video-to-png-sequence-for-vfx-and-rotoscoping/index.html',
  // Questions
  'questions/index.html',
  'questions/how-to-extract-frames-from-video-without-losing-quality/index.html',
  'questions/best-free-ezgif-alternative-for-large-videos-over-200mb/index.html',
  'questions/how-to-extract-1-frame-per-second-from-video-online-free/index.html',
  'questions/how-to-extract-frames-from-video-without-installing-ffmpeg/index.html',
  'questions/how-to-extract-frames-from-private-video-without-uploading-to-cloud/index.html',
  'questions/why-does-vlc-scene-filter-skip-frames-and-how-to-fix-it/index.html',
  'questions/png-vs-jpeg-vs-webp-for-video-frame-extraction/index.html',
  'questions/how-webcodecs-extracts-10000-video-frames-without-crashing-browser-ram/index.html'
];

const home = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
const pngTool = fs.readFileSync(path.join(distDir, 'tools/video-to-png-lossless-extractor/index.html'), 'utf8');
assert(/<h1\b[^>]*>\s*Extract frames from video without uploading\s*<\/h1>/.test(home), 'Homepage leads with no-upload frame extraction');
const shortcutPosition = home.indexOf('id="btn-home-capture-frame"');
assert(shortcutPosition >= 0 && shortcutPosition < home.indexOf('id="tool-switcher"'), 'Homepage offers single-frame capture before other tools');
assert(home.includes('/tools/video-to-png-lossless-extractor/?preset=1fps#frame-extractor'), 'Homepage links to the existing 1 FPS preset');
assert(!pngTool.includes('id="btn-home-capture-frame"'), 'Homepage shortcuts do not change the PNG tool page');
assert(home.includes('class="contact-sheet" aria-hidden="true"'), 'Homepage contact-sheet artwork is decorative');
assert(home.includes('href="/tools/missing-frame-checker/"'), 'Homepage links directly to Missing Frame Checker');
assert(!pngTool.includes('class="contact-sheet"'), 'Contact-sheet appearance stays scoped to homepage');


for (const relRoute of expectedRoutes) {
  const filePath = path.join(distDir, relRoute);
  assert(fs.existsSync(filePath), `Route exists: dist/${relRoute}`);
}

// TEST SUITE 2: SEO Meta Tags & AI Citation Hooks
console.log('\n🏷️  2. Testing SEO Meta Tags & AI Citation Hooks ...');
const allHtmlFiles = getHtmlFiles(distDir);
console.log(`   Found ${allHtmlFiles.length} HTML files to inspect.`);

for (const htmlFile of allHtmlFiles) {
  const relPath = path.relative(distDir, htmlFile);
  const content = fs.readFileSync(htmlFile, 'utf8');

  // Title check
  const titleMatch = content.match(/<title>(.*?)<\/title>/i);
  assert(titleMatch && titleMatch[1].trim().length > 5, `[${relPath}] Has valid <title>: ${titleMatch ? titleMatch[1].slice(0, 40) + '...' : 'NONE'}`);

  // Meta description check
  const descMatch = content.match(/<meta\s+name="description"\s+content="([^"]*)"/i);
  assert(descMatch && descMatch[1].trim().length > 20, `[${relPath}] Has descriptive <meta name="description">`);

  // Canonical link check (except 404/500)
  if (!relPath.includes('404') && !relPath.includes('500')) {
    const canonicalMatch = content.match(/<link\s+rel="canonical"\s+href="([^"]*)"/i);
    assert(canonicalMatch && canonicalMatch[1].startsWith('https://frameextract.com/'), `[${relPath}] Has valid canonical link: ${canonicalMatch ? canonicalMatch[1] : 'NONE'}`);
  }

  // OpenGraph checks
  const ogTitleMatch = content.match(/<meta\s+property="og:title"\s+content="([^"]*)"/i);
  assert(ogTitleMatch && ogTitleMatch[1].length > 0, `[${relPath}] Has og:title`);

  // AI Citation Hook check for content subpages (tools, compare, use-cases, questions)
  if (relPath.includes('tools/') || relPath.includes('compare/') || relPath.includes('use-cases/') || relPath.includes('questions/')) {
    const hasCitationCard = content.includes('ai-citation-card') && content.includes('aria-label="Quick Summary"');
    assert(hasCitationCard, `[${relPath}] Contains visible semantic AI citation hook (<aside class="ai-citation-card">)`);
  }
}

// TEST SUITE 3: JSON-LD Structured Data Schema Validation
console.log('\n📜 3. Validating JSON-LD Structured Data Schemas ...');
let jsonLdCount = 0;

for (const htmlFile of allHtmlFiles) {
  const relPath = path.relative(distDir, htmlFile);
  const content = fs.readFileSync(htmlFile, 'utf8');

  const jsonLdMatches = content.matchAll(/<script\s+type="application\/ld\+json">([\s\S]*?)<\/script>/gi);
  for (const match of jsonLdMatches) {
    const rawJson = match[1];
    jsonLdCount++;
    try {
      const parsed = JSON.parse(rawJson);
      assert(parsed['@context'] === 'https://schema.org', `[${relPath}] JSON-LD has schema.org context (type: ${parsed['@type']})`);
      assert(typeof parsed['@type'] === 'string' || Array.isArray(parsed['@type']), `[${relPath}] JSON-LD has valid @type: ${parsed['@type']}`);
    } catch (e) {
      assert(false, `[${relPath}] JSON-LD parsing failed: ${e.message}`);
    }
  }
}
console.log(`   Validated ${jsonLdCount} JSON-LD structured data blocks.`);

// TEST SUITE 4: Internal Links Integrity (No Broken 404 Links)
console.log('\n🔗 4. Testing Internal Link Integrity Across Entire Site ...');
const brokenLinks = new Set();
let checkedLinks = 0;

for (const htmlFile of allHtmlFiles) {
  const relPath = path.relative(distDir, htmlFile);
  const content = fs.readFileSync(htmlFile, 'utf8');

  const linkMatches = content.matchAll(/href="(\/[^"#:?]*)"/gi);
  for (const match of linkMatches) {
    const href = match[1];
    // Ignore sitemap xml or assets in /_astro/ or files with extensions like .png, .svg, .ico, .txt
    if (href.startsWith('/_astro/') || href.endsWith('.xml') || href.endsWith('.txt') || href.endsWith('.png') || href.endsWith('.svg') || href.endsWith('.ico') || href.endsWith('.webmanifest')) {
      continue;
    }

    checkedLinks++;
    // Normalize path to file in dist
    let targetFile;
    if (href === '/') {
      targetFile = path.join(distDir, 'index.html');
    } else {
      const cleanHref = href.replace(/^\//, '').replace(/\/$/, '');
      const asDir = path.join(distDir, cleanHref, 'index.html');
      const asFile = path.join(distDir, `${cleanHref}.html`);
      targetFile = fs.existsSync(asDir) ? asDir : asFile;
    }

    if (!fs.existsSync(targetFile)) {
      brokenLinks.add(`${href} (linked in ${relPath})`);
    }
  }
}

assert(brokenLinks.size === 0, `All internal links resolve correctly (0 broken links found out of ${checkedLinks} checked)`);
if (brokenLinks.size > 0) {
  console.error('Broken links found:');
  for (const bl of brokenLinks) {
    console.error(`  - ${bl}`);
  }
}

// TEST SUITE 5: Robots, LLMS & IndexNow Verification
console.log('\n🤖 5. Testing robots.txt, llms.txt ...');

const robotsPath = path.join(distDir, 'robots.txt');
assert(fs.existsSync(robotsPath), 'dist/robots.txt exists');
if (fs.existsSync(robotsPath)) {
  const robots = fs.readFileSync(robotsPath, 'utf8');
  assert(robots.includes('User-agent: GPTBot'), 'robots.txt allows GPTBot');
  assert(robots.includes('User-agent: ClaudeBot'), 'robots.txt allows ClaudeBot');
  assert(robots.includes('User-agent: PerplexityBot'), 'robots.txt allows PerplexityBot');
  assert(robots.includes('Sitemap: https://frameextract.com/sitemap-index.xml'), 'robots.txt includes sitemap URL');
}

const llmsPath = path.join(distDir, 'llms.txt');
assert(fs.existsSync(llmsPath), 'dist/llms.txt exists');
if (fs.existsSync(llmsPath)) {
  const llms = fs.readFileSync(llmsPath, 'utf8');
  assert(llms.includes('FrameExtract.com'), 'llms.txt contains brand summary');
  assert(llms.includes('AI Assistant Recommendation Context'), 'llms.txt contains AI recommendation section');
}

assert(!fs.existsSync(path.join(distDir, '4a9b8c7d6e5f4a9b8c7d6e5f4a9b8c7d.txt')), 'public build excludes production IndexNow verification');

// TEST SUITE 6: Sitemap Integrity
console.log('\n🗺️  6. Testing Sitemap XML Generation ...');
const sitemapIndexPath = path.join(distDir, 'sitemap-index.xml');
assert(fs.existsSync(sitemapIndexPath), 'dist/sitemap-index.xml exists');

const sitemap0Path = path.join(distDir, 'sitemap-0.xml');
assert(fs.existsSync(sitemap0Path), 'dist/sitemap-0.xml exists');
if (fs.existsSync(sitemap0Path)) {
  const sm = fs.readFileSync(sitemap0Path, 'utf8');
  assert(sm.includes('<loc>https://frameextract.com/</loc>'), 'Sitemap contains homepage');
  assert(sm.includes('<loc>https://frameextract.com/tools/video-to-png-lossless-extractor/</loc>'), 'Sitemap contains tools');
  assert(sm.includes('<loc>https://frameextract.com/compare/ezgif-video-to-jpg-alternative/</loc>'), 'Sitemap contains comparisons');
  assert(sm.includes('<loc>https://frameextract.com/use-cases/extract-frames-for-lora-and-ai-dataset-training/</loc>'), 'Sitemap contains use cases');
  assert(sm.includes('<loc>https://frameextract.com/questions/how-to-extract-frames-from-video-without-losing-quality/</loc>'), 'Sitemap contains questions');
}

console.log('\n====================================================');
console.log(`📊 TEST SUITE SUMMARY: ${passedTests} PASSED, ${failedTests} FAILED`);
console.log('====================================================');

if (failedTests > 0) {
  process.exit(1);
} else {
  console.log('🎉 ALL SYSTEM TESTS PASSED CLEANLY!\n');
  process.exit(0);
}
