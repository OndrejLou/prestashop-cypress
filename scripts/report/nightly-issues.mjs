// Issue nightly-fail pro spadlé testy noční regrese (část 5.2 návrhu).
// Volá se z actions/github-script: await run({ github, context, core }).
import fs from 'node:fs';

export default async function run({ github, context, core }) {
  const results = JSON.parse(fs.readFileSync('report-out/results.json', 'utf8'));
  const failed = results.tests.filter((t) => t.status === 'failed');
  if (failed.length === 0) return;
  const { owner, repo } = context.repo;
  const runLine = `Běh: ${results.runUrl}${results.allureUrl ? `\nAllure: ${results.allureUrl}` : ''}`;

  const open = await github.paginate(github.rest.issues.listForRepo, {
    owner,
    repo,
    state: 'open',
    labels: 'nightly-fail',
    per_page: 100
  });

  if (failed.length === results.total) {
    const title = `nightly-fail běh ${results.runId}: spadly všechny testy`;
    await github.rest.issues.create({
      owner,
      repo,
      title,
      labels: ['nightly-fail'],
      body: `Spadly všechny testy běhu, nejspíš prostředí (část 4.4 návrhu).\n\n${runLine}`
    });
    core.info(`Založeno: ${title}`);
    return;
  }

  for (const test of failed) {
    const title = `nightly-fail ${test.id}`;
    const existing = open.find((issue) => issue.title === title);
    const text = `${test.behaviour}\n\nSoubor: ${test.spec}\nChyba: ${test.firstErrorLine}\n\n${runLine}`;
    if (existing) {
      await github.rest.issues.createComment({ owner, repo, issue_number: existing.number, body: text });
      core.info(`Komentář do #${existing.number} (${title})`);
    } else {
      const created = await github.rest.issues.create({
        owner,
        repo,
        title,
        labels: ['nightly-fail'],
        assignees: test.author ? [test.author] : [],
        body: text
      });
      core.info(`Založeno #${created.data.number} (${title})`);
    }
  }
}
