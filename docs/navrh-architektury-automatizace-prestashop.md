# Návrh architektury automatizace testování e-shopu PrestaShop

Shop: https://prestashop.tesena.com/
Repozitář testů: https://github.com/OndrejLou/prestashop-cypress
Kurz: Architektura automatizovaných testů 10/2026, Tesena. Závěrečný projekt.

## 0. Jak dokument číst

Dokument je zadání pro AI agenta, který podle něj postaví první verzi projektu, a pro lidi, kteří s projektem budou pracovat. Proto je psaný tak, aby se podle něj dalo všechno nastavit bez domýšlení. Kde dokument něco neříká, agent se zeptá a nehádá.

Dokument má šest částí. Každá navazuje na předchozí a nic z ní neopakuje jinak:

| Část | Obsah | Odpovídá na otázku |
| --- | --- | --- |
| 1 | Tým, role a podklady | Kdo na projektu pracuje a co o shopu víme. |
| 2 | Strategie | Proč, co, na jaké úrovni a jak často automatizujeme. |
| 3 | Framework | Jak je projekt postavený: složky, vrstvy, data, konfigurace, pravidla. |
| 4 | CI/CD | Kde, kdy a jak testy běží a co se stane při pádu. |
| 5 | Reporting | Kde je výsledek vidět, kdo ho čte, jak dlouho se drží a jaké metriky sledujeme. |
| 6 | Pokyny pro AI agenta | Co má agent postavit, v jakém pořadí a podle čeho se pozná, že je hotovo. |

Odkaz „část 3.4“ znamená část 3, oddíl 4.

Slovník:

| Pojem | Význam |
| --- | --- |
| Spec | Jeden soubor testu `*.cy.ts`. Má jeden `it`. |
| Smoke | Krátká sada 5 speců, běží při každé změně testů. Tag `@smoke`. |
| Noční regrese | Smoke a dalších 9 speců, běží v noci. Tag `@nightly`. |
| Flaky test | Test, který na nezměněném shopu a stejném commitu testů jednou projde a jednou spadne. Tag `@flaky`. |
| Známá chyba | Test, který padá kvůli potvrzené chybě shopu. Tag `@known-bug`. |
| Karanténa | Sada testů `@flaky` a `@known-bug`. Běží zvlášť a nic neblokuje. |
| Page object | Třída jedné obrazovky shopu. Drží selektory a akce, nedrží asserty. |
| Katalog | Soubor `catalog.ts` se známým zbožím a cenami, které test na stránce očekává. |
| Mapa testů | Seznam všech testů s ID, chováním, souborem a tagem. Je v tabulce v části 3.3 a strojově v `test-map.json`. |

## 1. Tým, role a podklady

### 1.1 Tým a role

Na projektu pracují testeři a vývojáři. Testeři vlastní UI testy a pipeline. Vývojáři píšou unit testy v kódu shopu a opravují chyby shopu. Tak jsme se jako QA architekt s vývojáři dohodli, je to běžná praxe.

| Role | Kdo | Co dělá |
| --- | --- | --- |
| Lead tester | Ondřej Loukota | Udržuje framework, workflow, secrets a proměnné. Jednou týdně, v pondělí, kontroluje rychlost a stabilitu pipeline. Rozhoduje, když se testeři neshodnou. |
| Junior tester | Druhý tester v týmu | Píše a opravuje UI testy. Když chybí lead tester, spravuje pipeline. |
| Autor testu | Tester, který spec napsal. Je zapsaný v komentáři na prvním řádku specu. | Opravuje pád svého specu, dává ho do karantény a vrací zpět. |
| Autor PR | Kdo PR otevřel, tester nebo vývojář | Opraví, co mu v PR spadne. Bez zelených kontrol nemerguje. |
| Druhý tester | Ten z dvojice testerů, kdo PR neotevřel | Schvaluje PR testů. Hlídá, že kontroly prošly na první pokus. |
| Vývojář | Vývojový tým shopu | Píše a udržuje unit testy v repozitáři shopu (část 2.3). Dostává bug reporty a opravuje chyby shopu. Po nasazení spouští smoke a rozhoduje o vrácení nasazení. |
| Release owner | Člověk na straně shopu, který pouští release | Spouští release ověření a rozhoduje, jestli release půjde ven. |

Časy bez označení jsou náš čas. Časy plánů pipeline jsou v UTC, protože tak je čte GitHub.

### 1.2 Podklady, které máme

Ověřeno na živém shopu 20. 12. 2026. Košík naposledy 17. 11. 2026. Aplikace se vyvíjí, proto se tato fakta před stavbou projektu a při každém neočekávaném pádu ověří znovu.

1. Veřejné stránky shopu.
   - Jazyk se řídí jazykem prohlížeče. `/` pošle český prohlížeč na `/cs/`, anglický na `/en/`. Testy proto vždy otevírají cestu s jazykem, `/cs/…` nebo `/en/…`, nikdy samotné `/`.
   - Výchozí měna je CZK. V hlavičce jde přepnout angličtinu, euro a dolar. Měna jde přepnout i adresou `?SubmitCurrency=1&id_currency=<id>`, kde CZK je 3, EUR 1 a USD 2.
   - Tričko Hummingbird printed t-shirt má velikosti S, M, L, XL a barvy Bílá a Černá. Na detailu je „Skladem“, běžná cena 28,92 Kč a po slevě 23,14 Kč. U ceny je text „Sleva 20%“ (bez mezery, velkými písmeny je jen díky CSS). V eurech je po slevě 0,95 €, v dolarech 1,05 $.
   - V košíku je jeden kus za 23,14 Kč, dva kusy za 46,27 Kč a součet je označený „Celkem (s DPH)“. Pole pro slevový kód v košíku není.
   - Tričko je v kategorii Clothes (`/cs/3-clothes`). Odkazy kategorií v menu vedou na `http`, shop je na `https`.
2. Vyhledávání.
   - V češtině výraz Hummingbird nic nenajde, stránka řekne „Pro tento výraz jsme nic nenašli“. Stejně Mug, t-shirt a sweater.
   - V angličtině stejné výrazy zboží najdou. Hummingbird najde mimo jiné to tričko. Neznámé slovo ukáže „No matches were found for your search“.
3. Adresa `/api/` vrací 401. Klíč k API nemáme.

### 1.3 Podklady, které nemáme

1. Požadavky nebo user stories. Není popsané, jestli má české hledání najít zboží podle názvu.
2. Přístup do adminu. Nevidíme sklad, dopravu, platby ani nastavení hledání.
3. Klíč k API.
4. Způsob, jak smazat založené účty a objednávky.
5. Hotové manuální scénáře.
6. Repozitář shopu a jeho deployment pipeline. Co se jich týká, je psané jako doporučení vývojářům.

### 1.4 Co z toho plyne

1. UI testy kontrolují veřejné stránky shopu, protože k API nemáme klíč a do adminu se nedostaneme.
2. Testy používají tričko Hummingbird printed t-shirt, protože u něj známe cenu, slevu, velikost, barvu a dostupnost.
3. Testy v shopu nic nezakládají. Jeden zákaznický účet se založí jednou ručně a používá se dál. Údaje k němu nejsou v gitu. Objednávku test nezakládá, protože ji neumíme smazat.
4. Test, který má hledání něco najít, běží v angličtině. České hledání známého názvu je známá chyba a ve smoke není.

## 2. Strategie

### 2.1 Proč automatizujeme

Po každé změně shopu nebo testů mají pořád platit tři věci:

1. Zboží jde vložit do košíku.
2. Částka v košíku je stejná jako na detailu produktu.
3. Po přepnutí jazyka nebo měny zůstane v košíku stejné zboží a cena je čitelná.

K tomu: v angličtině hledání najde tričko z katalogu. Člověk by tohle po každé změně proklikával ručně a dřív nebo později by na něco zapomněl.

### 2.2 Co automatizujeme a co ne

Do automatu patří:

1. Vložení do košíku a stejná částka na detailu i v košíku.
2. Cena s DPH a přepnutí měny.
3. Velikost a barva v košíku podle výběru na detailu.
4. Hledání v angličtině: najde tričko, neznámé slovo ukáže prázdný výsledek.
5. Přepnutí z češtiny do angličtiny tak, že zboží v košíku zůstane.
6. Přihlášení a odhlášení jednoho ručně založeného zákazníka.

Na ruční průchod zůstává:

1. Dokončení objednávky až k platbě. Platební metody jsme neviděli a objednávku bez adminu nesmažeme.
2. Registrace a obnova hesla. Účet už existuje.
3. Kupóny. Na košíku není pole pro slevový kód.
4. Seznam přání, komentáře, kontakt a newsletter. Nejsou součást nákupu.
5. Admin. Přístup nemáme.
6. Správnost překladů. Kontroluje se jen, že se text po přepnutí jazyka změní.

Mimo automat zatím zůstává i API. Testy na něj přibudou, až bude klíč (část 2.3).

Platí pro všechny testy:

1. Každý test začíná s prázdným košíkem.
2. Používá se tričko Hummingbird printed t-shirt.
3. Kategorie se otevírá `https` cestou z katalogu, ne kliknutím na `http` odkaz v menu.

### 2.3 Na jaké úrovni testujeme

| Úroveň | Co ověřuje | Kdo ji vlastní | Kde je | Kdy běží |
| --- | --- | --- | --- | --- |
| Unit testy shopu | Výpočet ceny, slevy, DPH a přepočtu měny v kódu shopu. | Vývojáři | Repozitář shopu. Doporučení vývojářům, repozitář nevidíme. | CI shopu, každý PR shopu. |
| Integrační a API testy shopu | Moduly shopu s testovací databází. | Vývojáři | Repozitář shopu. Doporučení vývojářům. | CI shopu |
| API testy známých částek | Shop vrací stejnou cenu, měnu a obsah košíku, jaké jsou v katalogu. Nestačí jim stav odpovědi. | Testeři | Repozitář testů, složka `api/` | Až bude klíč k `/api/`. Do té doby se složka nezakládá. |
| UI testy | Na stránce je očekávaná částka a text z katalogu a akce na stránce projde. Cenu samy nepočítají. | Testeři | Repozitář testů, `cypress/e2e/` | Smoke, noční regrese, karanténa (část 4). |

Proč takhle: vzorec ceny je v kódu shopu, takže ho má hlídat unit test u toho kódu, a to je práce vývojářů. Repozitář testů proto žádné unit testy nemá a tento dokument je nepopisuje víc než touto tabulkou. UI test vzorec nepočítá znovu. Kdyby ho počítal, chyba ve vzorci by byla v testu i v shopu stejná a test by ji nenašel. UI test proto jen porovná zobrazenou částku se známou hodnotou z katalogu.

### 2.4 Jak často testy běží

Smoke, při každé změně testů a po nasazení shopu:

1. Tričko má cenu 23,14 Kč a text „Sleva 20%“.
2. Tričko jde vložit do košíku.
3. Částka v košíku sedí s detailem.
4. Přepnutí na angličtinu změní text na stránce.
5. V angličtině hledání Hummingbird najde to tričko.

