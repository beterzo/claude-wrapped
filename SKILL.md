---
name: claude-wrapped
description: Maakt iemands Claude Wrapped, een jaaroverzicht in de stijl van Spotify Wrapped van hoe diegene Claude gebruikte. Het resultaat is een pagina met muziek, een quiz, een Claude-type en een deelkaart, en als ze dat willen ook een video van 1080x1920 om te delen. Gebruik bij "claude wrapped", "/claude-wrapped", "maak mijn Claude Wrapped", "mijn jaar met Claude", "mijn jaaroverzicht van Claude", "my Claude Wrapped", "my year with Claude" of "my year in Claude Code". Leest alleen de Claude Code-geschiedenis op deze computer, plus een claude.ai-export als ze die zelf aanleveren. Er wordt niets geüpload.
argument-hint: [pad naar claude.ai-export] [--year 2026] [--name Sanne] [--hide-projects] [--lang en]
---

# Claude Wrapped

Eén opdracht maakt van iemands Claude-geschiedenis een verhaal in de stijl van Spotify Wrapped: tot 23 schermvullende slides met muziek, en aan het eind een deelkaart. Daarna kun je er een video van maken. Alles draait op hun eigen computer. Geen API-sleutel, geen account, geen upload.

Praat met de gebruiker in hun eigen taal. De pagina is standaard Nederlands. Schrijft de gebruiker Engels, geef dan bij elk commando `--lang en` mee.

Er zijn twee bronnen:

- **De sessies van Claude Code** op deze computer. Die worden altijd gelezen en zijn de hoofdbron.
- **Een export van claude.ai**, alleen als de gebruiker die aanlevert. Die voegt de chats uit de Claude-app toe.

## Zo draai je het

Vervang `<skill>` hieronder door de map waarin deze SKILL.md staat.

### 1. Check Node

```bash
node --version
```

Nodig is versie 18 of nieuwer. Ontbreekt Node of is hij te oud, vraag dan of je het mag installeren en doe het pas na een ja:

- Mac met Homebrew: `brew install node`
- Windows: `winget install OpenJS.NodeJS.LTS`
- Lukt dat niet: stuur ze naar nodejs.org, laat ze de LTS-versie installeren en ga verder als ze zeggen dat het klaar is. Soms moet Claude Code daarna opnieuw gestart worden.

### 2. Is er een export van claude.ai?

- Gaven ze een pad (een `.zip`, de uitgepakte map of `conversations.json`), geef dat mee met `--chat`.
- Zeggen ze dat ze de export gedownload hebben zonder pad, zoek dan de nieuwste `data-*.zip` in hun Downloads-map, zeg welk bestand je vond en vraag of je het mag gebruiken. Er staan privéchats in.
- Anders draai je zonder `--chat`. Vraag niet naar een export, behalve als stap 3 geen geschiedenis vindt.

### 3. Maak de pagina

```bash
node "<skill>/scripts/wrapped.mjs" --name "<voornaam>" [--chat "<pad naar export>"]
```

- Geef `--name` mee als je de voornaam van de gebruiker kent. Zonder `--name` pakt het script de naam uit git of de gebruikersnaam van de computer.
- Zei de gebruiker vooraf al wat er verborgen moet worden, geef de opties uit stap 5 dan meteen mee.
- Het script meldt de voortgang op stderr, zet het pad van de pagina op stdout en opent de pagina in de browser.
- Het lezen duurt meestal een paar seconden. Alleen bij een heel grote geschiedenis (tientallen gigabytes) kost het een minuut of twee. Zeg dan dat het bezig is.
- `--year 2025` maakt een eerder jaar. `--out <map>` kiest een andere map (standaard `~/claude-wrapped/`). `--no-open` opent de browser niet.
- Zegt het script dat er geen geschiedenis is, dan gebruikten ze Claude Code nauwelijks op deze computer. Gebruiken ze vooral de Claude-app, leg dan de export uit: op claude.ai of in Claude Desktop naar Instellingen, Privacy, Gegevens exporteren. Anthropic mailt een downloadlink die 24 uur werkt. Het kan niet vanuit de telefoon-app. Bij een Team- of Enterprise-abonnement moet een eigenaar het soms eerst toestaan. Draai daarna opnieuw met `--chat`.
- Kan het script de export niet lezen, dan maakt het de pagina toch van de Claude Code-sessies als die er zijn. Zeg wat er misging.

### 4. Vertel wat er klaarstaat, zonder alles te verklappen

Lees de JSON naast de pagina (`claude-wrapped-<jaar>.json`). Noem kort hun uren (`totals.activeHours`) en hun topmodel (`models[0].name`) en zeg dat er aan het eind een Claude-type wacht. Geef het pad van de pagina. Zeg: geluid aan en doortikken.

