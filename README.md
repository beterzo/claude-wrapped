# Claude Wrapped

Jouw jaar met Claude, verteld zoals Spotify Wrapped dat doet. Je typt `/claude-wrapped` in Claude Code en de geschiedenis die al op je computer staat wordt een verhaal: je uren, je topmodel, je meest gebruikte skills, je drukste dag, hoe vaak je "dankjewel" zei en welk Claude-type je bent. Met eigen muziek, een deelkaart en een video die je zo kunt posten.

Gemaakt door [Beterzo](https://beterzo.tech), op basis van [claude-wrapped van Nate Herk](https://github.com/nateherkai/claude-wrapped). Een onofficieel fanproject, niet verbonden aan Anthropic of Spotify.

![Zes slides uit Claude Wrapped, gemaakt met verzonnen gegevens](docs/voorbeeld.jpg)

## Wat je krijgt

- **Een pagina** met tot 23 slides waar je doorheen tikt, met muziek die meegroeit.
- **Een deelkaart** van 1080 bij 1920 in vier kleuren, zonder prompts of projectnamen.
- **Een video** van het hele verhaal, 1080 bij 1920 met geluid. Klaar voor LinkedIn, Instagram of TikTok.

Alles is in het Nederlands. Ook je Nederlandse prompts tellen mee: "alsjeblieft", "dankjewel" en "dat klopt niet" worden net zo goed geteld als de Engelse.

## Installeren

Je hebt [Claude Code](https://claude.com/claude-code) nodig. Dat is het tabblad Code in de Claude-app op je computer, of Claude in je terminal.

Open Claude Code en plak deze regel:

```
Installeer de skill van https://github.com/beterzo/claude-wrapped in de map ~/.claude/skills/claude-wrapped (met git clone, of download de zip als ik geen git heb), lees daarna de SKILL.md in die map en maak meteen mijn Claude Wrapped.
```

Claude haalt de skill op, checkt of alles er is en maakt je Wrapped. Ontbreekt er iets op je computer, dan vraagt Claude eerst of het dat mag installeren.

Liever zelf doen?

Mac of Linux:

```bash
git clone https://github.com/beterzo/claude-wrapped ~/.claude/skills/claude-wrapped
```

Windows (PowerShell):

```powershell
git clone https://github.com/beterzo/claude-wrapped "$env:USERPROFILE\.claude\skills\claude-wrapped"
```

## Gebruiken

Start een nieuwe chat in Claude Code en typ:

```
/claude-wrapped
```

Claude leest je geschiedenis, maakt de pagina en opent die in je browser. Zet je geluid aan en tik door. Daarna vraagt Claude of je projectnamen wilt verbergen en of je er een video van wilt.

Het kan ook zonder Claude:

```bash
node ~/.claude/skills/claude-wrapped/scripts/wrapped.mjs
node ~/.claude/skills/claude-wrapped/scripts/video.mjs
```

De pagina en de video staan in `~/claude-wrapped/`.

## Opties

| Optie | Wat het doet |
|---|---|
| `--name Sanne` | De naam op de omslag en de deelkaart |
| `--year 2025` | Een eerder jaar, als je geschiedenis zo ver teruggaat |
| `--hide-projects` | Projectnamen worden Project 1, Project 2 enzovoort. De titel van je langste chat vervalt ook |
| `--rename "klant-x=Klant A"` | Hernoemt één project of skill. Mag je vaker meegeven |
| `--hide-prompt` | Laat de slide met je eerste prompt weg |
| `--chat <export.zip>` | Neemt je chats uit de Claude-app mee |
| `--lang en` | Maakt alles in het Engels |
| `--out <map>` | Een andere map dan `~/claude-wrapped/` |
| `--no-open` | Opent de browser niet |

Voor de video: `--fps 60` (vloeiender, duurt twee keer zo lang) en `--out <bestand.mp4>`.

## Wat blijft er op je computer?

Alles. Het script leest alleen de bestanden van Claude Code in `~/.claude/` en schrijft een pagina in `~/claude-wrapped/`. De pagina is één bestand met de fonts erin en haalt niets van internet. Er gaat niets naar Beterzo, Anthropic of iemand anders.

Goed om te weten voordat je deelt: de pagina en de video laten je eerste prompt van het jaar en de namen van je projectmappen zien. Staan daar klantnamen in, gebruik dan `--hide-projects` of `--rename`. Een verborgen naam staat daarna nergens meer in de bestanden. Op de deelkaart staan geen prompts of projectnamen, wel je drie meest gebruikte skills. Heet een skill naar een klant, hernoem hem dan ook met `--rename`.

## De video

De video is een extraatje. De pagina werkt zonder.

Wat het vraagt:

- Chrome of Edge op je computer. Het script gebruikt de browser die je al hebt.
- Vijf tot zes minuten geduld. Het script speelt het verhaal af in een verborgen browser en neemt het beeld voor beeld op. Je kunt gewoon doorwerken.
- De eerste keer haalt het script een of twee hulpjes op van npm, in de map van de skill: `playwright-core`, en `ffmpeg-static` als je nog geen ffmpeg hebt. Dat is de enige stap waarbij iets van internet komt.

## Gebruik je ook de Claude-app?

Je sessies in Claude Code staan op je computer, je chats in de Claude-app staan bij claude.ai. Zo neem je die mee:

1. Ga op claude.ai of in Claude Desktop naar Instellingen, Privacy en klik op Gegevens exporteren. Vanuit de telefoon-app kan dit niet.
2. Anthropic mailt je een downloadlink. Download de zip meteen, de link werkt 24 uur.
3. Typ `/claude-wrapped` en zeg waar de zip staat.

Uitpakken hoeft niet. Gebruik je alleen de Claude-app, dan draai je dit nog steeds vanuit Claude Code.

## Volgend jaar een heel jaar?

Claude Code ruimt oude sessies zelf op, volgens de documentatie standaard na 30 dagen. Je uren tellen dan pas vanaf je oudste bewaarde sessie, en dat staat ook op de slide. Wil je volgend jaar het hele jaar terugzien, zet dan dit in `~/.claude/settings.json`:

```json
{ "cleanupPeriodDays": 400 }
```

## Wat is er anders dan het origineel?

- Alles in het Nederlands, met Engels achter `--lang en`.
- Projectnamen en je eerste prompt kun je verbergen.
- Je kunt er een video van maken.
- De fonts zitten in de pagina, dus de pagina haalt niets meer van internet.
- De drukste dag toont geen "0 sessies" meer als de sessies van die dag al gewist zijn.

## Testen

```bash
node test/run.mjs          # pagina, taal, privacy-opties en elke slide in een echte browser
node test/run.mjs --video  # maakt ook een hele video
```

De tests draaien op verzonnen sessies en raken je eigen geschiedenis niet aan.

## Licentie

MIT, zie [LICENSE](LICENSE). De code is van Nate Herk, met aanpassingen van Beterzo. De naam en het logo van Beterzo vallen niet onder de licentie. De fonts Bricolage Grotesque en JetBrains Mono vallen onder de SIL Open Font License.