Noční regrese, v pracovní dny: smoke a k tomu

1. Euro a dolar na detailu i v košíku.
2. Velikost a barva v košíku, změna množství a odebrání zboží.
3. Tričko je v kategorii Clothes.
4. V angličtině neznámé slovo ukáže prázdný výsledek, ne chybovou stránku.
5. Po přepnutí jazyka zůstane zboží v košíku.
6. Uložený zákazník se přihlásí a odhlásí.

Karanténa, v pracovní dny po noční regresi: testy `@flaky` a `@known-bug`. Dnes je tam jen české hledání (PS-SEARCH-03). Do smoke se vrátí, až ho shop opraví.

Před releasem: release ověření (noční regrese proti prostředí releasu) a ruční průchod nákupu hosta až k dopravě a platbě.

### 2.5 Jak poznáme, že automatizace funguje

Pět kritérií. Ke každému je v části 5.4 metrika.

1. Autor PR dostane výsledek kontrol do 10 minut.
2. Stejný test na nezměněném shopu dopadne stejně. V karanténě jsou nejvýš 2 flaky testy.
3. Chybu v košíku, ceně, variantě, hledání nebo jazyku najde automat dřív než člověk.
4. Známá chyba je vidět, dokud ji shop neopraví, a test se pak vrátí do své sady.
5. Testy padají víc kvůli chybám shopu než kvůli sobě. Údržba testů nezabere víc času než hledání chyb.

Novou oblast tým přidá, až je všech pět kritérií splněných čtyři týdny po sobě.

### 2.6 Klíčové oblasti

| Riziková oblast | Reprezentativní scénář | Priorita | Proč automatizovat | Předpoklady | Úroveň | Frekvence |
| --- | --- | --- | --- | --- | --- | --- |
| Nákupní proces | Produkt jde přidat do košíku. | 1 | Bez košíku shop neprodává. | Prázdný košík na začátku, tričko skladem, bez účtu. | UI | Smoke |
| Cena, DPH a měna | Na detailu je 23,14 Kč a „Sleva 20%“. Po přepnutí na euro se změní částka i symbol. V košíku je „Celkem (s DPH)“. | 1 | Špatná cena zákazníka hned poškodí. | UI porovná částku z katalogu, cenu nepočítá. Vzorec hlídají unit testy vývojářů. | UI, unit u shopu | Koruny ve smoke, euro a dolar v noci |
| Varianty | Vybraná velikost a barva je v košíku. | 2 | Jinak by zákazník dostal jiné zboží. | Tričko má velikost i barvu. | UI | Noc |
| Vyhledávání | V angličtině Hummingbird najde tričko. | 1 | Zákazník hledá zboží podle názvu. | Angličtina. Čeština je známá chyba. | UI | Angličtina ve smoke, čeština v karanténě |
| Jazyk | Přepnutí z češtiny do angličtiny změní text a zboží v košíku zůstane. | 2 | Shop je ve dvou jazycích. | Správnost překladu se nekontroluje. | UI | Přepnutí ve smoke, s košíkem v noci |
| Přihlášení | Uložený zákazník se přihlásí a odhlásí. | 2 | Zákazník se musí dostat ke svému účtu. | Účet založený ručně, údaje mimo git. | UI | Noc |

Dokončení objednávky v tabulce není. Až budeme znát platbu a způsob smazání objednávky, přidá se jeden noční test až k potvrzení objednávky.

## 3. Framework

### 3.1 Technologie

| Co | Volba | Kde je zapsané |
| --- | --- | --- |
| Jazyk | TypeScript | `tsconfig.json` |
| UI testy | Cypress `15.21.2`, řada 15, ne 16 | `package.json`, přesná verze bez `^` |
| Výběr testů podle tagu | `@cypress/grep` `5.1.0` | `package.json`, `cypress.config.ts`, `cypress/support/e2e.ts` |
| Lint | ESLint s `typescript-eslint` a `eslint-plugin-cypress`, flat config. Flat config nečte `.gitignore`, proto má `ignores` se stejnými složkami jako `.prettierignore`. | `eslint.config.mjs` |
| Formátování | Prettier. `.prettierignore` vynechá `docs/`, `node_modules/`, `allure-results/`, `allure-report/`, `cypress-results/`, `report-out/` a `package-lock.json`. | `.prettierrc`, `.prettierignore` |
| Reportery | `cypress-multi-reporters`: `spec` do logu, `mocha-junit-reporter` do JUnit XML | `cypress.config.ts` |
| Report s historií | Allure Report 2: `allure-cypress` `3.16.0` sbírá výsledky, `allure-commandline` `2.46.2` vyrobí HTML | `cypress.config.ts`, `package.json` |
| Více handlerů stejné události Cypressu | `cypress-on-fix`. Allure, video a `run-info-<job>.json` se jinak navzájem přepíšou. | `cypress.config.ts` |
| Node | Verze 22 | `.nvmrc` |
| Prohlížeč | Electron, který je součástí Cypressu. Verze se mění jen s verzí Cypressu. | výchozí, nic se nenastavuje |
| CI/CD | GitHub Actions | `.github/workflows/` |

Proč Cypress 15, ne 16: Cypress 16 odstranil `Cypress.env()` a `@cypress/grep` 6 čte nastavení jen z `--expose`. Celý návrh počítá s `Cypress.env()` a `--env`. Cypress, `@cypress/grep`, `allure-cypress` a `allure-commandline` mají v `package.json` přesnou verzi bez `^`. Přechod na Cypress 16 je samostatný PR, který změní čtení údajů, skripty a tento dokument. Ostatní balíčky (TypeScript, ESLint, Prettier, reportery) jsou v poslední verzi při založení.

Cypress Cloud se nepoužívá, je placený. Jeho úlohy přebírá Allure (report s historií a flaky testy), artefakty GitHub Actions (screenshoty a videa) a souhrn běhu v GitHubu.

### 3.2 Struktura projektu

```text
prestashop-cypress/
  .github/
    workflows/
      pr.yml
      nightly.yml
      quarantine.yml
      manual.yml
      report.yml
    ISSUE_TEMPLATE/
      shop-bug.yml
      release.yml
  cypress/
    e2e/
      Cart/
      Product/
      Search/
      Catalog/
      Language/
      Customer/
    fixtures/
      searchTerms.json
    support/
      e2e.ts
      commands/
        commandsShop.ts
      data/
        catalog.ts
        labels.ts
      pages/
        shop/
          ShopBasePage.cy.ts
          HomePage.cy.ts
          ProductPage.cy.ts
          CartPage.cy.ts
          SearchPage.cy.ts
          CategoryPage.cy.ts
          LoginPage.cy.ts
      flows/
      utils/
        price.ts
  reporting/
    allure-categories.json
    pages-index.html
    not-automated.json
  scripts/
    check-tags.mjs
    create-labels.sh
    report/
      build-summary.mjs
      teams-message.mjs
      nightly-issues.mjs
  docs/
    navrh-architektury-automatizace-prestashop.md
  test-map.json
  cypress.config.ts
  cypress.env.json.dist
  eslint.config.mjs
  tsconfig.json
  .prettierrc
  .prettierignore
  .nvmrc
  .gitignore
  package.json
  package-lock.json
  README.md
```

| Místo | Co tam patří | Co tam nepatří |
| --- | --- | --- |
| `cypress/e2e/{Oblast}/` | Jen scénář: kroky a asserty. Jeden soubor, jeden `it`, jeden tag sady. | Selektory, `cy.get`, výpočet ceny. |
| `cypress/support/pages/shop/` | Selektory a akce jedné obrazovky. | Asserty obchodních textů a částek, očekávané hodnoty. |
| `cypress/support/data/catalog.ts` | Známé zboží: název, cesty, varianty, dostupnost, zobrazené ceny. | Hesla, e-mail. |
| `cypress/support/data/labels.ts` | Obecné texty stránek, na kterých stojí assert (součet košíku, hlášky hledání, text hlavičky). Jen ty, které scénář potřebuje. | Texty vázané na konkrétní zboží, ty jsou v `catalog.ts`. Celé překlady. |
| `cypress/fixtures/searchTerms.json` | Výraz, který v katalogu není: `neexistujicizbozi`. Anglické hledání je přibližné, krátký nesmysl jako `zzqqxx` zboží najde, proto výraz musí být dlouhý. | Název trička, ten je v katalogu. |
| `cypress/support/commands/commandsShop.ts` | `cy.logIntoShop`: přihlásí uloženého zákazníka přes `cy.session` a `LoginPage`. Je pro budoucí testy, které přihlášení jen potřebují. PS-LOGIN-01 ho nepoužívá, přihlásí se přes `LoginPage` bez session, protože formulář právě ověřuje. | Mazání košíku, zakládání účtu. |
| `cypress/support/flows/` | Postup přes víc page objectů, který potřebují aspoň dva specy. Dokud ho potřebuje jeden spec, zůstává dole v tom specu. | Očekávané částky natvrdo. |
| `cypress/support/utils/price.ts` | `parseDisplayedPrice`: z textu ceny udělá číslo. `normalizeSpaces`: nedělitelnou mezeru nahradí obyčejnou. | Vzorec ceny shopu. |
| `test-map.json` | Mapa testů z části 3.3 ve strojové podobě. Čte ji `check-tags.mjs`. | Nic jiného. |
| `reporting/` | Kategorie pádů pro Allure a seznam oblastí mimo automat. | Výsledky běhů. |
| `scripts/` | Kontrola tagů a skripty reportingu. | Testy. |

Page objecty:

- `ShopBasePage` drží hlavičku, která je na každé stránce: jazyk, měnu, pole hledání a odkaz na košík, v objektu `header`. Ostatní page objecty z ní dědí.
- `HomePage` otevře `/cs/` nebo `/en/`.
- `ProductPage` drží název, cenu, text slevy, dostupnost, velikost, barvu, množství a vložení do košíku.
- `CartPage` drží řádky košíku, množství, odebrání a součet.
- `SearchPage` drží seznam výsledků a text prázdného výsledku.
- `CategoryPage` otevře kategorii z katalogu a drží seznam zboží.
- `LoginPage` drží formulář přihlášení a odhlášení.

### 3.3 Mapa testů

Je to jediná evidence testů. Stejná data jsou v `test-map.json`. Nový test bez řádku v mapě se v review vrací.

