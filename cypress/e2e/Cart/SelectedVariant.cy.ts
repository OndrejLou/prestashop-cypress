// Autor: Ondřej Loukota (@OndrejLou)
import { productPage } from '../../support/pages/shop/ProductPage.cy';
import { cartPage } from '../../support/pages/shop/CartPage.cy';
import { HUMMINGBIRD } from '../../support/data/catalog';

describe('PS-CART-04 Vybraná varianta v košíku', { tags: ['@nightly', '@PS-CART-04'] }, () => {
  it('v košíku je velikost a barva vybraná na detailu', () => {
    productPage.open(HUMMINGBIRD.productPath);
    productPage.selectSize(HUMMINGBIRD.otherSize);
    productPage.selectColor(HUMMINGBIRD.otherColor);
    productPage.elements.color(HUMMINGBIRD.otherColor).should('be.checked');
    productPage.addToCart();

    cartPage.open();
    cartPage.elements.lines().should('have.length', 1);
    cartPage.elements.lineAttributes(HUMMINGBIRD.name).should('contain', HUMMINGBIRD.otherSize);
    cartPage.elements.lineAttributes(HUMMINGBIRD.name).should('contain', HUMMINGBIRD.otherColor);
  });
});
