# Návrh struktury test automation frameworku

Shop: https://prestashop.tesena.com/

Vychází ze souboru `navrh-test-automation-strategie-prestashop.md`, z části 2 „Pět rozhodnutí Test Automation Architekta“ a z části 3 „Výběr klíčových oblastí k automatizaci“. Automat jde po košíku, zobrazené ceně, variantě, jazyku, hledání v angličtině a přihlášení uloženého zákazníka. Hledání známého názvu v češtině ve smoke neběží. Objednávka, registrace, kupón, admin a API v sadě nejsou.

Návrh se zatím nepíše do kódu. Nástroj pro UI je Cypress a TypeScript. Testy cenu shopu nepočítají. V unit testu je jen převod textu ceny na číslo.

## 1. Struktura projektu a rozdělení odpovědností

Framework drží tahle pravidla:

1. Page object je třída. Prvky jsou funkce, které vrací `cy.get`. Spec si stránku nehledá sám.
2. Hlavička, která je na každé stránce, je base page. Ostatní stránky z ní dědí.
3. Opakovaný technický krok je příkaz v `cypress/support/commands/`, ne kopie ve specu.
4. Data, která nejsou tajná, jsou v gitu. Heslo je v `cypress.env.json`, šablona bez hodnoty je `cypress.env.json.dist`.
5. Běh smoke a noční sady se rozliší tagem `@cypress/grep`.
6. Soubor testu se jmenuje `{Název}.cy.ts`. Konstanty jsou `UPPER_SNAKE_CASE`.
7. `testIsolation` je zapnuté. Vypnuté by mezi testy nechalo košík a testy by na sobě závisely.
8. Shop je jeden, takže jeho adresa je `baseUrl`.
9. `retries` jsou 0. Opakování by schovalo pád, který má podle strategie, část 2, bod 5, zůstat pádem.
10. Stejné kroky smí zůstat dole v jednom specu. Jakmile je potřebuje druhý spec, přejdou do `flows/`.
11. Částku, název a text hlášky kontroluje test. Page object k tomu assert nemá.
12. Velikost a barva jsou jen na detailu produktu, takže zůstávají na jeho page objectu. Zvláštní vrstva formulářových komponent není.
13. Složka `api/` se nezaloží, dokud nebude klíč k `/api/`.

```text
prestashop-cypress/
  cypress.config.ts
  cypress.env.json
  cypress.env.json.dist
  package.json
  unit/
    parsePrice.spec.ts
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
```

| Místo | Co tam patří |
| --- | --- |
| `cypress/support/utils/price.ts` | `parseDisplayedPrice`. Z textu na stránce udělá číslo. Cenu shopu nepočítá. |
| `unit/parsePrice.spec.ts` | Ověří tu funkci na známých textech, třeba `23,14 Kč`. Shop neotvírá. |
| `cypress/e2e/{Oblast}/` | Jen scénář: kroky a asserty. Jeden soubor, jedno chování, jeden tag frekvence. |
| `cypress/support/pages/shop/` | Selektor a akce jedné obrazovky. |
| `cypress/support/data/` | Známé zboží a texty, které má test na stránce najít. |
| `cypress/fixtures/` | Větší datová sada, kterou test jen čte. Teď je tam seznam hledaných výrazů. |
| `cypress/support/commands/commandsShop.ts` | `cy.logIntoShop`. Formulář vyplní `LoginPage`, heslo bere z env. Košík nemaže. |
| `cypress/support/flows/` | Složený postup přes víc page objectů. Složka se založí, až postup potřebuje druhý spec. |
| `cypress.config.ts` | `baseUrl`, timeouty, `retries: 0`, `testIsolation: true`. |
| `cypress.env.json` | Hesla a klíče. V gitu není. |

`HomePage` jen otevře `/`. Hlavička (jazyk, měna, hledání, košík) je na `ShopBasePage`, protože je na každé stránce. `ProductPage` drží cenu, velikost, barvu a vložení do košíku. `CartPage` drží řádky košíku, množství a odebrání. `SearchPage` drží pole hledání a seznam výsledků. `CategoryPage` otevře Clothes. `LoginPage` vyplní přihlášení uloženého zákazníka.

