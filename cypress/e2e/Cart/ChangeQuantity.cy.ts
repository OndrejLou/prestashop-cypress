// Autor: Ondřej Loukota (@OndrejLou)
import { productPage } from '../../support/pages/shop/ProductPage.cy';
import { cartPage } from '../../support/pages/shop/CartPage.cy';
import { HUMMINGBIRD } from '../../support/data/catalog';
import { normalizeSpaces } from '../../support/utils/price';

const expectLinePrice = (expected: string): void => {
  // should s callbackem se opakuje, dokud košík po změně množství nepřepočítá řádek.
  cartPage.elements.linePrice(HUMMINGBIRD.name).should(($price) => {
    expect(normalizeSpaces($price.text())).to.equal(expected);
  });
};

describe('PS-CART-05 Změna množství v košíku', { tags: ['@nightly', '@PS-CART-05'] }, () => {
  it('po změně na 2 kusy je u řádku částka z katalogu', () => {
    productPage.open(HUMMINGBIRD.productPath);
    productPage.addToCart();

    cartPage.open();
    expectLinePrice(HUMMINGBIRD.cartLineByQuantity['1']);
    cartPage.setQuantity(HUMMINGBIRD.name, 2);
    expectLinePrice(HUMMINGBIRD.cartLineByQuantity['2']);
  });
});
