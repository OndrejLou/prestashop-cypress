# Návrh CI/CD strategie pro automatizované testy

Shop: https://prestashop.tesena.com/

Vychází ze souborů `navrh-test-automation-strategie-prestashop.md` a `navrh-test-automation-framework-prestashop.md`. Tagy, ID testů, skripty a názvy proměnných jsou stejné jako tam.

Testy jsou v samostatném repozitáři `prestashop-cypress` na GitHubu. Pipeline je GitHub Actions. YAML se zatím nepíše. Repozitář shopu ani jeho deployment nevidíme. Co se týká shopu, je psané jako doporučení jeho vývojovému týmu.

Z čeho návrh vychází:

1. Speců je 15 a každý má jeden `it`. 5 má tag `@smoke`, 9 má tag `@nightly` a 1 má tag `@known-bug`.
2. Prostředí je jedno, `https://prestashop.tesena.com`. Testy v něm nic nezakládají, takže smí běžet i proti němu.
3. Ručně založený zákazník je jeden. Přihlašuje se jen PS-LOGIN-01.
4. `retries` jsou 0.

Role:

| Role | Kdo to je | Co v pipeline dělá |
| --- | --- | --- |
| Tester | Lead tester nebo junior tester. V textu je to „autor testu“, když jde o spec, který napsal a má ho na prvním řádku, a „autor PR“, když jde o PR, který otevřel. | Co mu v jeho PR spadne, opraví on. Bez zelených kontrol nemerguje. Analyzuje pád svého specu, dává ho do karantény a vrací zpět. |
| Druhý tester | Ten z dvojice, kdo PR neotevřel. | Schvaluje PR. Hlídá, že kontroly jsou zelené na první pokus. |
| Lead tester | Dnes Ondřej Loukota. | Udržuje workflow, secrets a proměnné. Jednou týdně kontroluje rychlost a spotřebu minut. Rozhoduje, když se testeři neshodnou. |
| Vývojový tým shopu | Tým, který shop nasazuje. | Dostává bug reporty. Spouští smoke po nasazení a rozhoduje o vrácení nasazení. |
| Release owner | Člověk na straně shopu, který pouští release. | Spouští release ověření a rozhoduje, jestli release půjde ven. |

Tým testů jsou dva lidé, lead tester a junior tester. Když autor testu chybí, zastoupí ho druhý tester. Když chybí lead tester, pipeline spravuje junior tester, který má v repozitáři práva správce. Časy bez označení jsou náš čas. Časy plánu jsou v UTC, protože tak je čte GitHub.

## 1. Testovací sady

| Sada | Co obsahuje | Kdy a čím se spouští | Blokuje | Kdo sleduje výsledek |
| --- | --- | --- | --- | --- |
| Statické kontroly | ESLint, `tsc --noEmit`, kontrola tagů, unit test `unit/parsePrice.spec.ts`. | Každý PR do `main` a každý push do `main`. | Merge PR v repozitáři testů. | Autor PR |
| PR smoke | 5 speců `@smoke`, skript `cy:smoke`. | Každý PR do `main` a každý push do `main`. Startuje, až projdou statické kontroly. | Merge PR v repozitáři testů. | Autor PR |
| Noční regrese | 14 speců `@smoke` a `@nightly`. | Plán, pondělí až pátek ve 2:17 UTC. | Nic přímo. Červená noční regrese zastaví release ověření. | Autor testu, do 9:00 téhož pracovního dne. |
| Karanténa a známé chyby | Specy `@flaky` a `@known-bug`. | Plán, pondělí až pátek ve 2:47 UTC. | Nic. | Autor testu |
| Smoke po nasazení | 5 speců `@smoke` proti prostředí, kam se nasadilo. | Deployment pipeline shopu zavolá workflow `manual.yml`. | Deployment. Doporučení týmu shopu. | Vývojový tým shopu |
| Release ověření | 14 speců `@smoke` a `@nightly` a ruční průchod nákupu hosta. | Ručně, release owner. | Release. Doporučení týmu shopu. | Release owner |
| Na vyžádání | Tag, který zadá ten, kdo běh spouští. | Ručně, workflow `manual.yml`. | Nic. | Kdo běh spustil. |

