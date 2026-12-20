// Souhrn běhu (část 5.2 návrhu).
// V pipeline čte artefakty results-<sada>-<job>-<id běhu>-<pokus> ze složky downloaded/,
// pro každý job bere nejvyšší pokus, spojí allure-results a vyrobí report-out/.
// Lokálně (bez downloaded/) čte cypress-results/ a allure-results/ z posledního běhu.
import fs from 'node:fs';
import path from 'node:path';

const env = process.env;
const SUITE = env.TEST_SUITE || 'local';
const PAGES_DIR = env.PAGES_DIR || SUITE;
const PUBLISHED = env.PUBLISHED === 'true';
const DOWNLOAD_DIR = env.RESULTS_DIR || 'downloaded';
const OUT = 'report-out';
const ALLURE_DIR = 'allure-results';
const repo = env.GITHUB_REPOSITORY || 'OndrejLou/prestashop-cypress';
const [owner, repoName] = repo.split('/');
const runUrl = env.GITHUB_RUN_ID ? `${env.GITHUB_SERVER_URL}/${repo}/actions/runs/${env.GITHUB_RUN_ID}` : '';
const pagesUrl = `https://${owner.toLowerCase()}.github.io/${repoName}/${PAGES_DIR}/`;
const attempt = Number(env.GITHUB_RUN_ATTEMPT || 1);

const readJson = (file, fallback) => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : fallback);
const testMap = readJson('test-map.json', []);
const notAutomated = readJson('reporting/not-automated.json', { manual: [], later: [], scope: '' });

// 1. Vybrat zdroje: pro každý job jen nejvyšší pokus.
const sources = [];
if (fs.existsSync(DOWNLOAD_DIR)) {
  const prefix = `results-${SUITE}-`;
  const byJob = new Map();
  for (const name of fs.readdirSync(DOWNLOAD_DIR)) {
    if (!name.startsWith(prefix)) continue;
    const match = name.slice(prefix.length).match(/^(.*)-(\d+)-(\d+)$/);
    if (!match) continue;
    const [, job, , jobAttempt] = match;
    const current = byJob.get(job);
    if (!current || Number(jobAttempt) > current.attempt) {
      byJob.set(job, { job, attempt: Number(jobAttempt), dir: path.join(DOWNLOAD_DIR, name) });
    }
  }
  sources.push(...byJob.values());
} else {
  sources.push({ job: 'local', attempt: 1, dir: '.', local: true });
}

// 2. Spojit allure-results a přečíst JUnit a run-info.
fs.mkdirSync(ALLURE_DIR, { recursive: true });
const tests = [];
const runInfos = [];
for (const source of sources) {
  const resultsDir = source.local ? 'cypress-results' : path.join(source.dir, 'cypress-results');
  const allureDir = source.local ? ALLURE_DIR : path.join(source.dir, 'allure-results');
  if (!source.local && fs.existsSync(allureDir)) {
    fs.cpSync(allureDir, ALLURE_DIR, { recursive: true });
  }
  const junitDir = path.join(resultsDir, 'junit');
  if (fs.existsSync(junitDir)) {
    for (const file of fs.readdirSync(junitDir).filter((f) => f.endsWith('.xml'))) {
      const xml = fs.readFileSync(path.join(junitDir, file), 'utf8');
      const specFile = (xml.match(/<testsuite name="Root Suite"[^>]*file="([^"]*)"/) || [])[1] || '';
      for (const tc of xml.matchAll(
        /<testcase name="([^"]*)"[^>]*time="([^"]*)"[^>]*?(\/>|>([\s\S]*?)<\/testcase>)/g
      )) {
        const body = tc[4] || '';
        const failure = body.match(/<failure message="([^"]*)"/);
        const id = (tc[1].match(/PS-[A-Z]+-\d+/) || [''])[0];
        const row = testMap.find((r) => r.id === id);
        tests.push({
          id,
          name: decode(tc[1]),
          spec: row ? row.file : specFile,
          author: row ? row.author : '',
          behaviour: row ? row.behaviour : '',
          job: source.job,
          durationMs: Math.round(Number(tc[2]) * 1000),
          status: failure ? 'failed' : body.includes('<skipped') ? 'skipped' : 'passed',
          firstErrorLine: failure ? decode(failure[1]).split('\n')[0].slice(0, 200) : ''
        });
      }
    }
  }
  for (const file of fs.existsSync(resultsDir) ? fs.readdirSync(resultsDir) : []) {
    if (/^run-info-.*\.json$/.test(file)) runInfos.push(readJson(path.join(resultsDir, file), {}));
  }
}

