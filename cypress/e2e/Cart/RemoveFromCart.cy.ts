// Autor: Ondřej Loukota (@OndrejLou)
import { productPage } from '../../support/pages/shop/ProductPage.cy';
import { cartPage } from '../../support/pages/shop/CartPage.cy';
import { HUMMINGBIRD } from '../../support/data/catalog';
import { LABELS } from '../../support/data/labels';

describe('PS-CART-06 Odebrání z košíku', { tags: ['@nightly', '@PS-CART-06'] }, () => {
  it('po odebrání je košík prázdný', () => {
    productPage.open(HUMMINGBIRD.productPath);
    productPage.addToCart();

    cartPage.open();
    cartPage.elements.lines().should('have.length', 1);
    cartPage.remove(HUMMINGBIRD.name);
    cartPage.elements.emptyMessage().should('contain', LABELS.emptyCart);
    cartPage.elements.lines().should('not.exist');
  });
});
