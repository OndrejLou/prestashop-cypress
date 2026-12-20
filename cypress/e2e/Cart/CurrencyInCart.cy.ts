// Autor: Ondřej Loukota (@OndrejLou)
import { productPage } from '../../support/pages/shop/ProductPage.cy';
import { cartPage } from '../../support/pages/shop/CartPage.cy';
import { HUMMINGBIRD } from '../../support/data/catalog';
import { normalizeSpaces } from '../../support/utils/price';

const expectLinePrice = (expected: string): void => {
  cartPage.elements
    .linePrice(HUMMINGBIRD.name)
    .invoke('text')
    .then((text) => {
      expect(normalizeSpaces(text)).to.equal(expected);
    });
};

describe('PS-CART-03 Euro a dolar v košíku', { tags: ['@nightly', '@PS-CART-03'] }, () => {
  it('po přepnutí měny v košíku sedí částka i symbol', () => {
    productPage.open(HUMMINGBIRD.productPath);
    productPage.addToCart();

    cartPage.open();
    cartPage.switchCurrency('eur');
    expectLinePrice(HUMMINGBIRD.priceWithVat.eur);
    cartPage.switchCurrency('usd');
    expectLinePrice(HUMMINGBIRD.priceWithVat.usd);
  });
});
