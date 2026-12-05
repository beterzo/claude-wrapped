// Bouwt een nagemaakte Claude-map (CLAUDE_CONFIG_DIR) met verzonnen sessies, zodat de tests
// niemands echte geschiedenis nodig hebben. Alle namen en prompts hieronder zijn verzonnen.
import fs from 'node:fs';
import path from 'node:path';

export const YEAR = 2026;
export const PROJECTS = ['klant-geheim-bv', 'webshop-voorbeeld', 'nieuwsbrief'];
export const FIRST_PROMPT = 'Kun je alsjeblieft een pagina bouwen met een formulier voor de nieuwsbrief?';

const iso = (m, d, h, min = 0, s = 0) => new Date(YEAR, m - 1, d, h, min, s).toISOString();

export function buildFixture(dir) {
  fs.rmSync(dir, { recursive: true, force: true });
  const projects = path.join(dir, 'projects');
  let uid = 0; const id = () => 'id-' + (++uid);

  // Eén sessie = één .jsonl-bestand. turns: [uur, minuut, prompt, antwoordtekst, tools]
  const session = (project, month, day, turns, model = 'claude-opus-5-5') => {
    const cwd = '/Users/test/Projecten/' + project;
    const folder = path.join(projects, cwd.replace(/[/.]/g, '-'));
    fs.mkdirSync(folder, { recursive: true });
    const lines = [];
    for (const [h, min, prompt, reply, tools = []] of turns) {
      lines.push({ type: 'user', timestamp: iso(month, day, h, min), cwd, entrypoint: 'cli', version: '2.1.0', uuid: id(), promptId: id(), message: { role: 'user', content: prompt } });
      lines.push({ type: 'assistant', timestamp: iso(month, day, h, min + 2), cwd, uuid: id(), message: { id: id(), role: 'assistant', model,
        usage: { input_tokens: 1200, output_tokens: 800, cache_read_input_tokens: 40000, cache_creation_input_tokens: 3000 },
        content: [{ type: 'text', text: reply }, ...tools.map(t => ({ type: 'tool_use', id: id(), name: t[0], input: t[1] }))] } });
      lines.push({ type: 'assistant', timestamp: iso(month, day, h, min + 6), cwd, uuid: id(), message: { id: id(), role: 'assistant', model,
        usage: { input_tokens: 600, output_tokens: 500, cache_read_input_tokens: 42000, cache_creation_input_tokens: 500 },
        content: [{ type: 'text', text: 'Klaar. De wijziging staat erin en de test is groen.' }] } });
    }
    fs.writeFileSync(path.join(folder, id() + '.jsonl'), lines.map(l => JSON.stringify(l)).join('\n') + '\n');
  };

  const edit = file => ['Edit', { file_path: file, old_string: 'a', new_string: 'regel een\nregel twee\nregel drie' }];
  const bash = cmd => ['Bash', { command: cmd }];

  // November en december: hier bestaan nog sessiebestanden.
  for (let d = 3; d <= 28; d++) {
    if (d % 7 === 0) continue;
    session(PROJECTS[0], 11, d, [
      [9, 5, d === 3 ? FIRST_PROMPT : 'Bouw een dashboard met de omzet per maand, alsjeblieft.', 'Ik bouw de pagina en het formulier.', [edit('/x/src/pagina.tsx'), ['Read', { file_path: '/x/src/app.ts' }]]],
      [9, 40, 'Er zit een fout in, het werkt nog steeds niet. Probeer het opnieuw.', 'Je hebt helemaal gelijk, dat was fout. Ik los het op.', [edit('/x/src/pagina.tsx'), bash('npm test')]],
      [10, 30, 'Dankjewel, top gedaan!', 'Graag gedaan.', [bash('git commit -m "formulier"')]],
      [14, 10, 'Schrijf een mailtje naar de klant over het voorstel.', 'Hier is het concept.', [['Write', { file_path: '/x/mail.md', content: 'Hoi,\n\nHier het voorstel.\n\nGroet' }], ['Skill', { skill: 'huisstijl-mail' }]]],
      [16, 20, 'Zoek uit hoe de koppeling met de boekhouding werkt en vat samen.', 'Ik zoek het uit.', [['Task', { subagent_type: 'Explore', prompt: 'zoek' }], ['mcp__notion__search', { q: 'boekhouding' }]]],
    ]);
    if (d % 2) session(PROJECTS[1], 11, d, [
      [20, 15, 'Fix the checkout bug please, it crashes on submit.', "You're absolutely right, the handler was wrong.", [edit('/y/shop/checkout.py'), bash('git commit -m fix && git push')]],
      [21, 5, 'Perfect, thanks!', 'Done.', []],
    ], 'claude-sonnet-5-5');
    if (d % 5 === 0) session(PROJECTS[2], 11, d, [[11, 0, 'Herschrijf deze nieuwsbrief korter.', 'Hier is de kortere versie.', [['Write', { file_path: '/z/nieuwsbrief.md', content: 'Kort\nen\nkrachtig' }]]]]);
  }
  session(PROJECTS[0], 12, 1, [[8, 0, 'Controleer of alles nog werkt en test de pagina.', 'Alles werkt.', [bash('npm test')]]]);

  // Maart: alleen nog getypte prompts in history.jsonl, de sessies zelf zijn al gewist.
  // 10 maart is de drukste dag van het jaar, zonder een enkel sessiebestand.
  const hist = [{ display: '/clear ', timestamp: new Date(YEAR, 2, 2, 8, 0).getTime(), project: '/Users/test/Projecten/oud-project' }]; // een slash-commando is geen eerste prompt
  for (let d = 2; d <= 20; d++) for (let i = 0; i < (d === 10 ? 60 : 4); i++)
    hist.push({ display: `oude prompt ${d}-${i}`, timestamp: new Date(YEAR, 2, d, 9 + (i % 8), i % 60).getTime(), project: '/Users/test/Projecten/oud-project' });
  fs.writeFileSync(path.join(dir, 'history.jsonl'), hist.map(l => JSON.stringify(l)).join('\n') + '\n');
  return dir;
}

if (import.meta.url === `file://${process.argv[1]}`) console.log(buildFixture(path.resolve(process.argv[2] || 'uit/fixture')));