function decode(text) {
  return text
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

// 3. Veřejný report nesmí mít přílohy (screenshoty, videa).
for (const file of fs.readdirSync(ALLURE_DIR)) {
  if (/-attachment\./.test(file)) fs.rmSync(path.join(ALLURE_DIR, file), { force: true });
}

const info = runInfos[0] || {};
const env0 = {
  Sada: SUITE,
  Prostredi: env.TEST_ENVIRONMENT || info.environment || 'production',
  Adresa: info.baseUrl || env.CYPRESS_BASE_URL || 'https://prestashop.tesena.com',
  Verze_shopu: env.SHOP_VERSION || 'neznámá',
  Commit: (env.GITHUB_SHA || info.sha || '').slice(0, 7),
  Vetev: env.GITHUB_REF_NAME || info.branch || '',
  Cypress: info.cypressVersion || '',
  Prohlizec: info.browser || '',
  Node: info.node || process.version
};
fs.writeFileSync(
  path.join(ALLURE_DIR, 'environment.properties'),
  Object.entries(env0)
    .map(([k, v]) => `${k}=${v}`)
    .join('\n')
);
fs.writeFileSync(
  path.join(ALLURE_DIR, 'executor.json'),
  JSON.stringify({
    name: 'GitHub Actions',
    type: 'github',
    buildName: `${SUITE} #${env.GITHUB_RUN_NUMBER || 'local'}`,
    buildOrder: Number(env.GITHUB_RUN_NUMBER || 0),
    buildUrl: runUrl,
    reportUrl: pagesUrl
  })
);
if (fs.existsSync('reporting/allure-categories.json')) {
  fs.copyFileSync('reporting/allure-categories.json', path.join(ALLURE_DIR, 'categories.json'));
}

// 4. Doba jobů z API (M1). Bez tokenu se přeskočí.
let jobs = [];
if (env.GITHUB_TOKEN && env.GITHUB_RUN_ID) {
  try {
    const response = await fetch(
      `${env.GITHUB_API_URL}/repos/${repo}/actions/runs/${env.GITHUB_RUN_ID}/attempts/${attempt}/jobs`,
      { headers: { Authorization: `Bearer ${env.GITHUB_TOKEN}`, Accept: 'application/vnd.github+json' } }
    );
    const data = await response.json();
    jobs = (data.jobs || [])
      .filter((job) => job.completed_at && job.started_at)
      .map((job) => ({
        name: job.name,
        conclusion: job.conclusion,
        minutes: Math.round(((new Date(job.completed_at) - new Date(job.started_at)) / 60000) * 10) / 10
      }));
  } catch (error) {
    console.warn(`Dobu jobů se nepodařilo načíst: ${error.message}`);
  }
}

// 5. Souhrn.
const total = tests.length;
const failed = tests.filter((t) => t.status === 'failed');
const passed = tests.filter((t) => t.status === 'passed').length;
const verdict = total === 0 ? 'BEZ VÝSLEDKŮ' : failed.length === 0 ? 'ZELENÁ' : 'ČERVENÁ';
const lines = [];
lines.push(`# ${SUITE}: ${verdict}, ${passed} z ${total} prošlo`, '');
lines.push('| Údaj | Hodnota |', '| --- | --- |');
for (const [k, v] of Object.entries(env0)) lines.push(`| ${k.replace('_', ' ')} | ${v || '-'} |`);
lines.push(`| Start (UTC) | ${info.startedAt || '-'} |`);
lines.push(`| Pokus | ${attempt} |`);
lines.push(`| Allure report | ${PUBLISHED ? pagesUrl : 'jen v artefaktu (běh není z větve main)'} |`, '');
if (attempt > 1) {
  lines.push('**Pozor:** toto je opakovaný pokus. Zelený druhý pokus se nepočítá jako projití (část 4.4 návrhu).', '');
}
if (total === 0) {
  lines.push(env.EMPTY_REASON || 'Běh nevytvořil žádné výsledky testů.', '');
}
if (failed.length > 0) {
  lines.push('## Spadlé testy', '', '| ID | Soubor | Autor | První řádek chyby |', '| --- | --- | --- | --- |');
  for (const t of failed) {
    lines.push(`| ${t.id} | ${t.spec} | @${t.author} | ${t.firstErrorLine.replace(/\|/g, '/')} |`);
  }
  lines.push('');
}
if (jobs.length > 0) {
  lines.push('## Doba jobů', '', '| Job | Výsledek | Minut |', '| --- | --- | --- |');
  for (const job of jobs) lines.push(`| ${job.name} | ${job.conclusion} | ${job.minutes} |`);
  lines.push('');
}
const notVerified = [];
if (['nightly', 'release'].includes(SUITE)) {
  lines.push('## Co automat neověřil', '');
  for (const row of testMap.filter((r) => ['@flaky', '@known-bug'].includes(r.tag))) {
    const item = `${row.id} (${row.tag}): ${row.behaviour}${row.issue ? ` ${row.issue}` : ''}`;
    notVerified.push(item);
    lines.push(`- ${item}`);
  }
  for (const area of [...notAutomated.manual, ...notAutomated.later]) {
    notVerified.push(area);
    lines.push(`- ${area}`);
  }
  notVerified.push(notAutomated.scope);
  lines.push(`- ${notAutomated.scope}`, '');
}
if (runUrl) lines.push(`Běh: ${runUrl}`);

fs.mkdirSync(path.join(OUT, 'pages'), { recursive: true });
fs.writeFileSync(path.join(OUT, 'summary.md'), lines.join('\n') + '\n');
fs.writeFileSync(
  path.join(OUT, 'results.json'),
  JSON.stringify(
    {
      suite: SUITE,
      runId: env.GITHUB_RUN_ID || '',
      attempt,
      runUrl,
      allureUrl: PUBLISHED ? pagesUrl : '',
      shopVersion: env.SHOP_VERSION || '',
      environment: env0.Prostredi,
      sha: env.GITHUB_SHA || '',
      total,
      passed,
      failed: failed.length,
      jobs,
      tests,
      notVerified
    },
    null,
    2
  )
);
if (fs.existsSync('reporting/pages-index.html')) {
  fs.copyFileSync('reporting/pages-index.html', path.join(OUT, 'pages', 'index.html'));
}
if (env.GITHUB_OUTPUT) {
  fs.appendFileSync(env.GITHUB_OUTPUT, `failed=${failed.length}\ntotal=${total}\n`);
}
console.log(lines.join('\n'));
