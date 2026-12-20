// Kontrola tagů a mapy testů (část 4.2 návrhu). Spadne při porušení pravidel 1–6.
// S --json vypíše mapu testů s tagy (pro reporting a metriky).
import fs from 'node:fs';
import path from 'node:path';

const E2E_DIR = 'cypress/e2e';
const SUITE_TAGS = ['@smoke', '@nightly', '@flaky', '@known-bug'];
const QUARANTINE_TAGS = ['@flaky', '@known-bug'];

const map = JSON.parse(fs.readFileSync('test-map.json', 'utf8'));

if (process.argv.includes('--json')) {
  console.log(JSON.stringify(map, null, 2));
  process.exit(0);
}

const listSpecs = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return listSpecs(full);
    return entry.name.endsWith('.cy.ts') ? [full] : [];
  });

const errors = [];
const warnings = [];
const specs = listSpecs(E2E_DIR);
const mapByFile = new Map(map.map((row) => [row.file, row]));

for (const row of map) {
  if (!fs.existsSync(path.join(E2E_DIR, row.file))) {
    errors.push(`${row.id}: soubor ${row.file} z mapy neexistuje.`);
  }
}

for (const specPath of specs) {
  const file = path.relative(E2E_DIR, specPath).split(path.sep).join('/');
  const source = fs.readFileSync(specPath, 'utf8');
  const tags = [...source.matchAll(/'(@[A-Za-z0-9-]+)'/g)].map((match) => match[1]);
  const suiteTags = tags.filter((tag) => SUITE_TAGS.includes(tag));
  const idTags = tags.filter((tag) => /^@PS-[A-Z]+-\d+$/.test(tag));
  const row = mapByFile.get(file);

  // 1. právě jeden tag sady
  if (suiteTags.length !== 1) {
    errors.push(`${file}: má mít právě jeden tag sady (${SUITE_TAGS.join(', ')}), má ${suiteTags.length}.`);
  }
  // 2. ID ve specu je v mapě a sedí soubor
  if (!row) {
    errors.push(`${file}: soubor není v test-map.json.`);
    continue;
  }
  if (idTags.length !== 1 || idTags[0] !== `@${row.id}`) {
    errors.push(`${file}: ID tag má být @${row.id}, ve specu je ${idTags.join(', ') || 'nic'}.`);
  }
  // 3. tag ve specu se shoduje s mapou
  if (suiteTags.length === 1 && suiteTags[0] !== row.tag) {
    errors.push(`${file}: tag ve specu ${suiteTags[0]} se liší od mapy ${row.tag}.`);
  }
  // 4. retries jen u @flaky
  if (/retries\s*:/.test(source) && row.tag !== '@flaky') {
    errors.push(`${file}: retries smí mít jen test s tagem @flaky.`);
  }
  // 5. karanténa má originalTag, prázdné issue je jen varování
  if (QUARANTINE_TAGS.includes(row.tag)) {
    if (!SUITE_TAGS.includes(row.originalTag) || QUARANTINE_TAGS.includes(row.originalTag)) {
      errors.push(`${file}: test ${row.tag} musí mít v mapě originalTag @smoke nebo @nightly.`);
    }
    if (!row.issue) {
      warnings.push(`${row.id}: v mapě chybí odkaz na issue.`);
    }
  }
  // 6. komentář autora na prvním řádku
  const author = source.split('\n')[0].match(/^\/\/ Autor: .+ \(@([A-Za-z0-9-]+)\)$/);
  if (!author) {
    errors.push(`${file}: první řádek musí být "// Autor: Jméno (@login)".`);
  } else if (author[1] !== row.author) {
    errors.push(`${file}: autor @${author[1]} se liší od mapy (@${row.author}).`);
  }
}

for (const warning of warnings) console.warn(`VAROVÁNÍ: ${warning}`);
if (errors.length > 0) {
  for (const error of errors) console.error(`CHYBA: ${error}`);
  process.exit(1);
}
console.log(`check:tags OK, ${specs.length} speců, ${map.length} řádků mapy.`);
