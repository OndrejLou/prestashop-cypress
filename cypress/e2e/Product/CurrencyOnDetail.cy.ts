// Autor: Ondřej Loukota (@OndrejLou)
import { productPage } from '../../support/pages/shop/ProductPage.cy';
import { HUMMINGBIRD } from '../../support/data/catalog';
import { normalizeSpaces } from '../../support/utils/price';

const expectPrice = (expected: string): void => {
  productPage.elements
    .price()
    .invoke('text')
    .then((text) => {
      expect(normalizeSpaces(text)).to.equal(expected);
    });
};

describe('PS-PRODUCT-02 Euro a dolar na detailu', { tags: ['@nightly', '@PS-PRODUCT-02'] }, () => {
  it('po přepnutí měny se změní částka i symbol', () => {
    productPage.open(HUMMINGBIRD.productPath);
    productPage.switchCurrency('eur');
    expectPrice(HUMMINGBIRD.priceWithVat.eur);
    productPage.switchCurrency('usd');
    expectPrice(HUMMINGBIRD.priceWithVat.usd);
  });
});