Odkazy kategorií v menu jsou na `http`, shop je na `https`. Test na kategorii nekliká ten odkaz. Otevře `https` cestu z `catalog.ts`.

Mapa scénářů z části 3 strategie na soubory:

| ID | Chování | Soubor | Tag |
| --- | --- | --- | --- |
| PS-PRODUCT-01 | Na detailu je cena s DPH v CZK. | `Product/PriceWithVatCzk.cy.ts` | `@smoke` |
| PS-CART-01 | Tričko jde vložit do košíku. | `Cart/AddToCart.cy.ts` | `@smoke` |
| PS-CART-02 | Částka v košíku je stejná jako na detailu. | `Cart/AmountMatchesDetail.cy.ts` | `@smoke` |
| PS-SEARCH-01 | V angličtině hledání názvu najde to tričko. | `Search/FindKnownProduct.cy.ts` | `@smoke` |
| PS-LANG-01 | Přepnutí na angličtinu změní dohodnutý text. | `Language/SwitchToEnglish.cy.ts` | `@smoke` |
| PS-PRODUCT-02 | Euro a dolar změní částku i symbol na detailu. | `Product/CurrencyOnDetail.cy.ts` | `@nightly` |
| PS-CART-03 | Euro a dolar sedí i v košíku. | `Cart/CurrencyInCart.cy.ts` | `@nightly` |
| PS-CART-04 | V košíku je vybraná velikost a barva. | `Cart/SelectedVariant.cy.ts` | `@nightly` |
| PS-CART-05 | Po změně množství je v košíku očekávaná částka. | `Cart/ChangeQuantity.cy.ts` | `@nightly` |
| PS-CART-06 | Zboží jde z košíku odebrat. | `Cart/RemoveFromCart.cy.ts` | `@nightly` |
| PS-CATALOG-01 | V Clothes to tričko je. | `Catalog/ClothesContainsShirt.cy.ts` | `@nightly` |
| PS-SEARCH-02 | V angličtině neznámé slovo ukáže prázdný výsledek. | `Search/UnknownTerm.cy.ts` | `@nightly` |
| PS-SEARCH-03 | V češtině hledání názvu najde to tričko. | `Search/FindKnownProductCs.cy.ts` | `@known-bug` |
| PS-LANG-02 | Po změně jazyka zboží v košíku zůstane. | `Language/CartSurvivesLanguage.cy.ts` | `@nightly` |
| PS-LOGIN-01 | Uložený zákazník se přihlásí a odhlásí. | `Customer/SignIn.cy.ts` | `@nightly` |

`package.json` má dva skripty. `cy:smoke` spustí `grepTags=@smoke`. `cy:nightly` spustí `grepTags=@nightly`. Ani jeden nebere `@known-bug`. `unit/parsePrice.spec.ts` shop nepotřebuje a může jet před Cypress. Na pád shopu tím ale nesahá.

## 2. Konkrétní prvky frameworku

Selektor se do page objectu doplní až při psaní testu, z živé stránky. V návrhu schválně není.

```typescript
class ProductPage extends ShopBasePage {
  url = (path: string): string => path;

  elements = {
    title: () => cy.get('[doplní se ze stránky]'),
    price: () => cy.get('[doplní se ze stránky]'),
    addToCart: () => cy.get('[doplní se ze stránky]')
  };

  addToCart(): void {
    this.elements.addToCart().click();
  }
}

export const productPage = new ProductPage();
```

Spec page object použije takhle. Očekávaná cena je z katalogu, není zapsaná v page objectu a spec nemá vlastní `cy.get`.

```typescript
productPage.elements.price().should('contain', HUMMINGBIRD.priceWithVat.czk);
productPage.addToCart();
```

`catalog.ts` drží jedno tričko, které už známe ze strategie, část 1. Test si zboží nezakládá.

