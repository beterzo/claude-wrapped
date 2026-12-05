#!/usr/bin/env node
// Claude Wrapped video: plays the story page in a hidden browser and records it frame by frame
// into an mp4 (1080x1920, with the music). Everything stays on this computer.
//
//   node video.mjs [page.html] [--out <file.mp4>] [--fps 30] [--lang nl|en] [--stills <dir>] [--stills-only] [--no-open]
//
// How it works: every clock in the page (timers, requestAnimationFrame, CSS animations, WebAudio)
// runs on a virtual clock that this script advances one frame at a time. So each frame is exact,
// the music lines up to the millisecond, and a slow computer only makes the render take longer.
//
// Needs: a Chrome, Edge or Chromium on this computer, plus two helpers that are installed into
// this folder on first use: playwright-core (drives the browser) and, only when ffmpeg is not
// already installed, ffmpeg-static (writes the mp4).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SKILL = path.resolve(HERE, '..');
const argv = process.argv.slice(2);
const FLAGS_WITH_VALUE = new Set(['--out', '--fps', '--lang', '--stills']);
const arg = (name, def) => { const i = argv.indexOf('--' + name); return i === -1 ? def : (argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : true); };
const positional = argv.filter((a, i) => !a.startsWith('--') && !FLAGS_WITH_VALUE.has(argv[i - 1]));
const LANG = String(arg('lang', 'nl')).toLowerCase() === 'en' ? 'en' : 'nl';
const t = (en, nl) => (LANG === 'nl' ? nl : en);
const FPS = Math.max(10, Math.min(60, Number(arg('fps', 30)) || 30));
const OPEN = !argv.includes('--no-open');
const STILLS_ONLY = argv.includes('--stills-only');
const STILLS_DIR = (v => (v && v !== true ? path.resolve(String(v)) : null))(arg('stills', null));
const log = (...a) => process.stderr.write(a.join(' ') + '\n');
let cleanup = () => {};
const fail = (msg, code = 1) => { log('\n' + msg); cleanup(); process.exit(code); };

// ---------- which page ----------
function findPage() {
  if (positional[0]) return path.resolve(positional[0]);
  const dir = path.join(os.homedir(), 'claude-wrapped');
  let best = null;
  try { for (const f of fs.readdirSync(dir)) if (/^claude-wrapped-\d{4}\.html$/.test(f)) { const p = path.join(dir, f), m = fs.statSync(p).mtimeMs; if (!best || m > best.m) best = { p, m }; } } catch {}
  return best && best.p;
}
const PAGE = findPage();
if (!PAGE || !fs.existsSync(PAGE)) fail(t(
  'No Claude Wrapped page found. Build it first with: node scripts/wrapped.mjs',
  'Geen Claude Wrapped-pagina gevonden. Maak die eerst met: node scripts/wrapped.mjs'), 2);
const OUT = path.resolve(String((v => (v && v !== true ? v : PAGE.replace(/\.html?$/i, '') + '.mp4'))(arg('out', null))));

// ---------- helpers: installed on first use, into this folder only ----------
const require = createRequire(path.join(SKILL, 'package.json'));
const has = name => { try { require.resolve(name); return true; } catch { return false; } };
const runs = cmd => { try { return spawnSync(cmd, ['-version'], { stdio: 'ignore' }).status === 0; } catch { return false; } };
function ensureDeps() {
  const systemFfmpeg = STILLS_ONLY || runs('ffmpeg');
  const need = ['playwright-core@1', ...(systemFfmpeg ? [] : ['ffmpeg-static@5'])];
  const missing = need.filter(n => !has(n.split('@')[0]));
  if (missing.length) {
    log(t(`One-time setup: installing ${missing.map(n => n.split('@')[0]).join(' and ')} into ${SKILL} ...`,
      `Eenmalig klaarzetten: ${missing.map(n => n.split('@')[0]).join(' en ')} installeren in ${SKILL} ...`));
    // Always name everything that is needed: npm removes helpers that are not named in the same call.
    const r = spawnSync('npm', ['install', '--no-save', '--no-audit', '--no-fund', '--loglevel=error', ...need],
      { cwd: SKILL, stdio: ['ignore', 2, 2], shell: process.platform === 'win32' });
    if (r.status !== 0 || need.some(n => !has(n.split('@')[0]))) fail(t(
      'Could not install the video helpers (npm install failed). Check your internet connection and try again. The page itself works without them.',
      'De hulpmiddelen voor de video konden niet worden geïnstalleerd (npm install mislukte). Controleer je internetverbinding en probeer het opnieuw. De pagina zelf werkt ook zonder.'), 3);
  }
  const ffmpeg = STILLS_ONLY ? null : systemFfmpeg ? 'ffmpeg' : require('ffmpeg-static');
  if (!STILLS_ONLY && !systemFfmpeg && (!ffmpeg || !fs.existsSync(ffmpeg))) fail(t(
    'ffmpeg is missing and could not be downloaded. Install ffmpeg (Mac: brew install ffmpeg, Windows: winget install ffmpeg) and try again.',
    'ffmpeg ontbreekt en kon niet worden gedownload. Installeer ffmpeg (Mac: brew install ffmpeg, Windows: winget install ffmpeg) en probeer het opnieuw.'), 3);
  return { chromium: require('playwright-core').chromium, ffmpeg };
}

