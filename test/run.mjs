// Tests van begin tot eind, op verzonnen sessies (test/fixture.mjs). Raakt je eigen geschiedenis niet aan.
//   node test/run.mjs            pagina, taal, privacy-opties, geen netwerk, en elke slide in een echte browser
//   node test/run.mjs --video    daarbovenop een volledige video (duurt een paar minuten)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { buildFixture, YEAR, PROJECTS, FIRST_PROMPT } from './fixture.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WORK = fs.mkdtempSync(path.join(os.tmpdir(), 'claude-wrapped-test-'));
const CLAUDE = buildFixture(path.join(WORK, 'claude'));
const env = { ...process.env, CLAUDE_CONFIG_DIR: CLAUDE };
let n = 0;
const ok = name => console.log(`ok ${++n}  ${name}`);

function wrapped(name, args = []) {
  const out = path.join(WORK, name);
  const r = spawnSync('node', [path.join(ROOT, 'scripts/wrapped.mjs'), '--year', String(YEAR), '--name', 'Test', '--no-open', '--out', out, ...args], { env, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const htmlPath = r.stdout.trim();
  // Ingebouwde fonts en logo's (base64) tellen niet mee als tekst.
  const html = fs.readFileSync(htmlPath, 'utf8').replace(/data:[a-z0-9/+.-]+;base64,[A-Za-z0-9+/=]+/g, 'data:,');
  return { out, htmlPath, log: r.stderr, html, data: JSON.parse(fs.readFileSync(path.join(out, `claude-wrapped-${YEAR}.json`), 'utf8')) };
}
const video = args => spawnSync('node', [path.join(ROOT, 'scripts/video.mjs'), ...args], { env, encoding: 'utf8', maxBuffer: 1 << 26 });

// 1. Standaard: Nederlands, alles ingebouwd, geen AIS, geen netwerk.
const nl = wrapped('nl');
assert.equal(nl.data.lang, 'nl');
assert.ok(!/\bAIS\b|ais-logo/.test(nl.html), 'geen AIS in de pagina');
assert.ok(!/fonts\.googleapis|fonts\.gstatic/.test(nl.html), 'geen Google Fonts');
assert.equal((nl.html.match(/@font-face/g) || []).length, 4, 'vier ingebouwde fonts');
assert.ok(!/(src|href)\s*=\s*["']https?:|url\(\s*["']?https?:|fetch\(|XMLHttpRequest|sendBeacon|WebSocket|<iframe/i.test(nl.html), 'de pagina haalt niets van het netwerk');
assert.ok(/Copyright \(c\) 2026 Nate Herk/.test(nl.html) && /Gebaseerd op claude-wrapped van Nate Herk/.test(nl.html), 'naamsvermelding en licentie staan in de pagina');
assert.ok(!/[–—]/.test(nl.html.replace(/<script id="wrapped-data"[\s\S]*?<\/script>/, '')), 'geen gedachtestreepjes in de teksten');
ok('pagina: Nederlands, fonts ingebouwd, geen AIS, geen netwerk, licentie erin');

// 2. Nederlandse prompts tellen mee.
assert.ok(nl.data.receipts.please >= 20, 'alsjeblieft geteld: ' + nl.data.receipts.please);
assert.ok(nl.data.receipts.thanks >= 20, 'dankjewel geteld: ' + nl.data.receipts.thanks);
assert.ok(nl.data.receipts.pushback >= 20, 'tegenspraak geteld: ' + nl.data.receipts.pushback);
assert.ok(nl.data.receipts.absolutelyRight >= 30, '"je hebt helemaal gelijk" geteld: ' + nl.data.receipts.absolutelyRight);
assert.ok(nl.data.useCases.some(u => u.name === 'Building apps & sites' || u.name === 'Writing & content'), 'genres uit Nederlandse prompts');
ok('Nederlandse prompts tellen mee in bonnetjes en genres');

// 3. De drukste dag komt alleen uit history.jsonl: geen "0 sessies"-tegel, en de uren zeggen vanaf wanneer ze tellen.
assert.equal(nl.data.biggestDay.date, `${YEAR}-03-10`);
assert.equal(nl.data.biggestDay.sessions, 0);
assert.equal(nl.data.coverage.hoursFrom, `${YEAR}-11-03`);
assert.ok(nl.html.includes('${b.sessions ? `<div class="tile pop"'), 'sessietegel alleen als er sessies zijn');
ok('drukste dag zonder sessiebestanden en uren met begindatum');

// 4. Standaard staan projectnamen en de eerste prompt erin, en het script zegt dat.
assert.ok(nl.html.includes(PROJECTS[0]) && nl.data.projects.some(p => p.name === PROJECTS[0]));
assert.equal(nl.data.firstPrompt.text, 'oude prompt 2-0');
assert.ok(/--hide-projects/.test(nl.log) && /--hide-prompt/.test(nl.log) && /huisstijl-mail/.test(nl.log), 'het script zegt wat er zichtbaar is en hoe je het verbergt');
assert.ok(!('mcp' in nl.data) && !('agentTypes' in nl.data), 'namen van koppelingen en agenttypes staan niet in de pagina');
ok('standaard zijn projectnamen zichtbaar, met een waarschuwing');

// 5. --hide-projects en --hide-prompt: de namen staan nergens meer, ook niet in de JSON.
const hid = wrapped('verborgen', ['--hide-projects', '--hide-prompt']);
for (const name of [...PROJECTS, 'oud-project']) { assert.ok(!hid.html.includes(name), name + ' staat nog in de pagina'); assert.ok(!JSON.stringify(hid.data).includes(name), name + ' staat nog in de JSON'); }
assert.equal(hid.data.firstPrompt, null);
assert.ok(!hid.html.includes(FIRST_PROMPT) && !hid.html.includes('oude prompt'));
assert.deepEqual(hid.data.projects.map(p => p.name), ['Project 1', 'Project 2', 'Project 3']);
assert.equal(hid.data.longestSession.project, 'Project 1');
ok('--hide-projects en --hide-prompt halen namen en prompt uit pagina en JSON');

// 6. --rename hernoemt één project, de rest blijft staan.
const ren = wrapped('hernoemd', ['--rename', `${PROJECTS[0]}=Klant A`, '--rename', '/huisstijl-mail=schrijfhulp', '--rename', 'bestaat-niet=X']);
assert.ok(!ren.html.includes(PROJECTS[0]) && ren.html.includes('Klant A') && ren.html.includes(PROJECTS[1]));
assert.ok(nl.html.includes('huisstijl-mail') && !ren.html.includes('huisstijl-mail') && ren.data.skills[0].name === 'schrijfhulp', 'een skill hernoemen');
assert.ok(/bestaat-niet/.test(ren.log), 'meldt een hernoeming die niets raakt');
const lek = wrapped('lek', ['--hide-projects', '--rename', `huisstijl-mail=${PROJECTS[0]}-skill`]);
assert.ok(lek.log.includes('Let op: staat nog op de pagina') && lek.log.includes(PROJECTS[0]), 'waarschuwt als een verborgen projectnaam nog in een skillnaam staat');
assert.ok(!/staat nog op de pagina/.test(hid.log), 'geen waarschuwing als er niets achterblijft');
ok('--rename hernoemt een project en een skill, en het script waarschuwt voor een naam die achterblijft');

// 7. Engels blijft werken.
const en = wrapped('en', ['--lang', 'en']);
assert.equal(en.data.lang, 'en');
ok('--lang en');

// 8. Elke slide in een echte browser, in beide talen: de pagina draait zonder fouten tot de deelkaart.
for (const [label, w] of [['nl', nl], ['en', en], ['verborgen', hid]]) {
  const dir = path.join(WORK, 'stills-' + label);
  const r = video([w.htmlPath, '--stills', dir, '--stills-only']);
  assert.equal(r.status, 0, r.stderr);
  assert.ok(!/de pagina meldde|the page reported/.test(r.stderr), r.stderr);
  const stills = fs.readdirSync(dir).filter(f => f.endsWith('.jpg'));
  assert.ok(stills.length >= 15 && stills.some(f => f.includes('summary')), `${label}: ${stills.length} slides`);
  ok(`browser, ${label}: ${stills.length} slides zonder fouten`);
}

// 9. Volledige video (alleen met --video).
if (process.argv.includes('--video')) {
  const mp4 = path.join(WORK, 'test.mp4');
  const r = video([nl.htmlPath, '--out', mp4, '--no-open']);
  assert.equal(r.status, 0, r.stderr);
  const info = JSON.parse(fs.readFileSync(mp4.replace(/\.mp4$/, '.video.json'), 'utf8'));
  assert.ok(fs.statSync(mp4).size > 1e6 && info.sound && info.seconds > 60, JSON.stringify(info));
  ok(`video: ${info.seconds} s, ${info.frames} beelden, geluid ${info.sound}, ${(fs.statSync(mp4).size / 1e6).toFixed(0)} MB, gemaakt in ${info.renderSeconds} s`);
}

console.log(`\n${n} tests geslaagd. Werkmap: ${WORK}`);
