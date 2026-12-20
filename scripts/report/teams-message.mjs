// Zpráva do Teams (část 5.3 návrhu). Vyrobí report-out/teams.json, obálku s Adaptive Card,
// jak ji čeká webhook z Teams Workflows. Odeslání řídí krok notify-teams podle secretu TEAMS_WEBHOOK_URL.
import fs from 'node:fs';

const results = JSON.parse(fs.readFileSync('report-out/results.json', 'utf8'));
const failedTests = results.tests.filter((t) => t.status === 'failed');
const verdict = results.failed === 0 ? 'ZELENÁ' : 'ČERVENÁ';

const body = [
  { type: 'TextBlock', size: 'Large', weight: 'Bolder', text: `${results.suite}: ${verdict}` },
  {
    type: 'FactSet',
    facts: [
      { title: 'Výsledek', value: `${results.passed} z ${results.total} prošlo` },
      { title: 'Prostředí', value: results.environment },
      { title: 'Verze shopu', value: results.shopVersion || 'neznámá' },
      { title: 'Commit', value: results.sha.slice(0, 7) }
    ]
  }
];
if (failedTests.length > 0) {
  body.push({ type: 'TextBlock', weight: 'Bolder', text: 'Spadlé testy' });
  body.push({ type: 'TextBlock', wrap: true, text: failedTests.map((t) => `- ${t.id}: ${t.behaviour}`).join('\n') });
}
if (results.suite === 'release' && results.notVerified.length > 0) {
  body.push({ type: 'TextBlock', weight: 'Bolder', text: 'Co automat neověřil' });
  body.push({ type: 'TextBlock', wrap: true, text: results.notVerified.map((item) => `- ${item}`).join('\n') });
}
const actions = [{ type: 'Action.OpenUrl', title: 'Běh v GitHubu', url: results.runUrl }];
if (results.allureUrl) actions.push({ type: 'Action.OpenUrl', title: 'Allure report', url: results.allureUrl });

const message = {
  type: 'message',
  attachments: [
    {
      contentType: 'application/vnd.microsoft.card.adaptive',
      content: {
        $schema: 'http://adaptivecards.io/schemas/adaptive-card.json',
        type: 'AdaptiveCard',
        version: '1.4',
        body,
        actions
      }
    }
  ]
};
fs.writeFileSync('report-out/teams.json', JSON.stringify(message, null, 2));
console.log('report-out/teams.json je připravený.');
