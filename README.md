# Lighthouse loop

A seamless 12-second night scene: a lighthouse sweeps its beam over a moonlit sea while a sailboat rides the swell. It's drawn frame by frame with the HTML5 Canvas 2D API and rendered to video two ways:

- **In the browser:** `index.html` previews the loop live and lets you scrub, change the random seed, save a still, and record the loop with `MediaRecorder`.
- **On the command line:** `render.mjs` draws every frame offscreen and pipes the raw pixels into FFmpeg, which writes an H.264 MP4 at any size or frame rate.

![Poster frame](out/poster.png)

## How it works

All drawing lives in [`scene.js`](scene.js), a plain ES module with no dependencies:

```js
import { createScene, drawFrame, DURATION, FPS } from './scene.js';

const scene = createScene(7);          // the seed fixes stars, clouds, hills
drawFrame(ctx, 1920, 1080, 3.5, scene); // paint t = 3.5 s on any 2D context
```

`drawFrame` is a pure function of time. Every moving part (twinkling stars, waves, moon glitter, the boat, both lamp beams) runs at a whole-number multiple of the loop's phase `2π · t / 12`. That makes frame 360 identical to frame 0, so the loop has no seam.

The same module runs in the browser and in Node (through [`@napi-rs/canvas`](https://github.com/Brooooooklyn/canvas)), so the preview and the rendered file always match.

## Render an MP4

Requires Node 18.17 or later. FFmpeg comes bundled with [`ffmpeg-static`](https://github.com/eugeneware/ffmpeg-static). To use your own build, set `FFMPEG_PATH`.

```sh
npm install
npm run render            # out/lighthouse.mp4, 1920×1080, 30 fps, one loop
npm run render:4k         # out/lighthouse-4k.mp4, 3840×2160
npm run poster            # out/poster.png
```

Options for `node render.mjs`:

| Flag | Default | Meaning |
| --- | --- | --- |
| `--width`, `--height` | `1920`, `1080` | Output size in pixels |
| `--fps` | `30` | Frame rate |
| `--seed` | `7` | Random seed for the scene's layout |
| `--loops` | `1` | Number of 12-second loops to render |
| `--crf` | `18` | x264 quality (lower is better and larger) |
| `--out` | `out/lighthouse.mp4` | Output file |
| `--poster`, `--at` | off, `2.6` | Write a single PNG at time `--at` instead of a video |

On a typical laptop, a 1080p loop renders in about 13 seconds.

## Preview in the browser

ES modules don't load over `file://`, so serve the folder:

```sh
npm run serve             # http://localhost:8080
```

The page also works unchanged on GitHub Pages or any other static host.

| Control | Action |
| --- | --- |
| Space | Play or pause |
| ← / → | Step one frame |
| Seed / Shuffle | Re-roll the stars, clouds, hills and boat |
| Record 12 s loop | Captures one loop in real time: MP4 in Chrome and Safari, WebM in Firefox |

## Files

```
scene.js     the scene: createScene(seed), drawFrame(ctx, w, h, t, scene)
index.html   live preview, scrubber and in-browser recorder
render.mjs   offscreen renderer that pipes frames to FFmpeg
```

## License

MIT
