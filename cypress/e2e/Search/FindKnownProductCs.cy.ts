// Autor: Ondřej Loukota (@OndrejLou)
import { homePage } from '../../support/pages/shop/HomePage.cy';
import { searchPage } from '../../support/pages/shop/SearchPage.cy';
import { HUMMINGBIRD } from '../../support/data/catalog';

describe('PS-SEARCH-03 Hledání v češtině najde tričko', { tags: ['@known-bug', '@PS-SEARCH-03'] }, () => {
  it('výsledek hledání názvu obsahuje tričko', () => {
    homePage.open('cs');
    homePage.search(HUMMINGBIRD.name);
    searchPage.elements.resultByName(HUMMINGBIRD.name).should('exist');
  });
});