Statické kontroly. ESLint běží s pravidly pro TypeScript a s `eslint-plugin-cypress`. `tsc --noEmit` kontroluje typy speců, page objectů i `unit/`. Kontrola tagů je krátký skript `check:tags`. Spadne, když spec nemá právě jeden z tagů `@smoke`, `@nightly`, `@flaky` a `@known-bug`, nebo když jeho ID není v mapě ve frameworku, část 1. Tím se pravidlo „soubor s `@flaky` a zároveň `@smoke` se vrací“ hlídá strojem. Všechny čtyři kroky jsou v jednom jobu `static`. Trvá do 2 minut a shop neotvírá. Když spadne, smoke se nespustí a merge je zablokovaný. Lokálně se stejné kontroly pouští před commitem příkazy `npm run lint`, `npm run typecheck`, `npm run check:tags` a `npm run test:unit`.

PR smoke. Běží proti `https://prestashop.tesena.com`, protože jiné prostředí není a testy v shopu nic nezakládají. Heslo nepotřebuje, žádný smoke test se nepřihlašuje. Nový push do stejného PR zruší běh, který ještě nedoběhl.

Když PR smoke spadne, platí část 3. Když je to stálý pád testu, který PR nezměnil, autor PR spustí `manual.yml` s tagem `@smoke` na větvi `main`. Když tam test spadne stejně, je to chyba shopu a platí část 3, bod 4. PR počká, než se samostatný PR s tagem `@known-bug` zamerguje. Ten PR smoke projde, protože `cy:smoke` tag `@known-bug` nebere.

Běh po merge do `main` sleduje autor zamergovaného PR. Když je červený, ještě ten den ho opraví, nebo merge vrátí.

Noční regrese. Běží v pracovní dny, protože o víkendu výsledek nikdo nečte. Pondělní běh pokryje změny z víkendu. Čas není v celou hodinu, protože v celou hodinu GitHub plánované běhy zpožďuje. Pouští oba tagy najednou, `grepTags="@smoke @nightly"`. Když noční regrese spadne, poslední krok založí issue se štítkem `nightly-fail`, s ID testu a odkazem na běh, a přiřadí ho autorovi testu. Issue je jedno na ID testu. Když pro stejné ID otevřené issue už je, přidá do něj komentář. Když spadnou všechny testy běhu, založí se jedno issue za celý běh. Issue zavírá autor testu, a to ve dvou případech: test je opravený a další noční regrese je zelená, nebo je zamergovaný PR, který test přesunul do `@flaky` nebo `@known-bug`.

Karanténa a známé chyby. Sada dává data, nic neblokuje a její pád nezakládá issue. Autor testu čte výsledek do 9:00 spolu s noční regresí. Když test `@known-bug` projde tři noci po sobě, shop je opravený. Autor testu mu v PR vrátí původní tag, který je v komentáři nad `describe`, a odkaz na bug report smaže. Pro `@flaky` platí část 3.

Smoke po nasazení. Doporučení týmu shopu: po každém nasazení zavolat z deployment pipeline workflow `manual.yml` se sadou `@smoke` a s prostředím, kam se nasadilo, a počkat na výsledek. Když smoke spadne, nasazení se označí jako neúspěšné. Když tým shopu má staging, nasazení z něj nejde dál do produkce. Na produkci tým shopu nasazení vrátí, nebo chybu hned opraví. Delší sada do deployment pipeline nepatří, deployment by na ni čekal. Aby deployment pipeline mohla workflow spustit a přečíst výsledek, dostane od lead testera token jen pro tento repozitář s právem na Actions. Tým shopu ho uloží jako secret ve svém CI.

Release ověření. Doporučení týmu shopu: release owner před releasem spustí `manual.yml` s tagy `@smoke @nightly` proti prostředí, ze kterého se release pouští, a ručně projde nákup hosta až k dopravě a platbě, jak je ve strategii, část 2, bod 4. Release nejde ven, když je kterýkoli test červený, nebo když je otevřené issue `nightly-fail`. Testy v `@flaky` a `@known-bug` v tomto běhu nejsou. Jejich seznam je v souhrnu běhu a release owner jejich oblasti projde ručně.

