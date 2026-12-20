import { defineConfig } from 'cypress';
import { plugin as cypressGrepPlugin } from '@cypress/grep/plugin';
import { allureCypress } from 'allure-cypress/reporter';
import cypressOnFix from 'cypress-on-fix';
import fs from 'node:fs';
import path from 'node:path';

const RESULTS_DIR = 'cypress-results';

export default defineConfig({
  reporter: 'cypress-multi-reporters',
  reporterOptions: {
    reporterEnabled: 'spec, mocha-junit-reporter',
    mochaJunitReporterReporterOptions: {
      mochaFile: `${RESULTS_DIR}/junit/junit-[hash].xml`
    }
  },
  retries: { runMode: 0, openMode: 0 },
  defaultCommandTimeout: 10000,
  pageLoadTimeout: 60000,
  video: true,
  screenshotOnRunFailure: true,
  env: {
    grepFilterSpecs: true,
    grepOmitFiltered: true
  },
  e2e: {
    baseUrl: 'https://prestashop.tesena.com',
    specPattern: 'cypress/e2e/**/*.cy.ts',
    testIsolation: true,
    async setupNodeEvents(cypressOn, config) {
      // Allure, mazání videa a run-info poslouchají stejné události, proto cypress-on-fix.
      const on = cypressOnFix(cypressOn);

      cypressGrepPlugin(config);
      allureCypress(on, config, { resultsDir: 'allure-results' });

      on('after:spec', (_spec, results) => {
        const failed = results?.tests?.some((test) => test.state === 'failed');
        if (results?.video && !failed && fs.existsSync(results.video)) {
          fs.unlinkSync(results.video);
        }
      });

      on('after:run', (results) => {
        if (!results || !('totalTests' in results)) {
          return;
        }
        const job = process.env.TEST_JOB || 'local';
        const runInfo = {
          suite: process.env.TEST_SUITE || 'local',
          job,
          purpose: process.env.TEST_PURPOSE || 'local',
          environment: process.env.TEST_ENVIRONMENT || 'production',
          baseUrl: config.baseUrl,
          shopVersion: process.env.SHOP_VERSION || '',
          sha: process.env.GITHUB_SHA || '',
          branch: process.env.GITHUB_REF_NAME || '',
          runId: process.env.GITHUB_RUN_ID || '',
          runAttempt: process.env.GITHUB_RUN_ATTEMPT || '',
          startedAt: results.startedTestsAt,
          endedAt: results.endedTestsAt,
          cypressVersion: results.cypressVersion,
          browser: `${results.browserName} ${results.browserVersion}`,
          node: process.version,
          passed: results.totalPassed,
          failed: results.totalFailed,
          skipped: results.totalPending + results.totalSkipped
        };
        fs.mkdirSync(RESULTS_DIR, { recursive: true });
        fs.writeFileSync(path.join(RESULTS_DIR, `run-info-${job}.json`), JSON.stringify(runInfo, null, 2));
      });

      return config;
    }
  }
});
