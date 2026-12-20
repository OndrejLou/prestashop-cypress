// Autor: Ondřej Loukota (@OndrejLou)
import { productPage } from '../../support/pages/shop/ProductPage.cy';
import { cartPage } from '../../support/pages/shop/CartPage.cy';
import { HUMMINGBIRD } from '../../support/data/catalog';

describe('PS-LANG-02 Košík po změně jazyka', { tags: ['@nightly', '@PS-LANG-02'] }, () => {
  it('po přepnutí do angličtiny zůstane tričko v košíku', () => {
    productPage.open(HUMMINGBIRD.productPath);
    productPage.addToCart();

    cartPage.open('cs');
    cartPage.switchLanguage('en');
    cy.location('pathname').should('contain', '/en/');
    cartPage.elements.lines().should('have.length', 1);
    cartPage.elements.lineName(HUMMINGBIRD.name).should('contain', HUMMINGBIRD.name);
  });
});