Na vyžádání. Větev testů se vybírá při spuštění, v nabídce „Use workflow from“. Výchozí je `main`. Workflow `manual.yml` má čtyři vstupy:

| Vstup | Hodnota | Výchozí |
| --- | --- | --- |
| `tags` | Tagy pro `grepTags`, třeba `@smoke`, `@nightly`, `@flaky` nebo ID `@PS-CART-01`. | `@smoke` |
| `environment` | Výběr ze seznamu prostředí. Dnes jen `production`. | `production` |
| `repeat` | Kolikrát se každý vybraný test zopakuje. Používá se při návratu z karantény. | 1 |
| `shop_version` | Verze shopu, kterou pošle deployment pipeline. Jen se vypíše do souhrnu. | prázdné |

## 2. Umístění testů a pipeline

Kde testy jsou:

| Testy | Repozitář | Proč |
| --- | --- | --- |
| UI testy v Cypressu, všech 15 speců | Samostatný repozitář `prestashop-cypress` | Do repozitáře shopu přístup nemáme. Testy kontrolují veřejné stránky a kód shopu k tomu nepotřebují. |
| Unit test `parsePrice.spec.ts` | Samostatný repozitář `prestashop-cypress` | Testuje náš kód, ne shop. |
| Unit testy výpočtu ceny, slevy a DPH | Repozitář shopu. Doporučení týmu shopu. | Vzorec je v kódu shopu. Naše testy cenu nepočítají, takže vzorec musí hlídat test u kódu. |
| Integrační a API testy modulů shopu | Repozitář shopu. Doporučení týmu shopu. | Potřebují kód, testovací databázi a běží při každém PR shopu. |
| API testy známých částek z katalogu | Samostatný repozitář, až bude klíč k `/api/`. | Kontrolují stejná data jako UI testy a čtou stejný `catalog.ts`. |

Kde testy běží:

| Pipeline | Co v ní běží | Proč |
| --- | --- | --- |
| Deployment pipeline shopu | Jen smoke po nasazení. Pipeline ho nespouští u sebe, volá `manual.yml` v našem repozitáři. | Smoke trvá do 10 minut a říká, jestli jde nakoupit. Delší sada by nasazení zdržela. |
| CI repozitáře shopu | Unit, integrační a API testy shopu. Doporučení týmu shopu. | Mají spadnout dřív, než se nasadí. |
| Samostatná testovací pipeline, `pr.yml` | Statické kontroly a PR smoke. | Hlídá změny testů, ne shopu. |
| Samostatná testovací pipeline, `nightly.yml` | Noční regrese. | Trvá déle a na nikoho nečeká. |
| Samostatná testovací pipeline, `quarantine.yml` | Karanténa a známé chyby. | Je oddělená, aby její pád neudělal noční regresi červenou. |
| Samostatná testovací pipeline, `manual.yml` | Běh na vyžádání, release ověření, smoke po nasazení. | Jeden workflow se vstupy místo tří skoro stejných. |

Větev `main` je chráněná. Vyžaduje zelené joby `static` a `smoke` a přímý push do ní není dovolený. U soukromého repozitáře na bezplatném plánu GitHub ochranu větve nevynutí. Dokud repozitář není veřejný nebo na placeném plánu, platí stejné pravidlo v review: PR bez zelených jobů `static` a `smoke` se nemerguje.

Výběr prostředí. Prostředí se vybírá vstupem `environment` ve workflow `manual.yml`. `pr.yml`, `nightly.yml` a `quarantine.yml` mají `production` napevno. Adresa prostředí je v proměnné repozitáře `SHOP_BASE_URL_PRODUCTION` a workflow ji předá Cypressu jako `CYPRESS_BASE_URL`. Adresa není tajemství, proto je to proměnná a ne secret. Další prostředí znamená tři kroky: nová proměnná `SHOP_BASE_URL_STAGING`, nová položka ve vstupu `environment` a vlastní data v `catalog.ts`, protože ceny v katalogu patří k jedné adrese.

Přihlašovací údaje. V repozitáři nejsou. Lokálně jsou v `cypress.env.json`, který je v `.gitignore`. V gitu je jen `cypress.env.json.dist` s prázdnými hodnotami. V pipeline jsou to secrets repozitáře:

