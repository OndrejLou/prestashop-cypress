# Návrh test automation strategie

Shop: https://prestashop.tesena.com/

## Část 1: Informační zdroje

Podklady, které jsou:

1. Veřejné stránky shopu. Výchozí jazyk je čeština a výchozí měna je CZK. V hlavičce jde přepnout angličtinu, euro a dolar. Tričko Hummingbird printed t-shirt má velikosti S, M, L a XL a barvy Bílá a Černá. Na detailu je text „Skladem“, běžná cena je 28,92 Kč a po slevě 20 % stojí 23,14 Kč, u ceny je text „Sleva 20 %“. V eurech je po slevě 0,95 €, v dolarech 1,05 $. V košíku je jeden kus za 23,14 Kč, dva kusy za 46,27 Kč a součet je označený „Celkem (s DPH)“. U hrnků na úvodní stránce velikost ani barva není.
2. Vyhledávání. V češtině výrazy Hummingbird, Mug, t-shirt a sweater nic nenajdou. Stránka říká „Pro tento výraz jsme nic nenašli“. V angličtině stejné výrazy zboží najdou a Hummingbird mezi nimi najde i to tričko. V kategorii Clothes tričko je.
3. Adresa `/api/`. Po otevření prohlížeč chce přihlášení. Klíč k API nemáme.

Podklady, které nejsou:

1. Požadavky nebo user stories. Není popsané, jestli má hledání najít zboží podle názvu.
2. Přístup do adminu. Nevidíme sklad, dopravu, platby ani nastavení hledání.
3. Klíč k API.
4. Není řečené, jestli se založené účty a objednávky mažou.
5. Hotové manuální scénáře.

Z toho plyne:

1. Testy kontrolují veřejné stránky shopu, protože k API nemáme klíč a do adminu se nedostaneme.
2. Testy používají tričko Hummingbird printed t-shirt, protože u něj známe cenu, slevu, velikost, barvu a že je skladem.
3. Test si zákazníka nezakládá. Jeden účet se založí ručně a používá se dál. Heslo není v gitu. Objednávku test nezakládá, protože ji neumíme smazat.
4. Test, který má hledání něco najít, běží v angličtině. České hledání známého názvu ve smoke není.

## Část 2: Pět rozhodnutí Test Automation Architekta

### 1. Proč automatizujeme?

Po každé úpravě shopu mají pořád platit tři věci:

1. Zboží jde vložit do košíku.
2. Částka v košíku je stejná jako na detailu produktu.
3. Po přepnutí jazyka nebo měny zůstane v košíku stejné zboží a cena je čitelná.

V angličtině má hledání najít tričko z katalogu. V češtině stejný název nic nevrátí a smoke to nehlídá.

### 2. Co automatizujeme a co ne?

Shop automatizovat jde. Detail produktu a košík jdou otevřít bez přihlášení. V katalogu je konkrétní tričko, takže test může používat pořád to samé.

Do automatu patří:

1. Vložení do košíku a stejná částka na detailu i v košíku.
2. Cena s DPH a přepnutí měny.
3. Velikost a barva v košíku podle toho, co bylo vybrané na detailu.
4. Hledání v angličtině najde tričko Hummingbird printed t-shirt. Hledání slova, které v katalogu není, běží taky v angličtině. Hledání stejného trička v češtině ve smoke není.
5. Přepnutí z češtiny do angličtiny tak, aby zboží v košíku zůstalo.
6. Přihlášení a odhlášení jednoho ručně založeného zákazníka.

Na ruční průchod zůstává:

1. Dokončení objednávky až k platbě. Platební metody jsme na stránce neviděli a bez adminu objednávku nejde smazat.
2. Registrace a obnova hesla. Účet už bude existovat, tyhle dva průchody test nespouští.
3. Kupóny. Na stránce košíku není pole pro slevový kód.
4. Seznam přání, komentáře, kontakt a newsletter. Nejsou součást nákupu, kontrolují se ručně.
5. Admin. Přístup nemáme.

K tomu platí:

1. Každý běh začíná s prázdným košíkem.
2. Používá se tričko Hummingbird printed t-shirt.
3. Odkazy na kategorie v menu začínají na http. Shop samotný je na https.

### 3. Na jaké úrovni testovat?

1. UI testy jsou první. Kontrolují částku a text, které jsou na stránce, proti údajům z katalogu. Samy cenu nepočítají.
2. API testy přijdou, až bude klíč. Ověří, že shop vrací stejnou cenu, měnu a obsah košíku, jaké už známe z katalogu. Nestačí jim stav odpovědi.
3. Jediný unit test je funkce, která z textu ceny udělá číslo. Ta je náš kód, shop k tomu nepotřebuje.

Postup:

