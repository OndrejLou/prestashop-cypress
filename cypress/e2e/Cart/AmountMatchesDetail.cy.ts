// Autor: Ondřej Loukota (@OndrejLou)
import { productPage } from '../../support/pages/shop/ProductPage.cy';
import { cartPage } from '../../support/pages/shop/CartPage.cy';
import { HUMMINGBIRD } from '../../support/data/catalog';
import { LABELS } from '../../support/data/labels';
import { normalizeSpaces, parseDisplayedPrice } from '../../support/utils/price';

describe('PS-CART-02 Částka v košíku sedí s detailem', { tags: ['@smoke', '@PS-CART-02'] }, () => {
  it('cena řádku v košíku je stejná jako cena na detailu', () => {
    productPage.open(HUMMINGBIRD.productPath);
    productPage.elements.price().invoke('text').as('detailPrice', { type: 'static' });
    productPage.addToCart();

    cartPage.open();
    cartPage.elements.lines().should('have.length', 1);
    cartPage.elements
      .totalLabel()
      .invoke('text')
      .then((label) => {
        // Mezi „Celkem“ a „(s DPH)“ je na stránce nedělitelná mezera.
        expect(normalizeSpaces(label)).to.equal(LABELS.cartTotal);
      });
    cy.get<string>('@detailPrice').then((detailPrice) => {
      cartPage.elements
        .linePrice(HUMMINGBIRD.name)
        .invoke('text')
        .then((cartPrice) => {
          expect(cartPrice).to.contain(HUMMINGBIRD.currencySymbol.czk);
          expect(parseDisplayedPrice(cartPrice)).to.equal(parseDisplayedPrice(detailPrice));
        });
    });
  });
});