| Secret | Kdo ho potřebuje | Jak se dostane do testu |
| --- | --- | --- |
| `SHOP_CUSTOMER_EMAIL` | Job se specem PS-LOGIN-01 | Workflow ho předá kroku jako `CYPRESS_SHOP_CUSTOMER_EMAIL`. Cypress předponu odřízne a test čte `Cypress.env('SHOP_CUSTOMER_EMAIL')`. |
| `SHOP_CUSTOMER_PASSWORD` | Job se specem PS-LOGIN-01 | Stejně, jako `CYPRESS_SHOP_CUSTOMER_PASSWORD`. |
| `SHOP_API_KEY` | Zatím nikdo. Založí se, až bude klíč k `/api/`. | Stejně. |

Test tak čte stejný klíč lokálně i v pipeline. Secret dostane jen job, který se přihlašuje. Joby `static` a `smoke` žádný secret nemají. `cy.logIntoShop` píše heslo s `{ log: false }` a GitHub hodnotu secretu v logu nahradí hvězdičkami. Druhé prostředí dostane vlastní secrets s příponou, třeba `SHOP_CUSTOMER_PASSWORD_STAGING`.

Změna hesla testovacího zákazníka. Dělá ji lead tester. Kód se nemění a nic se necommituje.

1. V seznamu Actions ověří, že neběží žádný běh se specem ze složky `Customer/`.
2. Změní heslo v účtu zákazníka v shopu. Nové heslo vygeneruje správce hesel, ručně se nevymýšlí.
3. Hned potom přepíše secret `SHOP_CUSTOMER_PASSWORD` v nastavení repozitáře.
4. Přepíše hodnotu ve svém `cypress.env.json`. Každému, kdo testy pouští lokálně, předá heslo přes sdílený správce hesel, nebo osobně. E-mailem ani chatem ho neposílá. Ostatní si hodnotu přepíšou před svým dalším lokálním během.
5. Spustí `manual.yml` na větvi `main`, prostředí `production`, tag `@PS-LOGIN-01`. Zelený běh znamená, že změna je hotová. Když je běh červený, secret je zapsaný jinak než heslo v shopu a kroky 2 a 3 se zopakují.

Heslo se mění ve třech případech: když se objeví v logu, v artefaktu nebo v gitu, když z týmu odejde člověk, který ho znal, a když o to někdo z týmu požádá. V prvním případě hned a lead tester navíc smaže běh, ve kterém heslo bylo. Samotné smazání ale nestačí, heslo se mění vždy. Mezi krokem 2 a 3 PS-LOGIN-01 padá. Proto se heslo nemění v hodině před plánovanými sadami ani při nich, dnes mezi 1:00 a 4:00 UTC.

Kde je vidět čas, prostředí a commit testů. U každého běhu na třech místech:

1. Název běhu v seznamu Actions má tvar `sada · prostředí · tagy · krátký SHA`, třeba `nightly · production · @smoke @nightly · a1b2c3d`.
2. Stránka běhu ukazuje čas startu, dobu trvání, větev a commit. Souhrn běhu pod ní má tabulku: sada, tagy, adresa prostředí, SHA commitu testů, čas startu v UTC, verze Cypressu a prohlížeče, počet prošlých a spadlých testů a verze shopu, když ji deployment pipeline poslala.
3. Soubor `run-info.json` se stejnými údaji je v artefaktu běhu.

Verzi shopu sami nezjistíme. Doporučení týmu shopu: posílat ji ve vstupu `shop_version`.

## 3. Práce s flaky testy

Flaky je test, který na nezměněném shopu a na stejném commitu testů jednou projde a jednou spadne.

Tahle část zpřesňuje bod „Flaky testy“ z frameworku, část 4. Tagy a `retries: 0` zůstávají. Mění se lhůta: místo jedné noci je to 5 pracovních dní, protože návrat z karantény chce opravu, 10 zelených běhů a PR.

Pravidlo:

1. Pád analyzuje autor testu. U PR hned, je to zároveň autor PR nebo ho autor PR osloví. U noční regrese do 9:00 téhož pracovního dne.
2. Nejdřív otevře artefakty spadlého běhu: chybu, screenshot a video. Podle nich určí příčinu: chyba shopu, chyba testu, nebo prostředí.
3. Automatický retry není, v žádné sadě. Spadlý běh se smí zopakovat jednou, tlačítkem „Re-run failed jobs“, a až po kroku 2. Slouží jen k tomu, aby se poznal stálý pád od flaky testu. Kdo běh zopakuje, napíše to do PR nebo do issue `nightly-fail` s odkazem na první pokus. Běhy `manual.yml` při hledání příčiny omezené nejsou, protože nic neblokují.
4. Test spadne i podruhé stejně. Je to stálý pád. Když je chyba v testu, autor test opraví v PR. Když je chyba v shopu, autor ještě ten den pošle bug report týmu shopu a otevře PR, který testu dá `@known-bug`, odkaz na bug report a původní tag v komentáři nad `describe`. Na potvrzení od týmu shopu se nečeká, červený test by blokoval každý merge. Když tým shopu odpoví, že to chyba není, autor test opraví a vrátí mu původní tag.
5. Test napodruhé projde. Je flaky. Zelený druhý pokus se nepočítá jako projití. Stačí jeden takový případ, nečeká se na další noc.
6. Flaky test jde do karantény ještě ten den, viz níže. Výjimka je test, který přidal nebo změnil otevřený PR. Ten se opraví v tom PR, viz „Druhý pokus v PR“, bod 2.

Prostředí. Když spadnou všechny testy běhu hned na první stránce, protože shop neodpovídá nebo vrací chybu 5xx, nebo když spadne runner, není to flaky test. Běh se zopakuje jednou, až shop odpovídá. Do karantény nejde nic. Když spadne jen jeden test a ostatní projdou, není to prostředí a platí body 4 a 5. Pády prostředí počítá lead tester při pondělní kontrole podle issue `nightly-fail`. Když jsou tři za 14 dní, nahlásí to týmu shopu.

Pád jen v noci. Když test v noční regresi spadne a ráno při opakování běhu projde, je to podle bodu 5 flaky test a jde do karantény hned první ráno. Třetí noc po sobě tak v noční regresi nenastane, test už běží v `quarantine.yml`. Když tam spadne tři noci a přes den v `manual.yml` s `repeat: 10` ani jednou, příčina není v testu, ale v shopu v tu hodinu, třeba záloha nebo údržba. Autor to nahlásí týmu shopu. Lead tester v PR posune plán `nightly.yml` i `quarantine.yml` o 3 hodiny později. Test se vrací z karantény, když v `quarantine.yml` v novém čase projde tři noci po sobě.

Druhý pokus v PR. Stránka běhu ukazuje číslo pokusu a v PR je komentář podle bodu 3. Druhý tester neschválí PR, jehož job `smoke` byl zelený až na druhý pokus, dokud nevidí jedno ze tří:

1. Flaky test PR nezměnil. Pak je zamergovaný samostatný PR, který test přesunul do `@flaky`, a tenhle PR je na něj přebázovaný a zelený na první pokus.
2. Flaky test PR přidal nebo změnil. Pak je test v tomto PR opravený, `manual.yml` s jeho ID a `repeat: 10` na větvi PR je zelený a odkaz na ten běh je v PR. Karanténa ani issue se nezakládá, test se do `main` nestabilní nedostal.
3. Příčina bylo prostředí podle odstavce „Prostředí“. Pak je v PR odkaz na první pokus, ve kterém spadly všechny testy.

Karanténa:

1. Autor testu otevře PR, který testu vymění `@smoke` nebo `@nightly` za `@flaky`. PR projde běžnými kontrolami a druhý tester ho schválí ještě ten den.
2. Zároveň založí issue se štítkem `flaky`. Je v něm ID testu, původní tag, odkazy na spadlý a prošlý běh, text chyby, screenshot a odhad příčiny. Text chyby a screenshot se do issue kopírují, protože artefakt po 14 dnech zmizí. Komentář nad `describe` na issue odkazuje.
3. Test dál běží v `quarantine.yml`. Nic neblokuje.
4. Cíl je nejvýš 2 testy `@flaky` z 15. Třetí flaky test jde do karantény taky. Dokud jsou v ní víc než 2, nepíšou se nové testy a opravuje se karanténa. Testy `@known-bug` se do toho nepočítají, čekají na shop.