```typescript
export const HUMMINGBIRD = {
  name: 'Hummingbird printed t-shirt',
  clothesPath: '/cs/3-clothes',
  productPath: '/cs/men/1-1-hummingbird-printed-t-shirt.html',
  size: 'S',
  color: 'Bílá',
  availability: 'Skladem',
  discountLabel: 'Sleva 20%',
  priceWithVat: { czk: '23,14 Kč', eur: '0,95 €', usd: '1,05 $' },
  priceBeforeDiscount: { czk: '28,92 Kč', eur: '1,19 €', usd: '1,31 $' },
  cartLineByQuantity: { '1': '23,14 Kč', '2': '46,27 Kč' }
};
```

Mezi číslem a symbolem měny je na stránce nedělitelná mezera. Assert ji před porovnáním sjednotí na obyčejnou mezeru. Částka pro 2 kusy je opsaná z košíku. Spec ji nepočítá ze 23,14 krát 2, protože shop ukazuje 46,27 Kč.

`labels.ts` drží texty, na kterých stojí assert. Patří tam „Sleva 20 %“, „Celkem (s DPH)“, české „Pro tento výraz jsme nic nenašli“ a jeden text, který se po přepnutí do angličtiny změní. Víc textů, než scénář potřebuje, tam není. Správnost celého překladu se nekontroluje.

Výraz, který má tričko najít, je `HUMMINGBIRD.name`. PS-SEARCH-01 a PS-SEARCH-02 přepnou jazyk na angličtinu. V `searchTerms.json` je jen výraz, který v katalogu není. Název zboží tak není zapsaný dvakrát.

Přihlášený zákazník není fixture. Heslo nesmí ležet v JSON. Účet se založí jednou ručně, jak je ve strategii, část 1. `cy.logIntoShop` v `commandsShop.ts` ho přihlásí přes `cy.session` a `LoginPage`. Deset testů pak neopisuje formulář a kvůli tomu se nevypíná `testIsolation`. Dnes příkaz volá jen PS-LOGIN-01. Košíkové testy zůstávají bez účtu.

Kupón v sadě není, na košíku pro něj není pole. Až pole bude, test bude `Cart/InvalidPromoCode.cy.ts` s tagem `@nightly`. Kód a text chyby budou ve `fixtures/promoCodes.json`. To není tajemství. `CartPage` bude mít jen pole a tlačítko. Text chyby ověří spec.

## 3. Data, konfigurace a credentials

Testovací data jsou v gitu, v TypeScriptu nebo v JSON. Formát je jeden záznam produktu v `catalog.ts` a pole výrazů v `searchTerms.json`.

Při běhu se v shopu nic nezakládá. Žádný zákazník, objednávka ani produkt. Účet vznikne jednou ručně, před první sadou. `testIsolation: true` mezi testy smaže cookies. Návrh počítá s tím, že košík hosta je vázaný na cookie prohlížeče, takže nový test začne s prázdným košíkem. Ve strategii, část 1, to není ověřené. Když shop košík obnoví i bez té cookie, prázdný košík zařídí akce na `CartPage` a pořád se nesahá do adminu. Přihlášený zákazník může mít košík uložený u účtu. Test, který se přihlásí a sáhne na košík, ho proto na začátku i na konci vyprázdní přes `CartPage`. PS-LOGIN-01 do košíku nic nedává. Test kvůli tomu neotvírá košík jen proto, aby v něm byla nula. Košíkový test projde jen tehdy, když v košíku jsou právě ty řádky, které v tom testu přidal. Řádek navíc je pád.

Prostředí je jedno, `https://prestashop.tesena.com`. V `cypress.config.ts` je to `e2e.baseUrl`. Jinou adresu pustí jen `CYPRESS_BASE_URL`. Ceny v `catalog.ts` patří k téhle adrese. Jiná adresa potřebuje vlastní data, jinak by test porovnával cizí částku.

Timeout je `defaultCommandTimeout: 10000`. `pageLoadTimeout` je 60 sekund. `retries` jsou 0 v `runMode` i v `openMode`. Na prvek se čeká assertion, ne `cy.wait` s počtem milisekund.

