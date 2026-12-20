// Autor: Ondřej Loukota (@OndrejLou)
import { categoryPage } from '../../support/pages/shop/CategoryPage.cy';
import { HUMMINGBIRD } from '../../support/data/catalog';

describe('PS-CATALOG-01 Tričko v kategorii Clothes', { tags: ['@nightly', '@PS-CATALOG-01'] }, () => {
  it('v kategorii Clothes je tričko', () => {
    categoryPage.open(HUMMINGBIRD.clothesPath);
    categoryPage.elements.productByName(HUMMINGBIRD.name).should('exist');
  });
});