### 5. Check samen wat er zichtbaar is, voordat ze iets delen

De pagina en de video laten vier dingen zien die iemand misschien niet wil delen. Het script noemt ze ook in zijn laatste regels.

- De eerste prompt van het jaar (`firstPrompt.text` in de JSON).
- De namen van hun projectmappen (`projects[].name`), vaak met klantnamen erin.
- De titel van hun langste chat (`chat.longest.name`, alleen met een export).
- De namen van hun meest gebruikte skills (`skills[].name`). De top drie staat ook op de deelkaart.

Laat de eerste prompt zien, noem de projectnamen en de skillnamen, en vraag één keer of iets weg of anders moet. Zo ja, draai het commando uit stap 3 opnieuw, met dezelfde opties als eerst (`--name`, `--chat`, `--year`, `--out`) en daarachter wat er nodig is. De opties mogen samen:

| Optie | Wat het doet |
|---|---|
| `--hide-projects` | Projectnamen worden Project 1, Project 2 enzovoort. De titel van de langste chat vervalt. |
| `--rename "klant-x=Klant A"` | Hernoemt één project of één skill. Mag vaker. |
| `--hide-prompt` | De slide met de eerste prompt vervalt. |

Bijvoorbeeld:

```bash
node "<skill>/scripts/wrapped.mjs" --name "Sanne" --hide-projects --hide-prompt --rename "klant-x-huisstijl=huisstijl"
```

- De nieuwe run overschrijft de pagina en de JSON en opent de pagina opnieuw. Een tab die nog openstond is dan verouderd.
- De opties werken op de gegevens zelf. Een verborgen projectnaam staat daarna niet meer in de JSON of in de broncode van de pagina.
- `--hide-projects` raakt skillnamen niet. Zit een verborgen naam nog in een skillnaam, dan zegt het script dat in een regel die begint met "Let op: staat nog op de pagina". Hernoem die skill dan met `--rename`.
- De deelkaart toont nooit prompts, projectnamen of chattitels. Er staan wel skillnamen op.

### 6. Bied de video aan

Vraag of ze er ook een video van willen om te delen. Zeg erbij wat het vraagt:

- Het duurt ongeveer twee keer zo lang als het verhaal zelf. Een verhaal van bijna drie minuten kost vijf tot zes minuten.
- Er moet Chrome of Edge op de computer staan.
- De eerste keer haalt het script een of twee hulpjes op van npm, in de map van deze skill: `playwright-core` (bestuurt de browser) en, alleen als er nog geen ffmpeg op de computer staat, `ffmpeg-static` (schrijft de video). Dat is de enige stap waarbij iets van internet wordt gehaald. De geschiedenis van de gebruiker blijft op de computer.

Na een ja:

```bash
node "<skill>/scripts/video.mjs"
```

- Draai dit op de achtergrond of met een ruime timeout van tien minuten. Het script meldt elke tien procent hoeveel minuten er nog zijn, zet het pad van de video op stdout en opent hem.
- Zonder argumenten pakt het de nieuwste pagina in `~/claude-wrapped/` en schrijft het de video ernaast als `claude-wrapped-<jaar>.mp4`. Gebruikte je bij de pagina `--out`, geef dan het pad van de pagina mee als eerste argument. `--out <bestand.mp4>` kiest een andere plek voor de video. `--no-open` opent de video niet.
- De video is 1080 bij 1920, 30 beelden per seconde, met de muziek erin, en rond de 90 MB. `--fps 60` maakt hem vloeiender en duurt twee keer zo lang.
- Naast de video komt een klein bestand `claude-wrapped-<jaar>.video.json` met de tijden per slide. Dat is handig bij het knippen en hoeft niet gedeeld te worden.
- Het script speelt het verhaal af in een verborgen browser en kiest in de quiz het goede antwoord. De gebruiker hoeft niets te doen en kan gewoon doorwerken.
- De video is een opname van de pagina zoals die nu is. Verberg dus eerst wat weg moet (stap 5) en maak daarna pas de video.
- Zegt het script dat er geen Chrome, Edge of Chromium is, vraag dan of ze Chrome willen installeren. De video is een extraatje, de pagina werkt zonder.
- Mislukt het ophalen van de hulpjes (geen internet of geen npm), zeg dat dan eerlijk en laat het bij de pagina.

### 7. Geschiedenis die niet het hele jaar dekt

Claude Code ruimt oude sessies zelf op. Daardoor mist vaak het begin van het jaar. De JSON zegt wat er mist. Gebruik die datums en reken niet zelf:

- `coverage.codeFirstDay`: de eerste dag waarvan nog iets bewaard is. Soms zijn dat alleen de getypte prompts.
- `coverage.hoursFrom`: vanaf deze dag bestaan de hele sessies nog. Uren, modellen en gereedschap tellen pas vanaf hier, en de slide met de uren zegt dat ook. Staat er `null`, dan is het dezelfde dag als `codeFirstDay`.
- `coverage.partial`: true als het begin van het jaar mist.

Mist er iets, zeg dat dan in één of twee zinnen met die datums. Bijvoorbeeld: je geschiedenis begint op 29 januari en je uren tellen vanaf 21 juli, dus het echte aantal uren ligt hoger.

Wil iemand volgend jaar een heel jaar terugzien, dan kan dat met `"cleanupPeriodDays": 400` in `~/.claude/settings.json`. Volgens de documentatie van Claude Code staat die instelling standaard op 30 dagen. Pas hun instellingen alleen aan als ze erom vragen. Gebruiken ze ook de Claude-app, dan vult een export de rest van het jaar aan.

## Wat er in het verhaal zit

Omslag, de eerste prompt van het jaar, actieve dagen als twaalf kalendertjes met de langste reeks, een quiz over de uren, de uren met Claude, prompts en woorden, het topmodel, de topprojecten, de Claude-app (alleen met een export), de meest gebruikte skills, de gereedschapskist, genres, programmeertalen, de Claude-klok, de drukste dag, de bonnetjes (alsjeblieft, dankjewel, "je hebt helemaal gelijk", Esc), de waarde van het jaar tegen API-prijzen, een schatting van de toppositie, het Claude-type en de deelkaart.

Slides zonder gegevens vervallen. Een Wrapped met alleen chats heeft geen slides over modellen, skills, gereedschap, talen en waarde, omdat de export die gegevens niet bevat.

Bediening: rechts tikken is verder, links is terug, vasthouden is pauze. Op een toetsenbord werken de pijltjes, de spatiebalk, `p` (pauze) en `m` (geluid uit). `?lang=en` achter de URL toont dezelfde pagina in het Engels.

## Privacy

- Het script leest `~/.claude/projects/**.jsonl`, `~/.claude/history.jsonl` en `~/.claude/stats-cache.json` (of `CLAUDE_CONFIG_DIR` als die gezet is), plus de export die de gebruiker aanwijst. Verder niets.
- De pagina is één bestand met de fonts erin en haalt niets van internet. Er gaat niets naar Beterzo, Anthropic of iemand anders.
- Vraagt iemand of delen veilig is: ja, nadat stap 5 is gedaan.

## Schattingen

- Uren zijn kloktijd waarin Claude werkte of een prompt kreeg. Pauzes van meer dan tien minuten tellen niet. Sessies die tegelijk liepen tellen één keer.
- De eerste prompt is de eerste gewone prompt van het jaar. Een los slash-commando telt daarvoor niet mee.
- De waarde gebruikt de lijstprijzen van Anthropic per model. Het is niet wat een abonnee betaalde, en de slide zegt dat.
- De toppositie is een schatting op basis van een cijfer dat Anthropic publiceerde. De voetnoot op de slide zegt dat ook.
- De cijfers kunnen tussen twee runs iets verschuiven, omdat de sessie waarin je dit draait zelf ook meetelt.
- Het formaat van de claude.ai-export is niet gepubliceerd. Leest een echte export als nul chats, vergelijk dan `conversations.json` met `scripts/chat-export.mjs`.

## Bestanden

- `scripts/wrapped.mjs`: leest de geschiedenis, rekent de cijfers uit, past de privacy-opties toe en schrijft de JSON en de pagina.
- `scripts/scan-worker.mjs`: leest de sessiebestanden van Claude Code.
- `scripts/chat-export.mjs`: leest de export van claude.ai.
- `scripts/common.mjs`: de telregels die beide lezers delen, voor Nederlandse en Engelse prompts.
- `scripts/video.mjs`: neemt de pagina beeld voor beeld op en schrijft de mp4.
- `assets/template.html`: het verhaal, de muziek en de deelkaart. Gegevens, fonts en logo worden erin gezet, zodat de uitvoer één los bestand is.
- `test/`: tests op verzonnen sessies. `node test/run.mjs` raakt de geschiedenis van de gebruiker niet aan.

## Herkomst

Dit is een Nederlandse bewerking door Beterzo van [claude-wrapped van Nate Herk](https://github.com/nateherkai/claude-wrapped), onder de MIT-licentie. Laat de naamsvermelding in de pagina en in `LICENSE` staan.
