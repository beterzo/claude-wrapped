# Claude Wrapped (Beterzo)

Gratis weggever van Beterzo: een Claude Code-skill waarmee iemand zijn eigen Claude Wrapped maakt, als pagina en als video. Nederlandse bewerking van `nateherkai/claude-wrapped` (MIT, basis is hun commit 83ac1a5).

De map van dit project is de skill zelf. Installeren is deze repo klonen naar `~/.claude/skills/claude-wrapped`.

## Stack

- Node 18 of nieuwer, alleen ingebouwde modules. Geen build, geen dependencies in `package.json`.
- De video gebruikt `playwright-core` en zo nodig `ffmpeg-static`. `scripts/video.mjs` installeert die zelf bij het eerste gebruik met `npm install --no-save` in deze map. `node_modules/` staat in `.gitignore`.
- De pagina is één HTML-bestand: `assets/template.html` met de gegevens, de fonts en het logo erin.

## Commando's

```bash
node scripts/wrapped.mjs --no-open --out uit   # pagina van je eigen geschiedenis, in uit/ (staat in .gitignore)
node scripts/video.mjs uit/claude-wrapped-2026.html --no-open
node test/run.mjs                               # tests op verzonnen sessies, ongeveer een minuut
node test/run.mjs --video                       # ook een hele video, een paar minuten
node scripts/video.mjs <pagina> --stills <map> --stills-only   # van elke slide één beeld, voor een snelle controle
```

## Opbouw

- `SKILL.md`: de instructies voor Claude bij de gebruiker. Dit is wat mensen installeren.
- `scripts/wrapped.mjs`: scan, cijfers, privacy-opties, pagina schrijven.
- `scripts/scan-worker.mjs`, `scripts/chat-export.mjs`, `scripts/common.mjs`: lezers en telregels (Nederlands en Engels).
- `scripts/video.mjs`: opname met een virtuele klok. Elke klok in de pagina (timers, animaties, geluid) loopt op een klok die het script per beeld vooruit zet.
- `assets/template.html`: verhaal, muziek en deelkaart. Elke tekst staat er tweetalig in via `t('english', 'nederlands')`.
- `test/fixture.mjs` en `test/run.mjs`: nagemaakte Claude-map en de tests.
- `site/downloadpagina.md`: de tekst voor de pagina op beterzo.tech.

## Regels

- De MIT-licentie en de naamsvermelding van Nate Herk blijven staan: in `LICENSE`, in de README, als commentaar bovenin de pagina en in de voetregel van de laatste slide. De test controleert dat.
- Geen AIS-logo of AIS-naam terugzetten. Dat logo valt buiten hun licentie.
- De pagina haalt niets van internet. Geen externe fonts, scripts of afbeeldingen toevoegen. De test controleert dat.
- De privacy-opties werken op de gegevens, niet op de weergave. Een verborgen naam mag nergens in de JSON of de HTML staan.
- Nieuwe tekst in de pagina altijd in beide talen, zonder gedachtestreepjes.
- Het adres op de laatste slide en de deelkaart staat op één plek: `const SITE` in `assets/template.html`. Het GitHub-adres staat in `README.md` en `site/downloadpagina.md`.
- Testgegevens zijn verzonnen. Zet nooit echte sessies, prompts of klantnamen in `test/` of `docs/`.

## Valkuilen

- Chrome codeert `canvas.toBlob` in rusttijd. Tijdens een opname is die er niet en duurt het soms zeven seconden. `video.mjs` vervangt `toBlob` daarom tijdens de opname door een directe versie.
- `document.fonts.check()` zegt ook ja als er niets geladen is. Tel de fonts met status `loaded`.
- Een schermafdruk via CDP is alleen 1080 breed met `clip` en een gemeten `scale`.
- De helper in de pagina heet `t()`. Gebruik die naam niet als parameter in een functie die tekst vertaalt.
- Windows is niet getest. De paden en het starten van de browser zijn er wel op geschreven.

## Uitbrengen

De repo is publiek: `github.com/beterzo/claude-wrapped`. Zet er geen klantnamen, sleutels of interne paden in.

Wie de installatieregel plakt krijgt `main`. Push dus alleen wat getest is (`node test/run.mjs`), en alleen na een ja van Kai. De pagina `beterzo.tech/claude-wrapped` staat in de repo van de site.
