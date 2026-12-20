// Autor: Ondřej Loukota (@OndrejLou)
import { productPage } from '../../support/pages/shop/ProductPage.cy';
import { HUMMINGBIRD } from '../../support/data/catalog';
import { normalizeSpaces } from '../../support/utils/price';

describe('PS-PRODUCT-01 Cena s DPH v CZK', { tags: ['@smoke', '@PS-PRODUCT-01'] }, () => {
  it('na detailu je cena po slevě a text slevy', () => {
    productPage.open(HUMMINGBIRD.productPath);
    productPage.elements
      .price()
      .invoke('text')
      .then((text) => {
        expect(normalizeSpaces(text)).to.equal(HUMMINGBIRD.priceWithVat.czk);
      });
    productPage.elements.discount().should('contain', HUMMINGBIRD.discountLabel);
  });
});