Návrat z karantény. Test se vrací, když platí obojí:

1. Příčina je popsaná v issue a oprava je v PR.
2. `manual.yml` s ID testu a `repeat: 10` na větvi s opravou je zelený, všech 10 opakování po sobě.

Stejný PR vrátí testu původní tag a odkáže na ten běh. Po merge se issue zavře. Výjimka je pád jen v noci, popsaný výše. Tam se místo opravy testu posouvá plán.

Lhůta je 5 pracovních dní od založení issue. Když test do té doby není zpátky, autor testu rozhodne a zapíše do issue jednu z možností. Když vyprší i prodloužená lhůta, vybírá už jen ze zbylých tří.

| Možnost | Kdy |
| --- | --- |
| Opravit | Příčina je v testu: selektor, čekání na číslo místo na assertion, data, závislost na jiném testu. Lhůta se prodlouží jednou, o 5 pracovních dní. |
| Přesunout do jiné sady | Test je stabilní, ale do sady nepatří. Pomalý smoke test jde do `@nightly`. Chování, které jde ověřit na API, se přepíše na API test, až bude klíč, a UI test se smaže. |
| Označit `@known-bug` | Příčina je v shopu a tým shopu ji potvrdil. Test má odkaz na bug report. |
| Odstranit | Stejné chování hlídá jiný test, nebo má oblast ve strategii prioritu 2 a oprava se dvakrát nepovedla. Řádek se smaže z mapy ve frameworku, část 1, a oblast se přidá do ručního průchodu před releasem. |

## 4. Výkon a paralelizace

Limity:

| Co | Cíl | Tvrdý limit jobu |
| --- | --- | --- |
| Job `static` | do 2 minut | 5 minut |
| Job `smoke` | do 8 minut | 10 minut |
| PR kontroly celkem, `static` a potom `smoke` | do 10 minut | 15 minut, součet obou jobů |
| Noční regrese, každý job | do 15 minut | 30 minut |
| Jeden spec ve smoke | do 1 minuty | hlídá pondělní kontrola |
| Jeden spec v noční regresi | do 2 minut | hlídá pondělní kontrola |

Tvrdý limit je `timeout-minutes` jobu. Job, který ho překročí, GitHub ukončí a je červený. PR kontroly tak nemůžou běžet 40 minut. Skončí nejpozději po 15 minutách červeně a merge je zablokovaný. Čekání na volný runner se do limitu nepočítá. Ukončení limitem není pád testu a část 3 se na něj nevztahuje. Screenshoty a videa, které do té chvíle vznikly, se nahrají i z ukončeného jobu.

Postup se spouští ve dvou případech. Job narazí na tvrdý limit. Pak autor PR ještě ten den založí issue se štítkem `pipeline` a přiřadí ho lead testerovi. Nebo pondělní kontrola ukáže, že PR kontroly trvaly přes 10 minut ve víc než polovině běhů za týden. Lead tester potom do příštího pracovního dne udělá tohle, v tomto pořadí:

1. Na stránce běhu zjistí, který krok trvá nejdéle: instalace, statické kontroly, nebo testy.
2. Instalace. Zkontroluje, že se trefila cache. Cache `npm` a binárky Cypressu má klíč z `package-lock.json`. Když se netrefila, opraví klíč.
3. Statické kontroly. Zapne cache ESLintu a `tsc --incremental`.
4. Testy, všechny specy pomalé stejně. Shop odpovídá pomalu. Nahlásí to týmu shopu. Testy nemění. PR čeká, dokud smoke neprojde v limitu.
5. Testy, jeden smoke spec nad 1 minutu. Autor testu ho do 5 pracovních dní zkrátí, nebo ho přesune do `@nightly`. Smoke má nejvýš 6 speců.
6. Testy, specy v limitu, ale job `smoke` je přesto nad 8 minut. Job se rozdělí na dva paralelní joby: `Cart/` a ostatní složky.

Limit se kvůli tomu nezvedá a statické kontroly se nevypínají.

Co běží paralelně:

| Sada | Joby | Proč |
| --- | --- | --- |
| Statické kontroly | 1 job. Běží před smoke, ne vedle něj. | Je levný. Když spadne, smoke se nespustí a minuty se ušetří. |
| PR smoke | 1 job, 5 speců za sebou. Druhý job až podle kroku 6 výše. | Při 5 specích by druhý job přidal vlastní instalaci a nic by neušetřil. |
| Noční regrese | 3 joby vedle sebe: `cart` (složka `Cart/`, 6 speců), `guest-other` (`Product/`, `Search/`, `Catalog/`, `Language/`, 7 speců), `customer` (`Customer/`, 1 spec). | Dvě skupiny hosta jsou podobně velké. Přihlášený zákazník je zvlášť. |
| Karanténa | 1 job. | Jsou v ní jen testy `@flaky` a `@known-bug`, dnes 1. |

Cypress bez placené služby neběží ve víc workerech na jednom stroji. Paralelní běh je tedy víc jobů a každý job dostane své složky přes `--spec`. Uvnitř jobu běží specy za sebou.

Izolace dat:

1. Košík hosta je vázaný na cookie prohlížeče. Každý spec začíná s čistým prohlížečem (`testIsolation: true`) a každý job má vlastní runner. Dva joby stejný košík nevidí.
2. Testy v shopu nic nezakládají a `catalog.ts` jen čtou. Paralelní joby si data nepřepíšou.
3. Jediný sdílený stav je účet zákazníka, který může mít košík uložený u účtu. Specy, které se přihlašují, jsou proto jen v jobu `customer` a ten má skupinu souběhu `shop-customer-production`. Stejnou skupinu má každý job v `manual.yml` a `quarantine.yml`, který pouští spec ze složky `Customer/`. Dva běhy se tak ke stejnému účtu nedostanou najednou, druhý počká.
4. Nový spec, který se přihlašuje, patří do složky `Customer/`. Jinak se v review vrací.

Počet workerů. Začíná se s 1 jobem pro smoke a 3 joby pro noční regresi. Job se přidá, když sada překročí svůj cíl a pomalé jsou testy, ne shop ani instalace. Proti shopu běží nejvýš 4 joby najednou. Shop je sdílené demo a víc souběžných prohlížečů by ho zpomalilo a testy by padaly na timeoutu. Hlídá to lead tester nastavením: noční regrese má 3 joby, karanténa startuje o 30 minut později a má 1 job, a každý workflow má skupinu souběhu, takže stejný workflow neběží dvakrát najednou. Když po přidání jobu přibude pádů na `pageLoadTimeout`, job se zase ubere.

Stabilita běhu. Verze Node je v `.nvmrc` a verze Cypressu v `package-lock.json`. Instaluje se přes `npm ci`. Testy běží v prohlížeči Electron, který je součást Cypressu. Verze prohlížeče se tak změní jen v PR, který zvedá Cypress, a ne s novým obrazem runneru.

Náklady. Soukromý repozitář má na bezplatném plánu 2000 minut měsíčně. Odhad, který se upraví po prvním týdnu běhů:

| Sada | Výpočet | Minut měsíčně |
| --- | --- | --- |
| PR kontroly | 40 běhů po 8 minutách. Počítá se každý push do PR i běh po merge. | 320 |
| Noční regrese | 22 nocí, 3 joby po 8 minutách | 530 |
| Karanténa a známé chyby | 22 nocí po 3 minutách | 70 |
| Na vyžádání, release a smoke po nasazení | odhad | 100 |
| Celkem | | 1020 |

Spotřebu čte lead tester při pondělní kontrole v nastavení účtu, v části Billing. Když v měsíci přejde 1400 minut, sloučí joby `cart` a `guest-other` do jednoho a karanténa poběží jen v pondělí a ve čtvrtek. Job `customer` zůstává zvlášť. PR kontroly se neomezují.

Co lead tester sleduje, každé pondělí:

1. Dobu PR kontrol a noční regrese za poslední týden a nejpomalejší spec. Spec nad limitem dostane issue `pipeline` přiřazené autorovi testu.
2. Dobu čekání na runner.
3. Počet běhů s druhým pokusem.
4. Počet testů v karanténě a stáří jejich issue.
5. Počet pádů na `pageLoadTimeout`, tedy pomalý shop.
6. Spotřebu minut a místo zabrané artefakty.
7. Jestli se trefuje cache.