| Údaj | Kam patří |
| --- | --- |
| Název, cesta, velikost, barva, text dostupnosti, zobrazené ceny, texty hlášek, hledané výrazy | `catalog.ts`, `labels.ts`, `fixtures/` |
| `baseUrl` | `cypress.config.ts`, v CI proměnná `CYPRESS_BASE_URL` |
| Timeout a retry | `cypress.config.ts` |
| Heslo testovacího zákazníka | `cypress.env.json` a v CI `SHOP_CUSTOMER_PASSWORD`. V gitu není. V `.dist` je jen klíč s prázdnou hodnotou. |
| E-mail zákazníka | `cypress.env.json`, klíč `SHOP_CUSTOMER_EMAIL`. Není v katalogu zboží. Není to heslo, v `.dist` může být vyplněný. |
| Klíč k `/api/` | Až bude, `SHOP_API_KEY` v CI. Do fixture nepatří. |
| Neplatný slevový kód | Až se bude testovat, `fixtures/promoCodes.json`. Není to heslo. |

## 4. Základní pravidla pro tým

Názvy. Složka oblasti je `Cart`, `Product`, `Search`, `Catalog`, `Language` nebo `Customer`. Soubor testu je `{Název}.cy.ts`. Page object je `{Název}Page.cy.ts` a ven jde instance `productPage`. `describe` začíná id z mapy v bodu 1, tagy jsou `{ tags: ['@smoke', '@PS-CART-01'] }`, `@nightly`, nebo `@known-bug`. `it` říká, co se ověřuje. Nový automat bez řádku v mapě se v review vrací. `@known-bug` nesmí být na stejném testu jako `@smoke` nebo `@nightly`. Až české hledání tričko najde, PS-SEARCH-03 přejde na `@smoke` a známá chyba ve strategii, část 2, bod 4, se škrtne.

Selektory. Jsou jen v page objectu obrazovky, na které prvek je. Pořadí je `data-*`, potom `id`, potom stabilní class. `nth-child` se vrací, pokud jde prvek poznat podle názvu nebo id. Tričko v seznamu se hledá podle `HUMMINGBIRD.name`, ne podle pořadí na stránce. Spec s vlastním `cy.get` na prvek shopu se vrací.

Vrstva opakovaných kroků. První spec si smí nechat funkci dole v souboru. Jakmile stejný postup potřebuje druhý spec, přesune se do `cypress/support/flows/` a první spec ho zavolá odtud. Flow nedrží očekávanou částku natvrdo. Tu dostane argumentem z katalogu, nebo si ji test ověří sám. Samotné vložení do košíku je akce `ProductPage`, ne flow.

Asserty ve flow jsou dovolené jen jako funkce, kterou zavolá `it` a která dostane očekávaný text od volajícího. Page object assert obchodního textu nemá.

Flaky testy. `retries` se nezvedají. `cy.wait` s číslem se vrací. Test, který na nezměněném shopu jednou projde a jednou spadne, ztratí `@smoke` i `@nightly` a dostane `@flaky`. Skripty `@flaky` nespouští. Soubor s `@flaky` a zároveň `@smoke` se vrací. Autor z hlavičky souboru ho do příštího nočního běhu buď opraví, nebo smaže.

Ownership. První řádek specu je komentář s autorem. Autor opravuje pád svého specu. `ShopBasePage`, `catalog.ts` a `utils/price.ts` smí upravit kdokoli, review ale dělá autor specu, který tu věc používá. Změna `catalog.ts` pouští smoke, protože z něj čtou všechny oblasti.

Test management. Evidence je mapa v bodu 1. Id v `describe` a v tagu je totéž, co id v mapě. Až bude TestRail nebo jiný systém, id se nezmění, změní se jen odkaz. Do té doby se systém nezavádí naslepo.

## 5. Pravidla test designu

Podle těchto pravidel se v review pozná, jestli test projde.

