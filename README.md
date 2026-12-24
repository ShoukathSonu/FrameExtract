# FrameExtract

**Save still images from a video without uploading it.** FrameExtract runs in
your browser, so the video and extracted frames stay on your device.

- **[Extract frames](https://frameextract.com/):** Pick one exact frame, sample
  one frame per second, or export a sequence as a ZIP of PNGs or JPEGs.
- **[Find missing frames](https://frameextract.com/tools/missing-frame-checker/):**
  Drop in a numbered image sequence or ZIP to see which frame numbers are missing.
  For example, if you have `frame_0001.png`, `frame_0002.png`, and
  `frame_0004.png`, the checker flags frame **0003**.

Use it to grab a thumbnail, pull reference stills from a clip, or check a
render before handing it off. The [toolbox](https://frameextract.com/tools/)
also includes video trimming, audio extraction, GIF conversion, and compression.

## Run locally

Use Node.js 22.12+ (or a newer active LTS) and npm:

```sh
npm ci
npm run dev
```

Open the local URL printed by Astro. A current Chromium-based browser is
recommended for the WebCodecs path. Some formats and tools download their
FFmpeg WebAssembly dependency on demand; the video itself is not uploaded.

## Build and test

```sh
npm run build
npm test
node --test tests/*.test.mjs
```

The source snapshot excludes the production analytics tag and search-engine
submission settings. If hosting a fork, update the canonical URLs, sitemap,
and site branding. Preserve the browser isolation headers where required.

## Contributing

Open an issue with steps to reproduce, browser and OS versions, and a
synthetic or openly licensed media sample. Don't include private videos or logs
with personal information. Run the build and tests before submitting changes.

## License

Original application code and documentation are [MIT licensed](LICENSE).
This does not grant rights to the FrameExtract name or logo. Third-party
dependencies retain their own licenses. The FFmpeg WASM core is fetched at
runtime and is not included in this repo; see its
[license notes](https://ffmpegwasm.netlify.app/docs/faq/).
