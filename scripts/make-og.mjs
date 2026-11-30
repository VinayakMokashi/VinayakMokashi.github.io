// Renders public/og.png (1200x630), the link-preview image, in the site's dark theme with its own
// fonts (Source Serif 4 and IBM Plex Mono, inlined from node_modules). The text comes from
// src/data/home.mjs. It needs a local Google Chrome (headless); nothing is fetched from the network.
// Run after a copy or design change: node scripts/make-og.mjs   (set CHROME=<path> if needed)
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { HERO } from '../src/data/home.mjs';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'public/og.png');
const CHROME = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].find((p) => p && fs.existsSync(p));
if (!CHROME) throw new Error('Chrome not found: set CHROME to its path');

const font = (pkg, file) => `data:font/woff2;base64,${fs.readFileSync(path.join(ROOT, 'node_modules/@fontsource', pkg, 'files', file)).toString('base64')}`;
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const head = HERO.headline.endsWith(HERO.emphasis)
  ? `${esc(HERO.headline.slice(0, -HERO.emphasis.length))}<em>${esc(HERO.emphasis)}</em>`
  : esc(HERO.headline);

// Dark-theme tokens from src/styles/global.css.
const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face { font-family: 'Source Serif 4'; font-style: normal; font-weight: 400; src: url(${font('source-serif-4', 'source-serif-4-latin-400-normal.woff2')}) format('woff2'); }
@font-face { font-family: 'Source Serif 4'; font-style: italic; font-weight: 400; src: url(${font('source-serif-4', 'source-serif-4-latin-400-italic.woff2')}) format('woff2'); }
@font-face { font-family: 'IBM Plex Mono'; font-style: normal; font-weight: 400; src: url(${font('ibm-plex-mono', 'ibm-plex-mono-latin-400-normal.woff2')}) format('woff2'); }
@font-face { font-family: 'IBM Plex Mono'; font-style: normal; font-weight: 500; src: url(${font('ibm-plex-mono', 'ibm-plex-mono-latin-500-normal.woff2')}) format('woff2'); }
html, body { margin: 0; width: 1200px; height: 630px; overflow: hidden; }
body { position: relative; background: #100F0D; color: #ECE6DB; font-family: 'Source Serif 4', serif; -webkit-font-smoothing: antialiased; }
body::before { content: ''; position: absolute; inset: 0; background: radial-gradient(ellipse 62% 58% at 80% 26%, rgba(232, 184, 109, 0.1), transparent 72%); }
.page { position: absolute; inset: 70px 80px 62px; display: flex; flex-direction: column; }
.kicker { font: 500 21px/1.4 'IBM Plex Mono', monospace; letter-spacing: 0.09em; text-transform: uppercase; color: #9D9588; }
h1 { margin: 34px 0 0; max-width: 1040px; font-weight: 400; font-size: 74px; line-height: 1.04; letter-spacing: -0.024em; }
h1 em { letter-spacing: -0.018em; }
.sub { margin: 32px 0 0; max-width: 940px; font-size: 28px; line-height: 1.45; color: #C8C0B3; }
.foot { margin-top: auto; padding-top: 22px; border-top: 1px solid rgba(232, 184, 109, 0.5); display: flex; justify-content: space-between; font: 400 22px/1 'IBM Plex Mono', monospace; color: #C8C0B3; }
.cites { font-weight: 500; color: #E8B86D; }
</style></head><body><div class="page">
<p class="kicker">${esc(HERO.eyebrow)}</p>
<h1>${head}</h1>
<p class="sub">${esc(HERO.sub)}</p>
<p class="foot"><span>vinayakmokashi.github.io</span><span class="cites">[1] [2] [3]</span></p>
</div></body></html>`;

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'og-'));
try {
  const page = path.join(tmp, 'og.html');
  fs.writeFileSync(page, html);
  const r = spawnSync(CHROME, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', '--force-color-profile=srgb',
    '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-background-networking',
    '--disable-component-update', '--disable-sync', `--user-data-dir=${path.join(tmp, 'profile')}`,
    '--window-size=1200,630', '--virtual-time-budget=3000', `--screenshot=${OUT}`, pathToFileURL(page).href,
  ], { stdio: 'pipe', timeout: 60000 });
  if (r.status !== 0 || !fs.existsSync(OUT)) throw new Error(`Chrome failed (${r.status}): ${String(r.stderr).slice(0, 400)}`);
  const png = fs.readFileSync(OUT);
  console.log(`public/og.png written: ${png.readUInt32BE(16)}x${png.readUInt32BE(20)}, ${png.length} bytes`);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