1. Jeden `it` ověřuje jedno chování z mapy v bodu 1. Soubor má jeden `it` a jeden tag frekvence. Vrací se, když jedno `it` mění jazyk a zároveň zkouší hledání, nebo když po vložení do košíku pokračuje k platbě.
2. K prvku stránky se test dostane jen přes page object. Vrací se vlastní `cy.get` ve specu.
3. Assert částky, názvu, symbolu měny, dostupnosti, varianty a textu hlášky je v `it`, nebo ve flow, které `it` zavolá a které očekávanou hodnotu dostane z `catalog.ts` nebo `labels.ts`. Vrací se očekávaná cena zapsaná v page objectu.
4. Assert porovnává konkrétní obsah. Vrací se test, který skončí na `be.visible`, `exist` nebo na tom, že stránka vrátila odpověď, a neřekne jaký text nebo jaká částka tam má být.
5. PS-PRODUCT-01 prošel jen tehdy, když na detailu je `HUMMINGBIRD.priceWithVat.czk` a text „Sleva 20 %“. Samotné zobrazení cenového prvku nestačí. Text „Celkem (s DPH)“ ověřuje košíkový test, na detailu není.
6. PS-SEARCH-01 běží v angličtině a projde jen tehdy, když výsledek obsahuje `HUMMINGBIRD.name`. PS-SEARCH-02 běží v angličtině a projde jen tehdy, když je vidět text prázdného výsledku z `labels.ts` a název trička ve výsledku není. PS-SEARCH-03 má tag `@known-bug`, běží v češtině a ve smoke není. Až se vrátí do smoke, projde jen tehdy, když výsledek obsahuje `HUMMINGBIRD.name`.
7. PS-CART-02 porovná číslo z detailu a číslo z košíku funkcí `parseDisplayedPrice`. Vedle toho zkontroluje symbol měny z katalogu. Vrací se, když spec cenu násobí, odečítá slevu nebo počítá DPH.
8. PS-CART-05 smí očekávat jen řetězec `cartLineByQuantity` z katalogu. Vrací se výraz typu cena krát množství ve specu i ve flow.
9. V testech není vzorec ceny shopu. Spec smí importovat jen `parseDisplayedPrice` z `cypress/support/utils/price.ts`, a jen aby porovnal dvě zobrazené částky. Vrací se soubor, který cenu násobí, odečítá slevu nebo počítá DPH.
10. Testy jsou nezávislé. `testIsolation` je zapnuté, spec nečte košík jiného specu a nesmí mu vadit pořadí ani paralelní běh. Přihlásit se smí jen test, který má v mapě uloženého zákazníka, a zavolá `cy.logIntoShop`. Vrací se spec, který zakládá zákazníka, objednávku nebo produkt, nebo který počítá s tím, že před ním běžel jiný soubor.
11. Na UI se ověřuje viditelný text a že akce na stránce projde. Unit test ověřuje jen `parseDisplayedPrice`. Na API se ověří až s klíčem, že shop vrací známé částky z katalogu, ne jen stav odpovědi. Do té doby se API soubor nezakládá. Vrací se UI test, který vzorec počítá znovu, i API test, který kontroluje jen stav 200.
12. Test, který potřebuje zboží skladem, použije `HUMMINGBIRD` a na detailu ověří `availability` z katalogu. Sklad si nevytváří. Když text dostupnosti na stránce není, test spadne.

Umístění, které z bodů 1 až 3 plyne:

| Případ | Kam patří |
| --- | --- |
| Test neplatného slevového kódu | Do automatu ne, dokud na košíku není pole. Potom `Cart/InvalidPromoCode.cy.ts`, data ve `fixtures/promoCodes.json`, assert textu chyby ve specu. |
| Funkce, která z textu ceny udělá číslo | `parseDisplayedPrice` v `cypress/support/utils/price.ts`. Správnost řeší `unit/parsePrice.spec.ts`. Page object ji nevolá. Vzorec shopu to není. |
| Přihlášení pro deset testů | `cy.logIntoShop` v `commandsShop.ts` přes `cy.session` a `LoginPage`. Heslo je v env. Dnes ho volá PS-LOGIN-01. Další test ho volá taky, neopisuje ho. |
| Přepočet ceny po změně množství | Test cenu nepočítá. UI jen `Cart/ChangeQuantity.cy.ts`, který porovná text z `cartLineByQuantity`. |
| Heslo zákazníka | `cypress.env.json` a CI proměnná `SHOP_CUSTOMER_PASSWORD`. |
| Adresa prostředí | `baseUrl` v `cypress.config.ts`, přepsání přes `CYPRESS_BASE_URL`. Není to tajemství. |
| Test, který potřebuje produkt skladem | `HUMMINGBIRD` v `catalog.ts`. Běh nic nezakládá. Spec ověří text dostupnosti. |
