# prestashop-cypress

Automatizované UI testy demo e-shopu https://prestashop.tesena.com/ v Cypressu a TypeScriptu. Závěrečný projekt kurzu Architektura automatizovaných testů 10/2026 (Tesena).

Projekt je postavený podle návrhu architektury [docs/navrh-architektury-automatizace-prestashop.md](docs/navrh-architektury-automatizace-prestashop.md).

## Požadavky

- Node 22 (verze je v `.nvmrc`)
- Java jen pro lokální Allure report (`npm run report:allure`)

## Instalace

```bash
npm ci
cp cypress.env.json.dist cypress.env.json
```

Do `cypress.env.json` doplň e-mail a heslo testovacího zákazníka (potřebuje je jen PS-LOGIN-01). Soubor je v `.gitignore` a do gitu nikdy nejde.

## Spuštění

| Skript                   | Co dělá                                                                                       |
| ------------------------ | --------------------------------------------------------------------------------------------- |
| `npm run cy:open`        | Cypress v okně                                                                                |
| `npm run cy:smoke`       | Smoke, 5 speců `@smoke`                                                                       |
| `npm run cy:nightly`     | Noční regrese, 14 speců `@smoke` a `@nightly`                                                 |
| `npm run cy:quarantine`  | Karanténa, `@flaky` a `@known-bug`. Dnes je červená, PS-SEARCH-03 padá na známou chybu shopu. |
| `npm run format:check`   | Prettier                                                                                      |
| `npm run lint`           | ESLint                                                                                        |
| `npm run typecheck`      | `tsc --noEmit`                                                                                |
| `npm run check:tags`     | Kontrola tagů proti mapě testů `test-map.json`                                                |
| `npm run report:summary` | Souhrn posledního lokálního běhu do `report-out/`                                             |
| `npm run report:allure`  | Allure report z `allure-results/` do `allure-report/`                                         |

Jeden test podle ID: `npx cypress run --env grepTags=@PS-CART-01`.

## Sady a tagy

| Sada                                    | Tag                     | Počet | Kdy běží                                           | Blokuje     |
| --------------------------------------- | ----------------------- | ----- | -------------------------------------------------- | ----------- |
| Statické kontroly                       | -                       | -     | každý PR a push do `main` (`pr.yml`, job `static`) | merge       |
| PR smoke                                | `@smoke`                | 5     | každý PR a push do `main` (`pr.yml`, job `smoke`)  | merge       |
| Noční regrese                           | `@smoke` + `@nightly`   | 14    | po až pá 2:17 UTC a ručně (`nightly.yml`)          | release     |
| Karanténa                               | `@flaky` + `@known-bug` | 1     | po až pá 2:47 UTC a ručně (`quarantine.yml`)       | nic         |
| Na vyžádání, smoke po nasazení, release | podle vstupu            | -     | ručně (`manual.yml`)                               | podle účelu |

Mapa všech 15 testů s ID, chováním, souborem a tagem je v návrhu, část 3.3, a v `test-map.json`.

## Struktura

```text
cypress/e2e/{Cart,Product,Search,Catalog,Language,Customer}/  specy, jeden it na soubor
cypress/support/pages/shop/   page objecty (ShopBasePage drží hlavičku)
cypress/support/data/         catalog.ts (zboží a ceny), labels.ts (texty stránek)
cypress/support/commands/     cy.logIntoShop
cypress/support/utils/        parseDisplayedPrice, normalizeSpaces
cypress/fixtures/             searchTerms.json
scripts/                      check-tags, skripty reportingu, štítky
reporting/                    Allure kategorie, seznam oblastí mimo automat, úvodní stránka Pages
.github/workflows/            pr, nightly, quarantine, manual a sdílený report
```

## Přihlašovací údaje

- Lokálně jsou v `cypress.env.json` (klíče `SHOP_CUSTOMER_EMAIL`, `SHOP_CUSTOMER_PASSWORD`). V gitu je jen šablona `cypress.env.json.dist` s prázdnými hodnotami.
- V pipeline jsou to secrets repozitáře se stejnými názvy. Workflow je předá jako `CYPRESS_SHOP_CUSTOMER_*` jen jobu, který pouští spec ze složky `Customer/`.
- Formulář přihlášení píše údaje s `{ log: false }`, v logu ani v reportu nejsou.
- Do gitu nikdy nejde `cypress.env.json`, `.env`, screenshoty, videa ani výstupy běhů (viz `.gitignore`).
- Výměna hesla je popsaná v návrhu, část 3.7.