async function launchBrowser(chromium) {
  const args = ['--force-color-profile=srgb', '--hide-scrollbars', '--mute-audio'];
  const tries = [];
  if (process.env.CLAUDE_WRAPPED_BROWSER) tries.push({ executablePath: process.env.CLAUDE_WRAPPED_BROWSER });
  tries.push({ channel: 'chrome' }, { channel: 'msedge' }, { channel: 'chromium' }, {});
  for (const opt of tries) {
    try { const b = await chromium.launch({ headless: true, args, ...opt }); return { browser: b, name: opt.channel || opt.executablePath || 'chromium' }; } catch {}
  }
  fail(t(
    'No Chrome, Edge or Chromium found on this computer. Install Google Chrome, or run this once in the skill folder: npx playwright-core install chromium',
    'Geen Chrome, Edge of Chromium gevonden op deze computer. Installeer Google Chrome, of draai dit één keer in de skill-map: npx playwright-core install chromium'), 4);
}

// ---------- the virtual clock, runs inside the page before anything else ----------
function initScript(cfg) {
  // Fixed seed: the same page always gives the same video.
  let seed = 20261204 | 0;
  Math.random = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  const realSetTimeout = window.setTimeout.bind(window);

  // Chrome encodes canvas.toBlob in idle time. A page that is being recorded has none, so the share card
  // sometimes took up to 7 seconds and missed its frame. Encode at once instead.
  HTMLCanvasElement.prototype.toBlob = function (cb, type, quality) {
    const url = this.toDataURL(type, quality); const bin = atob(url.slice(url.indexOf(',') + 1));
    const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const blob = new Blob([bytes], { type: url.slice(5, url.indexOf(';')) });
    queueMicrotask(() => cb(blob));
  };
  let now = 0, nextId = 1;
  const timers = new Map(), rafs = new Map();
  const seen = new WeakSet(), anims = new Map();
  const errors = [];

  performance.now = () => now;
  window.setTimeout = (fn, d, ...a) => { const id = nextId++; timers.set(id, { t: now + Math.max(0, +d || 0), fn, a, every: 0 }); return id; };
  window.setInterval = (fn, d, ...a) => { const every = Math.max(1, +d || 0); const id = nextId++; timers.set(id, { t: now + every, fn, a, every }); return id; };
  window.clearTimeout = window.clearInterval = id => { timers.delete(id); };
  window.requestAnimationFrame = fn => { const id = nextId++; rafs.set(id, fn); return id; };
  window.cancelAnimationFrame = id => { rafs.delete(id); };

  // CSS animations and transitions: pause them and set their time by hand.
  const scan = () => { for (const an of document.getAnimations()) if (!seen.has(an)) { seen.add(an); anims.set(an, now); try { an.pause(); } catch (e) {} } };
  const apply = () => {
    const live = new Set(document.getAnimations());
    for (const [an, t0] of anims) {
      if (!live.has(an)) { anims.delete(an); continue; }
      const t = now - t0;
      let end = Infinity; try { end = an.effect.getComputedTiming().endTime; } catch (e) {}
      try { if (t >= end) { an.finish(); anims.delete(an); } else an.currentTime = t; } catch (e) { errors.push('anim ' + e.message); }
    }
  };
  const runTimers = (to) => {
    for (let guard = 0; guard < 200000; guard++) {
      let best = null, bid = 0;
      for (const [id, tm] of timers) if (tm.t <= to && (!best || tm.t < best.t || (tm.t === best.t && id < bid))) { best = tm; bid = id; }
      if (!best) break;
      if (best.t > now) now = best.t;
      if (best.every) best.t += best.every; else timers.delete(bid);
      try { best.fn(...best.a); } catch (e) { errors.push('timer ' + e.message); }
      scan();
    }
  };
  const advance = (to) => {
    runTimers(to);
    now = to;
    const cbs = [...rafs.values()]; rafs.clear();
    for (const cb of cbs) { try { cb(now); } catch (e) { errors.push('raf ' + e.message); } }
    scan();
    runTimers(to);
  };

  // How long the whole story runs, from the slides the page built.
  const totalMs = () => { let ms = cfg.coverHold + cfg.sumHold; for (const s of S) { if (s.quiz) ms += cfg.quizWait + 2400; else if (s.dur) ms += s.dur; } return ms; };

  // Sound: the music engine gets an OfflineAudioContext that moves along with the frames.
  const SR = 48000;
  let octx = null, renderDone = null, aStarted = false;
  const getCtx = () => {
    if (!octx) {
      octx = new OfflineAudioContext(2, Math.ceil(SR * (totalMs() / 1000 + 20)), SR);
      octx.__suspend = octx.suspend.bind(octx); octx.__resume = octx.resume.bind(octx);
      octx.suspend = () => Promise.resolve(); octx.resume = () => Promise.resolve();
    }
    return octx;
  };
  window.AudioContext = window.webkitAudioContext = function () { return getCtx(); };
  const audioTo = async (sec) => {
    if (!cfg.audio) return;
    const c = getCtx();
    let p; try { p = c.__suspend(sec); } catch (e) { errors.push('suspend ' + e.message); return; }
    if (!aStarted) { aStarted = true; renderDone = c.startRendering(); } else c.__resume().catch(() => {});
    try { await p; } catch (e) { errors.push('suspend@' + sec + ' ' + e.message); }
  };
  const audioFinish = async (durSec) => {
    if (!cfg.audio || !aStarted) return { bytes: 0, peak: 0 };
    const c = getCtx();
    c.__resume().catch(() => {});
    const buf = await renderDone;
    const n = Math.min(buf.length, Math.round(durSec * SR));
    const L = buf.getChannelData(0), R = buf.getChannelData(1);
    const wav = new Uint8Array(44 + n * 8), dv = new DataView(wav.buffer);
    const str = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
    str(0, 'RIFF'); dv.setUint32(4, 36 + n * 8, true); str(8, 'WAVE'); str(12, 'fmt '); dv.setUint32(16, 16, true);
    dv.setUint16(20, 3, true); dv.setUint16(22, 2, true); dv.setUint32(24, SR, true); dv.setUint32(28, SR * 8, true);
    dv.setUint16(32, 8, true); dv.setUint16(34, 32, true); str(36, 'data'); dv.setUint32(40, n * 8, true);
    let peak = 0;
    for (let i = 0, o = 44; i < n; i++, o += 8) { dv.setFloat32(o, L[i], true); dv.setFloat32(o + 4, R[i], true); const a = Math.max(Math.abs(L[i]), Math.abs(R[i])); if (a > peak) peak = a; }
    window.__wav = wav;
    return { bytes: wav.length, peak };
  };
  const wavChunk = (off, len) => { const s = window.__wav.subarray(off, off + len); let bin = ''; for (let i = 0; i < s.length; i += 0x8000) bin += String.fromCharCode.apply(null, s.subarray(i, i + 0x8000)); return btoa(bin); };

  // Direction: who clicks what, and when.
  const D = { lastIdx: -1, enter: 0, quizClicked: false, swatch: 0, done: false, marks: [] };
  const realSleep = ms => new Promise(r => realSetTimeout(r, ms));
  const cardReady = async (prevSrc) => { for (let i = 0; i < 1000; i++) { const img = document.getElementById('cardImg'); if (img && img.src && img.src !== prevSrc && img.complete && img.naturalWidth > 0) return true; await realSleep(10); } errors.push('card not ready'); return false; };
  const direct = async () => {
    for (let pass = 0; pass < 3; pass++) {
      const el = document.querySelector('.slide.active'); const idx = el ? +el.dataset.i : -1; const s = S[idx];
      if (idx !== D.lastIdx) { D.lastIdx = idx; D.enter = now; D.marks.push({ idx, id: s.id, t: now }); if (s.id === 'summary') await cardReady(''); }
      const since = now - D.enter;
      if (s.id === 'cover' && since >= cfg.coverHold) { document.getElementById('startBtn').click(); scan(); continue; }
      if (s.id === 'quiz' && !D.quizClicked && since >= cfg.quizWait) { D.quizClicked = true; el.querySelector('.opt[data-right="true"]').click(); scan(); }
      if (s.id === 'summary') {
        while (D.swatch < cfg.swatches.length && since >= cfg.swatches[D.swatch].at) {
          const prev = document.getElementById('cardImg').src;
          document.querySelector('#swatches button[data-i="' + cfg.swatches[D.swatch].i + '"]').click(); D.swatch++;
          await cardReady(prev); scan();
        }
        if (since >= cfg.sumHold) D.done = true;
      }
      break;
    }
  };
  const state = () => { const s = S[D.lastIdx] || {}; return { done: D.done, idx: D.lastIdx, id: s.id, dur: s.dur || 0, since: now - D.enter, now }; };
  const step = async (k) => { if (k > 0) await audioTo(k / cfg.fps); advance(k * 1000 / cfg.fps); await direct(); apply(); return state(); };
  window.__vt = {
    step,
    ready: () => typeof S !== 'undefined' && S.length > 2 && !!document.getElementById('startBtn'),
    totalMs, marks: () => D.marks, errors: () => errors, audioFinish, wavChunk,
  };
}