| ID | Chování | Soubor | Tag |
| --- | --- | --- | --- |
| PS-PRODUCT-01 | Na detailu je cena s DPH v CZK a text slevy. | `Product/PriceWithVatCzk.cy.ts` | `@smoke` |
| PS-CART-01 | Tričko jde vložit do košíku. | `Cart/AddToCart.cy.ts` | `@smoke` |
| PS-CART-02 | Částka v košíku je stejná jako na detailu. | `Cart/AmountMatchesDetail.cy.ts` | `@smoke` |
| PS-SEARCH-01 | V angličtině hledání názvu najde tričko. | `Search/FindKnownProduct.cy.ts` | `@smoke` |
| PS-LANG-01 | Přepnutí na angličtinu změní dohodnutý text. | `Language/SwitchToEnglish.cy.ts` | `@smoke` |
| PS-PRODUCT-02 | Euro a dolar změní částku i symbol na detailu. | `Product/CurrencyOnDetail.cy.ts` | `@nightly` |
| PS-CART-03 | Euro a dolar sedí i v košíku. | `Cart/CurrencyInCart.cy.ts` | `@nightly` |
| PS-CART-04 | V košíku je vybraná velikost a barva. | `Cart/SelectedVariant.cy.ts` | `@nightly` |
| PS-CART-05 | Po změně množství je v košíku očekávaná částka. | `Cart/ChangeQuantity.cy.ts` | `@nightly` |
| PS-CART-06 | Zboží jde z košíku odebrat. | `Cart/RemoveFromCart.cy.ts` | `@nightly` |
| PS-CATALOG-01 | V Clothes je tričko. | `Catalog/ClothesContainsShirt.cy.ts` | `@nightly` |
| PS-SEARCH-02 | V angličtině neznámé slovo ukáže prázdný výsledek. | `Search/UnknownTerm.cy.ts` | `@nightly` |
| PS-LANG-02 | Po změně jazyka zboží v košíku zůstane. | `Language/CartSurvivesLanguage.cy.ts` | `@nightly` |
| PS-LOGIN-01 | Uložený zákazník se přihlásí a odhlásí. | `Customer/SignIn.cy.ts` | `@nightly` |
| PS-SEARCH-03 | V češtině hledání názvu najde tričko. | `Search/FindKnownProductCs.cy.ts` | `@known-bug` |

Celkem 15 speců: 5 `@smoke`, 9 `@nightly`, 1 `@known-bug`. Noční regrese pouští `@smoke` i `@nightly`, tedy 14 speců.

`test-map.json` má pro každý test pole `id`, `behaviour`, `file` (cesta od `cypress/e2e/`), `tag`, `author` (GitHub login), `originalTag` a `issue`. `originalTag` a `issue` jsou vyplněné jen u testů `@flaky` a `@known-bug`: kam se test vrátí a odkaz na issue `flaky` nebo `shop-bug`. U PS-SEARCH-03 je `originalTag` `@smoke` a `issue` doplní lead tester po založení issue. Do té doby je prázdný řetězec.

### 3.4 Pravidla frameworku

1. Page object je třída. Prvky jsou funkce, které vrací `cy.get`. Prvky hlavičky jsou v objektu `header` v `ShopBasePage`, prvky obrazovky v objektu `elements` v potomkovi. Potomek `header` nepřepisuje. Ven jde instance, třeba `productPage`.
2. Spec si prvek stránky nehledá sám. Ke všemu se dostane přes page object.
3. Částku, název a text hlášky kontroluje spec. Page object assert obchodního textu nemá.
4. Opakovaný technický krok je příkaz v `cypress/support/commands/`, ne kopie ve specu.
5. Data, která nejsou tajná, jsou v gitu. Přihlašovací údaje jsou v `cypress.env.json`, který v gitu není. Šablona s prázdnými hodnotami je `cypress.env.json.dist`.
6. Sada se vybírá tagem `@cypress/grep`. Tag je v kódu doslovný řetězec, třeba `'@smoke'`, ne proměnná. `grepFilterSpecs` tagy čte ze souboru bez spuštění kódu.
7. Soubor testu je `{Název}.cy.ts`. Konstanty jsou `UPPER_SNAKE_CASE`.
8. `testIsolation: true`. Vypnutá izolace by mezi testy nechala košík a testy by na sobě závisely.
9. `retries: 0` globálně. Opakování by schovalo pád, který má zůstat pádem. Výjimka jsou testy `@flaky`, viz část 4.4.
10. Na prvek se čeká assertion, nikdy `cy.wait` s počtem milisekund.
11. Selektor se do page objectu doplní při psaní testu z živé stránky. Pořadí: `data-*`, potom `id`, potom stabilní class. `nth-child` jen když prvek nejde poznat jinak. Tričko v seznamu se hledá podle `HUMMINGBIRD.name`, ne podle pořadí.
12. Velikost a barva jsou jen na detailu, zůstávají v `ProductPage`. Zvláštní vrstva formulářových komponent není.
13. Mezi číslem a symbolem měny je na stránce nedělitelná mezera. Assert ji před porovnáním sjednotí na obyčejnou mezeru. Dělá to funkce `normalizeSpaces` v `utils/price.ts`.

Příklad page objectu. Selektory doplní agent z živé stránky:

```typescript
// ShopBasePage.cy.ts
export class ShopBasePage {
  header = {
    languageSelector: () => cy.get('[doplní se ze stránky]'),
    currencySelector: () => cy.get('[doplní se ze stránky]'),
    searchInput: () => cy.get('[doplní se ze stránky]'),
    cartLink: () => cy.get('[doplní se ze stránky]')
  };

  switchCurrency(code: string): void {
    // vybere měnu v hlavičce, selektor a postup doplní agent ze stránky
  }
}

// ProductPage.cy.ts
import { ShopBasePage } from './ShopBasePage.cy';

class ProductPage extends ShopBasePage {
  url = (path: string): string => path;

  elements = {
    title: () => cy.get('[doplní se ze stránky]'),
    price: () => cy.get('[doplní se ze stránky]'),
    discount: () => cy.get('[doplní se ze stránky]'),
    addToCart: () => cy.get('[doplní se ze stránky]')
  };

  open(path: string): void {
    cy.visit(this.url(path));
  }

  addToCart(): void {
    this.elements.addToCart().click();
  }
}

export const productPage = new ProductPage();
```

Příklad specu:

```typescript
// Autor: Ondřej Loukota (@OndrejLou)
import { productPage } from '../../support/pages/shop/ProductPage.cy';
import { HUMMINGBIRD } from '../../support/data/catalog';
import { normalizeSpaces } from '../../support/utils/price';

describe('PS-PRODUCT-01 Cena s DPH v CZK', { tags: ['@smoke', '@PS-PRODUCT-01'] }, () => {
  it('na detailu je cena po slevě a text slevy', () => {
    productPage.open(HUMMINGBIRD.productPath);
    productPage.elements.price().invoke('text').then((text) => {
      expect(normalizeSpaces(text)).to.contain(HUMMINGBIRD.priceWithVat.czk);
    });
    productPage.elements.discount().should('contain', HUMMINGBIRD.discountLabel);
  });
});
```

### 3.5 Testovací data

Testovací data jsou v gitu, v TypeScriptu nebo JSON. Při běhu se v shopu nic nezakládá: žádný zákazník, objednávka ani produkt.

```typescript
export const HUMMINGBIRD = {
  name: 'Hummingbird printed t-shirt',
  clothesPath: '/cs/3-clothes',
  productPath: '/cs/men/1-1-hummingbird-printed-t-shirt.html',
  productPathEn: '/en/men/1-1-hummingbird-printed-t-shirt.html',
  size: 'S',
  color: 'Bílá',
  otherSize: 'M',
  otherColor: 'Černá',
  availability: 'Skladem',
  discountLabel: 'Sleva 20%',
  currencySymbol: { czk: 'Kč', eur: '€', usd: '$' },
  priceWithVat: { czk: '23,14 Kč', eur: '0,95 €', usd: '1,05 $' },
  priceBeforeDiscount: { czk: '28,92 Kč', eur: '1,19 €', usd: '1,31 $' },
  cartLineByQuantity: { '1': '23,14 Kč', '2': '46,27 Kč' }
};
```

Měnu všechny testy přepínají v hlavičce přes `ShopBasePage.switchCurrency`, tedy stejně jako zákazník. Přepnutí adresou s `id_currency` z části 1.2 se v testech nepoužívá.

PS-CART-04 vybírá `otherSize` a `otherColor`, protože S a Bílá jsou předvybrané a jejich výběr by nic neověřil.

Částka pro 2 kusy je opsaná z košíku. Spec ji nepočítá ze 23,14 krát 2. Ceny před slevou v eurech a dolarech jsou z 17. 11. a agent je při stavbě ověří na stránce. Anglická cesta k produktu se také ověří.

Text slevy a dostupnosti je u zboží v `catalog.ts`. `labels.ts` drží „Celkem (s DPH)“, „Pro tento výraz jsme nic nenašli“, „No matches were found for your search“ a jeden text hlavičky, který se po přepnutí do angličtiny změní. Který to bude, vybere agent na stránce a zapíše ho.

Prázdný košík. Košík hosta je vázaný na cookie prohlížeče. `testIsolation: true` mezi testy smaže cookies, takže nový test začne s prázdným košíkem. Agent při stavbě ověří, že po smazání cookies je košík opravdu prázdný. Když není, prázdný košík zařídí akce na `CartPage`. Přihlášený zákazník může mít košík uložený u účtu. Test, který se přihlásí a sáhne na košík, ho proto na začátku i na konci vyprázdní přes `CartPage`. Košíkový test projde jen tehdy, když v košíku jsou právě ty řádky, které přidal. Řádek navíc je pád.

### 3.6 Konfigurace

`cypress.config.ts`:

| Klíč | Hodnota | Proč |
| --- | --- | --- |
| `e2e.baseUrl` | `https://prestashop.tesena.com`. Přepíše ho proměnná `CYPRESS_BASE_URL`. | Prostředí je jedno. |
| `e2e.specPattern` | `cypress/e2e/**/*.cy.ts` | |
| `testIsolation` | `true` | Část 3.4, bod 8. |
| `retries` | `{ runMode: 0, openMode: 0 }` | Část 3.4, bod 9. |
| `defaultCommandTimeout` | `10000` | Demo shop občas odpovídá pomalu. |
| `pageLoadTimeout` | `60000` | |
| `video` | `true`. Hook `after:spec` smaže video specu, ve kterém nic nespadlo. | Video je potřeba jen u pádu. |
| `screenshotOnRunFailure` | `true` | |
| `reporter` | `cypress-multi-reporters`, `reporterEnabled: 'spec, mocha-junit-reporter'`, JUnit do `cypress-results/junit/junit-[hash].xml` | `spec` do logu, JUnit pro souhrn běhu. |
| `env.grepFilterSpecs` | `true` | Neotvírá specy bez hledaného tagu. |
| `env.grepOmitFiltered` | `true` | |
| `setupNodeEvents` | Přes `cypress-on-fix`: `@cypress/grep` plugin, `allureCypress(on, config, { resultsDir: 'allure-results' })`, hook `after:spec` na mazání videa, hook `after:run`, který zapíše `cypress-results/run-info-<job>.json`. Funkce vrací `config`. Když `cypress-on-fix` s `allure-cypress` nespolupracuje, agent to nahlásí. | |

`cypress-results/run-info-<job>.json` (job z `TEST_JOB`, lokálně `run-info-local.json`) obsahuje: sadu, job, účel běhu, prostředí, adresu, verzi shopu, SHA commitu testů, větev, ID běhu, číslo pokusu, start a konec v UTC, verze Cypressu, prohlížeče a Node, počty prošlých, spadlých a přeskočených testů. Sadu, job a účel dostane z proměnných `TEST_SUITE`, `TEST_JOB` a `TEST_PURPOSE`. Lokálně je tam `local`.

