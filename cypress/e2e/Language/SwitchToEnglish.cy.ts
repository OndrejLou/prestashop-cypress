// Autor: Ondřej Loukota (@OndrejLou)
import { homePage } from '../../support/pages/shop/HomePage.cy';
import { LABELS } from '../../support/data/labels';

describe('PS-LANG-01 Přepnutí na angličtinu', { tags: ['@smoke', '@PS-LANG-01'] }, () => {
  it('po přepnutí se text v hlavičce změní z češtiny na angličtinu', () => {
    homePage.open('cs');
    homePage.header.userInfo().should('contain', LABELS.headerSignIn.cs);
    homePage.switchLanguage('en');
    cy.location('pathname').should('contain', '/en/');
    homePage.header.userInfo().should('contain', LABELS.headerSignIn.en);
  });
});