// ---------- run ----------
const cfg = {
  fps: FPS, audio: !STILLS_ONLY,
  coverHold: 3200,      // ms on the cover before "start"
  quizWait: 3800,       // ms on the quiz before the answer
  sumHold: 9500,        // ms on the share card
  swatches: [{ at: 4000, i: 1 }, { at: 5300, i: 2 }, { at: 6600, i: 3 }, { at: 7900, i: 0 }],
};
// When, within a slide, a still is taken (for --stills).
const stillAt = st => (st.id === 'cover' ? cfg.coverHold - 150 : st.id === 'quiz' ? cfg.quizWait - 150 : st.id === 'summary' ? 3000 : Math.max(st.dur * 0.8, st.dur - 600));

const { chromium, ffmpeg } = ensureDeps();
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'claude-wrapped-'));
cleanup = () => { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch {} };
// Keep a Mac awake while this runs. A closed lid still sleeps.
if (process.platform === 'darwin') { try { spawn('caffeinate', ['-i', '-w', String(process.pid)], { stdio: 'ignore', detached: true }).unref(); } catch {} }

const { browser, name: browserName } = await launchBrowser(chromium);
let ff = null;
try {
  const context = await browser.newContext({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
  await context.addInitScript(initScript, cfg);
  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', e => pageErrors.push(e.message));
  await page.goto(pathToFileURL(PAGE).href);
  const ready = await page.evaluate(() => !!(window.__vt && window.__vt.ready())).catch(() => false);
  if (!ready) fail(t(`${PAGE} is not a Claude Wrapped page from this skill. Build it again with: node scripts/wrapped.mjs`,
    `${PAGE} is geen Claude Wrapped-pagina van deze skill. Maak hem opnieuw met: node scripts/wrapped.mjs`), 2);
  // document.fonts.check() also says yes when nothing loaded, so count the fonts that really are.
  const fonts = await page.evaluate(async () => {
    try { await document.fonts.load('800 100px "Bricolage Grotesque"'); await document.fonts.load('700 30px "JetBrains Mono"'); await document.fonts.load('400 30px "JetBrains Mono"'); } catch (e) {}
    await document.fonts.ready;
    const ok = fam => [...document.fonts].some(f => f.status === 'loaded' && f.family.replace(/["']/g, '') === fam);
    return { display: ok('Bricolage Grotesque'), mono: ok('JetBrains Mono') };
  });
  if (!fonts.display || !fonts.mono) fail(t('The fonts in the page did not load, so the video would look wrong. Build the page again with: node scripts/wrapped.mjs',
    'De fonts in de pagina zijn niet geladen, dus de video zou er verkeerd uitzien. Maak de pagina opnieuw met: node scripts/wrapped.mjs'), 5);

  const cdp = await context.newCDPSession(page);
  // Browsers differ in whether a screenshot already counts the device scale. Measure once, so every frame is 1080 wide.
  const probe = Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: 540, height: 960, scale: 1 } })).data, 'base64');
  const scale = 1080 / probe.readUInt32BE(16);
  const shoot = async () => Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 98, optimizeForSpeed: true, clip: { x: 0, y: 0, width: 540, height: 960, scale } })).data, 'base64');

  const totalMs = await page.evaluate(() => window.__vt.totalMs());
  const totalFrames = Math.ceil(totalMs / 1000 * FPS);
  if (STILLS_DIR) fs.mkdirSync(STILLS_DIR, { recursive: true });
  log(STILLS_ONLY
    ? t(`Taking a still of every slide from ${PAGE}`, `Van elke slide een beeld maken uit ${PAGE}`)
    : t(`Recording ${Math.round(totalMs / 1000)} seconds at ${FPS} frames per second with ${browserName}. This takes a few minutes, leave it running.`,
      `Opnemen: ${Math.round(totalMs / 1000)} seconden op ${FPS} beelden per seconde met ${browserName}. Dit duurt een paar minuten, laat het lopen.`));

  const silent = path.join(tmp, 'beeld.mp4');
  if (!STILLS_ONLY) {
    ff = spawn(ffmpeg, ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', 'pipe:0',
      '-vf', 'scale=1080:1920:flags=lanczos:in_color_matrix=bt601:in_range=full:out_color_matrix=bt709:out_range=tv,format=yuv420p',
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-g', String(FPS * 2),
      '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', silent],
      { stdio: ['pipe', 'ignore', 'pipe'] });
    ff.stderr.on('data', d => process.stderr.write(d));
    ff.stdin.on('error', () => {});
  }
  const ffDone = ff ? new Promise(r => ff.on('close', r)) : Promise.resolve(0);

  const t0 = Date.now(); const stilled = new Set();
  let k = 0, lastPct = 0, st = { done: false };
  for (; !st.done && k < totalFrames + FPS * 30; k++) {
    st = await page.evaluate(n => window.__vt.step(n), k);
    const wantStill = STILLS_DIR && !stilled.has(st.idx) && st.since >= stillAt(st);
    let buf = null;
    if (!STILLS_ONLY || wantStill) buf = await shoot();
    if (wantStill) { stilled.add(st.idx); fs.writeFileSync(path.join(STILLS_DIR, `${String(st.idx + 1).padStart(2, '0')}-${st.id}.jpg`), buf); }
    if (ff) { if (ff.exitCode !== null) fail(t('ffmpeg stopped unexpectedly.', 'ffmpeg stopte onverwacht.'), 6); if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r)); }
    const pct = Math.floor(Math.min(99, (k / totalFrames) * 100) / 10) * 10;
    if (!STILLS_ONLY && pct > lastPct) { lastPct = pct; const left = (Date.now() - t0) / (k + 1) * Math.max(0, totalFrames - k) / 1000; log(`  ${pct}%  (${t('about', 'nog ongeveer')} ${Math.max(1, Math.round(left / 60))} min${t(' left', '')})`); }
  }
  if (!st.done) fail(t('The story did not reach its last slide.', 'Het verhaal kwam niet bij de laatste slide.'), 6);
  const errors = await page.evaluate(() => window.__vt.errors());
  const marks = await page.evaluate(() => window.__vt.marks());
  if (pageErrors.length || errors.length) log(t('Note, the page reported:', 'Let op, de pagina meldde:'), [...pageErrors, ...errors].slice(0, 5).join(' | '));

  if (STILLS_ONLY) {
    log(t(`${stilled.size} stills in ${STILLS_DIR}`, `${stilled.size} beelden in ${STILLS_DIR}`));
    console.log(STILLS_DIR);
  } else {
    ff.stdin.end();
    if (await ffDone !== 0) fail(t('ffmpeg could not write the video.', 'ffmpeg kon de video niet schrijven.'), 6);
    const dur = k / FPS;
    // Sound out of the page, in pieces (one big string does not fit through the wire).
    const a = await page.evaluate(d => window.__vt.audioFinish(d), dur);
    const wav = path.join(tmp, 'geluid.wav');
    if (a.bytes > 44) {
      const fd = fs.openSync(wav, 'w'); const CH = 3 * 1024 * 1024;
      for (let off = 0; off < a.bytes; off += CH) fs.writeSync(fd, Buffer.from(await page.evaluate(([o, l]) => window.__vt.wavChunk(o, l), [off, CH]), 'base64'));
      fs.closeSync(fd);
    }
    const run = args => spawnSync(ffmpeg, args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    fs.mkdirSync(path.dirname(OUT), { recursive: true });
    let sound = a.bytes > 44 && a.peak > 0.001;
    if (sound) {
      // Bring the music to about -16 LUFS (only up, never more than 9 dB), limit the peaks, fade out at the end.
      const m = run(['-hide_banner', '-i', wav, '-af', 'ebur128', '-f', 'null', '-']).stderr.match(/Integrated loudness:\s*I:\s*(-?[\d.]+) LUFS/);
      const I = m ? parseFloat(m[1]) : NaN;
      const gain = Number.isFinite(I) ? Math.max(0, Math.min(9, -16 - I)) : 0;
      const r = run(['-y', '-loglevel', 'error', '-i', silent, '-i', wav, '-c:v', 'copy',
        '-af', `volume=${gain.toFixed(2)}dB,alimiter=limit=0.89:level=false,afade=t=out:st=${Math.max(0, dur - 1.6).toFixed(3)}:d=1.6`,
        '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-shortest', '-movflags', '+faststart', OUT]);
      if (r.status !== 0) { log(r.stderr || ''); sound = false; }
    }
    if (!sound) {
      log(t('Note: no sound could be recorded, the video is silent.', 'Let op: er kon geen geluid worden opgenomen, de video is stil.'));
      if (run(['-y', '-loglevel', 'error', '-i', silent, '-c:v', 'copy', '-movflags', '+faststart', OUT]).status !== 0) fail(t('Could not write the video.', 'De video kon niet worden geschreven.'), 6);
    }
    fs.writeFileSync(OUT.replace(/\.mp4$/i, '') + '.video.json', JSON.stringify({ page: PAGE, video: OUT, fps: FPS, frames: k, seconds: +dur.toFixed(2), sound, browser: browserName, renderSeconds: Math.round((Date.now() - t0) / 1000), slides: marks.map(m => ({ id: m.id, at: +(m.t / 1000).toFixed(2) })) }, null, 2));
    log(t(`Done in ${Math.round((Date.now() - t0) / 60000)} min: ${Math.round(dur)} seconds, 1080x1920, ${(fs.statSync(OUT).size / 1e6).toFixed(0)} MB.`,
      `Klaar in ${Math.round((Date.now() - t0) / 60000)} min: ${Math.round(dur)} seconden, 1080x1920, ${(fs.statSync(OUT).size / 1e6).toFixed(0)} MB.`));
    console.log(OUT);
    if (OPEN) {
      try {
        if (process.platform === 'win32') spawn('cmd', ['/c', 'start', '', OUT], { detached: true, stdio: 'ignore' }).unref();
        else if (process.platform === 'darwin') spawn('open', [OUT], { detached: true, stdio: 'ignore' }).unref();
        else spawn('xdg-open', [OUT], { detached: true, stdio: 'ignore' }).unref();
      } catch {}
    }
  }
} finally {
  try { if (ff && ff.exitCode === null) ff.kill(); } catch {}
  await browser.close().catch(() => {});
  cleanup();
}