Skripty v `package.json`:

| Skript | Co dělá |
| --- | --- |
| `lint` | `eslint .` |
| `format:check` | `prettier --check .` |
| `typecheck` | `tsc --noEmit` |
| `check:tags` | `node scripts/check-tags.mjs`. S `--json` vypíše mapu testů a jejich tagy. |
| `cy:open` | `cypress open` |
| `cy:smoke` | `cypress run --env grepTags=@smoke` |
| `cy:nightly` | `cypress run --env "grepTags=@smoke @nightly"` |
| `cy:quarantine` | `cypress run --env "grepTags=@flaky @known-bug"` |
| `report:summary` | `node scripts/report/build-summary.mjs` |
| `report:allure` | `allure generate allure-results --clean -o allure-report`. Lokálně potřebuje Javu. |

V `@cypress/grep` mezera mezi tagy znamená „nebo“. Žádný skript kromě `cy:quarantine` nebere `@flaky` ani `@known-bug`.

### 3.7 Přihlašovací údaje

| Údaj | Lokálně | V pipeline | V gitu |
| --- | --- | --- | --- |
| E-mail zákazníka | `cypress.env.json`, klíč `SHOP_CUSTOMER_EMAIL` | Secret `SHOP_CUSTOMER_EMAIL`, krok ho předá jako `CYPRESS_SHOP_CUSTOMER_EMAIL` | Ne. V `.dist` je klíč s prázdnou hodnotou. |
| Heslo zákazníka | `cypress.env.json`, klíč `SHOP_CUSTOMER_PASSWORD` | Secret `SHOP_CUSTOMER_PASSWORD`, jako `CYPRESS_SHOP_CUSTOMER_PASSWORD` | Ne. V `.dist` je klíč s prázdnou hodnotou. |
| Klíč k API | Až bude, `SHOP_API_KEY` | Secret `SHOP_API_KEY` | Ne |
| Webhook Teams | Lokálně se nepoužívá | Secret `TEAMS_WEBHOOK_URL`, viz část 5.3 | Ne |
| Adresa prostředí | `baseUrl` v `cypress.config.ts` | Proměnná repozitáře `SHOP_BASE_URL_PRODUCTION`, krok ji předá jako `CYPRESS_BASE_URL` | Ano, není tajná |

Test čte stejný klíč lokálně i v pipeline, třeba `Cypress.env('SHOP_CUSTOMER_PASSWORD')`. Cypress předponu `CYPRESS_` odřízne sám. `LoginPage` i `cy.logIntoShop` píšou e-mail i heslo s `{ log: false }`. Když údaje chybí, příkaz spadne s hláškou, který klíč chybí, a test nepokračuje.

Účet zákazníka se založí jednou ručně. Jméno je smyšlené, adresa se nezadává, e-mail je testovací schránka, ne osobní.

Výměnu hesla dělá lead tester:

1. Ověří, že neběží žádný běh se specem ze složky `Customer/`.
2. Změní heslo v účtu v shopu. Nové heslo vygeneruje správce hesel.
3. Hned přepíše secret `SHOP_CUSTOMER_PASSWORD`.
4. Přepíše svůj `cypress.env.json`. Ostatním heslo předá přes správce hesel, ne e-mailem ani chatem.
5. Spustí `manual.yml` s tagem `@PS-LOGIN-01`. Zelený běh znamená, že výměna je hotová.

Heslo se mění, když se objeví v logu, artefaktu nebo gitu (hned, a běh se smaže), když odejde člověk, který ho znal, a na žádost kohokoli z týmu. Nemění se mezi 1:00 a 4:00 UTC, kdy běží plánované sady.

### 3.8 Pravidla pro tým

Názvy. Složka oblasti je `Cart`, `Product`, `Search`, `Catalog`, `Language` nebo `Customer`. Page object je `{Název}Page.cy.ts`. `describe` začíná ID z mapy a má tagy `{ tags: ['<tag sady>', '@<ID>'] }`. `it` říká, co se ověřuje.

Tagy. Každý spec má právě jeden tag sady: `@smoke`, `@nightly`, `@flaky` nebo `@known-bug`. U testu `@flaky` nebo `@known-bug` je původní tag a odkaz na issue v `test-map.json`, ne v komentáři specu. Hlídá to `check:tags`.

Flows. První spec si smí nechat pomocnou funkci dole v souboru. Jakmile stejný postup potřebuje druhý spec, přesune se do `flows/`. Flow nedrží očekávanou částku, dostane ji argumentem z katalogu. Samotné vložení do košíku je akce `ProductPage`, ne flow.

Ownership. První řádek specu je komentář s autorem ve tvaru `// Autor: Jméno (@login)`. Login je i v poli `author` v `test-map.json`, podle něj se přiřazují issues. Autor opravuje pád svého specu. `ShopBasePage`, `catalog.ts` a `labels.ts` smí upravit kdokoli z testerů, review dělá autor specu, který tu věc používá. Změna `catalog.ts` dopadá na všechny oblasti. Ověří ji smoke v PR, který běží na každý PR. Filtr cest v pipeline není.

Review. PR testů schvaluje druhý tester. Bez zelených jobů `static` a `smoke` se nemerguje.

Test management. Evidence je mapa v části 3.3 a `test-map.json`. Až bude TestRail nebo jiný systém, ID se nezmění, přidá se jen odkaz.

### 3.9 Pravidla test designu

Podle těchto pravidel se v review pozná, jestli test projde.

1. Jeden `it` ověřuje jedno chování z mapy. Vrací se `it`, které mění jazyk a zároveň zkouší hledání, nebo po vložení do košíku pokračuje k platbě.
2. K prvku stránky se test dostane jen přes page object. Vrací se `cy.get` ve specu.
3. Assert porovnává konkrétní obsah z `catalog.ts` nebo `labels.ts`. Vrací se test, který skončí na `be.visible` nebo `exist` a neřekne, jaký text nebo částka tam má být.
4. PS-PRODUCT-01 projde jen tehdy, když na detailu je `HUMMINGBIRD.priceWithVat.czk` a `HUMMINGBIRD.discountLabel`.
5. PS-SEARCH-01 běží v angličtině a projde, jen když výsledek obsahuje `HUMMINGBIRD.name`. PS-SEARCH-02 běží v angličtině a projde, jen když je vidět text prázdného výsledku a tričko ve výsledku není. PS-SEARCH-03 běží v češtině a projde, jen když výsledek obsahuje `HUMMINGBIRD.name`.
6. PS-CART-02 porovná číslo z detailu a z košíku funkcí `parseDisplayedPrice` a zkontroluje symbol měny z katalogu.
7. PS-CART-05 očekává jen řetězec z `cartLineByQuantity`.
8. V testech není vzorec ceny shopu. Vrací se spec nebo flow, který cenu násobí, odečítá slevu nebo počítá DPH.
9. Testy jsou nezávislé. Spec nečte stav jiného specu a nesmí mu vadit pořadí ani paralelní běh. Přihlašuje se jen spec ze složky `Customer/`.
10. Vrací se spec, který zakládá zákazníka, objednávku nebo produkt.
11. Test, který potřebuje zboží skladem, ověří na detailu `HUMMINGBIRD.availability`. Když text na stránce není, test spadne.
12. Assert na hodnotu hesla nebo e-mailu se vrací. V chybě ani v reportu nesmí být.

## 4. CI/CD

### 4.1 Kde testy a pipeline jsou

| Testy | Repozitář | Proč |
| --- | --- | --- |
| UI testy, 15 speců | `prestashop-cypress` | Testují veřejné stránky, kód shopu nepotřebují. Do repozitáře shopu přístup nemáme. |
| Unit, integrační a API testy shopu | Repozitář shopu. Doporučení vývojářům. | Potřebují kód shopu a testovací databázi. |
| API testy známých částek | `prestashop-cypress`, `api/`, až bude klíč | Čtou stejný `catalog.ts` jako UI testy. |

| Pipeline | Co v ní běží | Proč |
| --- | --- | --- |
| `pr.yml` | Statické kontroly a PR smoke | Hlídá změny testů. |
| `nightly.yml` | Noční regrese | Delší sada, na nikoho nečeká. |
| `quarantine.yml` | Karanténa | Oddělená, aby její pád neudělal noční regresi červenou. |
| `manual.yml` | Běh na vyžádání, smoke po nasazení, release ověření | Jeden workflow se vstupy místo tří skoro stejných. |
| `report.yml` | Sdílený job `report` (`workflow_call`), který volají čtyři workflow výše | Kroky reportingu jsou na jednom místě, ne čtyřikrát. |
| Deployment pipeline shopu | Volá `manual.yml` se smoke. Doporučení vývojářům. | Smoke trvá do 10 minut a řekne, jestli jde nakoupit. |
| CI shopu | Unit, integrační a API testy shopu. Doporučení vývojářům. | Mají spadnout dřív, než se nasadí. |

Repozitář `prestashop-cypress` je veřejný. Shop je veřejné demo a v repozitáři nejsou přihlašovací údaje. Veřejný repozitář má na GitHubu zdarma neomezené minuty Actions, vynucenou ochranu větve a GitHub Pages pro report. Větev `main` je chráněná: vyžaduje zelené joby `static` a `smoke`, přímý push není dovolený.

### 4.2 Testovací sady

| Sada | Obsah | Spouštění | Blokuje | Kdo sleduje výsledek |
| --- | --- | --- | --- | --- |
| Statické kontroly, job `static` | Prettier, ESLint, `tsc --noEmit`, `check:tags` | Každý PR do `main` a push do `main` | Merge | Autor PR |
| PR smoke, job `smoke` | 5 speců `@smoke` | Stejně, až projde `static` | Merge | Autor PR |
| Noční regrese | 14 speců `@smoke` a `@nightly` ve 3 jobech | Cron `17 2 * * 1-5` (po až pá 2:17 UTC) a ručně (`workflow_dispatch`) | Nic přímo. Červená zastaví release ověření. | Autor testu do 9:00 téhož pracovního dne |
| Karanténa | Specy `@flaky` a `@known-bug` | Cron `47 2 * * 1-5` a ručně | Nic | Autor testu, ráno s noční regresí |
| Smoke po nasazení | 5 speců `@smoke` | Deployment pipeline shopu volá `manual.yml`, `purpose: deploy-smoke` | Deployment. Doporučení vývojářům. | Vývojáři |
| Release ověření | 14 speců a ruční průchod nákupu hosta | Ručně, `manual.yml`, `purpose: release` | Release. Doporučení vývojářům. | Release owner |
| Na vyžádání | Tag podle vstupu | Ručně, `manual.yml`, `purpose: ad-hoc` | Nic | Kdo běh spustil |

Statické kontroly běží v jednom jobu, trvají do 2 minut a shop neotvírají. Když spadnou, smoke se nespustí. Lokálně se stejné kontroly pouští před commitem: `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm run check:tags`.

`check:tags` spadne, když:

