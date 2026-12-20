// Autor: Ondřej Loukota (@OndrejLou)
import { homePage } from '../../support/pages/shop/HomePage.cy';
import { searchPage } from '../../support/pages/shop/SearchPage.cy';
import { LABELS } from '../../support/data/labels';

describe('PS-SEARCH-02 Neznámé slovo v angličtině', { tags: ['@nightly', '@PS-SEARCH-02'] }, () => {
  it('hledání slova, které v katalogu není, ukáže prázdný výsledek', () => {
    cy.fixture('searchTerms').then(({ unknownTerm }: { unknownTerm: string }) => {
      homePage.open('en');
      homePage.search(unknownTerm);
    });
    searchPage.elements.noResults().should('contain', LABELS.searchNoResultsEn);
    searchPage.elements.resultTitles().should('not.exist');
  });
});