## Pipeline

GitHub Actions, workflow v `.github/workflows/`:

- `pr.yml`: statické kontroly a smoke na každý PR a push do `main`.
- `nightly.yml`: noční regrese ve 3 jobech (`cart`, `guest-other`, `customer`), cron a ruční spuštění.
- `quarantine.yml`: karanténa, cron a ruční spuštění.
- `manual.yml`: ruční běh se vstupy `tags`, `purpose` (`ad-hoc`, `deploy-smoke`, `release`), `environment`, `repeat`, `shop_version`. Spuštění: Actions → manual → Run workflow.
- `report.yml`: sdílený job `report`, který volají ostatní workflow. Vyrobí souhrn běhu, Allure report a publikuje ho.

GitHub plánované workflow vypne po 60 dnech bez aktivity v repozitáři. Pak je potřeba je zapnout v záložce Actions.

## Reporting a dashboard

- **Souhrn běhu** je na stránce každého běhu v GitHub Actions: výsledek, prostředí, commit, spadlé testy a u noční regrese a release i „Co automat neověřil“.
- **Artefakty**: `results-…` (JUnit, `run-info`, Allure výsledky) vždy, `failure-…` (screenshoty a videa) jen při pádu. Retence 7 dní u PR, 14 dní u ostatních, 90 dní u release.
- **Dashboard** je Allure Report s historií na GitHub Pages: https://ondrejlou.github.io/prestashop-cypress/ (hlavní je `nightly/`).
  - **Odkud bere data:** job `report` po každém běhu na `main` stáhne výsledky jobů, přidá historii z větve `gh-pages`, vygeneruje report a nahraje ho zpět do `gh-pages`. Nic se nenahrává ručně.
  - **Metriky:** M1 rychlost (graf Duration trend, záložka Timeline, doba jobů v souhrnu) a M2 stabilita (History trend, Retry trend, historie testu). Kategorie pádů jsou v `reporting/allure-categories.json`.
  - **Kdo k němu má přístup:** kdokoli s odkazem. Je to v pořádku, protože shop je veřejné demo, v reportu nejsou přihlašovací údaje a job `report` z něj před vygenerováním smaže všechny přílohy (screenshoty a videa). Ty jsou jen v artefaktech běhu.
- **Metriky M3 až M5** se čtou z GitHub Issues:
  - M3 chyby shopu: [label:shop-bug](https://github.com/OndrejLou/prestashop-cypress/issues?q=label%3Ashop-bug)
  - M4 známé chyby: [label:shop-bug is:open](https://github.com/OndrejLou/prestashop-cypress/issues?q=is%3Aopen+label%3Ashop-bug) a report `quarantine/`
  - M5 příčiny pádů: [label:nightly-fail](https://github.com/OndrejLou/prestashop-cypress/issues?q=label%3Anightly-fail) podle štítků `cause:*`

## Notifikace do Teams

Jsou připravené, ale vypnuté. Zapnou se jedním secretem `TEAMS_WEBHOOK_URL` (webhook z Teams Workflows, šablona „Post to a channel when a webhook request is received“), bez změny kódu. Bez secretu se krok přeskočí a souhrn běhu napíše, že notifikace nejsou nastavené. Zprávu vyrábí `scripts/report/teams-message.mjs` a je v artefaktu `report-…` i bez Teams.

## Jednorázové nastavení repozitáře

1. Secrets `SHOP_CUSTOMER_EMAIL` a `SHOP_CUSTOMER_PASSWORD` (Settings → Secrets and variables → Actions).
2. Proměnná `SHOP_BASE_URL_PRODUCTION` = `https://prestashop.tesena.com`.
3. Settings → Actions → General → Workflow permissions: Read and write.
4. Po prvním běhu na `main`: Settings → Pages → Deploy from a branch → `gh-pages`, `/ (root)`. Pages ze soukromého repozitáře na bezplatném plánu nejdou, repozitář je proto veřejný.
5. Po prvním PR: ochrana větve `main` s povinnými kontrolami `static` a `smoke`.
6. `scripts/create-labels.sh` (potřebuje přihlášené `gh`) a issue `shop-bug` pro české hledání. Odkaz na něj patří do `test-map.json` k PS-SEARCH-03.
