#!/usr/bin/env node
// Render the scene to MP4 by piping raw RGBA frames into FFmpeg.
//
//   npm run render                         -> out/lighthouse.mp4 (1080p, 30 fps, 1 loop)
//   node render.mjs --loops 3 --fps 60     -> longer, smoother
//   node render.mjs --poster               -> out/poster.png only
//
// FFmpeg comes from the ffmpeg-static package; set FFMPEG_PATH to use your own.

import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { parseArgs } from 'node:util';
import { createCanvas } from '@napi-rs/canvas';
import { createScene, drawFrame, DURATION, FPS } from './scene.js';

const { values: o } = parseArgs({
  options: {
    width: { type: 'string', default: '1920' },
    height: { type: 'string', default: '1080' },
    fps: { type: 'string', default: String(FPS) },
    seed: { type: 'string', default: '7' },
    loops: { type: 'string', default: '1' },
    crf: { type: 'string', default: '18' },
    out: { type: 'string', default: 'out/lighthouse.mp4' },
    poster: { type: 'boolean', default: false },
    at: { type: 'string', default: '2.6' },
  },
});

const w = +o.width;
const h = +o.height;
const fps = +o.fps;
const scene = createScene(+o.seed);
const canvas = createCanvas(w, h);
const ctx = canvas.getContext('2d');

if (o.poster) {
  const file = o.out.endsWith('.png') ? o.out : 'out/poster.png';
  mkdirSync(dirname(file), { recursive: true });
  drawFrame(ctx, w, h, +o.at, scene);
  writeFileSync(file, await canvas.encode('png'));
  console.log(`Wrote ${file}`);
  process.exit(0);
}

const ffmpeg = process.env.FFMPEG_PATH || (await import('ffmpeg-static')).default;
const frames = Math.round(DURATION * fps * +o.loops);
mkdirSync(dirname(o.out), { recursive: true });

const ff = spawn(
  ffmpeg,
  [
    '-y', '-loglevel', 'error',
    '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`, '-r', String(fps), '-i', 'pipe:0',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', o.crf, '-pix_fmt', 'yuv420p',
    '-movflags', '+faststart', o.out,
  ],
  { stdio: ['pipe', 'inherit', 'inherit'] },
);
const done = new Promise((ok, fail) =>
  ff.on('close', (code) => (code === 0 ? ok() : fail(new Error(`ffmpeg exited with ${code}`)))),
);

const started = Date.now();
for (let i = 0; i < frames; i++) {
  drawFrame(ctx, w, h, i / fps, scene);
  const { data } = ctx.getImageData(0, 0, w, h);
  if (!ff.stdin.write(Buffer.from(data.buffer, data.byteOffset, data.byteLength))) {
    await new Promise((r) => ff.stdin.once('drain', r));
  }
  if (i % fps === 0 || i === frames - 1) {
    process.stdout.write(`\rFrame ${i + 1}/${frames}  ${(((i + 1) / frames) * 100).toFixed(0)}%   `);
  }
}
ff.stdin.end();
await done;
console.log(`\nWrote ${o.out} — ${w}x${h}, ${fps} fps, ${(frames / fps).toFixed(1)} s in ${((Date.now() - started) / 1000).toFixed(1)} s`);