1. spec nemá právě jeden tag sady,
2. ID ve specu není v `test-map.json` nebo soubor v mapě neexistuje,
3. tag ve specu se liší od tagu v mapě,
4. spec má `retries` a nemá tag `@flaky`,
5. spec s `@flaky` nebo `@known-bug` nemá v mapě `originalTag`,
6. spec nemá na prvním řádku komentář autora ve tvaru `// Autor: Jméno (@login)`, nebo se login liší od `author` v mapě.

Prázdné `issue` u testu `@flaky` nebo `@known-bug` je jen varování, ne pád.

PR smoke běží proti `https://prestashop.tesena.com`, protože jiné prostředí není a testy v shopu nic nezakládají. Žádný smoke test se nepřihlašuje, job nemá secrets. Nový push do stejného PR zruší běh, který ještě nedoběhl. Běh po merge do `main` se nezruší (část 4.5). Běh po merge do `main` sleduje autor zamergovaného PR. Když je červený, ještě ten den ho opraví nebo merge vrátí.

Noční regrese běží jen v pracovní dny, o víkendu výsledek nikdo nečte. Čas není v celou hodinu, protože v celou hodinu GitHub plánované běhy zpožďuje. GitHub smí plánovaný běh zpozdit i tak, proto má workflow i ruční spuštění.

Smoke po nasazení. Doporučení vývojářům: po každém nasazení zavolat z deployment pipeline `manual.yml` se `purpose: deploy-smoke`, prostředím a verzí shopu a počkat na výsledek. Když smoke spadne, nasazení je neúspěšné a vývojáři ho vrátí nebo chybu hned opraví. Deployment pipeline k tomu dostane od lead testera fine-grained token jen pro tento repozitář s právem Actions: write.

Release ověření. Release owner spustí `manual.yml` s `tags: @smoke @nightly`, `purpose: release` a ručně projde nákup hosta až k dopravě a platbě. Release nejde ven, když je kterýkoli test červený nebo je otevřené issue `nightly-fail`. Kritérium vydání je v části 5.5.

`manual.yml` má vstupy:

| Vstup | Hodnota | Výchozí |
| --- | --- | --- |
| `tags` | Tagy pro `grepTags`, třeba `@smoke`, `@nightly` nebo `@PS-CART-01` | `@smoke` |
| `purpose` | `ad-hoc`, `deploy-smoke`, `release` | `ad-hoc` |
| `environment` | Seznam prostředí. Dnes jen `production`. | `production` |
| `repeat` | Kolikrát se každý vybraný test zopakuje. Předá se jako `--env burn=<repeat>` z `@cypress/grep`. Používá se při návratu z karantény. | `1` |
| `shop_version` | Verze shopu. Jen se vypíše do reportu. | prázdné |

Větev testů se vybírá v nabídce „Use workflow from“, výchozí je `main`.

Joby `manual.yml`: jeden test job `run` a za ním `report`. Job `run` pouští všechny specy vybrané tagem, dostane secrets zákazníka a má skupinu souběhu `shop-customer-production`, protože tag může vybrat i spec ze složky `Customer/`. Tagy se předávají přes proměnnou, ne přímo do příkazu: `env: TAGS: ${{ inputs.tags }}` a `npx cypress run --env "grepTags=$TAGS,burn=$REPEAT"` (`REPEAT: ${{ inputs.repeat }}`). Když tag nevybere žádný spec, běh je červený a souhrn napíše „Tag nevybral žádný test“.

Karanténa má taky jeden test job `quarantine` se secrets a skupinou `shop-customer-production`. Krok před testy spustí `check:tags --json`. Když v mapě není žádný test `@flaky` ani `@known-bug`, testy se nespustí a souhrn napíše „Karanténa je prázdná“.

Noční regrese má tři joby a každý dostane své složky přes `--spec` (část 4.5). V každé skupině je aspoň jeden spec `@smoke` nebo `@nightly`. Nový spec, který by skupinu vyprázdnil nebo nepatří do žádné, se v review vrací.

### 4.3 Prostředí a údaje v pipeline

Prostředí se vybírá vstupem `environment` v `manual.yml`. Ostatní workflow mají `production` napevno. Adresa je v proměnné repozitáře `SHOP_BASE_URL_PRODUCTION` a krok ji předá jako `CYPRESS_BASE_URL`. Další prostředí znamená: novou proměnnou, novou položku ve vstupu `environment` a vlastní data v katalogu, protože ceny patří k jedné adrese.

Secrets `SHOP_CUSTOMER_EMAIL` a `SHOP_CUSTOMER_PASSWORD` dostane jen job, který pouští spec ze složky `Customer/`. Joby `static`, `smoke`, `cart` a `guest-other` žádný secret nemají. GitHub hodnotu secretu v logu nahradí hvězdičkami.

Kde je u běhu vidět čas, prostředí a commit:

1. Název běhu (`run-name`). Smí číst jen kontexty `github` a `inputs` a neumí zkrátit SHA, proto je SHA plný. Krátký SHA je v souhrnu běhu.

   | Workflow | `run-name` |
   | --- | --- |
   | `pr.yml` | `pr · production · @smoke · ${{ github.sha }}` |
   | `nightly.yml` | `nightly · production · @smoke @nightly · ${{ github.sha }}` |
   | `quarantine.yml` | `quarantine · production · @flaky @known-bug · ${{ github.sha }}` |
   | `manual.yml` | `${{ inputs.purpose }} · ${{ inputs.environment }} · ${{ inputs.tags }} · ${{ github.sha }}` |

2. Souhrn běhu: sada, tagy, adresa prostředí, SHA, větev, čas startu v UTC, verze Cypressu, prohlížeče a Node, počty testů, verze shopu.
3. `run-info-<job>.json` v artefaktu běhu.
4. Allure report, záložky Environment a Executors.

### 4.4 Flaky testy

Pravidlo:

1. Pád analyzuje autor testu. U PR hned, u noční regrese do 9:00 téhož pracovního dne. Když autor chybí, zastoupí ho druhý tester.
2. Nejdřív otevře souhrn běhu, Allure report a artefakt `failure-…` se screenshotem a videem. Určí příčinu: chyba shopu, chyba testu, změna dat, nebo prostředí.
3. Automatický retry není. Spadlý běh se smí zopakovat jednou, tlačítkem „Re-run failed jobs“, a až po kroku 2. Kdo běh zopakuje, napíše to do PR nebo do issue `nightly-fail` s odkazem na první pokus.
4. Test spadne i podruhé stejně: stálý pád. Chyba testu se opraví v PR. Chyba shopu: autor ještě ten den založí issue `shop-bug`, pošle bug report vývojářům a otevře PR, který testu dá `@known-bug` a v `test-map.json` vyplní `originalTag` a `issue`. Na potvrzení od vývojářů se nečeká, červený test by blokoval každý merge. Když vývojáři odpoví, že to chyba není, autor test opraví a vrátí mu původní tag.
5. Test napodruhé projde: je flaky. Zelený druhý pokus se nepočítá jako projití. Stačí jeden takový případ.
6. Flaky test jde do karantény ještě ten den. Výjimka je test, který přidal nebo změnil otevřený PR. Ten se opraví v tom PR a PR přiloží zelený běh `manual.yml` s jeho ID a `repeat: 10`.

Prostředí. Když spadnou všechny testy běhu hned na první stránce, protože shop neodpovídá nebo vrací 5xx, nebo spadne runner, není to flaky test. Běh se zopakuje jednou, až shop odpovídá. Když jsou tři takové pády za 14 dní, lead tester to nahlásí vývojářům.

Karanténa:

1. Autor otevře PR, který testu vymění tag za `@flaky`, do `test-map.json` zapíše `originalTag` a `issue` a přidá testu retries jen pro něj: `it('…', { retries: { runMode: 2, openMode: 0 } }, () => { … })`. Allure pak test, který projde až na opakování, označí jako flaky a ukáže jeho historii.
2. Založí issue se štítkem `flaky`: ID testu, původní tag, odkazy na spadlý a prošlý běh, text chyby a odhad příčiny. Text chyby se do issue kopíruje, protože artefakt po 7 až 14 dnech zmizí.
3. Test běží v `quarantine.yml` a nic neblokuje.
4. Cíl je nejvýš 2 testy `@flaky`. Dokud jich je víc, nové testy se nepíšou a opravuje se karanténa. `@known-bug` se nepočítá.

Návrat z karantény, když platí obojí:

1. Příčina je popsaná v issue a oprava je v PR.
2. `manual.yml` s ID testu a `repeat: 10` na větvi s opravou je zelený.

Stejný PR vrátí původní tag, smaže retries, `originalTag` a `issue` a odkáže na ten běh. Test `@known-bug`, který v karanténě projde tři noci po sobě, je opravený shopem. Autor mu vrátí původní tag a issue `shop-bug` zavře.

Lhůta je 5 pracovních dní od založení issue `flaky`. Když test do té doby není zpátky, autor rozhodne:

| Možnost | Kdy |
| --- | --- |
| Opravit | Příčina je v testu. Lhůta se jednou prodlouží o 5 pracovních dní. |
| Přesunout do jiné sady | Test je stabilní, ale do sady nepatří. Pomalý smoke test jde do `@nightly`. |
| Označit `@known-bug` | Příčina je v shopu. Postup podle bodu 4. |
| Odstranit | Stejné chování hlídá jiný test, nebo má oblast prioritu 2 a oprava se dvakrát nepovedla. Řádek se smaže z mapy a oblast přejde do ručního průchodu. |

### 4.5 Výkon a paralelizace

| Co | Cíl | Tvrdý limit (`timeout-minutes`) |
| --- | --- | --- |
| Job `static` | do 2 minut | 5 minut |
| Job `smoke` | do 8 minut | 10 minut |
| PR kontroly celkem | do 10 minut | 15 minut |
| Job noční regrese | do 15 minut | 30 minut |
| Jeden spec ve smoke | do 1 minuty | hlídá pondělní kontrola |
| Jeden spec v noci | do 2 minut | hlídá pondělní kontrola |

Job, který překročí tvrdý limit, GitHub ukončí a je červený. To není pád testu a pravidla pro flaky se na něj nevztahují. Artefakty se nahrají i z ukončeného jobu.

Co běží paralelně:

| Sada | Joby | Proč |
| --- | --- | --- |
| PR kontroly | `static`, potom `smoke` | Když `static` spadne, smoke se nespustí. |
| Noční regrese | `cart` (`Cart/`, 6 speců), `guest-other` (`Product/`, `Search/`, `Catalog/`, `Language/`, 7 speců), `customer` (`Customer/`, 1 spec). Každý job dostane složky přes `--spec`. | Dvě skupiny hosta jsou podobně velké, přihlášený zákazník je zvlášť. |
| Karanténa | 1 job | Dnes 1 test. |

Cypress bez placené služby neběží ve víc workerech na jednom stroji. Paralelní běh je víc jobů. Proti shopu mají běžet nejvýš 4 joby najednou, shop je sdílené demo. Hlídá to nastavení, ne mechanismus: noční regrese má 3 joby, karanténa startuje o 30 minut později a má 1 job, PR běhy v noci se nečekají. Když se to změní, lead tester posune časy.