1. Napíšou se UI testy veřejných stránek.
2. Až bude klíč k `/api/`, přidají se testy na stejné známé částky.

### 4. Jak často mají testy běžet?

Při každé změně, krátký smoke:

1. Tričko má cenu 23,14 Kč a text „Sleva 20 %“.
2. Tričko jde vložit do košíku, částka sedí s detailem a součet je „Celkem (s DPH)“.
3. Přepnutí na angličtinu změní texty na stránce.
4. V angličtině hledání Hummingbird najde to tričko.

V noci:

1. Euro a dolar. Na detailu i v košíku sedí symbol měny a částka.
2. Změna velikosti, barvy a množství a odebrání zboží z košíku.
3. V kategorii Clothes to tričko je.
4. V angličtině hledání slova, které v katalogu není, ukáže prázdný výsledek, ne chybovou stránku.
5. Po přepnutí jazyka zůstane zboží v košíku.
6. Uložený zákazník se přihlásí a odhlásí.

Známá chyba, mimo smoke i noc:

1. V češtině hledání názvu Hummingbird printed t-shirt ukáže „Pro tento výraz jsme nic nenašli“, přestože tričko v Clothes je. Test na to je napsaný a do smoke se vrátí, až české hledání to tričko najde.

Před větší změnou:

1. Znovu se spustí smoke a noční sada.
2. Ručně se projde nákup hosta až k dopravě a platbě.

### 5. Jak poznáme, že automatizace funguje?

Automatizace funguje, když platí tohle:

1. Smoke skončí do 10 minut.
2. Stejný test na nezměněném shopu dopadne stejně. Když spadne, zůstane spadlý, dokud se shop nebo test neopraví.
3. Chybu v košíku, ceně, variantě, hledání nebo jazyku najde automat dřív než člověk při procházení shopu.
4. Test hledání v angličtině prošel jen tehdy, když se našlo to tričko. České hledání známého názvu je mimo smoke, dokud tričko taky najde.
5. Víc času zabere oprava shopu než oprava testů. Nová oblast se přidá, až těchto pět běží spolehlivě.

## Část 3: Výběr klíčových oblastí k automatizaci

| Riziková oblast | Reprezentativní scénář | Priorita | Proč automatizovat | Automatizovat? / předpoklady | Úroveň testu | Frekvence běhu |
| --- | --- | --- | --- | --- | --- | --- |
| Nákupní proces | Produkt lze přidat do košíku. | 1 | Bez košíku shop neprodává. Test je krátký. | Ano. Každý běh začíná s prázdným košíkem. Tričko je skladem. Účet není potřeba. | UI | Smoke při každé změně |
| Cena, DPH a měna | Na detailu je 23,14 Kč a text „Sleva 20 %“. Po přepnutí na euro se změní částka i symbol měny. V košíku je součet „Celkem (s DPH)“. | 1 | Špatná cena zákazníka hned poškodí. | Ano. UI porovná částku z katalogu. Test cenu nepočítá. | UI | Koruny při každé změně, euro a dolar v noci. |
| Varianty produktu | Vybraná velikost a barva se vloží do košíku. | 2 | V košíku by jinak bylo jiné zboží, než si zákazník vybral. | Ano. Tričko Hummingbird má velikost i barvu. | UI | V noci |
| Vyhledávání | V angličtině hledání Hummingbird najde tričko Hummingbird printed t-shirt. | 1 | Zákazník v angličtině podle názvu zboží najde. V češtině stejný název nic nevrátí. | Ano, v angličtině. České hledání známého názvu je mimo smoke, dokud tričko najde. | UI | Angličtina při každé změně. Čeština mimo smoke. |
| Jazyk | Přepnutí z češtiny do angličtiny změní texty na stránce a zboží v košíku zůstane. | 2 | Shop je v obou jazycích. Zákazník musí v obou vidět cenu a košík. | Ano. Kontroluje se čeština a angličtina. Správnost překladu se nekontroluje. | UI | Přepnutí při každé změně. V noci i s zbožím v košíku. |
| Přihlášení | Uložený zákazník se přihlásí a odhlásí. | 2 | Zákazník se musí dostat ke svému účtu. | Ano. Účet se založí jednou ručně. Test registraci nespouští. Heslo je mimo git. Košík hosta účet nepotřebuje. | UI | V noci |

Dokončení objednávky v tabulce není. Platební metodu jsme neviděli a objednávku bez adminu nesmažeme. Až budeme znát platbu a způsob smazání, přidá se jeden noční test až k potvrzení objednávky. Do smoke nepatří, protože je dlouhý a objednávka v shopu zůstane.

Struktura frameworku, která z části 2 a 3 vychází, je v souboru `navrh-test-automation-framework-prestashop.md`.
