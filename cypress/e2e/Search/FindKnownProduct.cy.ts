// Autor: Ondřej Loukota (@OndrejLou)
import { homePage } from '../../support/pages/shop/HomePage.cy';
import { searchPage } from '../../support/pages/shop/SearchPage.cy';
import { HUMMINGBIRD } from '../../support/data/catalog';

describe('PS-SEARCH-01 Hledání v angličtině najde tričko', { tags: ['@smoke', '@PS-SEARCH-01'] }, () => {
  it('výsledek hledání názvu obsahuje tričko', () => {
    homePage.open('en');
    homePage.search(HUMMINGBIRD.name);
    searchPage.elements.resultByName(HUMMINGBIRD.name).should('exist');
  });
});
