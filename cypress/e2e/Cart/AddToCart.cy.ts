// Autor: Ondřej Loukota (@OndrejLou)
import { productPage } from '../../support/pages/shop/ProductPage.cy';
import { cartPage } from '../../support/pages/shop/CartPage.cy';
import { HUMMINGBIRD } from '../../support/data/catalog';

describe('PS-CART-01 Vložení do košíku', { tags: ['@smoke', '@PS-CART-01'] }, () => {
  it('tričko skladem jde vložit do košíku a v košíku je právě jeden řádek', () => {
    productPage.open(HUMMINGBIRD.productPath);
    productPage.elements.availability().should('contain', HUMMINGBIRD.availability);
    productPage.addToCart();

    cartPage.open();
    cartPage.elements.lines().should('have.length', 1);
    cartPage.elements.lineName(HUMMINGBIRD.name).should('contain', HUMMINGBIRD.name);
  });
});