Izolace dat:

1. Každý spec začíná s čistým prohlížečem a každý job má vlastní runner. Dva joby stejný košík nevidí.
2. Testy nic nezakládají a katalog jen čtou.
3. Jediný sdílený stav je účet zákazníka. Job, který může pustit spec ze složky `Customer/` (`customer` v noční regresi, job karantény, job `run` v `manual.yml`), má skupinu souběhu `shop-customer-production` s `queue: max`. Dva běhy se k účtu nedostanou najednou a čekající běh se nezruší.
4. Skupiny souběhu workflow:

   | Workflow | Skupina | Nastavení |
   | --- | --- | --- |
   | `pr.yml` | `pr-${{ github.ref }}` | `cancel-in-progress: ${{ github.event_name == 'pull_request' }}`. Nový push do PR zruší starý běh. Běhy po merge do `main` se neruší. |
   | `nightly.yml` | `nightly` | `queue: max` |
   | `quarantine.yml` | `quarantine` | `queue: max` |
   | `manual.yml` | `manual-${{ github.run_id }}` | každý ruční běh zvlášť |
   | Job `report` ve všech workflow (obsahuje publikaci na Pages) | `gh-pages` | `queue: max`. Skupina souběhu jde nastavit jen na job, ne na krok. Job `report` je krátký, takže čekání nevadí. |

   Bez `queue: max` GitHub čekající běh zruší, když se do skupiny zařadí další, i při `cancel-in-progress: false`. `queue: max` se nesmí kombinovat s `cancel-in-progress: true`. Když ho GitHub v době stavby nepřijme, agent to nahlásí a nenahrazuje ho potichu.

Stabilita běhu: verze Node v `.nvmrc`, instalace `npm ci`, cache `npm` a binárky Cypressu s klíčem z `package-lock.json`.

Když PR kontroly trvají déle než 10 minut ve víc než polovině běhů za týden, lead tester najde nejpomalejší krok (instalace, statické kontroly, testy) a postupně: opraví cache, zkrátí nebo přesune pomalý spec do `@nightly`, a teprve potom rozdělí smoke na dva joby. Limity se nezvedají.

Každé pondělí lead tester kontroluje: jestli plánované workflow běží (GitHub je ve veřejném repozitáři vypne po 60 dnech bez aktivity, pak je zapne v záložce Actions), dobu PR kontrol a noční regrese, nejpomalejší spec, čekání na runner, počet běhů s druhým pokusem, počet testů v karanténě a stáří jejich issue, pády na `pageLoadTimeout` a trefování cache.

## 5. Reporting

### 5.1 Nástroje

Cypress Cloud se nepoužívá. Reporting stojí jen na bezplatných nástrojích.

| Nástroj | Na co | Kdo ho čte |
| --- | --- | --- |
| Souhrn běhu v GitHub Actions (`$GITHUB_STEP_SUMMARY`) | Výsledek každého běhu: prostředí, commit, spadlé testy s ID a první řádkou chyby, co v běhu nebylo. | Kdo běh sleduje podle části 4.2 |
| Artefakty GitHub Actions | JUnit, `run-info-<job>.json`, Allure výsledky. Při pádu screenshoty a videa. | Tým |
| Allure Report s historií na GitHub Pages | Dashboard: historie běhů, trend výsledků, doby a opakování, kategorie pádů, detail testů bez příloh. | Tým, vývojáři, release owner, školitelka |
| GitHub Issues | Triage a historie: `nightly-fail`, `flaky`, `shop-bug`, `release`, `pipeline`, štítky příčin `cause:*`. | Tým, vývojáři |
| Microsoft Teams | Upozornění, že je potřeba něco udělat. Připravené, ale vypnuté, viz část 5.3. | Kanál týmu |

### 5.2 Reporting pro typy běhů

Názvy podle workflow a účelu:

| Workflow, účel | `TEST_SUITE` | `TEST_JOB` | Artefakty | Složka na Pages |
| --- | --- | --- | --- | --- |
| `pr.yml` | `pr` | `smoke` | `results-pr-smoke-…`, `failure-pr-smoke-…`, `report-pr-…` | `pr/`, jen po merge do `main` |
| `nightly.yml` | `nightly` | `cart`, `guest-other`, `customer` | `results-nightly-<job>-…`, `failure-nightly-<job>-…`, `report-nightly-…` | `nightly/` |
| `quarantine.yml` | `quarantine` | `quarantine` | `results-quarantine-quarantine-…`, `failure-…`, `report-quarantine-…` | `quarantine/` |
| `manual.yml`, `ad-hoc` | `ad-hoc` | `run` | `results-ad-hoc-run-…`, `failure-…`, `report-ad-hoc-…` | `ad-hoc/` |
| `manual.yml`, `deploy-smoke` | `deploy-smoke` | `run` | `results-deploy-smoke-run-…`, … | `deploy-smoke/` |
| `manual.yml`, `release` | `release` | `run` | `results-release-run-…`, … | `release/` |

`…` je `<id běhu>-<pokus>`. `TEST_PURPOSE` je u `manual.yml` hodnota `inputs.purpose`, jinde stejná jako `TEST_SUITE`. Každá sada má na Pages vlastní složku, aby se historie a trendy nemíchaly.

Společné nastavení:

| Pravidlo | Nastavení | Kde nastaveno |
| --- | --- | --- |
| Reportery | `spec` do logu, JUnit do `cypress-results/junit/` | `cypress.config.ts` |
| Allure výsledky | `allure-results/` | `cypress.config.ts`, `allureCypress`, a `import 'allure-cypress'` v `cypress/support/e2e.ts` |
| `run-info-<job>.json` | Hook `after:run` | `cypress.config.ts` |
| Screenshot | Jen při pádu | `cypress.config.ts`, `screenshotOnRunFailure` |
| Video | Jen ze specu, který spadl | `cypress.config.ts`, `video: true` a hook `after:spec` |
| Výsledky jobu | Krok `upload results`, `actions/upload-artifact@v4`, `if: always()`. Název `results-<sada>-<job>-<id běhu>-<pokus>`, obsah `cypress-results/` a `allure-results/`. | Poslední krok každého test jobu |
| Detail pádu | Krok `upload failure`, `if: failure() \|\| cancelled()`. Název `failure-<sada>-<job>-<id běhu>-<pokus>`, obsah `cypress/screenshots/` a `cypress/videos/`. Číslo pokusu v názvu zajistí, že opakování nepřepíše první pokus. | Každý test job, hned za krokem testů |
| Job `report` | `needs` na všechny test joby, `if: always()`. Stáhne `results-<sada>-*-<id běhu>-*` tohoto běhu, každý do vlastní složky. Po „Re-run failed jobs“ jsou v běhu artefakty z víc pokusů. Pro každý job se bere jen ten s nejvyšším pokusem. Spojí jejich `allure-results`, spustí `report:summary` a vyrobí Allure report. Testy nespouští. | Poslední job v každém workflow |
| `report:summary` | `scripts/report/build-summary.mjs` z JUnit a všech `run-info-<job>.json` vyrobí `report-out/summary.md` (jde do `$GITHUB_STEP_SUMMARY`) a do `$GITHUB_OUTPUT` zapíše `failed` a `total`. V souhrnu: tabulka z části 4.3, výsledek velkým písmem, třeba `ČERVENÁ, 13 z 14 prošlo`, tabulka spadlých testů (ID, soubor, autor, první řádek chyby), u pokusu 2 a vyššího věta, že zelený druhý pokus se nepočítá jako projití, odkaz na Allure report. U noční regrese a release oddíl „Co automat neověřil“. | `scripts/report/build-summary.mjs` |
| Allure report | Job `report` zapíše do `allure-results` soubory `environment.properties` (z `run-info-<job>.json`), `executor.json` (název a odkaz na běh) a `categories.json` (z `reporting/allure-categories.json`). Smaže přílohy (`*-attachment.*`), aby ve veřejném reportu nebyly screenshoty a videa. Zkopíruje `history/` z předchozího reportu sady z větve `gh-pages` a spustí `allure generate`. Při prvním běhu větev `gh-pages` ani `history/` neexistuje. Krok to přežije a report vznikne bez historie. | Job `report` |
| Publikace | Krok `publish` nahraje report do větve `gh-pages` akcí `peaceiris/actions-gh-pages` s `destination_dir: <složka sady>` a `keep_files: false`. Smaže se tak jen starý report té sady, ostatní složky zůstanou. Publikuje se jen z běhů na větvi `main`. Job `report` má skupinu souběhu `gh-pages` s `queue: max` a `permissions: contents: write`. | Job `report` |
| Allure report z větve PR | Nahraje se jen jako součást artefaktu `report-pr-<id běhu>-<pokus>` s retencí 7 dní, na Pages nejde. Historie by se míchala s neschváleným kódem. | `pr.yml`, job `report` |
| Kroky jobu `report` | V tomto pořadí, s těmito `id`: `download` (stáhne artefakty), `summary` (`report:summary`, výstupy `failed` a `total`), `allure` (vyrobí report), `publish` a `publish-index` (jen z větve `main`), `upload-report` (artefakt `report-<sada>-<id běhu>-<pokus>` se složkou `report-out/` a u PR i `allure-report/`), `create-issues` (jen noční regrese), `release-comment` (jen release), `teams-message`, `notify-teams`. | Job `report` |
| Štítky issues | `nightly-fail`, `flaky`, `shop-bug`, `release`, `pipeline` a `cause:shop-bug`, `cause:test-bug`, `cause:test-data`, `cause:flaky`, `cause:environment`, `cause:pipeline` | `scripts/create-labels.sh` (`gh label create`), spustí ho lead tester jednou |
| Retence logů | 90 dní | Nastavení repozitáře, Actions, General |

Tři hlavní sady:

| Typ běhu | Report | Artefakty a kam | Přístup | Retence | Notifikace | Triage | Kde nastaveno |
| --- | --- | --- | --- | --- | --- | --- | --- |
| PR kontroly | Stav jobů v PR, souhrn běhu. Allure report jako artefakt. Po merge do `main` Allure report `pr/` na Pages. | `results-pr-…` vždy, `failure-pr-smoke-…` při pádu, v GitHub Actions | Repozitář je veřejný, artefakty stáhne přihlášený uživatel GitHubu | 7 dní | Ne. Autor PR vidí výsledek v PR. | Autor PR hned | `pr.yml`, `retention-days: 7` |
| Noční regrese | Souhrn běhu, Allure report `nightly/` s historií, issue `nightly-fail` na každý spadlý test | `results-nightly-<job>-…` vždy, `failure-nightly-<job>-…` při pádu | Stejně | 14 dní. Issues trvale. Historie v Allure posledních 20 běhů. | Jen při pádu, do Teams, když je webhook nastavený | Autor testu do 9:00. Na issue dá právě jeden štítek `cause:*`. Issue bez štítku v 9:00 přidělí lead tester. | `nightly.yml`, `retention-days: 14`. Job `report`: krok `create-issues` (`nightly-issues.mjs`, `if: steps.summary.outputs.failed != '0'`), krok `notify-teams`. |
| Release ověření | Souhrn běhu s oddílem „Co automat neověřil“, Allure report `release/`, komentář v issue `release` | `results-release-…` a `failure-release-…` | Stejně | 90 dní. Issue `release` trvale. | Vždy, zelené i červené, do Teams, když je webhook nastavený | Autor spadlého testu do 2 pracovních hodin, kategorii napíše do issue `release` | `manual.yml`, `retention-days: ${{ inputs.purpose == 'release' && 90 \|\| 14 }}` |