Artefakty jen při selhání. Screenshot dělá Cypress sám jen při pádu. Video se nahrává vždy, ale ukládá se jen ze specu, který spadl. Složky `cypress/screenshots/` a `cypress/videos/` se nahrají jako artefakt jen z jobu, který skončil červeně. Při každém běhu, i zeleném, se ukládá jen souhrn běhu, `run-info.json` a JUnit report. Jsou to malé textové soubory.

## 5. Reporting a artefakty

Co pipeline uloží po pádu testu:

| Co | Odkud to je | Kde to najdu |
| --- | --- | --- |
| Chybová hláška | Výstup Cypressu: ID testu, název specu, text chyby a řádek. | Log jobu. JUnit report `cypress-results/*.xml` v artefaktu. Souhrn běhu vypíše spadlé testy s ID a prvním řádkem chyby. |
| Screenshot | Cypress ho udělá ve chvíli pádu. | Artefakt běhu, složka `cypress/screenshots/`. |
| Video | Záznam celého specu, který spadl. | Artefakt běhu, složka `cypress/videos/`. |
| Informace o prostředí | Adresa prostředí, sada, tagy, verze Cypressu, prohlížeče a Node, systém runneru, čas startu v UTC, verze shopu, když přišla. | Souhrn běhu a `run-info.json` v artefaktu. |
| Verze testovacího kódu | SHA commitu a větev. | Název běhu, souhrn běhu a `run-info.json`. |
| Odkaz na pipeline run | `https://github.com/OndrejLou/prestashop-cypress/actions/runs/<id běhu>` | Souhrn běhu a `run-info.json`. U noční regrese i issue `nightly-fail`. U PR záložka Checks. |

Trace Cypress nemá. Nahrazuje ho video se screenshotem a výpis příkazů v logu jobu.

Artefakt se jmenuje `failure-<sada>-<job>-<id běhu>-<pokus>`, třeba `failure-nightly-cart-1234567890-1`. Číslo pokusu je v názvu proto, aby ruční opakování nepřepsalo důkaz z prvního pokusu. Bez něj by se u flaky testu neměl s čím porovnat pád.

Artefakt je ke stažení dole na stránce běhu. Heslo v něm není. V logu ho GitHub maskuje, příkaz ho nevypisuje a pole hesla je na stránce i ve videu zakryté.

Artefakty po pádu se drží 14 dní. Delší uchovávání a práci s výsledky řeší 4. týden.

## Souhrn

| Testovací sada | Kdy běží | Pipeline | Blokuje? | Artefakty | Poznámka |
| --- | --- | --- | --- | --- | --- |
| Statické kontroly | každý PR a push do `main` | `pr.yml`, job `static` | ano, merge | log | ESLint, typy, tagy, unit. Do 2 minut. |
| PR smoke | každý PR a push do `main` | `pr.yml`, job `smoke` | ano, merge | souhrn, JUnit. Při pádu screenshot a video. | 5 speců. Bez hesla. S kontrolami do 10 minut. |
| Noční regrese | po až pá, 2:17 UTC | `nightly.yml`, 3 joby | merge ne. Červená zastaví release ověření. | souhrn, JUnit. Při pádu screenshot, video a issue. | 14 speců. Výsledek čte autor testu do 9:00. |
| Karanténa a známé chyby | po až pá, 2:47 UTC | `quarantine.yml` | ne | souhrn, JUnit. Při pádu screenshot a video. | `@flaky` a `@known-bug`. Cíl nejvýš 2 flaky testy. |
| Smoke po nasazení | po každém nasazení shopu | deployment pipeline shopu volá `manual.yml` | ano, deployment | jako PR smoke | Doporučení týmu shopu. |
| Release ověření | ručně před releasem | `manual.yml` | ano, release | jako noční regrese | Doporučení týmu shopu. K tomu ruční průchod nákupu hosta. |
| Na vyžádání | ručně | `manual.yml` | ne | jako noční regrese | Ladění, návrat z karantény s `repeat: 10`, ověření nového hesla. |