Ostatní sady:

| Typ běhu | Report | Retence | Notifikace | Triage |
| --- | --- | --- | --- | --- |
| Karanténa | Souhrn běhu, Allure report `quarantine/` s historií a flaky označením. Issue nezakládá. | 14 dní | Nikdy | Autor testu ráno |
| Smoke po nasazení | Souhrn běhu, Allure report `deploy-smoke/`. Výsledek čte deployment pipeline přes API GitHubu. | 14 dní | Při pádu do Teams, když je webhook nastavený | Vývojáři hned. Když tvrdí, že je chyba v testu, autor testu to do hodiny potvrdí nebo vyvrátí. |
| Na vyžádání | Souhrn běhu, Allure report `ad-hoc/` | 14 dní | Nikdy | Kdo běh spustil |

`scripts/report/nightly-issues.mjs` se volá přes `actions/github-script`: `const { default: run } = await import(`${process.env.GITHUB_WORKSPACE}/scripts/report/nightly-issues.mjs`); await run({ github, context, core });`. Modul exportuje `export default async function ({ github, context, core })`. Pro každý spadlý test najde otevřené issue `nightly-fail` s ID testu v názvu. Když je, přidá komentář s odkazem na běh. Když není, založí ho s názvem `nightly-fail <ID>`, prvním řádkem chyby, odkazem na běh a Allure report a přiřadí ho autorovi testu podle pole `author` v `test-map.json`. Když spadnou všechny testy běhu, založí jedno issue za celý běh. Job má `permissions: issues: write`.

Issue `nightly-fail` zavírá autor testu, když platí jedno z toho:

1. test je opravený a další noční regrese s ním je zelená,
2. je zamergovaný PR, který test přesunul do `@flaky` nebo `@known-bug`,
3. příčina byla `cause:environment` a opakovaný běh je zelený.

Otevřené `nightly-fail` blokuje release, proto ho lead tester při pondělní kontrole projde a nezavřené bez důvodu přidělí.

Komentář do issue `release` píše krok `release-comment` v `manual.yml`. Job `report` v `manual.yml` má proto `permissions: issues: write`. Issue najde podle názvu `Release <shop_version>`. Když je `shop_version` prázdná nebo issue neexistuje, komentář se nenapíše a souhrn to uvede.

### 5.3 Notifikace do Teams

Notifikace jsou připravené, ale nespouštějí se. Firemní Teams se pro tento projekt nepoužívá a soukromý se nenapojuje. Kdo projekt převezme, zapne je jedním secretem, bez změny kódu.

Jak je to postavené:

1. Webhook se v Teams založí přes Workflows, šablona „Post to a channel when a webhook request is received“. URL se uloží jako secret `TEAMS_WEBHOOK_URL`.
2. Job `report` má `env: TEAMS_WEBHOOK_URL: ${{ secrets.TEAMS_WEBHOOK_URL }}`. Secret nejde použít přímo v `if`, proto se podmínka ptá na `env`.
3. Krok `teams-message` spustí `scripts/report/teams-message.mjs`, který vyrobí `report-out/teams.json`, Adaptive Card: sada, výsledek, prostředí, verze shopu, ID spadlých testů s chováním z mapy, odkaz na běh a na Allure report. U release i seznam „Co automat neověřil“.
4. Krok `notify-teams` pošle zprávu: `curl -sf -X POST -H 'Content-Type: application/json' -d @report-out/teams.json "$TEAMS_WEBHOOK_URL"`. Webhook z Workflows čeká obálku, ne holou kartu: `{"type":"message","attachments":[{"contentType":"application/vnd.microsoft.card.adaptive","content":<Adaptive Card>}]}`. Tento tvar vyrábí `teams-message.mjs`. Podmínka:
   - noční regrese (`nightly.yml`): `if: env.TEAMS_WEBHOOK_URL != '' && steps.summary.outputs.failed != '0'`,
   - smoke po nasazení (`manual.yml`): `if: env.TEAMS_WEBHOOK_URL != '' && inputs.purpose == 'deploy-smoke' && steps.summary.outputs.failed != '0'`,
   - release (`manual.yml`): `if: env.TEAMS_WEBHOOK_URL != '' && inputs.purpose == 'release'`,
   - karanténa, PR a `ad-hoc` notifikaci neposílají nikdy.
5. Když secret chybí, krok se přeskočí a souhrn běhu napíše „Notifikace do Teams nejsou nastavené“. Běh kvůli tomu nespadne.
6. `teams-message.mjs` jde vyzkoušet bez Teams: krok `teams-message` běží vždy a JSON je v artefaktu `report-<sada>-<id běhu>-<pokus>`, který nahraje job `report` z celé složky `report-out/`.

Zpráva neobsahuje text chyby, screenshot ani přihlašovací údaje.

Kanály, až se notifikace zapnou: jeden kanál týmu, kde jsou testeři a vývojáři (pády noční regrese a smoke po nasazení), a jeden release kanál s release ownerem. Názvy kanálů určí ten, kdo notifikace zapne.

### 5.4 Triage a kategorie příčin

| Štítek | Příčina | Příklad | Co následuje | Kdo opravuje |
| --- | --- | --- | --- | --- |
| `cause:shop-bug` | Chyba shopu | Částka v košíku je jiná než na detailu. | Issue `shop-bug`, test `@known-bug` (část 4.4, bod 4) | Vývojáři |
| `cause:test-bug` | Chyba testu | Selektor po změně stránky nesedí. | Oprava v PR | Autor testu |
| `cause:test-data` | Shop záměrně změnil data | Sleva už není 20 %. | Autor se zeptá vývojářů. Záměrná změna: oprava katalogu. Jinak `cause:shop-bug`. | Autor testu |
| `cause:flaky` | Nestabilní test | Jednou projde, jednou spadne. | Karanténa | Autor testu |
| `cause:environment` | Prostředí | Shop neodpovídá, 5xx. | Jedno opakování (část 4.4) | Vývojáři |
| `cause:pipeline` | Pipeline | Runner, cache, timeout jobu, chyba ve skriptu reportingu. | Issue `pipeline` lead testerovi | Lead tester |

Issue `nightly-fail` má právě jeden štítek příčiny. Když se příčina změní, štítek se vymění.

Allure kategorie v `reporting/allure-categories.json` třídí pády automaticky podle textu chyby. Nenahrazují štítek, dávají první odhad:

Allure přiřadí pád první kategorii, která sedí, proto záleží na pořadí. `Timed out retrying` je v Cypressu chyba assertu, Allure ji dá do stavu `failed`.

| Pořadí | Kategorie | `matchedStatuses` | `messageRegex` |
| --- | --- | --- | --- |
| 1 | Stránka se nenačetla | `failed`, `broken` | `.*(page load\|cy\.visit\(\) failed).*` |
| 2 | Prvek nebo text se neobjevil včas | `failed` | `.*Timed out retrying.*` |
| 3 | Assert nesedí, možná chyba shopu nebo dat | `failed` | bez regexu |
| 4 | Ostatní pády | `broken` | bez regexu |

Bug report je issue z formuláře `.github/ISSUE_TEMPLATE/shop-bug.yml` se štítkem `shop-bug`. Pole: ID testu nebo „bez testu“, oblast (košík, cena a měna, varianta, hledání, jazyk, přihlášení, mimo automat), kdo chybu našel (automat, člověk), kroky, očekávaný výsledek z katalogu, skutečný výsledek, screenshot bez přihlašovacích údajů, odkaz na běh. Oblast a nálezce jsou povinné, počítá z nich metrika M3. Vývojáři dostanou odkaz na issue.

### 5.5 Metriky a dashboard

Dashboard je Allure Report na GitHub Pages:

- `https://ondrejlou.github.io/prestashop-cypress/nightly/` noční regrese, hlavní dashboard,
- `…/quarantine/` karanténa,
- `…/pr/` běhy PR kontrol po merge do `main`,
- `…/release/`, `…/deploy-smoke/`, `…/ad-hoc/` ruční běhy podle účelu.

Kořen `https://ondrejlou.github.io/prestashop-cypress/` má jednoduchou stránku `index.html` s odkazy na složky. Nahraje ji krok `publish-index` stejnou akcí s `keep_files: true`, aby nesmazal složky sad. Zdroj stránky je `reporting/pages-index.html`.

Vlastní dashboard se nestaví. Allure ukazuje historii posledních 20 běhů každé sady. Data dostává automaticky z pipeline: job `report` po každém běhu na `main` vyrobí report s historií a nahraje ho na `gh-pages`. Nic se ručně nenahrává.

Pět metrik odpovídá pěti kritériím z části 2.5. M1 a M2 ukazuje dashboard. M3 až M5 se čtou z GitHub Issues, odkazy na filtry jsou v README.

| Metrika | Otázka | Data | Odkud | Kde se zobrazí | Kdo a kdy | Co při překročení |
| --- | --- | --- | --- | --- | --- | --- |
| M1 Rychlost | Dostane autor PR výsledek do 10 minut? Běží noční job do 15 minut? | Doba testů a jobů v každém běhu | Allure (doba testů), souhrn běhu (doba jobů z API `GET /repos/{owner}/{repo}/actions/runs/{run_id}/attempts/{attempt}/jobs`, job `report` má `permissions: actions: read`) | Allure Overview, graf Duration trend, sady `pr/` a `nightly/`. Záložka Timeline. | Lead tester každé pondělí. Autor PR v PR. | Víc než polovina běhů za týden nad cílem: postup z části 4.5. Smoke spec nad 1 minutu: issue `pipeline` autorovi testu. |
| M2 Stabilita | Dá stejný test na nezměněném shopu stejný výsledek? | Výsledek každého testu v každém běhu, opakování u testů `@flaky` | Allure výsledky z každého jobu | Allure: graf History trend (prošlé a spadlé po bězích), Retry trend, záložka History u testu, označení Flaky. Karanténa ve `quarantine/`. | Autor testu každé ráno, lead tester v pondělí | Víc než 2 testy `@flaky`: nové testy se nepíšou. Issue `flaky` starší 5 pracovních dní: rozhodnutí podle části 4.4. |
| M3 Chyby shopu nalezené automatem | Najde automat chybu dřív než člověk? | Issue `shop-bug` s oblastí a nálezcem | GitHub Issues, formulář | Filtr issues `label:shop-bug`, pole nálezce | Lead tester první pondělí v měsíci | Chyba v automatizované oblasti nalezená člověkem: do 5 pracovních dní nový test, nebo zápis do issue, proč ho nejde napsat. |
| M4 Známé chyby | Opravil shop známou chybu a vrátil se test do sady? | Testy `@known-bug` a jejich výsledek v karanténě | Allure `quarantine/`, issues `shop-bug` | Allure `quarantine/`, History u testu. Seznam v souhrnu release. | Autor testu ráno, release owner před releasem | Tři zelené noci po sobě: návrat do sady. Issue `shop-bug` otevřené přes 30 dní: lead tester se zeptá vývojářů na termín. |
| M5 Příčiny pádů | Padají testy víc kvůli shopu, nebo kvůli sobě? | Štítek `cause:*` na issue `nightly-fail` | GitHub Issues. Odhad i v Allure Categories trend. | Filtry issues podle štítků `cause:*`, Allure graf Categories trend | Lead tester každé pondělí | Za 4 týdny víc `cause:test-bug`, `cause:flaky` a `cause:test-data` než `cause:shop-bug`: příští týden se opravují příčiny, nové testy se nepíšou. |

### 5.6 Citlivá data a přístup

| Údaj | Kde se může objevit | Co s ním |
| --- | --- | --- |
| Heslo zákazníka | Log, video a screenshot přihlášení | V logu ho GitHub maskuje a `LoginPage` ho píše s `{ log: false }`. Pole hesla je na stránce zakryté tečkami. Assert na heslo se vrací. Když se heslo objeví kdekoli, mění se (část 3.7). |
| E-mail zákazníka | Video a screenshot přihlašovací stránky při pádu PS-LOGIN-01 | Je to testovací schránka. `{ log: false }`, v logu maskovaný. Video a screenshot jsou jen v artefaktu `failure-…`. Ve veřejném Allure reportu přílohy nejsou. Do Teams ani issue se nekopíruje. |
| Údaje v účtu | Video PS-LOGIN-01 | Smyšlené jméno, bez adresy. |
| `TEAMS_WEBHOOK_URL` | Jen secret | Kdo URL zná, píše do kanálu. Při úniku se workflow v Teams vypne a založí nový. |
| Token pro deployment pipeline | CI shopu | Jen Actions: write na jeden repozitář. Při úniku ho lead tester zruší. |
| Text chyby | Log, JUnit, souhrn, Allure, issue | Obsahuje texty a ceny z veřejného shopu. Do Teams nejde. |

Proč je veřejný repozitář a veřejný Allure report v pořádku:

1. Shop je veřejné demo. ID testů, výsledky, doby a texty chyb o něm nic tajného neřeknou.
2. Přihlašovací údaje v repozitáři nejsou, jsou jen v secrets.
3. Veřejný Allure report nemá přílohy. Job `report` smaže screenshoty a videa z `allure-results` před vygenerováním.
4. Screenshoty a videa jsou jen v artefaktech. Ty stáhne jen přihlášený uživatel GitHubu a drží se nejvýš 14 dní, u release 90 dní. Jediný údaj, který na nich může být, je e-mail testovací schránky.

Kdyby se na Pages dostalo něco citlivého, lead tester to z větve `gh-pages` smaže a údaj vymění, jako by unikl.

### 5.7 Release ověření

1. Release owner pošle lead testerovi verzi shopu, prostředí a datum. Lead tester založí issue z formuláře `release.yml`, název `Release <verze>`, štítek `release`. Ve formuláři jsou dvě políčka: „Ruční průchod nákupu hosta je v pořádku“ a „Release owner prošel oblasti, které automat neověřil“.
2. Release pipeline shopu nebo release owner spustí `manual.yml` s `tags: @smoke @nightly`, `purpose: release`, `shop_version` a `environment`.
3. Job `report` napíše do issue `release` komentář s výsledkem, spadlými testy, počtem otevřených `nightly-fail`, seznamem „Co automat neověřil“ a odkazem na Allure report. Když issue chybí, napíše to do souhrnu.
4. Release owner projde nákup hosta a oblasti mimo automat a výsledek napíše do issue.
5. Release owner rozhodne `Vydáno`, nebo `Nevydáno` s důvodem. Lead tester zaškrtne políčka a issue zavře.

Release jde ven, když platí všechny čtyři body:

1. Release ověření je zelené, 14 z 14 na první pokus.
2. Není otevřené žádné issue `nightly-fail`.
3. Ruční průchod nákupu hosta je v pořádku.
4. Release owner prošel seznam „Co automat neověřil“.

Při `cause:shop-bug` release nejde ven, dokud vývojáři chybu neopraví a ověření neproběhne znovu. Při `cause:environment` se běh jednou zopakuje. Při `cause:test-bug` nebo `cause:flaky` autor test opraví nebo dá do karantény, jeho oblast se objeví v seznamu neověřeného a ověření se spustí znovu. Testy `@known-bug` vydání neblokují, chyba v produkci už je.

Seznam „Co automat neověřil“ skládá `build-summary.mjs` ze tří zdrojů:

1. Testy, které v běhu nebyly: `@flaky` a `@known-bug` z `check:tags --json`, s chováním z mapy. Dnes PS-SEARCH-03.
2. Oblasti mimo automat z `reporting/not-automated.json`: objednávka a platba, registrace a obnova hesla, kupóny, seznam přání, komentáře, kontakt, newsletter, admin, API, správnost překladů. Seznam musí odpovídat části 2.2 (ruční průchod a API). PR, který mění jedno, mění i druhé.
3. Rozsah běhu: jedno prostředí, jen Electron na desktopu, bez mobilu a Safari, verze shopu nebo „verze shopu neznámá“.

## 6. Pokyny pro AI agenta

### 6.1 Co postavit

Postav první verzi projektu přesně podle částí 3 až 5. Nepoužívej obecný template. Když dokument něco neříká nebo si odporuje, zastav se a zeptej se.

Pořadí:

1. `package.json`, `.nvmrc`, `tsconfig.json`, `eslint.config.mjs`, `.prettierrc`, `.prettierignore`, `cypress.config.ts`, `cypress.env.json.dist`, doplnění `.gitignore` (část 6.3).
2. `cypress/support/data/` a `utils/price.ts`.
3. Page objecty. Selektory zjisti na živé stránce shopu. Fakta z části 1.2 nejdřív ověř na stránce. Když se liší, nepřepisuj je potichu a nahlas to.
4. Všech 15 speců z mapy, `test-map.json`, `scripts/check-tags.mjs`.
5. Lokální běh: `npm run check:tags`, `npm run cy:smoke`, `npm run cy:nightly`, `npm run cy:quarantine`. PS-SEARCH-03 má podle části 1.2 spadnout. Ostatní mají projít. PS-LOGIN-01 potřebuje ručně založený účet. Když údaje nejsou, nahlas to a test nevynechávej.
6. Workflow `pr.yml`, `nightly.yml`, `quarantine.yml`, `manual.yml` a skripty reportingu.
7. `.github/ISSUE_TEMPLATE/`, `scripts/create-labels.sh`, `reporting/`.
8. `README.md` (část 6.2).

Nesmíš:

1. Používat Cypress Cloud nebo `--record`.
2. Psát přihlašovací údaje do kódu, configu, fixtures nebo README.
3. Počítat cenu shopu v testech.
4. Zakládat v shopu účet, objednávku nebo produkt.
5. Měnit očekávanou hodnotu, aby test prošel. Rozpor se stránkou je možná chyba shopu, nahlas ho.
6. Zapínat `retries` globálně nebo `cy.wait` s číslem.

Co agent neudělá a udělá lead tester ručně, podle README:

1. Založí zákaznický účet v shopu a údaje dá do `cypress.env.json` a do secrets `SHOP_CUSTOMER_EMAIL` a `SHOP_CUSTOMER_PASSWORD`.
2. Založí proměnnou repozitáře `SHOP_BASE_URL_PRODUCTION`.
3. V Settings → Actions → General nastaví Workflow permissions na „Read and write“.
4. Po prvním běhu, který založí větev `gh-pages`, zapne GitHub Pages z větve `gh-pages`, složka `/ (root)`.
5. Po prvním PR zapne ochranu větve `main` s povinnými kontrolami `static` a `smoke`.
6. Spustí `scripts/create-labels.sh` a založí issue `shop-bug` pro české hledání (PS-SEARCH-03). Jeho odkaz doplní do `test-map.json`.

### 6.2 README

README obsahuje:

1. K čemu projekt je a odkaz na tento dokument.
2. Požadavky: Node 22, pro lokální Allure report Java.
3. Instalace: `npm ci`, zkopírování `cypress.env.json.dist` na `cypress.env.json` a doplnění údajů.
4. Spuštění: všechny skripty z části 3.6.
5. Sady a tagy: tabulka sad z části 4.2 a počty speců.
6. Pravidla pro přihlašovací údaje: kde jsou lokálně, kde v pipeline, co nikdy nejde do gitu.
7. Pipeline: workflow, kdy běží, co blokuje, jak spustit `manual.yml`.
8. Reporting: kde je dashboard, odkud bere data, kdo k němu má přístup a proč je veřejný (část 5.6). Odkazy na filtry issues pro M3 až M5.
9. Notifikace do Teams: připravené, vypnuté, jak je zapnout.
10. Upozornění, že GitHub plánované workflow vypne po 60 dnech bez aktivity v repozitáři a jak je zapnout.
11. Jednorázové nastavení repozitáře: secrets, proměnná `SHOP_BASE_URL_PRODUCTION`, GitHub Pages z větve `gh-pages`, štítky přes `scripts/create-labels.sh`, ochrana větve `main`.

### 6.3 `.gitignore`

```text
# Přihlašovací údaje. Do gitu jde jen cypress.env.json.dist.
cypress.env.json
.env
.env.*

# Závislosti
node_modules/

# Výstupy běhu
cypress/screenshots/
cypress/videos/
cypress/downloads/
cypress-results/
allure-results/
allure-report/
report-out/

# Editor a systém
.idea/
.vscode/
.DS_Store
```

### 6.4 Kdy je hotovo

1. Na čistém klonu podle README projde `npm ci`, `format:check`, `lint`, `typecheck` a `check:tags`.
2. Lokálně projde `cy:smoke` a `cy:nightly`. `cy:quarantine` je červený, protože PS-SEARCH-03 padá kvůli známé chybě. `cy:open` je interaktivní a ověří se jen to, že se otevře. `report:allure` lokálně potřebuje Javu a výsledky z předchozího běhu.
3. `pr.yml` je na PR zelený a blokuje merge při pádu.
4. `nightly.yml` má cron a ruční spuštění a proběhl aspoň pětkrát. Kvůli termínu stačí 5× ruční spuštění (`workflow_dispatch`) na větvi `main`. Cron poběží sám v pracovní dny.
5. Allure report `nightly/` na GitHub Pages ukazuje historii aspoň 5 běhů a grafy History trend a Duration trend (M1 a M2).
6. V repozitáři, artefaktech ani na Pages nejsou přihlašovací údaje.
7. Bez secretu `TEAMS_WEBHOOK_URL` běh nespadne a souhrn napíše, že notifikace nejsou nastavené.
